import { ThemeControl } from '@kit.ArkUI';
import { AppModel, Tab } from '../AppModel';
import { ClockPage } from './Clock';
import { DocumentPage } from './Documents';
import { FilesPage } from './FilesPage';
import { MePage } from './Me';
import { OfficePage } from './OfficePage';
import { ConsentPage, SignInPage } from './SignIn';
import { Card, Hint, Ink, Title } from './Theme';

ThemeControl.setDefaultTheme({ colors: { brand: Ink.link, fontPrimary: Ink.text } });

@Entry
@ComponentV2
struct Root {
  private model: AppModel = AppModel.current;

  aboutToAppear(): void {
    this.model.ui = this.getUIContext();
  }

  onBackPress(): boolean {
    return this.model.back();
  }

  build() {
    Stack({ alignContent: Alignment.Bottom }) {
      if (!this.model.agreed) {
        ConsentPage()
      } else if (!this.model.session) {
        SignInPage()
      } else {
        Shell()
      }
      if (this.model.reading) {
        DocumentPage({ document: this.model.reading })
      }
      if (this.model.purpose) {
        Column() {
          Card() {
            Title({ text: this.model.purpose?.title ?? '' })
            Hint({ text: this.model.purpose?.text ?? '' })
          }
        }
        .height('100%')
        .padding(12)
        .hitTestBehavior(HitTestMode.Transparent)
      }
      if (this.model.message) {
        Row({ space: 8 }) {
          Text(this.model.message?.text)
            .fontSize(14)
            .lineHeight(20)
            .fontColor(Color.White)
            .layoutWeight(1)
          if (this.model.message?.action) {
            Button({ type: ButtonType.Normal }) {
              Text(this.model.message?.action)
                .fontSize(14)
                .fontWeight(FontWeight.Medium)
                .fontColor('#9CC7F5')
            }
            .height(48)
            .padding({ left: 12, right: 12 })
            .backgroundColor(Color.Transparent)
            .onClick(() => {
              const message = this.model.message;
              this.model.message = null;
              message?.run();
            })
          }
        }
        .constraintSize({ minHeight: 48 })
        .padding({ left: 16, right: 8, top: 6, bottom: 6 })
        .margin({ left: 16, right: 16, bottom: this.model.session ? 76 : 16 })
        .backgroundColor('#14283F')
        .borderRadius(6)
      }
    }
    .width('100%')
    .height('100%')
    .backgroundColor(Ink.tint)
    .expandSafeArea([SafeAreaType.SYSTEM], [SafeAreaEdge.TOP, SafeAreaEdge.BOTTOM])
  }
}

interface Place {
  tab: Tab;
  name: string;
  icon: Resource;
  chosen: Resource;
}

const PLACES: Place[] = [
  { tab: Tab.OFFICE, name: '业务', icon: $r('app.media.ic_work'), chosen: $r('app.media.ic_work_on') },
  { tab: Tab.CLOCK, name: '打卡', icon: $r('app.media.ic_clock'), chosen: $r('app.media.ic_clock_on') },
  { tab: Tab.FILES, name: '文件', icon: $r('app.media.ic_files'), chosen: $r('app.media.ic_files_on') },
  { tab: Tab.ME, name: '我的', icon: $r('app.media.ic_person'), chosen: $r('app.media.ic_person_on') }
];

@ComponentV2
struct Shell {
  private model: AppModel = AppModel.current;

  private places(): Place[] {
    const limited = this.model.session?.person.attendanceOnly;
    return PLACES.filter((place: Place) => !limited || place.tab === Tab.CLOCK || place.tab === Tab.ME);
  }

  build() {
    Column() {
      Stack({ alignContent: Alignment.Top }) {
        // The web page stays alive behind the other tabs, so that a half-written quotation is not lost.
        if (this.model.office.page || this.model.tab === Tab.OFFICE) {
          OfficePage()
            .visibility(this.model.tab === Tab.OFFICE ? Visibility.Visible : Visibility.None)
        }
        if (this.model.tab === Tab.CLOCK) {
          ClockPage()
        } else if (this.model.tab === Tab.FILES) {
          FilesPage()
        } else if (this.model.tab === Tab.ME) {
          MePage()
        }
      }
      .layoutWeight(1)
      .width('100%')

      // Only a part without a fixed height can reach under the gesture bar.
      Column() {
        Row() {
          ForEach(this.places(), (place: Place) => {
            Column({ space: 4 }) {
              Image(this.model.tab === place.tab ? place.chosen : place.icon)
                .width(22)
                .height(22)
              Text(place.name)
                .fontSize(12)
                .fontWeight(FontWeight.Medium)
                .fontColor(this.model.tab === place.tab ? Ink.link : Ink.soft)
            }
            .layoutWeight(1)
            .height('100%')
            .justifyContent(FlexAlign.Center)
            .accessibilityGroup(true)
            .accessibilityText(this.model.tab === place.tab ? place.name + '，已选中' : place.name)
            .onClick(() => this.model.select(place.tab))
          }, (place: Place) => place.name)
        }
        .width('100%')
        .height(64)
      }
      .width('100%')
      .backgroundColor(Color.White)
      .border({ width: { top: 1 }, color: Ink.line })
      .expandSafeArea([SafeAreaType.SYSTEM], [SafeAreaEdge.BOTTOM])
    }
    .width('100%')
    .height('100%')
  }
}
