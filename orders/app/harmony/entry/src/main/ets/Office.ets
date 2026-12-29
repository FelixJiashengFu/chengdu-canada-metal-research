import { call } from '@kit.TelephonyKit';
import { webview } from '@kit.ArkWeb';
import { deviceInfo, pasteboard, print } from '@kit.BasicServicesKit';
import { AppModel, Tab } from './AppModel';
import { SERVER } from './Config';
import { Api, COOKIE } from './data/Api';

const PAGES = SERVER + '/admin/';

/** One web view with the address it starts on. A new object makes a new web view. */
export class WebPage {
  private static count: number = 0;
  id: number = ++WebPage.count;
  address: string;
  controller: webview.WebviewController = new webview.WebviewController();

  constructor(path: string) {
    this.address = `${PAGES}#/${path}`;
  }
}

interface Received {
  type: string;
  name?: string;
  data?: string;
  text?: string;
  title?: string;
  back?: boolean;
}

/** The object that the web pages know as LishengBridge. */
export class Bridge {
  private receive: (message: Received) => void;

  constructor(receive: (message: Received) => void) {
    this.receive = receive;
  }

  postMessage(text: string): void {
    this.receive(JSON.parse(text) as Received);
  }
}

/** Tells the web page when printing is over, because it keeps its print layout until then. */
class Printout implements print.PrintDocumentAdapter {
  private document: print.PrintDocumentAdapter;
  private finished: () => void;

  constructor(document: print.PrintDocumentAdapter, finished: () => void) {
    this.document = document;
    this.finished = finished;
  }

  onStartLayoutWrite(jobId: string, oldAttrs: print.PrintAttributes, newAttrs: print.PrintAttributes, fd: number,
    writeResultCallback: (jobId: string, writeResult: print.PrintFileCreationState) => void): void {
    this.document.onStartLayoutWrite(jobId, oldAttrs, newAttrs, fd, writeResultCallback);
  }

  onJobStateChanged(jobId: string, state: print.PrintDocumentAdapterState): void {
    this.document.onJobStateChanged(jobId, state);
    if (state !== print.PrintDocumentAdapterState.PRINT_TASK_BLOCK) {
      this.finished();
    }
  }
}

/** The web pages for enquiries, jobs, quotations and customers, connected to the phone by bridge.js. */
@ObservedV2
export class Office {
  @Trace page: WebPage | null = null;
  /** The page the web part is on, as named in its own menu. */
  @Trace section: string = '';
  @Trace ready: boolean = false;
  @Trace failed: boolean = false;
  @Trace canGoBack: boolean = false;
  private model: AppModel;

  constructor(model: AppModel) {
    this.model = model;
  }

  show(path: string): void {
    if (this.page && this.ready && !this.failed) {
      this.page.controller.runJavaScript(`LishengApp.go(${JSON.stringify(path)})`);
    } else {
      this.close();
      this.page = new WebPage(path);
    }
  }

  back(): void {
    this.page?.controller.runJavaScript('LishengApp.back()');
  }

  /** Drops the page and everything shown on it. */
  close(): void {
    this.page = null;
    this.ready = false;
    this.failed = false;
    this.canGoBack = false;
    this.section = '';
  }

  /** The page ran out of memory. The app itself goes on. */
  crashed(): void {
    this.close();
    this.failed = true;
  }

  /** Called when the web view exists and has loaded nothing yet. */
  attached(page: WebPage): void {
    // The web view is a private one, so the cookie stays in memory and goes when the page is closed.
    const cookie = `${COOKIE}=${Api.session}; Path=/; Secure; SameSite=Lax`;
    webview.WebCookieManager.clearAllCookiesSync(true);
    // Hiding the cookie from page scripts needs a call that HarmonyOS has since 5.0.2.
    if (deviceInfo.sdkApiVersion >= 14) {
      webview.WebCookieManager.configCookieSync(SERVER, cookie + '; HttpOnly', true, true);
    } else {
      webview.WebCookieManager.configCookieSync(SERVER, cookie, true);
    }
    const allowed = `{"javascriptProxyPermission":{"urlPermissionList":[{"scheme":"https","host":"${SERVER.slice('https://'.length)}","port":"","path":""}]}}`;
    page.controller.registerJavaScriptProxy(new Bridge((message) => this.receive(message)), 'LishengBridge', ['postMessage'], [], allowed);
  }

  private receive(message: Received): void {
    switch (message.type) {
      case 'section':
        this.section = message.name ?? '';
        this.canGoBack = message.back === true;
        this.ready = true;
        break;
      case 'signin':
        this.model.expired();
        break;
      case 'offline':
        this.failed = true;
        break;
      case 'file':
        this.save(message.name ?? '', message.data ?? '');
        break;
      case 'copy':
        this.copy(message.text ?? '');
        break;
      case 'print':
        this.print(message.title ?? '');
        break;
    }
  }

  private async save(name: string, data: string): Promise<void> {
    try {
      const saved = await this.model.session?.files.save(name, data);
      if (saved) {
        this.model.tell(`已保存到「文件」：${saved}`, '查看', () => this.model.select(Tab.FILES));
      }
    } catch (_) {
      this.model.tell('文件没有保存成功，请检查手机存储空间。');
    }
  }

  /** Invitations and login codes pass through here, so they stay on this phone. Returns whether it worked. */
  async copy(text: string): Promise<boolean> {
    const clip = pasteboard.createData(pasteboard.MIMETYPE_TEXT_PLAIN, text);
    const facts = clip.getProperty();
    facts.shareOption = pasteboard.ShareOption.LOCALDEVICE;
    clip.setProperty(facts);
    try {
      await pasteboard.getSystemPasteboard().setData(clip);
      return true;
    } catch (_) {
      this.model.tell('没有复制成功，请再试一次。');
      return false;
    }
  }

  private async print(title: string): Promise<void> {
    const controller = this.page?.controller;
    if (!controller) {
      return;
    }
    const finished = (): void => {
      // The page may have been closed while the print window was open.
      if (this.page?.controller === controller) {
        controller.runJavaScript("dispatchEvent(new Event('afterprint'))");
      }
    };
    try {
      await print.print(title, new Printout(controller.createWebPrintDocumentAdapter(title), finished),
        { pageSize: print.PrintPageType.PAGE_ISO_A4 }, this.model.context);
    } catch (_) {
      finished();
      this.model.tell('没有打开打印，请稍后再试。');
    }
  }

  /** Whether the web view may go to an address. Other links open outside. */
  allows(address: string, mainFrame: boolean): boolean {
    if (address.startsWith(PAGES)) {
      return true;
    }
    if (mainFrame && /^(https|tel|mailto):/.test(address)) {
      this.leaveFor(address);
    }
    return false;
  }

  /** Opens a web address, a phone number or a mail address in another app. */
  async leaveFor(address: string): Promise<void> {
    try {
      if (address.startsWith('tel:')) {
        await call.makeCall(this.model.context, decodeURIComponent(address.slice(4)));
      } else if (address.startsWith('mailto:')) {
        await this.model.context.startAbility({ uri: address });
      } else {
        await this.model.context.openLink(address);
      }
    } catch (_) {
      this.model.tell('手机里没有能打开这个链接的应用。');
    }
  }
}
