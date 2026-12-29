/** The same colours as the web pages. */
export class Ink {
  static readonly text: string = '#17324F';
  static readonly soft: string = '#52647A';
  static readonly link: string = '#0B4A94';
  static readonly night: string = '#04234C';
  static readonly pale: string = '#BCD3EF';
  static readonly flame: string = '#C2480F';
  static readonly line: string = '#DBE4EE';
  static readonly tint: string = '#F4F7FB';
  static readonly good: string = '#1F6B43';
  static readonly goodTint: string = '#E4F3EA';
  static readonly bad: string = '#A8321A';
  static readonly badTint: string = '#FDEADD';
}

@Builder
function nothing() {
}

/** A white card. */
@ComponentV2
export struct Panel {
  @Param inset: Padding | number = 16;
  @BuilderParam content: () => void = nothing;

  build() {
    Column({ space: 10 }) {
      this.content()
    }
    .width('100%')
    .padding(this.inset)
    .alignItems(HorizontalAlign.Start)
    .backgroundColor(Color.White)
    .borderRadius(8)
    .border({ width: 1, color: Ink.line })
    .clip(true)
  }
}

@ComponentV2
export struct Title {
  @Param text: string = '';
  @Param large: number = 16;

  build() {
    Text(this.text)
      .fontSize(this.large)
      .fontWeight(FontWeight.Medium)
      .fontColor(Ink.text)
  }
}

@ComponentV2
export struct Hint {
  @Param text: string = '';

  build() {
    Text(this.text)
      .fontSize(14)
      .lineHeight(20)
      .fontColor(Ink.soft)
  }
}

@ComponentV2
export struct Notice {
  @Param text: string = '';
  @Param good: boolean = false;

  build() {
    Text(this.text)
      .width('100%')
      .padding(12)
      .fontSize(14)
      .lineHeight(20)
      .fontColor(this.good ? Ink.good : Ink.bad)
      .backgroundColor(this.good ? Ink.goodTint : Ink.badTint)
      .borderRadius(6)
  }
}

@ComponentV2
export struct BigButton {
  @Param text: string = '';
  @Param ready: boolean = true;
  @Param icon: Resource | null = null;
  @Event press: () => void = () => {};

  build() {
    Button({ type: ButtonType.Normal }) {
      Row({ space: 6 }) {
        if (this.icon) {
          Image(this.icon)
            .width(22)
            .height(22)
        }
        Text(this.text)
          .fontSize(16)
          .fontWeight(FontWeight.Medium)
          .fontColor(Color.White)
      }
    }
    .width('100%')
    .constraintSize({ minHeight: 52 })
    .borderRadius(6)
    .backgroundColor(Ink.link)
    .enabled(this.ready)
    .onClick(() => this.press())
  }
}

@ComponentV2
export struct QuietButton {
  @Param text: string = '';
  @Param ready: boolean = true;
  @Event press: () => void = () => {};

  build() {
    Button({ type: ButtonType.Normal }) {
      Text(this.text)
        .fontSize(14)
        .fontWeight(FontWeight.Medium)
        .fontColor(Ink.link)
    }
    .width('100%')
    .constraintSize({ minHeight: 48 })
    .borderRadius(6)
    .border({ width: 1, color: '#8496AA' })
    .backgroundColor(Color.Transparent)
    .enabled(this.ready)
    .onClick(() => this.press())
  }
}

/** Words that can be pressed. */
@ComponentV2
export struct Link {
  @Param text: string = '';
  @Param ready: boolean = true;
  @Event press: () => void = () => {};

  build() {
    Button({ type: ButtonType.Normal }) {
      Text(this.text)
        .fontSize(14)
        .fontWeight(FontWeight.Medium)
        .fontColor(Ink.link)
    }
    .height(48)
    .padding({ left: 12, right: 12 })
    .backgroundColor(Color.Transparent)
    .enabled(this.ready)
    .onClick(() => this.press())
  }
}

@ComponentV2
export struct IconButton {
  @Require @Param icon: Resource;
  @Param words: string = '';
  @Event press: () => void = () => {};

  build() {
    Button({ type: ButtonType.Normal }) {
      Image(this.icon)
        .width(22)
        .height(22)
    }
    .width(48)
    .height(48)
    .backgroundColor(Color.Transparent)
    .accessibilityText(this.words)
    .onClick(() => this.press())
  }
}
