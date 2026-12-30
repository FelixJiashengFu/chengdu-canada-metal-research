/* Usage: node site/tests/domestic.cjs ../production ../offline [chromium|chrome|webkit|firefox]
   Projects in China: counts, filters, sources, export, retry, deadlines and layout. No outside requests. */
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

async function open(browser, url, { width = 1440, local = false, now, fail = 0 } = {}) {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    reducedMotion: 'reduce',
    locale: 'zh-CN',
    acceptDownloads: true,
    serviceWorkers: 'block'
  });
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async text => {
          window.fixtureLink = text;
        }
      }
    });
  });
  if (engine !== 'webkit') await context.addInitScript({ content: axe.source });
  const seen = [];
  await context.route('**/*', async route => {
    const target = new URL(route.request().url());
    if (target.protocol === 'blob:' || (local && target.protocol === 'file:')) return route.continue();
    if (target.origin !== origin) {
      issues.push(target.href);
      return route.abort();
    }
    seen.push(target.pathname);
    if (/china-projects(-en)?\.js$/.test(target.pathname) && fail-- > 0) return route.abort();
    const file = path.join(web, target.pathname);
    return route.fulfill({ body: await fs.readFile(file), contentType: types[path.extname(file)] });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  if (now) await page.clock.setFixedTime(new Date(now));
  page.on('pageerror', error => issues.push(error.message));
  await page.goto(url);
  return { page, seen, close: () => context.close() };
}
const total = page =>
  page
    .locator('#china-status')
    .innerText()
    .then(text => Number(text.match(/\d+/)?.[0]));
const ready = page => page.locator('.cn-row, .cn-none').first().waitFor();
async function csv(page) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator('#china-export').click()]);
  const text = (await fs.readFile(await file.path(), 'utf8')).replace(/^\uFEFF/, '').trim();
  return text.split('\r\n').map(line => line.slice(1, -1).split('","'));
}
async function fits(page, label) {
  const [content, view] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  assert(content <= view, label + ' overflows by ' + (content - view));
}

