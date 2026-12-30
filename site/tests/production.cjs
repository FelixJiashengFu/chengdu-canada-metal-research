/* Exercise the actual production paths without contacting customers or external services. */
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const engines = require('playwright');
const axe = require('axe-core');
const [directory, engine = 'chrome', screenshots] = process.argv.slice(2);
if (!directory) throw Error('Pass the production build directory');
const root = path.resolve(directory);
const origin = 'https://www.cdlishengmetal.com';
const types = {
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.avif': 'image/avif',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.txt': 'text/plain',
  '.xml': 'application/xml'
};
const errors = [];
const findings = [];
let checks = 0;

async function fixture(browser, width, { textSpacing = false, textZoom = false, ...options } = {}) {
  const context = await browser.newContext({
    viewport: { width, height: width < 768 ? 844 : 940 },
    serviceWorkers: 'block',
    locale: 'zh-CN',
    reducedMotion: 'reduce',
    ...options
  });
  const resources = [];
  const challenge = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  await context.route('**/*', async route => {
    const request = route.request(),
      url = new URL(request.url());
    if (request.method() !== 'GET') {
      errors.push('Unexpected submission ' + url.pathname);
      return route.abort();
    }
    if (url.href === challenge) {
      return route.fulfill({
        contentType: 'application/javascript',
        body: "window.turnstile={render(el,opts){el.textContent='Offline verification';opts.callback('local-only');return 'local'},remove(){}};"
      });
    }
    try {
      assert.equal(url.origin, origin);
      const file = path.resolve(root, '.' + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : ''));
      assert(file.startsWith(root + path.sep));
      let body = await fs.readFile(file);
      if (textZoom && file.endsWith('.html')) {
        body = Buffer.from(
          body.toString().replace('</head>', '<style>:root{font-size:200%!important}</style></head>')
        );
      }
      if (textSpacing && file.endsWith('.html')) {
        // Local-only override of the four text spacing settings in WCAG 1.4.12.
        const style =
          '<style>body :is(p,button,h1,h2,h3,span,strong,b,a,dd,dt,input,label,summary){line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}</style>';
        body = Buffer.from(body.toString().replace('</head>', style + '</head>'));
      }
      resources.push({ name: url.pathname, bytes: body.length });
      return route.fulfill({ body, contentType: types[path.extname(file)] });
    } catch (e) {
      errors.push(e.message);
      return route.abort();
    }
  });
  if (options.javaScriptEnabled !== false) await context.addInitScript({ content: axe.source });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 210));
  });
  return { page, resources };
}

async function check(page, label, audit = true) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() =>
    Array.from(document.querySelectorAll('dialog[open] img,main img[fetchpriority=high]')).every(img => {
      const rect = img.getBoundingClientRect();
      const visible =
        rect.width > 0 &&
        rect.right > 0 &&
        rect.left < innerWidth &&
        rect.bottom > 0 &&
        rect.top < innerHeight;
      return !visible || (img.complete && img.naturalWidth > 0);
    })
  );
  const widths = await page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll('dialog[open],dialog[open] .dialog-body')].map(
      node => node.scrollWidth - node.clientWidth
    )
  );
  assert(Math.max(...widths) < 2, label + ' overflow ' + widths);
  if (screenshots) {
    await fs.mkdir(screenshots, { recursive: true });
    await page.screenshot({ path: path.join(screenshots, label + '.png') });
  }
  if (!audit || engine !== 'chrome') return;
  const violations = await page.evaluate(async () =>
    (await axe.run()).violations.map(v => [
      v.id,
      v.impact,
      v.nodes.slice(0, 4).map(n => [n.target, n.failureSummary])
    ])
  );
  if (violations.length) findings.push([label, violations]);
  checks++;
}

