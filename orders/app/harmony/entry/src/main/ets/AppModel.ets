import { abilityAccessCtrl, common, Permissions } from '@kit.AbilityKit';
import { UIContext } from '@kit.ArkUI';
import { deviceInfo } from '@kit.BasicServicesKit';
import { notificationManager } from '@kit.NotificationKit';
import { CONSENT, MAIL, STORAGE } from './Config';
import { Office } from './Office';
import { Advice, Api, ApiError } from './data/Api';
import { Attendance } from './data/Attendance';
import { DeviceKey } from './data/DeviceKey';
import { Files } from './data/Files';
import { Locator } from './data/Locator';
import { Passkey } from './data/Passkey';
import { Person, Store } from './data/Store';
import { scheduleCheck } from './work/WorkCheck';

export enum Tab { OFFICE, CLOCK, FILES, ME }

/** The files come from orders/app/legal, shared with the Android app. */
export interface LegalText {
  title: string;
  file: string;
}
export const PRIVACY: LegalText = { title: '隐私政策', file: 'privacy.md' };
export const TERMS: LegalText = { title: '用户协议', file: 'terms.md' };
export const COLLECTED: LegalText = { title: '已收集个人信息清单', file: 'collected.md' };
export const SHARED: LegalText = { title: '第三方共享清单', file: 'shared.md' };

/** Why a permission is asked for. The reason stays on screen while the system question is open. */
export interface Purpose {
  title: string;
  text: string;
}
const LOCATION: Purpose = {
  title: '位置权限使用说明',
  text: '用于核对您是否在打卡地点范围内。只在您点击打卡或设置地点时读取一次，不在后台定位。打卡时不保存您的原始坐标，设置地点时会保存为该地点的中心。'
};
const NOTICES: Purpose = {
  title: '通知权限使用说明',
  text: '用于显示新询价和待跟进提醒。通知里只有数量，不含客户资料。可以随时在「我的」里关闭。'
};
const POSITION: Permissions[] = ['ohos.permission.APPROXIMATELY_LOCATION', 'ohos.permission.LOCATION'];

/** What a message at the bottom of the screen can offer to do. */
export interface Message {
  text: string;
  action: string;
  run: () => void;
}

/** An invitation being opened and the login code shown for it. */
export interface Joining {
  ticket: string;
  code: string;
}

/** Everything that belongs to the signed-in person. Signing out drops it as a whole. */
export class Session {
  person: Person;
  attendance: Attendance;
  files: Files;

  constructor(person: Person, attendance: Attendance, files: Files) {
    this.person = person;
    this.attendance = attendance;
    this.files = files;
  }
}

interface Status {
  me: Person;
}

@ObservedV2
export class AppModel {
  static current: AppModel;

  context: common.UIAbilityContext;
  store: Store;
  locator: Locator = new Locator();
  deviceKey: DeviceKey;
  office: Office;
  /** Set by the first page, which owns the dialogs. */
  ui: UIContext | null = null;
  @Trace visible: boolean = false;
  /** A page that needs the back gesture itself, for example to leave an invitation. */
  onBack: (() => void) | null = null;

  @Trace agreed: boolean = false;
  @Trace session: Session | null = null;
  @Trace tab: Tab = Tab.CLOCK;
  @Trace message: Message | null = null;
  @Trace purpose: Purpose | null = null;
  @Trace reading: LegalText | null = null;
  /** Why the person has to sign in again, shown on the sign-in page. */
  notice: string = '';
  /** Kept, so that going back does not change the code. */
  joining: Joining | null = null;
  private timer: number = -1;

  constructor(context: common.UIAbilityContext) {
    this.context = context;
    this.store = new Store(context);
    this.deviceKey = new DeviceKey(this.store);
    this.office = new Office(this);
    Api.session = this.store.session;
    Api.changed = (session: string) => {
      // Until it is known whose sign-in this is, it must not be saved next to the person before.
      if (this.session || !session) {
        this.store.session = session;
      }
      if (!session) {
        this.expired();
      }
    };
    this.agreed = this.store.consent >= CONSENT;
    if (this.agreed) {
      this.resume();
    }
  }

  agree(): void {
    this.store.consent = CONSENT;
    // A new policy also needs a new answer about positions.
    this.store.locationConsent = false;
    this.agreed = true;
    this.resume();
  }

