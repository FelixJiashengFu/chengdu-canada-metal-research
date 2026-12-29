import { util } from '@kit.ArkTS';
import { cryptoFramework } from '@kit.CryptoArchitectureKit';
import { SERVER } from '../Config';

const PRESENT = 0x01;
const VERIFIED = 0x04;
const HAS_KEY = 0x40;

const bytes = (text: string): Uint8Array => new util.TextEncoder().encodeInto(text);

function join(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((size: number, part: Uint8Array) => size + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

/** Builds the WebAuthn messages the server already understands. The app acts as the authenticator, as on Android. */
export class Passkey {
  static random(length: number): Uint8Array {
    return cryptoFramework.createRandom().generateRandomSync(length).data;
  }

  static url64(data: Uint8Array): string {
    return new util.Base64Helper().encodeToStringSync(data, util.Type.BASIC_URL_SAFE).replace(/=+$/, '');
  }

  static sha256(data: Uint8Array): Uint8Array {
    const digest = cryptoFramework.createMd('SHA256');
    digest.updateSync({ data: data });
    return digest.digestSync().data;
  }

  static clientData(type: string, challenge: string): Uint8Array {
    return bytes(`{"type":"${type}","challenge":"${Passkey.url64(bytes(challenge))}","origin":"${SERVER}","crossOrigin":false}`);
  }

  /** The counter stays at zero: a key that cannot leave secure hardware has no copies to detect. */
  private static authenticator(host: string, flags: number, extra: Uint8Array): Uint8Array {
    return join([Passkey.sha256(bytes(host)), new Uint8Array([flags, 0, 0, 0, 0]), extra]);
  }

  /** `key` is the public key in X.509 form, which ends with the 32 bytes of X and the 32 bytes of Y. */
  static registration(host: string, id: Uint8Array, key: Uint8Array): Uint8Array {
    return Passkey.authenticator(host, PRESENT | VERIFIED | HAS_KEY, join([
      new Uint8Array(16), new Uint8Array([0, id.length]), id,
      new Uint8Array([0xa5, 1, 2, 3, 0x26, 0x20, 1, 0x21, 0x58, 32]), key.slice(-64, -32),
      new Uint8Array([0x22, 0x58, 32]), key.slice(-32)
    ]));
  }

  static assertion(host: string): Uint8Array {
    return Passkey.authenticator(host, PRESENT | VERIFIED, new Uint8Array(0));
  }

  /** What the key signs at sign-in. */
  static signed(authenticator: Uint8Array, client: Uint8Array): Uint8Array {
    return join([authenticator, Passkey.sha256(client)]);
  }
}