async function guides(browser, paths) {
  for (const width of [320, 1440]) {
    const { page } = await fixture(browser, width);
    for (const pathname of paths) {
      await page.goto(origin + pathname);
      const en = pathname.startsWith('/en/');
      assert.equal(await page.locator('html').getAttribute('lang'), en ? 'en' : 'zh-Hans');
      assert.equal(await page.locator('h1').count(), 1);
      assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), origin + pathname);
      await check(page, width + pathname.replaceAll('/', '-') + 'home');
    }
    await page.close();
  }
}

async function journey(browser, width, en) {
  const { page: p, resources } = await fixture(browser, width);
  const prefix = width + '-' + (en ? 'en' : 'zh') + '-';
  const loc = s => p.locator(s).first();
  const click = s => loc(s).click();
  const key = k => p.keyboard.press(k);
  const focused = s => loc(s).evaluate(el => el === document.activeElement);
  const step = label => check(p, prefix + label);
  await p.goto(origin + (en ? '/en/' : '/'));
  await loc('.pick').waitFor();
  assert(await loc('body.online').isVisible());
  const total = resources.reduce((sum, r) => sum + r.bytes, 0);
  assert(total < 850000, prefix + ' first view over budget: ' + total);
  console.log(prefix, 'initial bytes including HTML', total);
  if (engine === 'chrome') {
    await key('Tab');
    assert(await focused('.skip'));
    await key('Enter');
    assert(await focused('#main'));
    if (width <= 940) {
      await click('#menu-toggle');
      await key('Tab');
      assert(await focused('#navigation a'));
      await key('Shift+Tab');
      assert(await focused('#menu-toggle'));
      await key('Escape');
      assert(await focused('#menu-toggle'));
      assert.equal(await loc('#menu-toggle').getAttribute('aria-expanded'), 'false');
    }
  }
  await loc('#scene-metro').focus();
  await key('End');
  assert(await focused('#scene-homes'));
  await key('Home');
  assert(await focused('#scene-metro'));
  await click('.cta [data-catalogue]');
  await step('catalogue');
  await loc('#catalogue-search').fill('ZZZ-NO-MATCH');
  assert.equal(await p.locator('.catalogue-item').count(), 0);
  await click('#sheet-body .outline');
  assert.equal(await p.locator('.catalogue-item').count(), 37);
  await loc('#catalogue-search').fill(en ? '玻璃护栏' : 'Glass railings');
  assert((await p.locator('.catalogue-item').count()) > 0);
  await loc('.catalogue-item').focus();
  await key('Enter');
  await step('product');
  assert(await focused('#sheet-title'));
  await click('#sheet-back');
  assert(await focused('.catalogue-item'));
  await key('Escape');
  await loc('#sheet').waitFor({ state: 'hidden' });
  await click('#all-photos');
  await step('photos');
  assert.equal(await p.locator('#thumbs button[tabindex="0"]').count(), 1);
  await loc('#thumbs button').focus();
  await key('End');
  assert.equal(await loc('#number').innerText(), '55 / 55');
  await key('Home');
  await key('ArrowRight');
  assert.equal(await loc('#number').innerText(), '2 / 55');
  await click('#zoom-in');
  await loc('#picture').focus();
  const before = await loc('#picture svg').getAttribute('viewBox');
  await key('ArrowRight');
  assert.notEqual(await loc('#picture svg').getAttribute('viewBox'), before);
  assert.equal(await loc('#number').innerText(), '2 / 55');
  await click('#zoom-reset');
  await key('Escape');
  await click('header [data-open-list]');
  await click('#insert');
  await loc('#project').fill('Test A');
  await loc('[inputmode=decimal]').fill('-5');
  await click('#continue-submit');
  assert.equal(await loc('[inputmode=decimal]').getAttribute('aria-invalid'), 'true');
  assert(await focused('[inputmode=decimal]'));
  await step('invalid-quantity');
  await loc('[inputmode=decimal]').fill('2.5');
  await click('[data-remove="0"]');
  await click('#undo-remove');
  assert.equal(await loc('[inputmode=decimal]').inputValue(), '2.5');
  await click('#lines .link');
  await key('Escape');
  assert(await loc('#list').isVisible());
  assert.equal(await loc('#project').inputValue(), 'Test A');
  await click('#continue-submit');
  await loc('#send-inquiry:enabled').waitFor();
  await step('checkout');
  await click('#send-inquiry');
  assert(await loc('#buyer-name-error').isVisible());
  await step('checkout-errors');
  await click('#edit-list');
  await loc('#product').selectOption('D5');
  await click('#insert');
  await click('#preview-order');
  await step('wechat');
  await click('#resume');
  await key('Escape');
  await click('#lang');
  assert.equal(await p.locator('html').getAttribute('lang'), en ? 'zh-Hans' : 'en');
  assert.equal(new URL(p.url()).pathname, en ? '/' : '/en/');
  assert.equal(await loc('[data-guide]').getAttribute('href'), (en ? '/' : '/en/') + 'products/railings/');
  await click('header [data-open-list]');
  assert.equal(await loc('#project').inputValue(), 'Test A');
  await p.close();
}