  private async resume(): Promise<void> {
    const person = this.store.person;
    if (!person || !Api.session) {
      return;
    }
    this.enter(person);
    // Names and roles can change, and the owner can switch an account off.
    try {
      const latest = await this.whoAmI();
      // Someone else may have signed in before the answer came.
      if (this.session?.person.id === latest.id && JSON.stringify(latest) !== JSON.stringify(person)) {
        this.enter(latest);
      }
    } catch (_) {
      // Without a network the saved name will do. An expired session has already been handled.
    }
  }

  private async whoAmI(): Promise<Person> {
    const me = (await Api.call<Status>('status')).me;
    return { id: me.id, name: me.name, role: me.role, attendanceOnly: me.attendanceOnly === true };
  }

  /** Called after the server has accepted a login code, an invitation or a fingerprint. */
  async signedIn(): Promise<void> {
    const person = await this.whoAmI();
    if (this.store.person?.id !== person.id) {
      this.store.forgetPerson();
      scheduleCheck(false);
    }
    this.store.signedInAt = Date.now();
    this.notice = '';
    this.enter(person);
  }

  private enter(person: Person): void {
    this.store.person = person;
    this.store.session = Api.session;
    const old = this.session?.person.id === person.id ? this.session : null;
    const present = (): boolean => this.visible && this.session?.person.id === person.id;
    this.session = new Session(person, old ? old.attendance : new Attendance(this.locator, person, present),
      new Files(this.context, person));
    if (!old) {
      this.select(person.attendanceOnly ? Tab.CLOCK : Tab.OFFICE);
    }
  }

  async signIn(code: string): Promise<void> {
    await Api.call<object>('login', { 'code': code });
    await this.signedIn();
  }

  open(ticket: string): Joining {
    if (this.joining?.ticket !== ticket) {
      this.joining = { ticket: ticket, code: AppModel.newCode() };
    }
    return this.joining as Joining;
  }

  async join(invitation: Joining): Promise<void> {
    try {
      await Api.call<object>('activate', { 'ticket': invitation.ticket, 'code': invitation.code });
    } catch (error) {
      if ((error as ApiError).reason !== 'invitation') {
        throw error as Error;
      }
      // The first answer may have been lost after the server had already accepted this code.
      try {
        await Api.call<object>('login', { 'code': invitation.code });
      } catch (_) {
        throw error as Error;
      }
    }
    await this.signedIn();
    this.joining = null;
  }

  /** The server no longer accepts the session. Reminders stay as they are for the next sign-in. */
  expired(): void {
    if (!this.session) {
      return;
    }
    this.notice = '登录已失效，请重新登录。';
    this.leave();
  }

  async signOut(): Promise<void> {
    try {
      await Api.call<object>('logout');
    } catch (error) {
      // Without an answer the session could stay open on the server, so the person has to know.
      if ((error as ApiError).reason !== 'sign_in') {
        throw error as Error;
      }
    }
    this.clear();
  }

  private clear(): void {
    this.leave();
    this.store.forgetPerson();
    scheduleCheck(false);
    notificationManager.cancelAll();
  }

  /** Signing out must also remove the web page with its customer data from memory. */
  private leave(): void {
    this.session = null;
    this.office.close();
    if (Api.session) {
      Api.use('');
    }
  }

  /** Works without a connection too. Everything about the person leaves this phone except the files they saved. */
  async withdrawConsent(): Promise<void> {
    if (Api.session) {
      try {
        await Api.call<object>('logout');
      } catch (_) {
        // The session ends by itself after 14 days at most.
      }
    }
    this.clear();
    await this.deviceKey.forget();
    this.store.consent = 0;
    await this.store.written();
    this.agreed = false;
    await this.context.terminateSelf();
  }

  select(tab: Tab): void {
    this.tab = tab;
    if (tab === Tab.OFFICE && !this.office.page && !this.office.failed) {
      this.office.show('home');
    }
  }

  openOffice(path: string): void {
    this.tab = Tab.OFFICE;
    this.office.show(path);
  }

  /** Follows a notification. */
  follow(target: string): void {
    if (target && this.session && !this.session.person.attendanceOnly) {
      this.openOffice(target);
    }
  }

  shown(visible: boolean): void {
    this.visible = visible;
    // Read again whenever the person returns, because the shift may have changed elsewhere.
    if (visible && this.tab === Tab.CLOCK) {
      this.session?.attendance.refresh();
    }
  }

