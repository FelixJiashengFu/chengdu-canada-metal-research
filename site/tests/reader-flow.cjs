/* Local fixtures only. Run with node site/tests/reader-flow.cjs ../production ../offline [chrome|webkit|firefox].
   Use the repository root as the second argument to test checkout links. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const engines = require('playwright');
const [web, bundle, channel = 'chrome'] = process.argv.slice(2);
if (!web || !bundle) throw Error('Pass production and offline directories.');
const online = 'https://www.cdlishengmetal.com';
const local = 'https://directory.test';
const checkout = fs.existsSync(path.resolve(bundle, 'site/generated/guide.html'));
const errors = [];
// Each part of the study is a view of its own. This opens one the way its tab does.
const show = (page, id) => page.evaluate(key => portalViews.open(key), id);

async function fixture(browser, intercept) {
  const page = await browser.newPage({
    viewport: { width: 320, height: 740 },
    hasTouch: true,
    locale: 'zh-CN',
    reducedMotion: 'reduce',
    serviceWorkers: 'block'
  });
  page.setDefaultTimeout(6000);
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', async route => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.protocol === 'blob:' || url.protocol === 'data:') return route.continue();
    const base = path.resolve(url.origin === online ? web : bundle);
    const file = path.resolve(base, '.' + url.pathname);
    if (
      ![online, local].includes(url.origin) ||
      req.method() !== 'GET' ||
      !file.startsWith(base + path.sep)
    ) {
      errors.push(req.url());
      return route.abort();
    }
    if (intercept && (await intercept(route, url))) return;
    return route.fulfill({ path: file });
  });
  return page;
}

async function market(browser) {
  let failed = false;
  const p = await fixture(browser, async (route, url) => {
    if (failed || !url.pathname.endsWith('/market-monthly.js')) return false;
    failed = true;
    await route.abort();
    return true;
  });
  // Keep delayed writes entirely inside the isolated test page.
  await p.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: () =>
          new Promise((resolve, reject) => {
            window.copyDone = resolve;
            window.copyDenied = () => reject(new Error('Simulated unavailable clipboard'));
          })
      }
    });
  });
  const l = s => p.locator(s);
  await p.goto(online + '/research.html#market');
  await l('#market-share').click();
  await l('#series-select').selectOption('health');
  const retry = l('#market-message button');
  await retry.waitFor();
  await p.evaluate(() => window.copyDone());
  assert(await retry.isVisible(), 'a late success must not remove retry');
  assert(await l('#market-export').isDisabled());
  await retry.click();
  await l('#market-results').waitFor();
  assert(await l('#market-export').isEnabled());
  await show(p, 'match');
  await l('#match-share').click();
  await l('#pack summary').click();
  await l('#pack-results h4').waitFor();
  await p.evaluate(() => window.copyDenied());
  assert.equal(await l('#match-message input').count(), 0, 'no fallback for an obsolete link');
  await show(p, 'market');
  await l('#market-share').click();
  await p.evaluate(() => window.copyDenied());
  assert.match(await l('#market-message input').inputValue(), /item=health/);
  await l('#period-select').selectOption('custom');
  await l('#period-from').selectOption('2026-10');
  assert(await l('#plot-index').isHidden());
  await l('#period-from').selectOption('2026-08');
  await l('#plot-index').focus();
  await p.keyboard.press('Home');
  await p.setViewportSize({ width: 740, height: 320 });
  await p.waitForFunction(
    () =>
      Math.abs(
        document.querySelector('#plot-svg svg').viewBox.baseVal.width -
          document.querySelector('#plot').clientWidth
      ) <= 1
  );
  assert.match(await l('#plot-readout').innerText(), /2026-08/);
  await show(p, 'facade');
  await l('#part-panel .round').first().focus();
  for (let i = 0; i < 2; i++) {
    await p.keyboard.press('Enter');
    assert(
      await l('#part-panel .round')
        .first()
        .evaluate(n => document.activeElement === n)
    );
  }
  await show(p, 'terms');
  await l('#term-search').fill('not-a-term-31937');
  assert.equal(await l('#term-panel h3').count(), 0);
  await l('#term-search').fill('LMIA');
  assert.match(await l('#term-panel h3').innerText(), /LMIA/);
  await p.setViewportSize({ width: 320, height: 740 });
  await l('#term-search').fill('');
  await l('#term-list .term').last().tap();
  await p.waitForFunction(() => {
    const title = document.querySelector('#term-panel h3').getBoundingClientRect();
    return title.top >= 0 && title.bottom < innerHeight;
  });
  await show(p, 'journey');
  const chapters = await l('#chapter-columns .column').evaluateAll(items =>
    items.map(n => n.getBoundingClientRect().width)
  );
  assert.equal(chapters.length, 17);
  assert(Math.min(...chapters) >= 35, 'chapter targets must remain usable on a 320px screen');
  await l('#chapter-columns .column').last().tap();
  assert.match(await l('#chapter-panel').innerText(), /第 17 章/);
  await p.close();
}

async function brief(browser) {
  const p = await fixture(browser);
  for (const lang of ['', 'en/']) {
    await p.goto(online + '/' + lang + 'market-brief.html');
    for (const width of [320, 390]) {
      await p.setViewportSize({ width, height: 760 });
      assert.equal(await p.locator('.sheet').count(), 6);
      const failures = await p.locator('.scroll').evaluateAll(scrollers => {
        const bad = [];
        for (const s of scrollers) s.scrollLeft = s.scrollWidth;
        for (const s of scrollers) {
          const row = s.querySelector('tbody tr'),
            first = row.cells[0];
          const name = s.closest('article').id;
          if (first.getBoundingClientRect().right > row.lastElementChild.getBoundingClientRect().left + 1)
            bad.push(name + ' obscured value');
          if (
            name === 'regions' &&
            first.getBoundingClientRect().right >
              row.cells[row.cells.length - 2].getBoundingClientRect().left + 1
          )
            bad.push(name + ' obscured comparison');
          if (s.querySelector('caption').getBoundingClientRect().left < s.getBoundingClientRect().left - 1)
            bad.push(name + ' hidden units');
          if (first.querySelector('a').getBoundingClientRect().height < 43) bad.push(name + ' tap area');
          if (first.clientWidth < 50 || first.scrollWidth > first.clientWidth + 1)
            bad.push(name + ' unreadable label');
        }
        if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('page overflow');
        return bad;
      });
      assert.deepEqual(failures, [], lang + ' brief ' + width);
    }
    await p.locator('#regions tbody a').first().click();
    await p.locator('#area-select option[value="ON"]').waitFor({ state: 'attached' });
    assert.equal(await p.locator('#area-select').inputValue(), 'ON');
    assert.equal(await p.locator('html').getAttribute('lang'), lang ? 'en' : 'zh-Hans');
  }
  await p.close();
}

async function monthlyTimeout(browser) {
  let attempts = 0,
    release;
  const held = new Promise(resolve => {
    release = resolve;
  });
  const p = await fixture(browser, async (route, url) => {
    if (!url.pathname.endsWith('/market-monthly.js') || ++attempts !== 1) return false;
    await held;
    await route.abort().catch(() => {});
    return true;
  });
  await p.clock.install();
  await p.goto(online + '/research.html#market');
  await Promise.all([
    p.waitForRequest(r => new URL(r.url()).pathname.endsWith('/market-monthly.js')),
    p.locator('#series-select').selectOption('health')
  ]);
  await p.clock.fastForward(16000);
  await p.locator('#market-message button').click();
  await p.locator('#market-results').waitFor();
  release();
  assert.equal(attempts, 2);
  assert.equal(await p.locator('#series-select').inputValue(), 'health');
  assert(await p.locator('#market-export').isEnabled());
  await p.close();
}

async function search(browser) {
  let requests = 0,
    release;
  const delayed = new Promise(resolve => {
    release = resolve;
  });
  const p = await fixture(browser, async (route, url) => {
    if (!url.pathname.endsWith('/search-index.js') || ++requests !== 1) return false;
    await delayed;
    await route.abort().catch(() => {});
    return true;
  });
  await p.clock.install();
  await p.goto(local + '/index.html');
  assert.equal(requests, 0);
  await Promise.all([p.waitForRequest(r => r.url().endsWith('/search-index.js')), p.keyboard.press('/')]);
  await p.locator('#query').fill('ON-003');
  await p.keyboard.press('Enter');
  await p.clock.fastForward(16000);
  await p.locator('#results button').filter({ hasText: '重新载入索引' }).waitFor();
  assert((await p.locator('#results a').count()) > 0);
  await p.locator('#results button').first().click();
  const first = p.locator('#results a').first();
  await first.waitFor();
  release();
  assert.match(await first.getAttribute('href'), /#ON-003$/);
  assert.equal(requests, 2);
  assert(await p.locator('#lookup').isVisible(), 'an expired Enter must not navigate');
  await p.keyboard.press('Enter');
  await p.locator('#profile[open]').waitFor();
  assert.match(await p.locator('#modalTitle').innerText(), /Alumicor/);
  await p.close();
}

async function guide(browser) {
  const p = await fixture(browser);
  const mayLeave = () => p.evaluate(() => dispatchEvent(new Event('beforeunload', { cancelable: true })));
  await p.goto(local + (checkout ? '/site/generated/guide.html' : '/guide/index.html') + '#tasks');
  assert(await mayLeave());
  await p.locator('#step').selectOption('10');
  await p.locator('#flag').selectOption('new');
  const tick = p.locator('.task:visible .tick').first();
  assert.equal(await p.locator('.task:visible').count(), 12);
  await tick.check();
  assert.equal(await p.locator('.task:visible').count(), 11);
  assert(!(await mayLeave()), 'unexported checks require a warning');
  await p.locator('#flag').selectOption('unproved');
  assert.equal(await p.locator('.task:visible').count(), 1);
  await p.locator('.task:visible .memo').fill('示例');
  await p.keyboard.press('Tab');
  assert.equal(await p.locator('.task:visible').count(), 0);
  await Promise.all([p.waitForEvent('download'), p.locator('#export').click()]);
  assert(await mayLeave());
  await p.locator('#topnav a[href="#finance"]').click();
  const first = p.locator('#delays tr:first-child td').first();
  assert.match(await first.innerText(), /第 63 天/);
  await p.locator('#v-quote').fill('0');
  assert.equal(await first.innerText(), '无进度实收');
  await p.locator('#v-quote').fill('');
  await p.locator('#v-holdback').evaluate(n => (n.closest('details').open = true));
  for (const field of ['holdback', 'withhold']) {
    await p.locator('#v-' + field).fill('100');
    assert.equal(await first.innerText(), '无进度实收');
    await p.locator('#v-' + field).fill('0');
    assert.match(await first.innerText(), /第 63 天/);
  }
  // Dates can reorder events without changing the number of rows. Check the
  // updated ledger against the CSV produced from the model, including cents.
  await p.locator('#v-periods_4w').fill('100');
  await p.locator('.ledger summary').click();
  const ledger = p.locator('#ledger tr');
  await ledger.first().waitFor();
  const initial = await ledger.first().elementHandle();
  await p.locator('#v-days').fill('65');
  await p.locator('#v-quote').fill('1000000');
  await p.locator('#v-cash_collateral_CAD').fill('50000');
  assert(await initial.evaluate(n => n.isConnected), 'a price change must not rebuild the full ledger');
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#savecsv').click()]);
  const rows = fs
    .readFileSync(await download.path(), 'utf8')
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map(row => row.split(','));
  assert.equal(rows.length, 602);
  const actual = await ledger.evaluateAll(trs =>
    trs.map(tr => Array.from(tr.cells, td => td.textContent.replaceAll(',', '')))
  );
  assert.deepEqual(actual, rows);
  await p.close();
}
(async () => {
  const b =
    channel === 'chrome' ? await engines.chromium.launch({ channel }) : await engines[channel].launch();
  try {
    for (const check of [market, brief, monthlyTimeout, search, guide]) {
      await check(b);
      console.log('PASS', channel, check.name);
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
