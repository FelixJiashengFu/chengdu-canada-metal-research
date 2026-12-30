/* Usage: node site/tests/research.cjs ../production ../offline [chromium|chrome|webkit]
   The production URL is served entirely from disk. No requests leave the browser. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const engines = require('playwright');
const axe = require('axe-core');
const [publicDir, offlineDir, engine = 'chromium'] = process.argv.slice(2);
const origin = 'https://www.cdlishengmetal.com';
const web = path.resolve(publicDir);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.avif': 'image/avif'
};
const issues = [];
// Each part of the study is a view of its own. This opens one the way its tab does.
const show = (page, id) => page.evaluate(key => portalViews.open(key), id);
const shown = page => page.evaluate(() => portalViews.current.id);
let scans = 0;
async function open(browser, width, local = false, deny = false) {
  const context = await browser.newContext({
    serviceWorkers: 'block',
    viewport: { width, height: 880 },
    reducedMotion: 'reduce',
    locale: 'zh-CN',
    hasTouch: width < 500,
    acceptDownloads: true
  });
  // Isolated test double: never read or write the system clipboard.
  await context.addInitScript(fail => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async text => {
          if (fail) throw new Error('Clipboard not available');
          window.fixtureLink = text;
        }
      }
    });
  }, deny);
  if (engine !== 'webkit') await context.addInitScript({ content: axe.source });
  await context.route('**/*', async route => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.protocol === 'blob:' || (local && url.protocol === 'file:')) return route.continue();
    if (req.method() !== 'GET' || url.origin !== origin || local) {
      issues.push('external ' + url.origin + url.pathname);
      return route.abort();
    }
    const filename = path.resolve(web, '.' + url.pathname);
    if (!filename.startsWith(web + path.sep)) throw new Error('Non-site path');
    try {
      return await route.fulfill({
        body: await fs.readFile(filename),
        contentType: types[path.extname(filename)]
      });
    } catch (e) {
      issues.push(e.message);
      return route.abort();
    }
  });
  const p = await context.newPage();
  p.setDefaultTimeout(11000);
  p.on('pageerror', e => issues.push([p.url(), e.message]));
  p.on('console', e => {
    if (e.type() === 'error') issues.push([p.url(), e.text().slice(0, 180)]);
  });
  p.on('response', r => {
    if (r.status() >= 400) issues.push([r.url(), r.status()]);
  });
  return p;
}
async function fit(p, label, audit = false) {
  await p.evaluate(() => document.fonts.ready);
  const sizes = await p.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll('dialog[open]')].map(
      el => el.scrollWidth - el.clientWidth
    )
  );
  assert(Math.max(...sizes) <= 1, label + ' overflow ' + sizes);
  if (audit && engine !== 'webkit') {
    scans++;
    const violations = await p.evaluate(async () =>
      (await axe.run()).violations.map(v => [v.id, v.nodes.slice(0, 4).map(n => n.target)])
    );
    if (violations.length) issues.push([label, violations]);
  }
}
async function csv(p, selector) {
  const [file] = await Promise.all([p.waitForEvent('download'), p.locator(selector).click()]);
  assert.equal(await file.failure(), null);
  const contents = await fs.readFile(await file.path(), 'utf8');
  assert(contents.startsWith('\uFEFF'));
  return contents
    .trim()
    .split(/\r?\n/)
    .map(line => line.slice(1, -1).split('","'));
}
async function checkViews(browser, width) {
  const p = await open(browser, width, false, width === 320),
    loc = s => p.locator(s),
    click = s => loc(s).click();
  const text = s => loc(s).innerText(),
    count = () => text('#match-outcome strong');
  const audit = width === 320 || width === 1440;
  await p.goto(origin + '/research.html');
  await fit(p, 'start ' + width, audit);
  assert.equal(await text('#headline-value strong'), '456.69');
  assert.equal(await count(), '69');
  assert.equal(await loc('.region').count(), 6);
  await show(p, 'provinces');
  const mapTree = await loc('.atlas').ariaSnapshot();
  assert.match(mapTree, /安大略/);
  assert.match(mapTree, /189/);
  await show(p, 'market');
  await fit(p, 'market ' + width, audit);
  await click('#market .brief-link');
  assert.equal(new URL(p.url()).pathname, '/market-brief.html');
  await fit(p, 'brief ' + width, audit);
  assert.equal(await loc('.sheet').count(), 6);
  await click('#summary .points section:nth-child(2) a');
  await loc('#scope-desk').waitFor({ state: 'visible' });
  assert.equal(await loc('#series-select').inputValue(), '761010');
  assert.equal(await loc('#basis-select').inputValue(), 'CN');
  assert.equal(await text('#headline-value strong'), '2007.64');
  await click('#scope-desk summary');
  assert.equal(await loc('#scope-detail section').count(), 3);
  assert.match(await text('#scope-detail'), /铝挤压材/);
  await click('#detail-values summary');
  await click('#market-method summary');
  await click('#market-rows [data-area="QC"]');
  assert.equal(await loc('#area-select').inputValue(), 'QC');
  await fit(p, 'imports ' + width, audit);
  await loc('#period-select').selectOption('custom');
  await loc('#period-from').selectOption('2026-10');
  assert.equal(await loc('#period-to').inputValue(), '2026-10');
  assert.equal(await loc('#plot-index').isHidden(), true);
  assert(!/NaN|Infinity/.test(await loc('#plot-svg').innerHTML()));
  await loc('#period-from').selectOption('2026-03');
  await loc('#period-to').selectOption('2026-06');
  await loc('#plot-index').focus();
  await p.keyboard.press('Home');
  assert.match(await text('#plot-readout'), /2026-03/);
  await p.keyboard.press('End');
  assert.match(await text('#plot-readout'), /2026-06/);
  await click('#lang');
  assert.equal(await loc('html').getAttribute('lang'), 'en');
  assert.equal(new URL(p.url()).pathname, '/en/research.html');
  assert.equal(await loc('#match-depth').inputValue(), 'direct');
  assert.equal(await loc('#series-select').inputValue(), '761010');
  assert.match(await text('#scope-detail'), /extrusions/);
  assert.equal(await loc('.corporate').getAttribute('href'), '/en/');
  await click('#market-share');
  const shared = async id =>
    width === 320 ? loc('#' + id + '-message input').inputValue() : p.evaluate(() => window.fixtureLink);
  const link = await shared('market'),
    url = new URL(link);
  assert.equal(url.searchParams.get('from'), '2026-03');
  assert.equal(url.searchParams.get('to'), '2026-06');
  assert.equal(url.searchParams.get('area'), 'QC');
  const saved = await text('#headline-value');
  await p.goto(link);
  assert.equal(await text('#headline-value'), saved);
  await loc('#period-select').selectOption('ytd');
  const exported = await csv(p, '#market-export');
  assert.equal(exported.length, 89);
  assert(exported.every(row => row.length === 21));
  assert.equal(exported[1][9], '20076431');
  assert.equal(exported[1][14], '107966451');
  assert(!exported.some(row => row.some(cell => cell.includes('ON-003'))));
  await loc('#area-select').selectOption('NL');
  assert.equal(await text('#headline-value strong'), '—');
  assert.match(await text('#data-note'), /No value/);
  await loc('#basis-select').selectOption('world');
  assert.match(await text('#data-note'), /selected 1\/10/);
  await click('[data-mode="locations"]');
  assert.equal(await loc('#period-field').isHidden(), true);
  await loc('#area-select').selectOption('E');
  assert.equal(await text('#headline-value strong'), '274');
  await loc('#series-select').selectOption('238150');
  assert.equal(await text('#headline-value strong'), '812');
  await loc('#basis-select').selectOption('b3');
  await fit(p, 'size bands ' + width, audit);
  await click('[data-mode="invest"]');
  await loc('#basis-select').selectOption('real');
  assert.match(await text('#headline-value'), /-1.89%/);
  await show(p, 'match');
  await loc('#match-kit').selectOption('tender');
  assert.equal(await count(), '0');
  await click('#pack summary');
  assert.match(await text('#pack-results h4'), /4 profiles/);
  await loc('#pack-area').selectOption('ON');
  assert.match(await text('#pack-results h4'), /5 profiles/);
  await click('#match-share');
  const packView = await shared('match');
  assert.equal(new URL(packView).searchParams.get('pack'), 'ON');
  await p.goto(packView);
  assert.equal(await loc('#pack').getAttribute('open'), '');
  const parts = await csv(p, '.save-pack');
  assert.equal(parts.length, 6);
  assert(parts.slice(1).every(row => row[1] === 'ON' && row[7] === ''));
  await loc('#pack-area').selectOption('QC');
  assert.match(await text('#pack-results .missing-parts'), /Galvanized plates/);
  await fit(p, 'pack ' + width, audit);
  await click('#match-next .match-cta');
  assert.equal(await loc('#match-rule').inputValue(), 'any');
  assert.equal(await count(), '188');
  await click('#match-reset');
  await loc('#match-depth').selectOption('related');
  assert.equal(await count(), '143');
  await loc('#match-depth').selectOption('direct');
  await loc('#product-matrix input[value="M4"]').check();
  assert.equal(await count(), '8');
  await click('#match-share');
  const shortlist = await shared('match');
  assert.equal(new URL(shortlist).searchParams.get('items'), 'CW,M4,M7');
  await p.goto(shortlist);
  assert.equal(await count(), '8');
  const products = await csv(p, '#match-export');
  assert.equal(products[1][8], '8');
  assert.equal(products.length, 8);
  await click('#lang');
  assert.equal(await count(), '8');
  await click('#open-finder');
  await loc('#find-input').fill('no-such-facade-2817');
  assert.equal(await loc('#find-results button').count(), 0);
  await loc('#find-input').fill('700800');
  await p.keyboard.press('Enter');
  assert.equal(await shown(p), 'view-market');
  assert.equal(await loc('#series-select').inputValue(), '700800');
  assert.match(await text('#scope-desk summary'), /UWM/);
  await p.keyboard.press('Control+k');
  await loc('#find-input').fill('LMIA');
  await p.keyboard.press('Enter');
  assert.equal(await shown(p), 'view-terms');
  assert.match(await text('#term-panel h3'), /LMIA/);
  await click('#open-finder');
  await loc('#find-input').fill('Quebec');
  await p.keyboard.press('Enter');
  assert.equal(await shown(p), 'view-provinces');
  assert.match(await text('#mix-name'), /魁北克/);
  await fit(p, 'province ' + width, audit);
  await click('#province-detail .province-market button >> nth=1');
  assert.equal(await shown(p), 'view-market');
  assert.equal(await loc('#area-select').inputValue(), 'QC');
  assert.equal(await loc('#series-select').inputValue(), '761010');
  await click('#lang');
  await fit(p, 'english province ' + width, audit);
  await click('#market .brief-link');
  assert.equal(new URL(p.url()).pathname, '/en/market-brief.html');
  await click('#industry tbody a >> nth=0');
  await loc('#series-select option[value="332321"]').waitFor({ state: 'attached' });
  assert.equal(await loc('#series-select').inputValue(), '332321');
  assert.equal(await loc('html').getAttribute('lang'), 'en');
  await p.goto(origin + '/research.html?lang=en&mode=constructor&area=XX&item=__proto__&items=BAD&depth=foo');
  assert.equal(await loc('#series-select').inputValue(), 'nonres');
  assert.equal(await count(), '69');
  await p.context().close();
}
async function reader(browser) {
  const p = await open(browser, 390, true);
  const base = pathToFileURL(path.resolve(offlineDir, 'index.html')).href;
  await p.goto(base + '#match');
  await p.locator('#match-next .match-cta').click();
  await p.locator('#companyRows tbody tr').first().waitFor();
  assert.match(await p.locator('#resultCount').innerText(), /69 条分省记录.*65 个经营组合/);
  const evidence = await csv(p, '#bundle-export');
  assert.equal(evidence.length, 139);
  assert(evidence.every(row => row.length === 19));
  for (const id of ['ON-118', 'QC-083']) {
    const r = evidence.find(row => row[1] === id && row[9] === 'M7');
    assert.equal(r[12], 'S0384');
    assert.equal(r[16], '补充出处');
    assert.match(r[17], /architectural-windows/);
  }
  await p.locator('#bundle-products input[value="M4"]').check();
  assert.match(await p.locator('#resultCount').innerText(), /8 条分省记录.*7 个经营组合/);
  await p.locator('#companyRows [data-company="ON-005"]').click();
  assert.match(await p.locator('.review-block').innerText(), /2026-12-29/);
  await fit(p, 'supplement');
  await p.keyboard.press('Escape');
  await p.locator('#reset').click();
  assert.match(await p.locator('#resultCount').innerText(), /400 条/);
  await p.goto(base);
  await p.keyboard.press('/');
  await p.locator('#query').fill('761010');
  await p.keyboard.press('Enter');
  await p.locator('#scope-desk').waitFor({ state: 'visible' });
  assert.equal(await p.locator('#series-select').inputValue(), '761010');
  await p.locator('.brief-link').click();
  await p.locator('#summary .points section:nth-child(3) a').click();
  assert.equal(await p.locator('#match-outcome strong').innerText(), '8');
  await p.context().close();
}
(async () => {
  const b =
    engine === 'chrome'
      ? await engines.chromium.launch({ channel: 'chrome' })
      : await engines[engine].launch();
  try {
    for (const w of [320, 390, 768, 1024, 1440]) {
      await checkViews(b, w);
      console.log('PASS research flow', w);
    }
    if (offlineDir) await reader(b);
    assert.deepEqual(issues, []);
    console.log(
      'PASS',
      engine,
      'research links, query validation, export, filters, CSV evidence and',
      scans,
      'axe scans'
    );
  } finally {
    if (issues.length) console.error(JSON.stringify(issues).slice(0, 1800));
    await b.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
