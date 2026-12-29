// Listen from startup: the browser may offer installation before login.
import { el, notice, sheet } from './kit.js';

let offer, prompting = false, installed = false, instructions;
const standalone = () => navigator.standalone === true ||
  (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches);

function updateButtons() {
  const hidden = installed || standalone();
  for (const id of ['install-app','install-settings']) {
    const trigger = document.getElementById(id);
    if (trigger) {trigger.hidden = hidden;}
  }
}

// The browser decides installability. Device hints only choose which instructions open first.
function platform() {
  const ua = navigator.userAgent;
  if (/HonorBrowser/i.test(ua)) {return 'honor';}
  if (/OpenHarmony|HarmonyOS|HuaweiBrowser/i.test(ua)) {return 'huawei';}
  if (/HONOR|MagicOS|Magic UI|MagicUI/i.test(ua)) {return 'honor';}
  if (/HUAWEI/i.test(ua)) {return 'huawei';}
  if (/iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {return 'ios';}
  // An Android device can run its vendor's browser, a WebView, or Chrome.
  if (/SamsungBrowser|MiuiBrowser|HeyTapBrowser|VivoBrowser|OppoBrowser|UCBrowser|MQQBrowser|MicroMessenger|\bwv\b/i.test(ua)) {return 'browser';}
  return /Chrome|Android/i.test(ua)?'android':'browser';
}

const guides = {
  ios: ['iPhone 或 iPad', '用 Safari 打开首页，点“分享” → “添加到主屏幕”。如有“作为网页 App 打开”，请开启后点“添加”。'],
  android: ['安卓 · Chrome', '打开右上角菜单，点“安装应用”或“添加到主屏幕”，按提示确认。'],
  huawei: ['华为浏览器 · 鸿蒙', '用华为浏览器打开首页，在网页菜单里选“添加至桌面”。较早版本可选“添加至” → “桌面”。'],
  browser: ['其他手机浏览器', '在浏览器菜单中查找“安装应用”“添加到桌面”或“添加快捷方式”。没有这些选项时可收藏首页，或复制到系统浏览器打开。打卡须允许精确定位。'],
  honor: ['荣耀浏览器 · MagicOS', '打开网页菜单。若有“添加到桌面”或“保存到桌面”，按提示确认。没有该选项时可收藏首页，或换用支持安装的浏览器。']
};

// Never copy the current fragment: the visitor may have opened an invitation,
// a notification or a link to a specific project.
function copyLink() {
  const home = new URL('/admin/', location.origin).href;
  const field = el('input', { type: 'text', value: home, readonly: true, hidden: true, 'aria-label': '业务系统首页链接' });
  const copy = el('button', { type: 'button', class: 'outline', id: 'copy-install-url' }, '复制首页链接');
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(home);
      notice('首页链接已复制。');
    } catch {
      field.hidden = false;
      field.focus();
      field.select();
      notice('请长按选中的首页链接复制。');
    }
  };
  return [copy, field];
}

function howToInstall() {
  if (document.querySelector('dialog[open]') || instructions?.isConnected) {return;}
  const first = platform(), order = [first, ...Object.keys(guides).filter(key => key !== first)];
  const body = el('div', {},
    el('div', { class: 'actions' },
      el('img', { src: '/admin/icon.svg', width: 44, height: 44, alt: '' }),
      el('strong', {}, '立圣业务系统')
    ),
    el('p', {}, '微信内请先复制首页链接，用系统浏览器打开。'),
    ...copyLink(),
    ...order.map(key => {
      const [title, text] = guides[key];
      return el('details', { open: key === first }, el('summary', {}, title), el('p', {}, text));
    }),
    el('p', { class: 'note' }, '支持安装时可独立打开。部分浏览器仅能添加桌面快捷方式，点开后仍在浏览器中使用。'),
    el('p', { class: 'note' }, '首次打开可能需要重新登录。业务操作需要联网，断网时不会自动补交。')
  );
  if (typeof window.HTMLDialogElement?.prototype?.showModal === 'function') {
    instructions = sheet('添加到主屏幕', body);
  } else {
    const opener = document.activeElement;
    const close = el('button', { type: 'button', class: 'text' }, '关闭');
    instructions = el('section', { class: 'box', 'aria-label': '添加到主屏幕' },
      el('div', { class: 'between' }, el('h2', {}, '添加到主屏幕'), close), body);
    close.onclick = () => {instructions.remove();opener?.focus();};
    document.querySelector('main').prepend(instructions);
    close.focus();
  }
  instructions.id = 'install-guide';
}

export async function installApp() {
  if (prompting) {return;}
  if (standalone() || installed) {
    notice(standalone() ? '正在独立窗口中使用立圣业务系统。' : '立圣业务系统已安装。');
    return;
  }
  if (!offer) {return howToInstall();}
  const prompt = offer;
  offer = null;
  instructions?.querySelector('#install-now')?.remove();
  prompting = true;
  try {
    const result = await prompt.prompt();
    const choice = result || await prompt.userChoice;
    if (!installed && choice?.outcome === 'accepted') {notice('已确认安装，请在主屏幕或应用列表中查看。');}
  } catch {
    howToInstall();
  } finally {
    prompting = false;
  }
}

updateButtons();
window.addEventListener('pageshow', updateButtons);
window.addEventListener('lisheng:install', () => { void installApp(); });
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  offer = event;
  // Eligibility can arrive after the first tap on a slow connection.
  if (instructions?.isConnected && !instructions.querySelector('#install-now')) {
    const now = el('button', { id: 'install-now', type: 'button', class: 'primary big' }, '使用系统安装');
    now.onclick = () => {void installApp();};
    instructions.querySelector('#copy-install-url').before(now);
  }
});
window.addEventListener('appinstalled', () => {
  installed = true;
  offer = null;
  updateButtons();
  if (instructions?.open) {instructions.close();}
  else {instructions?.remove();}
  notice('立圣业务系统已安装。');
});

// Installation and the live site work independently. A worker update must not
// reload an open quotation, a location prompt or a pending request.
async function register() {
  try {
    if (window.isSecureContext && navigator.serviceWorker) {
      await navigator.serviceWorker.register('/admin/sw.js', { scope: '/admin/', updateViaCache: 'none' });
    }
  } catch { /* The online application still works in restricted browsers. */ }
}
if (document.readyState === 'complete') {void register();}
else {window.addEventListener('load', () => {void register();}, { once: true });}
