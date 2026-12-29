import { AppModel, Joining, PRIVACY, TERMS } from '../AppModel';
import { explain } from '../data/Api';
import { BigButton, Card, Hint, Ink, Link, Notice, QuietButton, Title } from './Theme';

@ComponentV2
struct Brand {
  @Param title: string = '';
  @Param under: string = '';

  build() {
    Row({ space: 14 }) {
      Image($r('app.media.logo'))
        .width(52)
        .height(52)
      Column() {
        Text(this.title)
          .fontSize(22)
          .fontWeight(FontWeight.Bold)
          .fontColor(Color.White)
        Text(this.under)
          .fontSize(14)
          .fontColor(Ink.pale)
      }
      .alignItems(HorizontalAlign.Start)
    }
    .width('100%')
    .padding(20)
    .backgroundColor(Ink.night)
    .borderRadius(8)
  }
}

@ComponentV2
struct LegalLinks {
  private model: AppModel = AppModel.current;

  build() {
    Row() {
      Link({ text: '隐私政策', press: () => { this.model.reading = PRIVACY; } })
      Link({ text: '用户协议', press: () => { this.model.reading = TERMS; } })
    }
  }
}

/** Shown before anything else. Until the person agrees, the app sends nothing and asks for no permission. */
@ComponentV2
export struct ConsentPage {
  private model: AppModel = AppModel.current;

  build() {
    Scroll() {
      Column({ space: 14 }) {
        Brand({ title: '立圣业务', under: '成都立圣金属结构有限公司' })
        Card() {
          Title({ text: '个人信息保护提示', large: 22 })
          Text('本应用供立圣金属员工处理询价、业务单、报价和考勤。使用前请阅读并同意隐私政策和用户协议。')
            .fontSize(16)
            .lineHeight(24)
            .fontColor(Ink.text)
          Hint({ text: '· 登录时核对您的账号，姓名由负责人开通时填写。' })
          Hint({ text: '· 点击打卡时读取一次位置，只保存地点、距离和误差，不保存原始坐标。' })
          Hint({ text: '· 指纹只由手机验证，不会上传。' })
          Hint({ text: '· 不含广告，也没有接入第三方统计或推送。' })
          LegalLinks()
          BigButton({ text: '同意并继续', press: () => this.model.agree() })
          QuietButton({ text: '不同意，退出', press: () => { this.model.context.terminateSelf(); } })
        }
      }
      .padding(20)
    }
    .width('100%')
    .height('100%')
    .align(Alignment.Top)
  }
}

@ComponentV2
export struct SignInPage {
  private model: AppModel = AppModel.current;
  @Local busy: boolean = false;
  @Local problem: string = AppModel.current.notice;
  @Local typed: string = '';
  @Local shown: boolean = false;
  @Local joining: Joining | null = null;
  @Local keyOwner: string = AppModel.current.store.deviceKey?.name ?? '';

  private async attempt(work: () => Promise<void>): Promise<void> {
    if (this.busy) {
      return;
    }
    this.busy = true;
    this.problem = '';
    try {
      await work();
    } catch (error) {
      this.problem = explain(error as Error);
    }
    this.busy = false;
    this.keyOwner = this.model.store.deviceKey?.name ?? '';
  }

  private submit(): void {
    // An invitation pasted into the wrong field is still an invitation.
    const ticket = AppModel.ticketIn(this.typed);
    if (ticket) {
      this.joining = this.model.open(ticket);
      this.typed = '';
      this.problem = '';
      return;
    }
    const code = AppModel.cleanCode(this.typed);
    if (!/^[a-f0-9]{40}$/.test(code)) {
      this.problem = '登录码应为 40 位数字和字母，请检查是否复制完整。首次使用请粘贴负责人发来的开通链接。';
      return;
    }
    this.attempt(() => this.model.signIn(code));
  }

  private useFingerprint(): void {
    this.attempt(async () => {
      if (await this.model.deviceKey.signIn()) {
        await this.model.signedIn();
      }
    });
  }

