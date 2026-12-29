import { BusinessError, deviceInfo } from '@kit.BasicServicesKit';
import { huks } from '@kit.UniversalKeystoreKit';
import { userAuth } from '@kit.UserAuthenticationKit';
import { Advice, Api, ApiError } from './Api';
import { Passkey } from './Passkey';
import { Person, Store } from './Store';

export enum Support { READY, NOT_ENROLLED, NONE }

interface Challenge {
  challenge: string;
  host: string;
}

const ALIAS = 'lisheng-sign-in';
const STRENGTH = userAuth.AuthTrustLevel.ATL3;
const SIGNING: huks.HuksParam[] = [
  { tag: huks.HuksTag.HUKS_TAG_ALGORITHM, value: huks.HuksKeyAlg.HUKS_ALG_ECC },
  { tag: huks.HuksTag.HUKS_TAG_KEY_SIZE, value: huks.HuksKeySize.HUKS_ECC_KEY_SIZE_256 },
  { tag: huks.HuksTag.HUKS_TAG_PURPOSE, value: huks.HuksKeyPurpose.HUKS_KEY_PURPOSE_SIGN },
  { tag: huks.HuksTag.HUKS_TAG_DIGEST, value: huks.HuksKeyDigest.HUKS_DIGEST_SHA256 }
];
const GUARDED: huks.HuksParam[] = SIGNING.concat([
  { tag: huks.HuksTag.HUKS_TAG_USER_AUTH_TYPE, value: huks.HuksUserAuthType.HUKS_USER_AUTH_TYPE_FINGERPRINT },
  { tag: huks.HuksTag.HUKS_TAG_KEY_AUTH_ACCESS_TYPE, value: huks.HuksAuthAccessType.HUKS_AUTH_ACCESS_INVALID_NEW_BIO_ENROLL },
  { tag: huks.HuksTag.HUKS_TAG_CHALLENGE_TYPE, value: huks.HuksChallengeType.HUKS_CHALLENGE_TYPE_NORMAL }
]);

/**
 * Fingerprint sign-in. The private key stays in the phone's secure hardware and signs only after
 * a fingerprint. Adding a new fingerprint to the phone destroys the key.
 */
export class DeviceKey {
  private store: Store;

  constructor(store: Store) {
    this.store = store;
  }

  get support(): Support {
    try {
      userAuth.getAvailableStatus(userAuth.UserAuthType.FINGERPRINT, STRENGTH);
      return Support.READY;
    } catch (error) {
      return (error as BusinessError).code === userAuth.UserAuthResultCode.NOT_ENROLLED ? Support.NOT_ENROLLED : Support.NONE;
    }
  }

  /** Returns false when the person closes the fingerprint window. */
  async enable(person: Person): Promise<boolean> {
    await this.disable();
    await huks.generateKeyItem(ALIAS, { properties: GUARDED });
    try {
      // The first fingerprint proves that the key works on this phone before the server hears of it.
      if (!await this.sign('开启指纹登录', async () => new Uint8Array(32))) {
        await this.disable();
        return false;
      }
      const key = (await huks.exportKeyItem(ALIAS, { properties: [] })).outData as Uint8Array;
      const options = await Api.call<Challenge>('passkey-options');
      const id = Passkey.random(32);
      await Api.call<object>('passkey-add', {
        'id': Passkey.url64(id),
        'client': Passkey.url64(Passkey.clientData('webauthn.create', options.challenge)),
        'authenticator': Passkey.url64(Passkey.registration(options.host, id, key)),
        'publicKey': Passkey.url64(key),
        'algorithm': -7,
        'label': `APP · ${deviceInfo.brand} ${deviceInfo.productModel}`.slice(0, 40)
      });
      this.store.deviceKey = { id: Passkey.url64(id), person: person.id, name: person.name };
      return true;
    } catch (error) {
      await this.disable();
      throw error as Error;
    }
  }

