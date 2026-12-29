import { bundleManager } from '@kit.AbilityKit';
import { deviceInfo } from '@kit.BasicServicesKit';
import { AppModel, COLLECTED, PRIVACY, SHARED, TERMS } from '../AppModel';
import { BUNDLE, FILING, MAIL } from '../Config';
import { Advice, explain } from '../data/Api';
import { Support } from '../data/DeviceKey';
import { Person } from '../data/Store';
import { scheduleCheck } from '../work/WorkCheck';
import { Card, Hint, Ink, QuietButton, Title } from './Theme';

@ComponentV2
export struct MePage {
  @Local model: AppModel = AppModel.current;
  @Local support: Support = AppModel.current.deviceKey.support;
  private version: string = bundleManager.getBundleInfoForSelfSync(bundleManager.BundleFlag.GET_BUNDLE_INFO_DEFAULT).versionName;
  @Local busy: boolean = false;
  @Local fingerprint: boolean = this.mine();
  @Local notices: boolean = AppModel.current.store.workNotices;

  /** The person may come back from the system settings with a new fingerprint. */
  @Monitor('model.visible')
  returned(): void {
    this.support = this.model.deviceKey.support;
  }

  private person(): Person | undefined {
    return this.model.session?.person;
  }

  /** The key on this phone may belong to a colleague who used it before. */
  private mine(): boolean {
    const key = AppModel.current.store.deviceKey;
    return key !== null && key.person === AppModel.current.session?.person.id;
  }

  private async attempt(work: () => Promise<void>): Promise<void> {
    if (this.busy) {
      return;
    }
    this.busy = true;
    try {
      await work();
    } catch (error) {
      this.model.tell(explain(error as Error));
    }
    this.busy = false;
    this.fingerprint = this.mine();
  }

  private switchFingerprint(): void {
    this.attempt(async () => {
      if (this.fingerprint) {
        await this.model.deviceKey.remove();
        return;
      }
      const person = this.person();
      if (person && await this.model.deviceKey.enable(person)) {
        this.model.tell('指纹登录已开启。');
      }
    });
  }

  private switchNotices(): void {
    this.attempt(async () => {
      const on = !this.notices;
      if (!on || await this.model.askForNotices()) {
        scheduleCheck(on);
        this.model.store.workNotices = on;
        this.notices = on;
      }
    });
  }

  private fingerprintText(): string {
    if (this.support === Support.NONE) {
      return '这台手机不支持，或指纹的安全级别不够。';
    }
    if (this.support === Support.NOT_ENROLLED) {
      return '请先在手机系统设置里录入指纹。';
    }
    return this.fingerprint ? '退出后可用指纹重新登录。手机新增指纹时会自动失效。' : '开启后不用再输登录码。指纹只在手机内验证。';
  }

  private openStore(): void {
    this.attempt(async () => {
      try {
        await this.model.context.startAbility({ uri: 'store://appgallery.huawei.com/app/detail?id=' + BUNDLE });
      } catch (_) {
        throw new Advice('没有打开应用市场，请联系负责人获取新版本。');
      }
    });
  }

  /** HarmonyOS has no documented way to open an app's own settings page. */
  private showPermissions(): void {
    this.model.ask('权限管理', '请打开手机的「设置 → 应用和元服务 → 立圣业务」，在那里可以查看或关闭位置和通知权限。', '知道了');
  }

  private async signOut(): Promise<void> {
    if (await this.model.ask('退出登录？', '提醒会一并关闭。保存在本机的文件仍在，下次用同一账号登录后可以看到。', '退出')) {
      this.attempt(() => this.model.signOut());
    }
  }

  private async withdraw(): Promise<void> {
    if (await this.model.ask('撤回隐私同意？',
      '会退出登录、关闭提醒和指纹登录，然后关闭应用。以后再打开时需要重新同意。保存在“文件”里的内容不会删除，卸载应用时一并清除。', '撤回并退出')) {
      this.attempt(() => this.model.withdrawConsent());
    }
  }

  private async closeAccount(): Promise<void> {
    if (await this.model.ask('申请注销账号？',
      '会打开邮件，请直接发送。公司核实是您本人后，在 15 个工作日内注销账号，删除登录信息和设备，并隐去业务记录里的姓名。考勤记录按隐私政策的期限保存，到期删除。注销后不能恢复。',
      '写邮件申请')) {
      this.attempt(() => this.model.write('申请注销立圣业务账号',
        `申请人：${this.person()?.name}\n账号编号：${this.person()?.id}\n\n请注销我的账号，并删除相关个人信息。`));
    }
  }

  private feedback(): void {
    this.attempt(() => this.model.write('立圣业务使用反馈',
      `\n\n版本 ${this.version}，${deviceInfo.osFullName}，${deviceInfo.brand} ${deviceInfo.productModel}`));
  }

