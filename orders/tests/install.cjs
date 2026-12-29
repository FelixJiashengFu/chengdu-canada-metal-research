/* Run in orders after npm run build. Requires NODE_PATH=../site/tests/node_modules.
 * node tests/install.cjs [chrome|webkit|firefox] [optional screenshot directory]
 * Only the local Worker's public files are served. The mock login cannot access real records. */
'use strict';
const { createServer } = require('node:http');
const { once } = require('node:events');
const { mkdir, readFile } = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const engines = require('playwright');
const axe = require('axe-core');
const [engine = 'chrome', directory] = process.argv.slice(2);
const failures = [];
const posts = [];

async function snapshot(p, label) {
  const spill = await p.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll('dialog[open], dialog[open] .dialog-body')].map(
      node => node.scrollWidth - node.clientWidth
    )
  );
  assert(Math.max(...spill) <= 1, label + ' overflow ' + spill);
  if (engine === 'chrome') {
    const violations = await p.evaluate(async () =>
      (await globalThis.axe.run()).violations.map(v => [v.id, v.nodes.map(n => n.target)])
    );
    assert.deepEqual(violations, [], label + ' ' + JSON.stringify(violations));
  }
  if (directory) {
    await mkdir(directory, { recursive: true });
    // Let the emulated phone's tap highlight fade before saving the preview.
    await p.waitForTimeout(330);
    await p.screenshot({ path: path.join(directory, engine + '-' + label + '.png') });
  }
}

async function assets(mf) {
  const check = async (file, type) => {
    const r = await mf.dispatchFetch('https://inbox.test/admin/' + file);
    assert.equal(r.status, 200, file);
    assert.equal(r.headers.get('content-type').split(';')[0], type, file);
    assert.match(r.headers.get('cache-control'), /no-store/);
    const body = Buffer.from(await r.arrayBuffer());
    assert(
      (await readFile('admin/' + (file || 'index.html'))).equals(body),
      'incorrect build output for ' + file
    );
    return { content: body, headers: r.headers };
  };
  const { content, headers } = await check('', 'text/html');
  const html = content.toString();
  assert.match(html, /rel="manifest" href="\/admin\/manifest\.webmanifest"/);
  assert.match(html, /rel="apple-touch-icon" sizes="180x180" href="\/admin\/apple-touch-icon\.png"/);
  assert.match(html, /name="apple-mobile-web-app-capable" content="yes"/);
  assert.match(headers.get('content-security-policy'), /manifest-src 'self'/);
  assert.match(headers.get('content-security-policy'), /worker-src 'self'/);
  assert.match(headers.get('permissions-policy'), /geolocation=\(self\)/);
  const manifest = JSON.parse(
    (await check('manifest.webmanifest', 'application/manifest+json')).content.toString()
  );
  assert.equal(manifest.id, '/admin/');
  assert.equal(manifest.start_url, manifest.id);
  assert.equal(manifest.scope, manifest.id);
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.name, '立圣业务系统');
  assert.equal(manifest.short_name, '立圣业务');
  assert(manifest.shortcuts.every(s => s.url.startsWith('/admin/#/')));
  assert.deepEqual(
    manifest.icons.map(icon => [icon.sizes, icon.purpose]),
    [
      ['192x192', 'any'],
      ['512x512', 'any'],
      ['512x512', 'maskable']
    ]
  );
  for (const icon of [...manifest.icons, { src: '/admin/apple-touch-icon.png', sizes: '180x180' }]) {
    assert(icon.src.startsWith('/admin/'));
    const data = (await check(icon.src.slice(7), 'image/png')).content;
    assert(data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])));
    assert.equal(icon.sizes, data.readUInt32BE(16) + 'x' + data.readUInt32BE(20));
  }
  await check('icon.svg', 'image/svg+xml');
  await check('sw.js', 'text/javascript');
  await check('install.js', 'text/javascript');
  await check('attendance.js', 'text/javascript');
  await check('attendance.css', 'text/css');
  await check('quote.css', 'text/css');
  await check('business.css', 'text/css');
}

