import { AppModel, Tab } from '../AppModel';
import { SERVER } from '../Config';
import { Office, WebPage } from '../Office';
import { rawText } from '../data/RawText';
import { BigButton, Hint, IconButton, Ink, Panel, Title } from './Theme';

interface Section {
  path: string;
  name: string;
}

const SECTIONS: Section[] = [
  { path: 'home', name: '工作台' }, { path: 'orders', name: '询价' }, { path: 'deals', name: '业务单' },
  { path: 'customers', name: '客户' }, { path: 'report', name: '统计' }, { path: 'settings', name: '设置' }
];

@ComponentV2
export struct OfficePage {
  private model: AppModel = AppModel.current;
  private office: Office = AppModel.current.office;

  build() {
    Column() {
      if (this.model.session?.person.attendanceOnly) {
        Row() {
          IconButton({ icon: $r('app.media.ic_back'), words: '返回', press: () => this.model.select(Tab.ME) })
          Title({ text: '账号与设备' })
        }
        .width('100%')
        .height(52)
        .backgroundColor(Color.White)
      } else {
        Scroll() {
          Row() {
            ForEach(SECTIONS, (section: Section) => {
              Column() {
                Text(section.name)
                  .fontSize(14)
                  .fontWeight(FontWeight.Medium)
                  .fontColor(this.office.section === section.path ? Ink.link : Ink.soft)
                  .layoutWeight(1)
                Row()
                  .width(28)
                  .height(3)
                  .borderRadius({ topLeft: 3, topRight: 3 })
                  .backgroundColor(this.office.section === section.path ? Ink.link : Color.Transparent)
              }
              .constraintSize({ minWidth: 64 })
              .height(48)
              .padding({ left: 12, right: 12 })
              .accessibilityGroup(true)
              .accessibilityText(this.office.section === section.path ? section.name + '，已选中' : section.name)
              .onClick(() => this.office.show(section.path))
            }, (section: Section) => section.path)
          }
          .padding({ left: 4, right: 4 })
        }
        .scrollable(ScrollDirection.Horizontal)
        .scrollBar(BarState.Off)
        .align(Alignment.Start)
        .width('100%')
        .height(48)
        .backgroundColor(Color.White)
      }

      Stack() {
        // A new page object replaces the web view, the same object keeps it.
        ForEach(this.office.page ? [this.office.page] : [], (page: WebPage) => {
          BusinessWeb({ page: page })
        }, (page: WebPage) => String(page.id))
        if (this.office.failed) {
          Column() {
            Panel() {
              Title({ text: '暂时无法连接' })
              Hint({ text: '请检查网络后重试。业务操作不会自动补交，上次提交没有收到回执时请先核对记录。' })
              BigButton({ text: '重新连接', press: () => this.office.show('home') })
            }
          }
          .width('100%')
          .height('100%')
          .padding(24)
          .justifyContent(FlexAlign.Center)
          .backgroundColor(Ink.tint)
        } else if (!this.office.ready) {
          Column() {
            LoadingProgress()
              .width(48)
              .height(48)
              .color(Ink.link)
          }
          .width('100%')
          .height('100%')
          .justifyContent(FlexAlign.Center)
          .backgroundColor(Ink.tint)
        }
      }
      .layoutWeight(1)
      .width('100%')
    }
    .width('100%')
    .height('100%')
  }
}

/** Only the company's own pages are ever loaded here. */
@ComponentV2
struct BusinessWeb {
  @Require @Param page: WebPage;
  private model: AppModel = AppModel.current;
  private office: Office = AppModel.current.office;
  private script: string = rawText(AppModel.current.context, 'bridge.js');

  build() {
    Web({ src: this.page.address, controller: this.page.controller })
      .width('100%')
      .height('100%')
      .javaScriptAccess(true)
      .domStorageAccess(true)
      .fileAccess(false)
      .mixedMode(MixedMode.None)
      .geolocationAccess(true)
      .javaScriptOnDocumentStart([{ script: this.script, scriptRules: [SERVER] }])
      .accessibilityText('业务页面')
      .onControllerAttached(() => this.office.attached(this.page))
      .onLoadIntercept((event) => !this.office.allows(event.data.getRequestUrl(), event.data.isMainFrame()))
      .onRefreshAccessedHistory(() => {
        this.office.canGoBack = this.page.controller.accessBackward();
      })
      .onErrorReceive((event) => {
        if (event.request.isMainFrame()) {
          this.office.failed = true;
        }
      })
      .onHttpErrorReceive((event) => {
        if (event.request.isMainFrame()) {
          this.office.failed = true;
        }
      })
      .onSslErrorEventReceive((event) => {
        event.handler.handleCancel();
        this.office.failed = true;
      })
      .onRenderExited(() => this.office.crashed())
      .onConfirm((event) => {
        this.model.ask('', event.message, '确定').then((agreed: boolean) => {
          if (agreed) {
            event.result.handleConfirm();
          } else {
            event.result.handleCancel();
          }
        });
        return true;
      })
      .onGeolocationShow((event) => {
        this.model.askForLocation().then((allowed: boolean) => {
          event.geolocation.invoke(event.origin, allowed, false);
        });
      })
  }
}