  build() {
    Scroll() {
      Column({ space: 12 }) {
        Card() {
          Title({ text: this.person()?.name ?? '', large: 24 })
          Hint({ text: this.person()?.role === 'owner' ? '负责人' : this.person()?.attendanceOnly ? '打卡员工' : '业务同事' })
        }
        Group({ title: '登录' }) {
          Choice({
            title: '指纹登录',
            under: this.fingerprintText(),
            on: this.fingerprint,
            ready: !this.busy && (this.support === Support.READY || this.fingerprint),
            press: () => this.switchFingerprint()
          })
          LinkRow({ title: '账号与设备', under: '更换登录码，查看已绑定的设备', press: () => this.model.openOffice('settings/access') })
        }
        if (!this.person()?.attendanceOnly) {
          Group({ title: '提醒' }) {
            Choice({
              title: '询价与跟进',
              under: '系统最快每 2 小时检查一次，不常打开应用时间隔更长，也可能停止，请以「业务」页面为准。通知只含数量。',
              on: this.notices,
              press: () => this.switchNotices()
            })
          }
        }
        Group({ title: '隐私' }) {
          LinkRow({ title: '隐私政策', press: () => { this.model.reading = PRIVACY; } })
          LinkRow({ title: '用户协议', press: () => { this.model.reading = TERMS; } })
          LinkRow({ title: '已收集个人信息清单', press: () => { this.model.reading = COLLECTED; } })
          LinkRow({ title: '第三方共享清单', press: () => { this.model.reading = SHARED; } })
          LinkRow({ title: '权限管理', under: '查看或关闭位置和通知权限', press: () => this.showPermissions() })
          LinkRow({ title: '撤回隐私同意', under: '停止使用并退出应用', press: () => { this.withdraw(); } })
          LinkRow({ title: '注销账号', under: '删除账号和个人信息', press: () => { this.closeAccount(); } })
        }
        Group({ title: '关于' }) {
          LinkRow({ title: '检查更新', under: `当前版本 ${this.version}，由应用市场更新`, press: () => this.openStore() })
          LinkRow({ title: '意见反馈', under: MAIL, press: () => this.feedback() })
          if (FILING) {
            LinkRow({ title: 'APP 备案号', under: FILING, press: () => { this.model.office.leaveFor('https://beian.miit.gov.cn/'); } })
          }
        }
        QuietButton({ text: '退出登录', ready: !this.busy, press: () => { this.signOut(); } })
      }
      .padding(16)
    }
    .width('100%')
    .height('100%')
    .align(Alignment.Top)
    .scrollBar(BarState.Off)
  }
}

@Builder
function nothing() {
}

@ComponentV2
struct Group {
  @Param title: string = '';
  @BuilderParam content: () => void = nothing;

  build() {
    Card({ inset: { left: 16, right: 16, top: 12, bottom: 4 } }) {
      Text(this.title)
        .fontSize(14)
        .fontWeight(FontWeight.Medium)
        .fontColor(Ink.link)
      Column() {
        this.content()
      }
      .width('100%')
    }
  }
}

@ComponentV2
struct LinkRow {
  @Param title: string = '';
  @Param under: string = '';
  @Event press: () => void = () => {};

  build() {
    Row({ space: 12 }) {
      Column() {
        Text(this.title)
          .fontSize(16)
          .fontColor(Ink.text)
        if (this.under) {
          Hint({ text: this.under })
        }
      }
      .alignItems(HorizontalAlign.Start)
      .layoutWeight(1)
      Image($r('app.media.ic_next'))
        .width(22)
        .height(22)
    }
    .width('100%')
    .constraintSize({ minHeight: 52 })
    .padding({ top: 8, bottom: 8 })
    .border({ width: { bottom: 1 }, color: Ink.line })
    .onClick(() => this.press())
  }
}

@ComponentV2
struct Choice {
  @Param title: string = '';
  @Param under: string = '';
  @Param on: boolean = false;
  @Param ready: boolean = true;
  @Event press: () => void = () => {};

  build() {
    Row({ space: 12 }) {
      Column() {
        Text(this.title)
          .fontSize(16)
          .fontColor(Ink.text)
        Hint({ text: this.under })
      }
      .alignItems(HorizontalAlign.Start)
      .layoutWeight(1)
      // The row reacts to the tap, so that the switch moves only when the change has been made.
      Toggle({ type: ToggleType.Switch, isOn: this.on })
        .selectedColor(Ink.link)
        .hitTestBehavior(HitTestMode.None)
    }
    .width('100%')
    .constraintSize({ minHeight: 52 })
    .padding({ top: 8, bottom: 8 })
    .border({ width: { bottom: 1 }, color: Ink.line })
    .opacity(this.ready ? 1 : 0.5)
    .enabled(this.ready)
    .accessibilityGroup(true)
    .accessibilityText(`${this.title}，${this.on ? '已开启' : '已关闭'}，${this.under}`)
    .onClick(() => this.press())
  }
}
