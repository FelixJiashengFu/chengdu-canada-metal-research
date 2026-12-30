/* All pages and delayed/failing responses come from a local build.
   Usage: node site/tests/resilience.cjs ../company-release ../member-portal [chrome|webkit|firefox] */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const engines = require('playwright');
const [web, offline, engine = 'chrome'] = process.argv.slice(2);
if (!web || !offline) throw new Error('Pass production and member output directories');
const origin = 'https://www.cdlishengmetal.com';
const issues = [];
const root = path.resolve(web);
const local = name => pathToFileURL(path.resolve(offline, name)).href;
const release = name => origin + name;
const monthly = '/assets/market-monthly.js';

async function fixture(browser, width = 390, delay) {
  const p = await browser.newPage({
    viewport: { width, height: 844 },
    reducedMotion: 'reduce',
    locale: 'zh-CN',
    serviceWorkers: 'block',
    acceptDownloads: true
  });
  p.setDefaultTimeout(7000);
  p.on('pageerror', e => issues.push(e.message));
  await p.route('**/*', async route => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.protocol === 'file:' || url.protocol === 'blob:') return route.continue();
    const file = path.resolve(root, '.' + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : ''));
    if (req.method() !== 'GET' || url.origin !== origin || !file.startsWith(root + path.sep)) {
      issues.push('Unexpected request ' + url.pathname);
      return route.abort();
    }
    if (delay && url.pathname === monthly && !(await delay())) return route.abort();
    return route.fulfill({ path: file });
  });
  return p;
}

// Each part of the study is a view of its own. This opens one the way its tab does.
const show = (page, id) => page.evaluate(key => portalViews.open(key), id);

async function markets(browser) {
  let count = 0,
    finish,
    started;
  const requested = new Promise(resolve => {
    started = resolve;
  });
  const p = await fixture(browser, 1280, () => {
    count++;
    if (count === 1) return false;
    return new Promise(resolve => {
      finish = resolve;
      started();
    });
  });
  const loc = s => p.locator(s);
  await p.goto(release('/research.html'));
  assert.equal(count, 0);
  assert.equal(await loc('#market-table table').count(), 0);
  await show(p, 'market');
  const first = await loc('#headline-value').innerText();
  await loc('[data-mode=trade]').click();
  assert.equal(count, 0);
  await loc('#series-select').selectOption('700800');
  await loc('#market-message button').waitFor();
  assert(await loc('#market-export').isDisabled());
  assert(await loc('#market-results').isHidden());
  assert.match(await loc('#scope-desk summary').innerText(), /UWM/);
  await loc('#market-message button').click();
  await requested;
  await loc('#area-select').selectOption('ON');
  await loc('#lang').click();
  assert.equal(await loc('link[rel=canonical]').getAttribute('href'), release('/en/research.html'));
  assert.equal(count, 2, 'one pending monthly request across filter and language changes');
  await loc('[data-mode=invest]').click();
  await loc('#area-select').selectOption('E');
  await loc('#lang').click();
  const response = p.waitForResponse(r => new URL(r.url()).pathname === monthly);
  finish(true);
  await (await response).finished();
  await p.waitForLoadState('networkidle');
  assert.equal(await loc('#headline-value').innerText(), first);
  await loc('#series-select').selectOption('health');
  await loc('#market-results').waitFor();
  assert(await loc('#market-export').isEnabled());
  assert.equal(count, 2, 'loaded series should be reused');
  await loc('#detail-values summary').click();
  await loc('#market-table table').first().waitFor();
  await loc('#area-select').selectOption('QC');
  await loc('#market-rows [data-area=QC]').click();
  assert.equal(await loc('#area-select').inputValue(), 'E');
  if (engine === 'chrome')
    assert(await loc('#market-rows [data-area=QC]').evaluate(n => n === document.activeElement));
  await p.close();
  const deep = await fixture(browser);
  await deep.goto(release('/en/research.html?mode=trade&item=700800&basis=CN&area=ON#market'));
  await deep.locator('#market-results').waitFor();
  assert.equal(await deep.locator('#series-select').inputValue(), '700800');
  assert.match(await deep.locator('#plot-title').innerText(), /Ontario.*700800/);
  assert(await deep.locator('#market-export').isEnabled());
  await deep.close();
}