async function fallbacks(browser) {
  if (engine === 'chrome') {
    const { page } = await fixture(browser, 320, { textZoom: true });
    await page.goto(origin + '/en/');
    for (const width of [320, 375, 768, 1200]) {
      await page.setViewportSize({ width, height: 844 });
      await check(page, 'zoom-' + width, false);
      const good = await page.locator('.shortcuts > *').evaluateAll(links =>
        links.every(link => {
          const box = link.getBoundingClientRect();
          const label = link.querySelector('span').getBoundingClientRect();
          return label.left >= box.left - 1 && label.right <= box.right + 1;
        })
      );
      assert(good, 'Quick links must not overlap at 200%');
    }
    await page.setViewportSize({ width: 320, height: 844 });
    await page.locator('#compare-open').click();
    await check(page, 'zoom-catalogue', false);
    await page.close();
  }
  const spaced = await fixture(browser, 320, { textSpacing: true });
  await spaced.page.goto(origin + '/en/');
  for (const width of [320, 393, 768, 1024]) {
    await spaced.page.setViewportSize({ width, height: 840 });
    const contact = spaced.page.locator('#contact');
    await contact.scrollIntoViewIfNeeded();
    await check(spaced.page, 'spacing-' + width, false);
    const bounds = await spaced.page.locator('#tel-china .ic').boundingBox();
    assert(bounds && bounds.x + bounds.width <= width, 'Phone icon off screen');
  }
  await spaced.page.close();
  for (const en of [false, true]) {
    const { page } = await fixture(browser, 390, { javaScriptEnabled: false });
    const start = en ? '/en/' : '/';
    await page.goto(origin + start);
    assert(await page.locator('.fallback').isVisible());
    assert(await page.locator('#tel-china').isVisible());
    assert(await page.locator('#company-email').isVisible());
    assert(await page.locator('.quick-fallback').isVisible());
    assert(!(await page.locator('#quick-form').isVisible()));
    assert(!(await page.locator('.quote-link').isVisible()));
    await page.locator('[data-guide=doors]').click();
    assert.equal(new URL(page.url()).pathname, start + 'products/doors/');
    assert((await page.locator('article').count()) >= 3);
    assert(!(await page.locator('header .wrap > .quote').isVisible()));
    assert(!(await page.locator('.request-link').first().isVisible()));
    await page.locator('noscript a.quote').click();
    assert.equal(new URL(page.url()).hash, '#contact');
    assert(await page.locator('#company-email').isVisible());
    await page.goto(origin + start + 'research.html');
    assert(!(await page.locator('#series-select').isVisible()));
    assert(!(await page.locator('#open-finder').isVisible()));
    assert(await page.locator('#market .brief-link').isVisible());
    assert(await page.locator('#us-duty #duty-list').isVisible(), 'every view is readable without a script');
    assert(await page.locator('#compare .tri-note').first().isVisible());
    await page.locator('#match noscript a').click();
    assert.equal(new URL(page.url()).pathname, start + 'market-brief.html');
    assert.equal(new URL(page.url()).hash, '#coverage');
    assert(await page.locator('#coverage').isVisible());
    await page.close();
  }
  const { page } = await fixture(browser, 390);
  await page.goto(origin + '/company/?lang=en#inquiry');
  await page.locator('#list[open]').waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  await page.route('https://challenges.cloudflare.com/**', route =>
    route.fulfill({
      contentType: 'application/javascript',
      body: "window.turnstile={render(el,opts){opts['error-callback']();return 'failed'},remove(){}};"
    })
  );
  await page.locator('#insert').click();
  await page.locator('#continue-submit').click();
  await page.locator('#manual-review').click();
  assert(await page.locator('#review-order').isVisible());
  await page.locator('#resume').click();
  assert.equal(await page.locator('.rfq-line').count(), 1);
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#clear').click();
  await page.keyboard.press('Escape');
  await page.goto(origin + '/products/railings/');
  await page.locator('#R1 .request-link').click();
  await page.locator('#sheet[open]').waitFor();
  assert.match(await page.locator('#sheet-title').innerText(), /不锈钢玻璃栏杆/);
  await page.goto(origin + '/products/doors/');
  await page.locator('.guide-compare').click();
  await page.locator('#sheet[data-view=compare][open]').waitFor();
  assert.equal(await page.locator('.comparison-product').count(), 3);
  await page.locator('#sheet-actions .outline').click();
  assert.equal(await page.locator('.catalogue-entry.selected').count(), 3);
  await page.locator('#compare-picks button').first().click();
  await page.locator('#compare-start').click();
  await page.locator('.comparison-product').first().click();
  await page.locator('#sheet-body .compare-toggle').click();
  await page.locator('#sheet-back').click();
  assert.equal(await page.locator('.catalogue-entry.selected').count(), 1);
  await page.close();
}