  build() {
    Scroll() {
      if (this.joining) {
        JoinPage({
          code: this.joining.code,
          problem: this.problem,
          busy: this.busy,
          leave: () => {
            if (!this.busy) {
              this.joining = null;
              this.problem = '';
            }
          },
          start: () => {
            this.attempt(() => this.model.join(this.joining as Joining));
          }
        })
      } else {
        Column({ space: 14 }) {
          Brand({ title: '立圣业务', under: '员工登录' })
          if (this.problem) {
            Notice({ text: this.problem })
          }
          if (this.keyOwner) {
            Card() {
              BigButton({ text: '指纹登录', ready: !this.busy, icon: $r('app.media.ic_key'), press: () => this.useFingerprint() })
              Hint({ text: `上次在这台手机开启指纹登录的是${this.keyOwner}。` })
            }
          }
          Card() {
            Title({ text: '登录码或开通链接' })
            Row() {
              TextInput({ text: this.typed, placeholder: '粘贴到这里' })
                .layoutWeight(1)
                .height(52)
                .maxLength(400)
                .type(this.shown ? InputType.Normal : InputType.Password)
                .showPasswordIcon(false)
                .enterKeyType(EnterKeyType.Go)
                .enabled(!this.busy)
                .onChange((text: string) => {
                  this.typed = text;
                })
                .onSubmit(() => this.submit())
              Link({ text: this.shown ? '隐藏' : '显示', press: () => { this.shown = !this.shown; } })
            }
            BigButton({ text: this.busy ? '请稍候…' : '登录', ready: !this.busy && this.typed.trim() !== '', press: () => this.submit() })
            Hint({ text: '首次使用时，粘贴负责人单独发给您的开通链接。以后用自己保存的登录码，或开启指纹登录。' })
          }
          Row() {
            LegalLinks()
            Link({ text: '撤回同意', ready: !this.busy, press: () => { this.attempt(() => this.model.withdrawConsent()); } })
          }
        }
        .padding(20)
      }
    }
    .width('100%')
    .height('100%')
    .align(Alignment.Top)
  }
}

@ComponentV2
struct JoinPage {
  @Param code: string = '';
  @Param problem: string = '';
  @Param busy: boolean = false;
  @Event leave: () => void = () => {};
  @Event start: () => void = () => {};
  @Local shown: boolean = false;
  @Local saved: boolean = false;
  private model: AppModel = AppModel.current;

  /** Groups of five are easier to compare and to type. */
  private readable(): string {
    return this.code.replace(/.{5}(?=.)/g, '$&-');
  }

  aboutToAppear(): void {
    this.model.onBack = () => this.leave();
  }

  aboutToDisappear(): void {
    this.model.onBack = null;
  }

  private async copy(): Promise<void> {
    if (await this.model.office.copy(this.readable())) {
      this.model.tell('登录码已复制。');
    }
  }

  build() {
    Column({ space: 14 }) {
      Brand({ title: '首次使用', under: '开通立圣业务' })
      if (this.problem) {
        Notice({ text: this.problem })
      }
      Card() {
        Title({ text: '先保存您的登录码' })
        Hint({ text: '换手机或退出后要用它登录。请存进密码管理器，不要发到聊天或群里。' })
        Text(this.shown ? this.readable() : '•'.repeat(24))
          .fontSize(16)
          .fontFamily('monospace')
          .fontColor(Ink.text)
        Row() {
          Link({ text: this.shown ? '隐藏登录码' : '显示登录码', press: () => { this.shown = !this.shown; } })
          Link({ text: '复制登录码', press: () => { this.copy(); } })
        }
        Row({ space: 8 }) {
          Checkbox()
            .select(this.saved)
            .hitTestBehavior(HitTestMode.None)
          Text('我已把登录码保存在安全的地方')
            .fontSize(16)
            .fontColor(Ink.text)
            .layoutWeight(1)
        }
        .width('100%')
        .constraintSize({ minHeight: 48 })
        .accessibilityGroup(true)
        .accessibilityText(`我已把登录码保存在安全的地方，${this.saved ? '已勾选' : '未勾选'}`)
        .onClick(() => {
          this.saved = !this.saved;
        })
        BigButton({ text: this.busy ? '请稍候…' : '保存好了，进入', ready: this.saved && !this.busy, press: () => this.start() })
        QuietButton({ text: '返回', ready: !this.busy, press: () => this.leave() })
      }
    }
    .padding(20)
  }
}
