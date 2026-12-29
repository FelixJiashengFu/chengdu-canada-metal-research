/* Run with a production directory and optionally a company (single-file) directory.
 * Browser requests stay on a static local fixture. No third-party or order calls. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const engines = require('playwright');
const axe = require('axe-core');
const [folder, portable, engine = 'chrome'] = process.argv.slice(2);
if (!folder) throw Error('Pass the production directory');
const root = path.resolve(folder),
  origin = 'https://www.cdlishengmetal.com';
const errors = [];
const home = lang => origin + (lang === 'en' ? '/en/' : '/');
const ids = ['arch', 'partition', 'fins', 'column', 'lattice', '3', '20', '33', 'grid', '42'];
const checks = [3, 4, 4, 4, 4, 5, 4, 5, 4, 4];
const products = ['R20', 'R21', 'C4', 'R5', 'C4', 'R1', 'R14', 'R3', 'D5', 'R2'];
async function pageFor(browser, width, offline = false) {
  const p = await browser.newPage({
    viewport: { width, height: width < 768 ? 844 : 948 },
    deviceScaleFactor: width < 768 ? 2 : 1,
    hasTouch: width < 768,
    locale: 'zh-CN',
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
    offline
  });
  p.setDefaultTimeout(8500);
  p.on('pageerror', e => errors.push(e.message));
  p.on('response', r => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
  });
  p.on('console', m => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 160));
  });
  await p.route('**/*', route => {
    const req = route.request(),
      url = new URL(req.url());
    if (offline && url.protocol === 'file:') return route.continue();
    const file = path.resolve(root, '.' + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : ''));
    if (offline || req.method() !== 'GET' || url.origin !== origin || !file.startsWith(root + path.sep)) {
      errors.push('Unexpected request: ' + url.pathname);
      return route.abort();
    }
    return route.fulfill({ path: file });
  });
  if (!offline)
    await p.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async text => {
            window.copiedDiagram = text;
          }
        }
      });
    });
  if (engine === 'chrome' && !offline) await p.addInitScript({ content: axe.source });
  return p;
}
async function audit(p, label) {
  const overshoot = await p.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll('dialog[open],dialog[open] .dialog-body')].map(
      n => n.scrollWidth - n.clientWidth
    )
  );
  assert(Math.max(...overshoot) < 2, label + ' horizontal overflow ' + overshoot);
  if (engine === 'chrome') {
    const findings = await p.evaluate(async () =>
      (await axe.run()).violations.map(v => [
        v.id,
        v.nodes.slice(0, 3).map(n => [n.target, n.failureSummary])
      ])
    );
    assert.deepEqual(findings, [], label + ' ' + JSON.stringify(findings).slice(0, 650));
  }
}
async function checkDiagram(p, i, offline = false) {
  const tabs = p.locator('#closeup-tabs button');
  await tabs.nth(i).click();
  const photo = p.locator('#closeup-photo img');
  await photo.scrollIntoViewIfNeeded();
  await p.waitForFunction(() => {
    const n = document.querySelector('#closeup-photo img');
    return n.complete && n.naturalWidth > 0;
  });
  const info = await photo.evaluate(n => {
    const targets = [...document.querySelectorAll('#closeup-photo .dot,#closeup-zoom')];
    const points = targets.map(b => b.getBoundingClientRect());
    const boxes = points.flatMap((r, k) =>
      points.slice(k + 1).map((s, j) => ({
        k,
        j: j + k + 1,
        x: Math.min(r.right, s.right) - Math.max(r.left, s.left),
        y: Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top)
      }))
    );
    return {
      file: n.dataset.file,
      width: n.naturalWidth,
      overlap: boxes.filter(b => b.x > 0.2 && b.y > 0.2),
      src: n.currentSrc.slice(0, 140)
    };
  });
  assert.equal(info.file, ids[i]);
  assert(info.width >= 890, 'low resolution ' + JSON.stringify(info));
  assert.deepEqual(info.overlap, [], 'marker overlap ' + JSON.stringify(info));
  if (!offline && [2, 4].includes(i)) assert.match(info.src, /\/views\//);
  const buttons = p.locator('#closeup-list button');
  const dots = p.locator('#closeup-photo .dot');
  assert.equal(await dots.count(), checks[i]);
  assert.equal(await buttons.count(), checks[i]);
  for (let j = 0; j < checks[i]; j++) {
    await dots.nth(j).click();
    assert.equal(await buttons.nth(j).getAttribute('aria-pressed'), 'true');
    const label = await buttons.nth(j).locator('span').innerText();
    const heading = await p.locator('#closeup-text h4').textContent();
    assert(heading.includes(label), 'mismatched caption ' + label);
  }
  await buttons.first().click();
  await p.locator('#closeup-text button').click();
  assert.equal(await p.locator('#sheet').getAttribute('data-product'), products[i]);
  assert((await p.locator('#sheet .type-option').count()) >= 2);
  assert.equal(await p.locator('#sheet .sheet-photo').first().getAttribute('data-photo'), ids[i]);
  await p.locator('#sheet [data-close]').click();
}
async function gallery(p) {
  await p.locator('#closeup-zoom').click();
  await p.locator('#gallery[open]').waitFor();
  const view = p.locator('#picture image'),
    version = p.locator('#photo-version');
  assert(await version.isHidden());
  assert.match(await view.getAttribute('href'), /\/works\/arch\.webp$/);
  await p.locator('#gallery [data-close]').click();
  await p.locator('#closeup-kind').selectOption('decor');
  assert.equal(await p.locator('#closeup-tabs button:visible').count(), 2);
  await p.locator('#closeup-zoom').click();
  assert.match(await view.getAttribute('href'), /\/views\/fins\.webp$/);
  await version.click();
  assert.match(await view.getAttribute('href'), /\/works\/fins\.webp$/);
  await version.click();
  assert.match(await view.getAttribute('href'), /\/views\/fins\.webp$/);
  await p.locator('#zoom-in').click();
  assert.equal(await p.locator('#zoom-level').innerText(), '150%');
  await p.locator('#zoom-reset').click();
  await p.locator('#gallery [data-close]').click();
  await p.locator('#closeup-prev').click();
  assert.equal(await p.locator('#closeup-index').innerText(), '02');
  await p.locator('#closeup-next').click();
  assert.equal(await p.locator('#closeup-index').innerText(), '01');
  await p.locator('#closeup-kind').selectOption('');
  await p.locator('#closeup-tabs button').first().focus();
  await p.keyboard.press('End');
  assert.equal(await p.locator('#closeup-index').innerText(), '10');
  await p.keyboard.press('Home');
  await p.locator('#closeup-list button').first().focus();
  await p.keyboard.press('ArrowRight');
  assert.equal(await p.locator('#closeup-photo .dot[aria-pressed=true]').innerText(), '2');
}
async function options(p, lang) {
  await p.goto(home(lang) + '#catalogue');
  const search = p.locator('#catalogue-search');
  for (const [word, code] of [
    ['黑立柱加玻璃', 'R20'],
    ['站厅玻璃分隔栏', 'R21'],
    ['镂空金属装饰格栅', 'C4']
  ]) {
    await search.fill(word);
    assert.equal(await p.locator('.catalogue-item .product-code').first().textContent(), code);
  }
  await search.fill('黑立柱加玻璃');
  await p.locator('.catalogue-item').first().click();
  const chips = p.locator('.type-option'),
    selected = chips.first();
  const expected = await selected.textContent();
  await selected.click();
  assert.equal(await selected.getAttribute('aria-pressed'), 'true');
  await chips.last().click();
  assert.equal(await selected.getAttribute('aria-pressed'), 'false');
  await chips.last().click();
  assert.equal(await p.locator('.type-option[aria-pressed=true]').count(), 0);
  await selected.click();
  await p.locator('#sheet-actions .primary').click();
  await p.locator('#sheet-actions .outline').click();
  assert.equal(await p.locator('.rfq-line input').first().inputValue(), expected);
  assert(await p.locator('#preview-order').isVisible());
  assert(await p.locator('#continue-submit').isHidden());
  await p.locator('#list [data-close]').first().click();
}
(async () => {
  const browser =
    engine === 'chrome'
      ? await engines.chromium.launch({ channel: 'chrome' })
      : await engines[engine].launch();
  try {
    for (const width of [320, 390, 768, 1024, 1440]) {
      const lang = [320, 1024].includes(width) ? 'en' : 'zh',
        p = await pageFor(browser, width);
      await p.goto(home(lang) + '#closeup');
      await p.locator('#closeup-tabs button').first().waitFor();
      assert.equal(await p.locator('#closeup-h').innerText(), lang === 'en' ? 'Site details' : '现场示意图');
      assert.equal(await p.locator('#closeup-tabs button').count(), 10);
      await audit(p, 'diagrams ' + width);
      await gallery(p);
      for (let i = 0; i < ids.length; i++) await checkDiagram(p, i);
      assert.equal(await p.locator('#closeup-meter').getAttribute('value'), '41');
      for (const id of ['M4', 'R20', 'C4']) {
        await p.goto(home(lang) + '#product-' + id);
        await p.locator('#sheet[data-product="' + id + '"]').waitFor();
        await audit(p, id + ' ' + width);
      }
      await p.goto(home(lang) + '?diagram=fins&point=3#closeup');
      await p.locator('#closeup-photo img[data-file=fins]').waitFor();
      assert.equal(await p.locator('#closeup-photo .dot[aria-pressed=true]').innerText(), '3');
      await p.locator('#closeup-copy-link').click();
      await p.waitForFunction(() => Boolean(window.copiedDiagram));
      assert.equal(
        await p.evaluate(() => window.copiedDiagram),
        home(lang) + '?diagram=fins&point=3#closeup'
      );
      await p.locator('#lang').click();
      assert.equal(await p.locator('#closeup-photo .dot[aria-pressed=true]').innerText(), '3');
      await options(p, lang);
      await p.close();
      console.log(
        'PASS',
        engine,
        width,
        '10 diagrams, 41 points, full-resolution sources, original view, options and RFQ'
      );
    }
    if (portable) {
      const p = await pageFor(browser, 390, true);
      await p.goto(pathToFileURL(path.resolve(portable, 'index.html')).href + '#closeup');
      for (const i of [0, 1, 2, 3, 4]) await checkDiagram(p, i, true);
      await p.locator('#closeup-zoom').click();
      await p.locator('#photo-version').click();
      assert.match(
        (await p.locator('#picture image').getAttribute('href')).slice(0, 22),
        /^data:image\/webp;base64/
      );
      await p.close();
      console.log('PASS', engine, 'standalone, no network');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(e => {
  console.error(e.stack.slice(0, 1300), errors.slice(0, 5));
  process.exitCode = 1;
});