(async () => {
  const browser =
    engine === 'chrome'
      ? await engines.chromium.launch({ channel: 'chrome' })
      : await engines[engine].launch();
  try {
    const sitemap = await fs.readFile(path.join(root, 'sitemap.xml'), 'utf8');
    const paths = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, loc]) => new URL(loc).pathname);
    if (engine === 'chrome') await guides(browser, paths);
    for (const width of [320, 390, 768, 1024, 1440])
      await journey(browser, width, [320, 768, 1440].includes(width));
    if (engine === 'chrome') {
      const { page } = await fixture(browser, 640, {
        forcedColors: 'active',
        viewport: { width: 640, height: 400 }
      });
      await page.goto(origin + '/en/');
      await check(page, 'forced-colors', false);
      await page.locator('#menu-toggle').click();
      await page.locator('#navigation a').last().focus();
      const rect = await page.locator('#navigation a').last().boundingBox();
      assert(rect.y >= 0 && rect.y + rect.height <= 401);
      await page.keyboard.press('Escape');
      await page.locator('[data-open-list]').first().click();
      await check(page, 'short-screen', false);
      await page.close();
    }
    await fallbacks(browser);
    await require('./chapters.cjs')({ browser, fixture, check, origin, engine });
    await require('./company-profile.cjs')({ browser, fixture, check, origin });
    await require('./buyer-journey.cjs')({ browser, fixture, check, origin, engine });
    assert.deepEqual(errors, []);
    assert.deepEqual(findings, []);
    console.log(
      'PASS',
      engine,
      '5 widths, keyboard, guides, contact, no-script, gallery and RFQ. Axe scans:',
      checks
    );
  } finally {
    if (errors.length) console.error(errors.slice(0, 5));
    if (findings.length) console.error(JSON.stringify(findings).slice(0, 1800));
    await browser.close();
  }
})().catch(e => {
  console.error(e.stack.slice(0, 1050));
  process.exitCode = 1;
});