async function clocks(browser) {
  const p = await fixture(browser);
  const time = date => p.clock.setFixedTime(new Date(date));
  await time('2026-03-08T15:55:00Z');
  await p.goto(release('/en/research.html'));
  await p.keyboard.press('/');
  await p.locator('#find-input').fill('700800');
  await p.locator('#find-close').click();
  await p.keyboard.press('/');
  await p.locator('#finder[open]').waitFor();
  await p.locator('#find-close').click();
  await show(p, 'calls');
  const slider = p.locator('#clock-slider');
  const row = p.locator('.clock-row time');
  assert.equal(await slider.inputValue(), '1425');
  assert.match(await row.first().innerText(), /Sun.*23:45/);
  const strip = await p.locator('.clock-row .strip').first().elementHandle();
  await slider.fill('885');
  // Toronto and New York move to summer time overnight. Los Angeles has not yet, St. John’s already has.
  assert.match(await row.nth(3).innerText(), /01:45/);
  await slider.fill('915');
  assert.match(await row.nth(1).innerText(), /23:15/);
  assert.match(await row.nth(3).innerText(), /03:15/);
  assert.match(await row.nth(5).innerText(), /04:45/);
  assert(await strip.evaluate(n => n.isConnected));
  await time('2026-03-08T16:01:00Z');
  await p.locator('#clock-now').click();
  assert.match(await row.first().innerText(), /Mon.*00:00/);
  await time('2026-11-01T14:00:00Z');
  await p.locator('#clock-now').click();
  await slider.fill('825');
  assert.match(await row.nth(3).innerText(), /01:45/);
  await slider.fill('855');
  assert.match(await row.nth(3).innerText(), /01:15/);
  await show(p, 'facade');
  const part = await p.locator('.part.M4 polygon').first().elementHandle();
  await p.locator('#facade-slider').fill('0');
  const before = await p.locator('.part.M4').getAttribute('transform');
  await p.locator('#facade-slider').fill('100');
  assert.notEqual(await p.locator('.part.M4').getAttribute('transform'), before);
  assert(await part.evaluate(n => n.isConnected));
  const english = await p.locator('.part.M4 title').textContent();
  await p.locator('#lang').click();
  assert.notEqual(await p.locator('.part.M4 title').textContent(), english);
  await p.setViewportSize({ width: 700, height: 320 });
  await p.locator('#menu').click();
  await p.keyboard.press('Tab');
  if (engine === 'chrome') {
    assert(
      await p
        .locator('#primary a')
        .first()
        .evaluate(n => document.activeElement === n)
    );
    await p.keyboard.press('Shift+Tab');
    assert(await p.locator('#menu').evaluate(n => document.activeElement === n));
  }
  assert(await p.locator('#primary').evaluate(n => n.getBoundingClientRect().bottom <= innerHeight + 1));
  await p.close();
}

async function slides(browser) {
  const p = await fixture(browser);
  const next = p.locator('#hero-next');
  const image = suffix => p.locator('#hero-frame > img:last-child[src$="' + suffix + '"]');
  const previews = [];
  p.on('request', req => {
    if (req.url().endsWith('-guide.webp')) previews.push(new URL(req.url()).pathname.split('/').at(-1));
  });
  await p.goto(release('/'));
  for (const name of ['20', '33', 'grid']) {
    await next.click();
    await image(name + '-guide.webp').waitFor();
  }
  assert.deepEqual(previews, ['20-guide.webp', '33-guide.webp', 'grid-guide.webp']);
  await next.click();
  await p.locator('#hero-frame > picture:last-child').waitFor();
  await p.close();
  // Use a fresh context so a decoded preview in memory cannot mask the failure.
  const preview = '**/previews/20-guide.webp';
  const fallback = await fixture(browser);
  await fallback.route(preview, route => route.abort());
  await fallback.goto(release('/'));
  await fallback.locator('#hero-next').click();
  await fallback.locator('#hero-frame > img:last-child[src$="detail-20.webp"]').waitFor();
  await fallback.close();

  const blocked = await fixture(browser);
  await blocked.route(preview, route => route.abort());
  await blocked.route('**/station/detail-20.webp', route => route.abort());
  await blocked.goto(release('/'));
  const headline = blocked.locator('#hero-copy h1');
  const first = await headline.innerText();
  await blocked.locator('#hero-next').click();
  await blocked.locator('#message').filter({ hasText: '图片暂时无法载入' }).waitFor();
  assert.equal(await headline.innerText(), first);
  assert(await blocked.locator('#hero-frame picture img').evaluate(n => n.complete && n.naturalWidth > 0));
  assert.equal(await blocked.locator('#slide-steps button').first().getAttribute('aria-pressed'), 'true');
  await blocked.close();

  const burst = await fixture(browser);
  let resume;
  const hold = new Promise(resolve => {
    resume = resolve;
  });
  await burst.route(preview, async route => {
    await hold;
    await route.fallback();
  });
  await burst.goto(release('/'));
  const forward = burst.locator('#hero-next');
  await Promise.all([burst.waitForRequest(preview), forward.click()]);
  await forward.click();
  const finalPhoto = burst.locator('#hero-frame > img:last-child[src$="33-guide.webp"]');
  await finalPhoto.waitFor();
  const arrival = burst.waitForResponse(preview);
  resume();
  await (await arrival).finished();
  await burst.waitForLoadState('networkidle');
  assert(await finalPhoto.isVisible());
  assert.match(await burst.locator('#hero-copy h1').innerText(), /轨道交通/);
  await burst.close();
}