(async () => {
  const browser = await engines[engine === 'chrome' ? 'chromium' : engine].launch(
    engine === 'chrome' ? { channel: 'chrome' } : {}
  );
  const source = await fs.readFile(path.join(web, 'assets/china-projects.js'), 'utf8');
  const projects = JSON.parse(source.slice(source.indexOf('=') + 1).replace(/;\s*$/, ''));
  try {
    // The list is only requested when the visitor gets close to it.
    let run = await open(browser, origin + '/research.html', { now: '2026-12-29T12:00:00Z' });
    let p = run.page;
    assert(!run.seen.some(name => name.endsWith('china-projects.js')));
    await show(p, 'china');
    await ready(p);
    assert.equal(await total(p), projects.length);
    assert.equal(await p.locator('.cn-row').count(), Math.min(12, projects.length));
    // Every number in the table must equal the list it opens.
    const cells = p.locator('#china-matrix button:not(:disabled)');
    for (let i = 0; i < (await cells.count()); i++) {
      const n = Number(await cells.nth(i).innerText());
      await cells.nth(i).click();
      assert.equal(await total(p), n, 'cell ' + i);
    }
    // The last cell is the grand total, which clears both filters. Try the others next.
    assert(await p.locator('#china-reset').isHidden());
    for (const [id, key] of [['#china-area', 'a']]) {
      const values = await p
        .locator(id + ' option')
        .evaluateAll(list => list.map(o => o.value).filter(Boolean));
      let sum = 0;
      for (const value of values) {
        await p.locator(id).selectOption(value);
        const n = await total(p);
        assert.equal(n, projects.filter(row => row[key] === value).length);
        sum += n;
      }
      assert.equal(sum, projects.length);
      await p.locator(id).selectOption('');
    }
    let staged = 0;
    for (const value of ['act', 'won', 'build', 'plan']) {
      await p.locator('#china-stage').selectOption(value);
      staged += (await total(p)) || 0;
    }
    assert.equal(staged, projects.length);
    await p.locator('#china-stage').selectOption('');
    for (const [value, n] of [
      ['listed', projects.filter(row => row.l).length],
      ['inferred', projects.filter(row => !row.l).length]
    ]) {
      await p.locator('#china-basis').selectOption(value);
      assert.equal((await total(p)) || 0, n);
    }
    await p.locator('#china-reset').click();
    // Search matches words in any order and says so when nothing fits.
    await p.locator('#china-query').fill('成都 栏杆');
    assert((await total(p)) > 0);
    await p.locator('#china-query').fill('zzzz');
    assert.equal(await p.locator('.cn-row').count(), 0);
    assert(await p.locator('.cn-none').isVisible());
    assert(await p.locator('#china-export').isDisabled());
    await p.locator('#china-reset').click();
    // Show the remainder, open each row once and check its sources.
    while (await p.locator('#china-more').isVisible()) await p.locator('#china-more').click();
    assert.equal(await p.locator('.cn-row').count(), projects.length);
    await p.locator('.cn-row').evaluateAll(list =>
      list.forEach(row => {
        row.open = true;
      })
    );
    await p.waitForFunction(n => document.querySelectorAll('.cn-body').length === n, projects.length);
    const links = await p
      .locator('.cn-sources a')
      .evaluateAll(list => list.map(a => [a.href, a.rel, a.target]));
    assert.equal(
      links.length,
      projects.reduce((n, row) => n + row.u.length, 0)
    );
    assert(
      links.every(
        ([href, rel, target]) => /^https?:/.test(href) && rel.includes('noopener') && target === '_blank'
      )
    );
    const sold = await p.locator('.cn-products a').evaluateAll(list => list.map(a => a.getAttribute('href')));
    assert(sold.length && sold.every(href => /^\/#product-[RDCM]\d+$/.test(href)), sold[0]);
    if (engine !== 'webkit') {
      const found = await p.evaluate(() => axe.run('#china', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'] }));
      assert.deepEqual(
        found.violations.map(v => [v.id, v.nodes[0].html]),
        []
      );
    }
    // A copied link restores the same filters.
    await p.locator('#china-owner').selectOption('soe');
    await p.locator('#china-area').selectOption('SC');
    const expected = await total(p);
    await p.locator('#china-share').click();
    const shared = await p.evaluate(() => window.fixtureLink);
    assert.match(shared, /cn-owner=soe/);
    const rows = await csv(p);
    assert.equal(rows.length - 1, expected);
    assert(rows.every(row => row.length === rows[0].length));
    await run.close();
    run = await open(browser, shared, { now: '2026-12-29T12:00:00Z' });
    await ready(run.page);
    assert.equal(await total(run.page), expected);
    // English keeps the same filters and leaves no Chinese in the rows.
    await run.page.locator('#lang').click();
    await run.page.locator('#china-status', { hasText: /\d+ project/ }).waitFor();
    assert.equal(await total(run.page), expected);
    await run.page.locator('.cn-row summary').first().click();
    const english = await run.page.locator('.cn-row').first().locator('summary, dl').allInnerTexts();
    assert(
      !/[\u4e00-\u9fff]/.test(english.join('').replace(/Notice no\.[^\n]*\n[^\n]*/, '')),
      english.join('\n')
    );
    await run.close();
    // One project can be linked directly.
    const last = projects.at(-1).id;
    run = await open(browser, origin + '/en/research.html?cn=' + last, { now: '2026-12-29T12:00:00Z' });
    await run.page.locator('#china-' + last + '[open] .cn-body').waitFor();
    await run.close();
    // After the last deadline, old tenders leave the open group.
    const tenders = projects.filter(row => row.s === 'open').length;
    if (tenders) {
      run = await open(browser, origin + '/research.html?cn-stage=act', { now: '2028-01-01T12:00:00Z' });
      await ready(run.page);
      assert.equal((await total(run.page)) || 0, projects.filter(row => row.s === 'framework').length);
      assert.equal(await run.page.locator('#china-soon button').count(), 0);
      await run.close();
    }
    // A failed download can be retried.
    run = await open(browser, origin + '/research.html?cn-owner=soe', { fail: 1 });
    await run.page.locator('#china-message button').click();
    await ready(run.page);
    await run.close();
    // Layout at common widths, both languages.
    for (const width of [320, 390, 768, 921, 1024, 1191, 1440]) {
      for (const url of ['/research.html', '/en/research.html']) {
        run = await open(browser, origin + url, { width, now: '2026-12-29T12:00:00Z' });
        await show(run.page, 'china');
        await ready(run.page);
        await run.page.locator('.cn-row summary').first().click();
        await fits(run.page, url + ' ' + width);
        await show(run.page, 'china-rules');
        assert(await run.page.locator('#china-rules .cn-facts').first().isVisible());
        await fits(run.page, url + ' rules ' + width);
        await run.close();
      }
    }
    // The unpacked copy works from disk.
    run = await open(browser, pathToFileURL(path.resolve(offlineDir, 'index.html')).href, { local: true });
    await show(run.page, 'china');
    await ready(run.page);
    assert.equal(await total(run.page), projects.length);
    await run.close();
    assert.deepEqual(issues, []);
    console.log(
      'OK',
      projects.length,
      'projects, counts, filters, sources, export, retry, deadlines and layout in',
      engine
    );
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});
