import { deviceInfo } from '@kit.BasicServicesKit';
import { http } from '@kit.NetworkKit';
import { SERVER } from '../Config';

/** `reason` is the short code the server answers with, or `no_answer` when nothing usable came back. */
export class ApiError extends Error {
  reason: string;

  constructor(reason: string) {
    super(reason);
    this.reason = reason;
  }

  /** The request may have been carried out all the same. */
  get unanswered(): boolean {
    return this.reason === 'no_answer' || this.reason === 'unavailable';
  }
}

/** A problem the person can solve, already worded for them. */
export class Advice extends Error {}

interface Failure {
  error?: string;
}

export const COOKIE = '__Host-ls';

/** The same interface the web console uses. The app holds the session cookie and lends it to the web pages. */
export class Api {
  static session: string = '';
  /** Told about a new session, and with '' when a session has ended. */
  static changed: (session: string) => void = () => {};

  static use(session: string): void {
    Api.session = session;
    Api.changed(session);
  }

  static async call<T>(action: string, body: Record<string, Object> = {}): Promise<T> {
    const sent = Api.session;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Origin': SERVER,
      'X-Lisheng-Console': '1'
    };
    if (sent) {
      headers['Cookie'] = `${COOKIE}=${sent}`;
    }
    const options: http.HttpRequestOptions = {
      method: http.RequestMethod.POST,
      header: headers,
      extraData: JSON.stringify(body),
      expectDataType: http.HttpDataType.STRING,
      usingCache: false,
      connectTimeout: 10_000,
      readTimeout: 16_000
    };
    // The session and login codes must not follow a redirect to another place. Older phones have no such switch.
    if (deviceInfo.sdkApiVersion >= 23) {
      options.maxRedirects = 0;
    }
    const client = http.createHttp();
    let answer: http.HttpResponse;
    let data: object;
    try {
      answer = await client.request(`${SERVER}/api/admin/${action}`, options);
      if (answer.responseCode === 401 && Api.session === sent) {
        Api.use('');
      }
      data = JSON.parse(answer.result as string) as object;
    } catch (_) {
      throw new ApiError('no_answer');
    } finally {
      client.destroy();
    }
    if (answer.responseCode < 200 || answer.responseCode > 299) {
      throw new ApiError((data as Failure).error ?? 'unavailable');
    }
    const fresh = new RegExp(`${COOKIE}=([a-f0-9]{64})`).exec(String((answer.header as Record<string, Object>)['set-cookie']));
    if (fresh) {
      Api.use(fresh[1]);
    }
    return data as T;
  }
}

const messages: Record<string, string> = {
  'no_answer': '没有连上服务器，请检查网络后再试。',
  'unavailable': '服务暂时不可用，请稍后再试。',
  'sign_in': '登录已失效，请重新登录。',
  'too_many': '操作过于频繁，请稍后再试。',
  'login_code': '登录码不对，请检查是否已更换。',
  'invitation': '链接无效或已过期，请联系负责人重新发送。',
  'already_set': '这个链接已经用过，请使用当时保存的登录码。',
  'passkey': '验证没有通过，请重试或改用登录码。',
  'passkey_expired': '验证已超时，请再试一次。',
  'passkey_unknown': '这台手机的指纹登录已失效，请用登录码登录后重新开启。',
  'too_many_passkeys': '最多绑定 8 台设备，请先移除不用的。',
  'already_in': '已有上班记录，请先核对当前班次。',
  'not_clocked_in': '没有找到待下班的记录，请刷新核对。',
  'shift_changed': '班次已变化，请重新核对。',
  'punch_conflict': '这次打卡状态已变化，请核对记录。',
  'site_missing': '打卡地点已停用或不存在，请刷新。',
  'location_invalid': '定位无效，请重新定位。',
  'location_inaccurate': '定位误差较大，请开启精确定位，到开阔位置后再试。',
  'out_of_range': '当前位置超出所选地点的打卡范围，请核对地点后再试。'
};

export function explain(error: Error): string {
  if (error instanceof Advice) {
    return error.message;
  }
  return (error instanceof ApiError ? messages[error.reason] : undefined) ?? '操作没有完成，请稍后重试。';
}