  /** Handles the back gesture. False leaves the app. */
  back(): boolean {
    if (this.reading) {
      this.reading = null;
      return true;
    }
    if (this.onBack) {
      this.onBack();
      return true;
    }
    if (!this.session) {
      return false;
    }
    const limited = this.session.person.attendanceOnly === true;
    if (this.tab === Tab.OFFICE) {
      if (this.office.canGoBack) {
        this.office.back();
        return true;
      }
      if (!limited) {
        return false;
      }
      this.tab = Tab.ME;
      return true;
    }
    const first = limited ? Tab.CLOCK : Tab.OFFICE;
    if (this.tab === first) {
      return false;
    }
    this.select(first);
    return true;
  }

  tell(text: string, action: string = '', run: () => void = () => {}): void {
    clearTimeout(this.timer);
    this.message = { text: text, action: action, run: run };
    this.timer = setTimeout(() => {
      this.message = null;
    }, action ? 10_000 : 4_000);
  }

  /** Resolves with whether the person chose the action. */
  ask(title: string, text: string, action: string, refuse: string = '取消'): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      this.ui?.showAlertDialog({
        title: title,
        message: text,
        primaryButton: { value: refuse, action: () => resolve(false) },
        secondaryButton: { value: action, action: () => resolve(true) },
        cancel: () => resolve(false)
      });
    });
  }

  /** Whether the precise position may be read. A position is sensitive data, so it needs its own consent. */
  async askForLocation(): Promise<boolean> {
    if (!this.store.locationConsent) {
      const agreed = await this.ask('同意用位置核对打卡？',
        '位置属于敏感个人信息，需要您单独同意。每次点击打卡时读取一次，和打卡地点比对后只保存地点名称、距离和误差，不保存您的原始坐标。负责人设置打卡地点时，当前位置会保存为该地点的中心。记录保存在' +
          STORAGE + '。\n\n不同意时不能在手机上打卡，其他功能不受影响。',
        '同意', '不同意');
      if (!agreed) {
        return false;
      }
      this.store.locationConsent = true;
    }
    const access = abilityAccessCtrl.createAtManager();
    if (!this.locator.precise) {
      await this.during(LOCATION, access.requestPermissionsFromUser(this.context, POSITION));
    }
    if (!this.locator.precise) {
      this.tell(this.locator.approximateOnly ? '目前只有大致位置，无法核对打卡范围。请开启「精确位置」。' : '没有位置权限，无法打卡。',
        '去设置', () => this.openSettings(access.requestPermissionOnSetting(this.context, POSITION)));
    }
    return this.locator.precise;
  }

  async askForNotices(): Promise<boolean> {
    if (!notificationManager.isNotificationEnabledSync()) {
      await this.during(NOTICES, notificationManager.requestEnableNotification(this.context));
    }
    const allowed = notificationManager.isNotificationEnabledSync();
    if (!allowed) {
      // The settings page for notifications can be opened since HarmonyOS 5.0.1.
      if (deviceInfo.sdkApiVersion >= 13) {
        this.tell('系统里关闭了立圣业务的通知。', '去设置', () => this.openSettings(notificationManager.openNotificationSettings(this.context)));
      } else {
        this.tell('系统里关闭了立圣业务的通知。请在手机设置里打开。');
      }
    }
    return allowed;
  }

  private async during<T>(why: Purpose, question: Promise<T>): Promise<void> {
    this.purpose = why;
    try {
      await question;
    } catch (_) {
      // Refused, or refused before. The caller checks what is allowed now.
    }
    this.purpose = null;
  }

  private async openSettings<T>(page: Promise<T>): Promise<void> {
    try {
      await page;
    } catch (_) {
      this.tell('没有打开设置，请在手机设置的应用列表里找到立圣业务。');
    }
  }

  /** Opens the mail app with a letter to the company. */
  async write(subject: string, text: string): Promise<void> {
    try {
      await this.context.startAbility({
        uri: `mailto:${MAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`
      });
    } catch (_) {
      throw new Advice(`手机里没有邮件应用。请用其他设备发邮件到 ${MAIL}。`);
    }
  }

  /** 160 random bits, in the form the server expects. */
  static newCode(): string {
    return Array.from(Passkey.random(20), (byte: number) => byte.toString(16).padStart(2, '0')).join('');
  }

  static cleanCode(typed: string): string {
    return typed.toLowerCase().replace(/[\s-]/g, '');
  }

  /** Accepts the whole link, also with words around it as chat apps like to add. */
  static ticketIn(text: string): string {
    return /[#&](?:join|setup)=([a-f0-9]{64})(?![a-f0-9])/.exec(text)?.[1] ?? '';
  }
}
