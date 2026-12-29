// Runs before the console's own scripts. It adapts the web pages to the app, so the
// server needs no separate version: the app draws the navigation, saves files and prints.
(() => {
  if (window.top !== window || !location.pathname.startsWith('/admin/')) {return;}
  const send = (type, data) => LishengBridge.postMessage(JSON.stringify({type, ...data}));

  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`@media screen {
    .side, .install, #passkey-box, #login, #back { display: none !important; }
    main { margin-left: 0 !important; padding-top: 16px !important; padding-bottom: 28px !important; }
    body > #notice { bottom: 20px !important; }
    #p-access button[data-locked="1"], #p-access .two > .box:first-child > .note { display: none; }
  }
  /* Browsers leave page colours out when printing. A WebView prints them. */
  @media print { html, body { background: #fff !important; } }`);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];

  // Exports and attachments are blobs, which a WebView cannot download by itself.
  const blobs = new Map(), create = URL.createObjectURL, revoke = URL.revokeObjectURL;
  URL.createObjectURL = object => {
    const url = create.call(URL, object);
    if (object instanceof Blob) {blobs.set(url, object);}
    return url;
  };
  URL.revokeObjectURL = url => {blobs.delete(url); revoke.call(URL, url);};
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    const blob = this.download && blobs.get(this.href);
    if (!blob) {return click.call(this);}
    const name = this.download, reader = new FileReader();
    reader.onload = () => send('file', {name, mime: blob.type, data: String(reader.result).split(',')[1] || ''});
    reader.readAsDataURL(blob);
  };

  // The app reports back with an afterprint event once the print window closes.
  window.print = () => send('print', {title: document.title});
  Object.defineProperty(navigator, 'clipboard', {value: {
    writeText: async text => {send('copy', {text: String(text)});}
  }});

  // The app's own buttons stay usable while a window is open in the page, so they close it first.
  const opened = () => [...document.querySelectorAll('dialog[open]')].pop();
  const dismiss = () => {
    const top = opened();
    if (top && !top.inert) {if (top.dismiss) {top.dismiss();} else {top.close();}}
  };
  window.LishengApp = {
    back() {if (opened()) {dismiss();} else {history.back();}},
    go(path) {
      for (let last; opened() && opened() !== last;) {last = opened(); dismiss();}
      if (!opened()) {dispatchEvent(new CustomEvent('lisheng:go', {detail: path}));}
    }
  };

  // A script that did not arrive leaves a page that can do nothing.
  addEventListener('error', event => {if (event.target?.tagName === 'SCRIPT') {send('offline');}}, true);
  document.addEventListener('DOMContentLoaded', () => {
    const login = document.getElementById('login'), problem = document.getElementById('load-error');
    if (!login || !problem) {send('offline'); return;}
    let last = '';
    const report = () => {
      if (!login.hidden) {last = ''; send('signin'); return;}
      const tab = document.querySelector('#menu [aria-current=page]');
      if (!tab && problem.hidden) {return;}
      // WebView skips history entries made without a touch in the page, so the console's own counter decides.
      const state = {name: tab?.dataset.view || '', back: Boolean(opened()) || (history.state?.at || 0) > 0};
      if (last !== (last = JSON.stringify(state))) {send('section', state);}
    };
    new MutationObserver(report).observe(document.body, {subtree: true, childList: true, attributes: true, attributeFilter: ['open', 'hidden', 'aria-current']});
  });
})();