async function devices(ctx, base) {
  const cases = [
    ['ios', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile Safari', /iPhone/],
    ['android', 'Mozilla/5.0 (Linux; Android 14) Mobile Chrome/131', /Chrome/],
    ['harmony', 'Mozilla/5.0 (Phone; OpenHarmony 5.0) ArkWeb/4.1 Mobile', /华为浏览器/],
    ['huawei', 'Mozilla/5.0 (Linux; Android 12) HuaweiBrowser/14.0', /华为浏览器/],
    ['honor', 'Mozilla/5.0 (Linux; Android 14; HONOR) HonorBrowser/10.0 Mobile', /荣耀浏览器/],
    ['magic', 'Mozilla/5.0 (Linux; Android 13; MagicOS 8.0) Mobile', /MagicOS/],
    ['pixel','Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/136 Mobile',/Chrome/],
    ...['SamsungBrowser','MiuiBrowser','HeyTapBrowser','VivoBrowser','OppoBrowser','MicroMessenger','OtherMobile'].map(browser =>
      [browser, 'Mozilla/5.0 Mobile '+browser+'/20',/其他手机浏览器/])
  ];
  for (const [key, agent, first] of cases) {
    const p = await ctx.newPage();
    p.setDefaultTimeout(9000);
    p.on('pageerror', e => failures.push(e.message));
    await p.addInitScript(
      ({ key, agent }) => {
        Object.defineProperty(navigator, 'userAgent', { value: agent });
        Object.defineProperty(navigator, 'clipboard', {
          value:
            key === 'magic'
              ? undefined
              : {
                  writeText: async value => {
                    window.testLink = value;
                  }
                }
        });
      },
      { key, agent }
    );
    await p.goto(base + '/admin/?source=demo#/attendance');
    await p.locator('#login:visible').waitFor();
    if (key === 'magic') {
      await p.evaluate(() => {
        Object.defineProperty(window, 'matchMedia', { value: undefined });
        Object.defineProperty(window, 'HTMLDialogElement', { value: undefined });
      });
    }
    await p.locator('#install-app').tap();
    const panel = p.locator('#install-guide');
    await panel.waitFor();
    assert.match(await panel.locator('details[open] summary').innerText(), first);
    assert.match(await panel.innerText(), /桌面快捷方式/);
    await snapshot(p, 'guide-' + key);
    await p.locator('#copy-install-url').tap();
    if (key === 'magic') {
      const input = panel.getByLabel('业务系统首页链接');
      await input.waitFor();
      assert.equal(await input.inputValue(), base + '/admin/');
    } else {
      assert.equal(await p.evaluate(() => window.testLink), base + '/admin/');
    }
    await panel.getByRole('button', { name: '关闭' }).tap();
    await panel.waitFor({ state: 'detached' });
    await p.close();
  }
}

async function test() {
  const { setup } = await import('./harness.mjs');
  const { mf } = await setup();
  async function serve(req, res) {
    const url = new URL(req.url, 'https://inbox.test');
    try {
      if (req.method === 'POST') {
        posts.push(url.pathname);
        res.writeHead(401, { 'content-type': 'application/json', 'cache-control': 'no-store' });
        res.end(JSON.stringify({ error: 'sign_in' }));
        return;
      }
      const response = await mf.dispatchFetch(url.href);
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch (error) {
      failures.push(error.message);
      res.destroy();
    }
  }
  const server = createServer((req, res) => {
    void serve(req, res);
  });
  let browser, ctx;
  try {
    await assets(mf);
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = 'http://127.0.0.1:' + server.address().port;
    const options = {
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: engine !== 'firefox',
      locale: 'zh-CN',
      reducedMotion: 'reduce'
    };
    if (engine === 'chrome') {
      // Incognito profiles cannot offer installation. Playwright uses a new
      // temporary profile for an empty user-data path, then removes it on close.
      ctx = await engines.chromium.launchPersistentContext('', { ...options, channel: 'chrome' });
    } else {
      browser = await engines[engine].launch();
      ctx = await browser.newContext(options);
    }
    await ctx.route('**/*', route => {
      if (new URL(route.request().url()).origin !== base) {
        failures.push('nonlocal request');
        return route.abort();
      }
      return route.continue();
    });
    if (engine === 'chrome') {
      await ctx.addInitScript({ content: axe.source });
    }
    // Never dispatch an actual system installation from this suite.
    await ctx.addInitScript(() => {
      window.addEventListener('beforeinstallprompt', event => {
        if (event.isTrusted) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
      });
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(9500);
    p.on('pageerror', e => failures.push(e.message));
    await p.goto(base + '/admin/');
    const login = p.locator('#login:visible');
    await login.waitFor();
    const install = () => p.locator('#install-app').tap();
    await install();
    const guide = p.locator('#install-guide[open]');
    await guide.waitFor();
    assert.match(await guide.textContent(), /Safari/);
    assert.match(await guide.textContent(), /Chrome/);
    assert.match(await guide.innerText(), /添加到主屏幕/);
    await snapshot(p, 'install-guide');
    await p.setViewportSize({ width: 320, height: 568 });
    await snapshot(p, 'install-guide-320');
    await guide.getByRole('button', { name: '关闭' }).tap();
    await guide.waitFor({ state: 'detached' });
    // A synthetic prompt verifies event handling without installing on this computer.
    const offerPrompt = outcome =>
      p.evaluate(outcome => {
        const offer = new Event('beforeinstallprompt', { cancelable: true });
        window.offerCount ||= 0;
        offer.prompt = async () => {
          window.offerCount++;
          return { outcome };
        };
        return !window.dispatchEvent(offer);
      }, outcome);
    assert(await offerPrompt('dismissed'));
    await install();
    assert.equal(await p.evaluate(() => window.offerCount), 1);
    assert.equal(await guide.count(), 0);
    await install();
    await guide.waitFor();
    assert(await offerPrompt('accepted'));
    await guide.locator('#install-now').tap();
    assert.equal(await p.evaluate(() => window.offerCount), 2);
    assert.equal(await guide.locator('#install-now').count(), 0);
    await p.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
    assert(await p.locator('#install-app').isHidden());
    assert(await p.locator('#install-settings').evaluate(n => n.hidden));
    await p.evaluate(() => window.dispatchEvent(new Event('lisheng:install')));
    assert.equal(await p.evaluate(() => window.offerCount), 2);
    assert.equal(await guide.count(), 0);
    if (engine === 'chrome') {
      const dev = await ctx.newCDPSession(p);
      const info = await dev.send('Page.getAppManifest');
      assert.equal(info.url, base + '/admin/manifest.webmanifest');
      assert.deepEqual(info.errors, []);
      const check = await dev.send('Page.getInstallabilityErrors');
      assert.deepEqual(check.installabilityErrors, []);
      await p.waitForFunction(() => Boolean(navigator.serviceWorker?.controller));
      const registration = await p.evaluate(async () => {
        const active = await navigator.serviceWorker.ready;
        return [active.scope, active.active.scriptURL, await caches.keys()];
      });
      assert.deepEqual(registration, [base + '/admin/', base + '/admin/sw.js', []]);
      const attempts = posts.length;
      await ctx.setOffline(true);
      await p.goto(base + '/admin/?disconnected=1#/attendance');
      await p.getByRole('heading', { name: '暂时无法连接' }).waitFor();
      assert.equal(await p.locator('input,script').count(), 0);
      assert(!(await p.locator('body').innerText()).includes('disconnected'));
      await snapshot(p, 'offline');
      assert.equal(posts.length, attempts);
      await ctx.setOffline(false);
      await p.getByRole('button', { name: '重新连接' }).tap();
      await login.waitFor();
      assert.equal(new URL(p.url()).pathname, '/admin/');
      assert.deepEqual(await p.evaluate(() => caches.keys()), []);
    }
    await devices(ctx, base);
    for (const mode of ['ios', 'display-mode']) {
      const standalone = await ctx.newPage();
      await standalone.addInitScript(mode => {
        if (mode === 'ios') {
          Object.defineProperty(navigator, 'standalone', { value: true });
        } else {
          const query = window.matchMedia.bind(window);
          window.matchMedia = value =>
            value === '(display-mode: standalone)' ? { matches: true } : query(value);
        }
      }, mode);
      await standalone.goto(base + '/admin/');
      await standalone.locator('#login:visible').waitFor();
      assert(await standalone.locator('#install-app').isHidden());
      assert(await standalone.locator('#install-settings').evaluate(n => n.hidden));
      await standalone.close();
    }
    assert(posts.length > 0 && posts.every(s => s === '/api/admin/status'), JSON.stringify(posts));
    assert.deepEqual(failures, []);
    console.log(
      'PASS',
      engine,
      'manifest, icon bytes, install fallback, prompt handling' +
        (engine === 'chrome' ? ', offline launch, manual retry, no cached business data' : '')
    );
  } finally {
    await ctx?.close();
    await browser?.close();
    server.close();
    server.closeAllConnections();
    await mf.dispose();
  }
}
test().catch((/** @type {unknown} */ error) => {
  console.error(error);
  process.exitCode = 1;
});