async function catalogue(browser) {
  const p = await fixture(browser);
  p.on('dialog', d => d.accept());
  await p.goto(release('/#catalogue'));
  const search = p.locator('#catalogue-search');
  const selected = p.locator('[data-compare-id=D3]');
  await selected.click();
  const card = await selected.elementHandle();
  await search.fill('R1');
  await search.fill('自动门');
  assert(await card.evaluate(n => n.isConnected));
  assert.equal(await selected.getAttribute('aria-pressed'), 'true');
  await p.locator('#sheet [data-close]').first().click();
  await p.locator('[data-open-list]:visible').first().click();
  const loc = s => p.locator(s);
  const original = Array.from({ length: 99 }, (_, i) => ({
    id: 'R1',
    spec: 'Piece ' + i,
    quantity: '0.1',
    unit: 'm'
  }));
  const upload = (rows, project = 'Project') =>
    loc('#draft-file').setInputFiles({
      name: 'draft.json',
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify({ format: 'lisheng-rfq-1', fields: [project, '', '', 'A\nB'], rows })
      )
    });
  await upload(original);
  await loc('[data-remove="98"]').waitFor({ state: 'attached' });
  const second = await loc('#lines .rfq-line').nth(1).elementHandle();
  await loc('[data-duplicate="0"]').click();
  assert.equal(await loc('.rfq-line').count(), 100);
  assert(await loc('#insert').isDisabled());
  assert(await second.evaluate(n => n === document.querySelector('#lines').children[2]));
  const fields = loc('.rfq-line').nth(2).locator('input');
  await fields.first().fill('Retain edited line');
  await fields.last().fill('0');
  await loc('#copy').click();
  await loc('#quantity-error-2').waitFor();
  await loc('[data-remove="0"]').click();
  assert.equal(await loc('.rfq-line').count(), 99);
  assert(await loc('#quantity-error-1').isVisible());
  await loc('#undo-remove').click();
  assert(await loc('#quantity-error-2').isVisible());
  assert.equal(await fields.first().inputValue(), 'Retain edited line');
  assert.equal(await fields.last().getAttribute('aria-describedby'), 'quantity-error-2');
  await fields.last().fill('0.100001');
  assert.match(await loc('#line-summary').innerText(), /10\.000001/);
  const changes = await loc('#lines').evaluate(container => {
    const ids = Array.from(container.querySelectorAll('[id]'), el => el.id);
    return (
      new Set(ids).size === ids.length &&
      [...container.children].every(
        (row, i) =>
          row.getAttribute('aria-labelledby') === 'line-name-' + i &&
          row.querySelector('[data-remove]').dataset.remove === String(i) &&
          row.querySelector('[data-duplicate]').dataset.duplicate === String(i)
      )
    );
  });
  assert(changes);
  await upload([{ ...original[0], spec: 'one\ntwo' }], 'Rejected');
  await loc('#message').filter({ hasText: '原清单已保留' }).waitFor();
  assert.equal(await loc('#project').inputValue(), 'Project');
  await p.keyboard.press('Escape');
  await loc('#lang').click();
  await loc('[data-open-list]:visible').first().click();
  assert.equal(await fields.first().inputValue(), 'Retain edited line');
  assert.match(await loc('[data-remove="2"]').getAttribute('aria-label'), /Remove line 3/);
  await p.close();
}

