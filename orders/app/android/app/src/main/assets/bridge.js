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
    #p-access button[data-locked="1"], #p-access .two > .box:first-child > .note:last-child { display: none; }
  }`);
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

  document.addEventListener('DOMContentLoaded', () => {
    const login = document.getElementById('login'), menu = document.getElementById('menu');
    if (!login || !menu) {send('offline'); return;}
    const report = () => {
      if (!login.hidden) {send('signin'); return;}
      const tab = menu.querySelector('[aria-current=page]');
      if (tab) {send('section', {name: tab.dataset.view});}
    };
    new MutationObserver(report).observe(login, {attributes: true, attributeFilter: ['hidden']});
    new MutationObserver(report).observe(menu, {attributes: true, attributeFilter: ['aria-current'], subtree: true});
  });
})();
