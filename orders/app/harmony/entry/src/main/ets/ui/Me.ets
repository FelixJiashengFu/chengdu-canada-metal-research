import { bundleManager } from '@kit.AbilityKit';
import { AppModel, PRIVACY, TERMS } from '../AppModel';
import { BUNDLE, FILING } from '../Config';
import { Advice, explain } from '../data/Api';
import { Support } from '../data/DeviceKey';
import { Person } from '../data/Store';
import { scheduleCheck } from '../work/WorkCheck';
import { Card, Hint, Ink, QuietButton, Title } from './Theme';

@ComponentV2
export struct MePage {
  private model: AppModel = AppModel.current;
  private support: Support = AppModel.current.deviceKey.support;
  private version: string = bundleManager.getBundleInfoForSelfSync(bundleManager.BundleFlag.GET_BUNDLE_INFO_DEFAULT).versionName;
  @Local busy: boolean = false;
  @Local fingerprint: boolean = this.mine();
  @Local notices: boolean = AppModel.current.store.workNotices;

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

  private async signOut(): Promise<void> {
    if (await this.model.ask('退出登录？', '提醒会一并关闭。保存在本机的文件仍在，下次用同一账号登录后可以看到。', '退出')) {
      this.attempt(() => this.model.signOut());
    }
  }

  private async withdraw(): Promise<void> {
    if (await this.model.ask('撤回隐私同意？', '会先退出登录，然后关闭应用。以后再打开时需要重新同意。', '撤回并退出')) {
      this.attempt(async () => {
        await this.model.signOut();
        await this.model.withdrawConsent();
        await this.model.context.terminateSelf();
      });
    }
  }

  private closeAccount(): void {
    this.model.ask('注销账号',
      '账号由公司开通。请联系负责人在「设置 → 账号与登录」里停用您的账号，停用后立即不能登录。考勤和业务记录按隐私政策保留。也可以发邮件到 info@cdlishengmetal.com，我们在 15 个工作日内处理。',
      '知道了');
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
        Group({ title: '关于' }) {
          LinkRow({ title: '检查更新', under: `当前版本 ${this.version}，由应用市场更新`, press: () => this.openStore() })
          LinkRow({ title: '隐私政策', under: '含个人信息清单和权限用途', press: () => { this.model.reading = PRIVACY; } })
          LinkRow({ title: '用户协议', press: () => { this.model.reading = TERMS; } })
          if (FILING) {
            LinkRow({ title: 'APP 备案号', under: FILING, press: () => { this.model.office.allows('https://beian.miit.gov.cn/', true); } })
          }
          LinkRow({ title: '撤回隐私同意', under: '停止使用并退出应用', press: () => { this.withdraw(); } })
          LinkRow({ title: '注销账号', under: '由公司负责人办理', press: () => this.closeAccount() })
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