  async signIn(): Promise<boolean> {
    const id = this.store.deviceKey?.id;
    if (!id) {
      return false;
    }
    let client = new Uint8Array(0);
    let authenticator = client;
    try {
      const signature = await this.sign('登录立圣业务', async () => {
        // The challenge lasts five minutes, so it is fetched after the fingerprint.
        const options = await Api.call<Challenge>('passkey-challenge');
        client = Passkey.clientData('webauthn.get', options.challenge);
        authenticator = Passkey.assertion(options.host);
        return Passkey.signed(authenticator, client);
      });
      if (!signature) {
        return false;
      }
      await Api.call<object>('passkey-login', {
        'id': id,
        'client': Passkey.url64(client),
        'authenticator': Passkey.url64(authenticator),
        'signature': Passkey.url64(signature)
      });
      return true;
    } catch (error) {
      const code = (error as BusinessError).code;
      if (code === huks.HuksExceptionErrCode.HUKS_ERR_CODE_KEY_AUTH_PERMANENTLY_INVALIDATED) {
        await this.disable();
        throw new Advice('手机里的指纹有变动，指纹登录已自动关闭。请用登录码登录后重新开启。');
      }
      if (code === huks.HuksExceptionErrCode.HUKS_ERR_CODE_ITEM_NOT_EXIST) {
        await this.disable();
        throw new Advice('指纹登录已失效，请用登录码登录后重新开启。');
      }
      if ((error as ApiError).reason === 'passkey_unknown') {
        await this.disable();
      }
      throw error as Error;
    }
  }

  /** Also removes the public key from the server. */
  async remove(): Promise<void> {
    const id = this.store.deviceKey?.id;
    if (id) {
      try {
        await Api.call<object>('passkey-remove', { 'id': id });
      } catch (error) {
        if ((error as ApiError).reason !== 'missing') {
          throw error as Error;
        }
      }
    }
    await this.disable();
  }

  private async disable(): Promise<void> {
    this.store.deviceKey = null;
    try {
      await huks.deleteKeyItem(ALIAS, { properties: [] });
    } catch (_) {
      // There was no key.
    }
  }

  /** Signs `message` after a fingerprint. Null when the person closes the window. */
  private async sign(title: string, message: () => Promise<Uint8Array>): Promise<Uint8Array | null> {
    const session = await huks.initSession(ALIAS, { properties: SIGNING });
    let open = true;
    try {
      const token = await this.confirm(session.challenge as Uint8Array, title);
      if (!token) {
        return null;
      }
      const data = await message();
      open = false;
      return (await huks.finishSession(session.handle, { properties: SIGNING, inData: data }, token)).outData as Uint8Array;
    } finally {
      if (open) {
        huks.abortSession(session.handle, { properties: SIGNING });
      }
    }
  }

  private confirm(challenge: Uint8Array, title: string): Promise<Uint8Array | null> {
    return new Promise<Uint8Array | null>((resolve, reject) => {
      const window = userAuth.getUserAuthInstance({
        challenge: challenge, authType: [userAuth.UserAuthType.FINGERPRINT], authTrustLevel: STRENGTH
      }, { title: title });
      window.on('result', {
        onResult: (answer: userAuth.UserAuthResult) => {
          switch (answer.result) {
            case userAuth.UserAuthResultCode.SUCCESS:
              resolve(answer.token as Uint8Array);
              break;
            case userAuth.UserAuthResultCode.CANCELED:
            case userAuth.UserAuthResultCode.CANCELED_FROM_WIDGET:
            case userAuth.UserAuthResultCode.TIMEOUT:
              resolve(null);
              break;
            case userAuth.UserAuthResultCode.LOCKED:
              reject(new Advice('指纹验证失败次数过多，请稍后再试。'));
              break;
            default:
              reject(new Advice('指纹验证没有成功，请重试。'));
          }
        }
      });
      window.start();
    });
  }
}