async function indexRetry(browser) {
  const p = await fixture(browser);
  const dir = path.resolve(offline);
  const prefix = 'https://member.test/';
  let count = 0;
  let releaseIndex;
  const delayed = new Promise(resolve => {
    releaseIndex = resolve;
  });
  await p.route(prefix + '**', async route => {
    const req = route.request();
    const url = new URL(req.url());
    const file = path.resolve(dir, '.' + url.pathname);
    assert.equal(req.method(), 'GET');
    assert(file.startsWith(dir + path.sep));
    if (url.pathname === '/assets/search-index.js') {
      count++;
      if (count === 1) return route.abort();
      await delayed;
    }
    return route.fulfill({ path: file });
  });
  await p.goto(prefix + 'index.html');
  assert.equal(count, 0);
  await p.keyboard.press('/');
  const retry = p.locator('#results button').filter({ hasText: '重新载入索引' });
  await retry.waitFor();
  assert((await p.locator('#results a').count()) > 0);
  await Promise.all([p.waitForRequest(req => req.url().endsWith('/assets/search-index.js')), retry.click()]);
  await p.locator('#query').fill('ON-003');
  await p.keyboard.press('Enter');
  await p.locator('#query').fill('QC-001');
  releaseIndex();
  await p.locator('#results .hit').first().waitFor();
  assert(await p.locator('#lookup').isVisible(), 'editing the query must cancel the earlier Enter');
  assert.match(await p.locator('#results .hit').first().getAttribute('href'), /QC-001$/);
  await p.keyboard.press('Escape');
  await p.keyboard.press('/');
  await p.locator('#lucky').click();
  await p.locator('#search-status').filter({ hasText: '抽到' }).waitFor();
  assert.equal(count, 2);
  await p.close();
}

async function readers(browser) {
  const p = await fixture(browser);
  await p.goto(local('index.html'));
  assert.equal(await p.locator('#market-table table').count(), 0);
  assert.equal(
    await p.evaluate(() =>
      performance.getEntriesByType('resource').some(r => r.name.includes('search-index.js'))
    ),
    false
  );
  await p.keyboard.press('/');
  await p.locator('#query').fill('ON-003');
  await p.keyboard.press('Enter');
  await p.locator('#profile[open]').waitFor();
  assert.match(await p.locator('#modalTitle').innerText(), /Alumicor/);
  await p.keyboard.press('Escape');
  await p.locator('#portal-home,.portal-home').first().click();
  await p.locator('#query').waitFor({ state: 'attached' });
  await show(p, 'market');
  await p.locator('[data-mode=trade]').click();
  await p.locator('#series-select').selectOption('700800');
  assert(await p.locator('#market-results').isVisible());
  await p.goto(local('guide/index.html'));
  await p.locator('#finder').click();
  await p.locator('#keyword').fill('的');
  assert.equal(await p.locator('#found .hit').count(), 40);
  await p.locator('#found button').click();
  assert.equal(await p.locator('#found .hit').count(), 80);
  await p.keyboard.press('Escape');
  await p.locator('#topnav a[href="#finance"]').click();
  const ledger = p.locator('.ledger tbody tr');
  assert.equal(await ledger.count(), 0);
  await p.locator('#v-periods_4w').fill('100');
  await p.locator('.ledger summary').click();
  await ledger.first().waitFor();
  assert.equal(await ledger.count(), 602);
  await p.locator('#v-periods_4w').fill('2');
  assert.equal(await ledger.count(), 14);
  await p.locator('#plot').focus();
  await p.keyboard.press('End');
  const end = await p.locator('#plotlegend').innerText();
  assert.match(end, /留置释放/);
  await p.keyboard.press('Home');
  assert.match(await p.locator('#plotlegend').innerText(), /第 0 天/);
  await p.locator('#v-days').fill('95');
  await p.locator('#plot').focus();
  await p.keyboard.press('ArrowRight');
  assert.match(await p.locator('#plotlegend').innerText(), /第 7 天/);
  await p.close();
}

(async () => {
  const browser =
    engine === 'chrome'
      ? await engines.chromium.launch({ channel: 'chrome' })
      : await engines[engine].launch();
  try {
    for (const run of [markets, clocks, slides, catalogue, indexRetry, readers]) {
      await run(browser);
      console.log('PASS', engine, run.name);
    }
    assert.deepEqual(issues, []);
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
