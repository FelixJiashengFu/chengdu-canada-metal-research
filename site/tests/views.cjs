/* Usage: node site/tests/views.cjs ../production ../offline [chrome|chromium|webkit|firefox]
   The sideways views, the United States section and the three-market comparison. No outside requests. */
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
let scans = 0;

async function open(browser, url, { width = 1440, height = 900, motion = 'reduce', local = false, ...rest } = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    reducedMotion: motion,
    locale: 'zh-CN',
    acceptDownloads: true,
    serviceWorkers: 'block',
    ...rest
  });
  if (engine !== 'webkit' && rest.javaScriptEnabled !== false) await context.addInitScript({ content: axe.source });
  await context.route('**/*', async route => {
    const target = new URL(route.request().url());
    if (target.protocol === 'blob:' || (local && target.protocol === 'file:')) return route.continue();
    if (target.origin !== origin) {
      issues.push(target.href);
      return route.abort();
    }
    const file = path.join(web, target.pathname);
    return route.fulfill({ body: await fs.readFile(file), contentType: types[path.extname(file)] });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', error => issues.push(error.message));
  page.on('console', m => m.type() === 'error' && issues.push(m.text().slice(0, 200)));
  await page.goto(url);
  if (rest.javaScriptEnabled !== false) await page.evaluate(() => document.fonts.ready);
  return page;
}
const current = page =>
  page.evaluate(() => [...document.querySelectorAll('.view.on')].map(view => view.id).join());
const still = page =>
  page.waitForFunction(
    () => !document.querySelector('.sliding') && document.querySelectorAll('.view.on').length === 1
  );
const lefts = page =>
  page.evaluate(() =>
    Object.fromEntries(
      [...document.querySelectorAll('.view.on, .view.leaving')].map(v => [v.id, v.getBoundingClientRect().left])
    )
  );
const at = async (page, id) => {
  await still(page);
  assert.equal(await current(page), id);
};

async function sliding(browser) {
  const p = await open(browser, origin + '/research.html', { motion: 'no-preference' });
  await at(p, 'view-home');
  // The bar is white and stays where it is.
  assert.equal(await p.locator('.sitehead').evaluate(n => getComputedStyle(n).backgroundColor), 'rgb(255, 255, 255)');
  const bar = await p.locator('.sitehead').boundingBox();
  // Forward: the old view leaves to the left and the new one comes from the right.
  await p.evaluate(() => document.querySelector('#primary [data-group=us]').click());
  await p.waitForFunction(() => document.querySelector('#view-home').getBoundingClientRect().left < -20);
  let seen = await lefts(p);
  assert(seen['view-home'] < 0 && seen['view-us'] > 0, JSON.stringify(seen));
  await at(p, 'view-us');
  assert.equal(new URL(p.url()).hash, '#us');
  assert.equal(await p.evaluate(() => scrollY), 0);
  assert.deepEqual(await p.locator('.sitehead').boundingBox(), bar);
  assert.match(await p.title(), /^美国 · 市场 \| /);
  // Back: the other way round, and to the place that was left.
  await p.evaluate(() => scrollTo({ top: 640, behavior: 'instant' }));
  await p.waitForFunction(() => history.state?.top === 640);
  await p.locator('#secondary a[href="#us-duty"]').click();
  await at(p, 'view-us-duty');
  await p.goBack({ waitUntil: 'commit' });
  await p.waitForFunction(() => document.querySelector('#view-us-duty').getBoundingClientRect().left > 20);
  seen = await lefts(p);
  assert(seen['view-us'] < 0, JSON.stringify(seen));
  await at(p, 'view-us');
  assert.equal(await p.evaluate(() => scrollY), 640);
  await p.goForward({ waitUntil: 'commit' });
  await at(p, 'view-us-duty');
  // Impatient clicking ends on the last choice.
  await p.evaluate(() => {
    for (const key of ['home', 'cn', 'ca', 'eng', 'tri']) document.querySelector('#primary [data-group=' + key + ']').click();
  });
  await at(p, 'view-compare');
  // The arrow keys and the page turner walk through every view once, in both directions.
  await p.evaluate(() => portalViews.open('home', { instantly: true }));
  const all = await p.evaluate(() => portalViews.views.map(v => v.id));
  assert.equal(all.length, 16);
  await p.evaluate(() => document.activeElement.blur());
  for (const id of all.slice(1, 4)) {
    await p.keyboard.press('ArrowRight');
    await at(p, id);
  }
  await p.keyboard.press('ArrowLeft');
  await at(p, all[2]);
  // Typing in a field never turns the page.
  await p.evaluate(() => portalViews.open('us-duty', { instantly: true }));
  await p.locator('#duty-value').focus();
  await p.keyboard.press('ArrowRight');
  await at(p, 'view-us-duty');
  await p.context().close();

  const quiet = await open(browser, origin + '/research.html');
  for (const id of all.slice(1)) {
    await quiet.locator('.pager [data-turn=next]').click();
    assert.equal(await current(quiet), id, 'reduced motion switches at once');
    assert.equal(await quiet.locator('#primary [aria-current]').count(), 1);
    assert.equal(await quiet.locator('#secondary [data-group]:not([hidden]) [aria-current]').count(), await quiet.locator('.view.on[data-sub]').count());
  }
  assert(await quiet.locator('.pager [data-turn=next]').isHidden());
  await quiet.context().close();
}

async function addresses(browser) {
  for (const [address, view, target] of [
    ['#us-rules', 'view-us-rules'],
    ['?duty=curtain#us-duty', 'view-us-duty'],
    ['?duty=curtain', 'view-us-duty'],
    ['?items=CW,M7', 'view-match'],
    ['?mode=trade&item=761010', 'view-market'],
    ['?cn-owner=soe', 'view-china'],
    ['#china-rules', 'view-china-context', '#china-rules'],
    ['#market-method', 'view-market', '#market-method'],
    ['#quiz', 'view-terms', '#quiz'],
    ['#nothing-here', 'view-home']
  ]) {
    const p = await open(browser, origin + '/research.html' + address);
    await at(p, view);
    if (target) {
      await p.waitForFunction(id => {
        const top = document.querySelector(id).getBoundingClientRect().top;
        return top >= document.querySelector('#secondary').getBoundingClientRect().bottom - 1 && top < innerHeight / 2;
      }, target);
    } else assert.equal(await p.evaluate(() => scrollY), 0, address);
    await p.context().close();
  }
  const plain = await open(browser, origin + '/research.html', { javaScriptEnabled: false });
  for (const id of ['home', 'us-duty', 'compare', 'market', 'members'])
    assert(await plain.locator('#' + (id === 'home' ? 'feature' : id)).isVisible(), 'without a script: ' + id);
  await plain.context().close();
}

// The heading being read stays in place while the language changes around it.
async function languages(browser) {
  for (const [width, id, heading] of [
    [1440, 'us-rules', '#us-rule-list article:nth-of-type(6) h3'],
    [390, 'china-context', '#china-rules h3'],
    [390, 'us', '#us-goods-order']
  ]) {
    const p = await open(browser, origin + '/research.html#' + id, { width });
    await at(p, 'view-' + id);
    await p.locator(heading).first().evaluate(node => scrollBy({ top: node.getBoundingClientRect().top - 260, behavior: 'instant' }));
    const spot = () =>
      p.evaluate(() => {
        const edge = document.querySelector('#secondary').getBoundingClientRect().bottom;
        const titles = [...document.querySelectorAll('.view.on :is(h2, h3)')].filter(n => n.offsetParent);
        window.readingTitle ||= titles.find(n => n.getBoundingClientRect().top >= edge - 2);
        return window.readingTitle.getBoundingClientRect().top;
      });
    const before = await spot();
    // A plain mouse press. The locator would first scroll the sticky control into view.
    const button = await p.locator('#lang').boundingBox();
    for (const lang of ['en', 'zh-Hans']) {
      await p.mouse.click(button.x + button.width / 2, button.y + button.height / 2);
      await p.waitForFunction(code => document.documentElement.lang === code, lang);
      await p.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
      assert(Math.abs((await spot()) - before) < 2, [id, lang, before, await spot()].join(' '));
    }
    await p.context().close();
  }
}

async function touch(browser) {
  if (!['chrome', 'chromium'].includes(engine)) return;
  const p = await open(browser, origin + '/research.html#us-duty', {
    width: 390,
    height: 844,
    motion: 'no-preference',
    hasTouch: true,
    isMobile: true
  });
  const cdp = await p.context().newCDPSession(p);
  async function drag(from, to, pause = 16) {
    const points = (x, y) => [{ x, y }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(...from) });
    for (let i = 1; i <= 8; i++) {
      const step = k => from[k] + ((to[k] - from[k]) * i) / 8;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(step(0), step(1)) });
      await p.waitForTimeout(pause);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  await drag([310, 160], [90, 168]);
  await at(p, 'view-us-rules');
  await drag([80, 160], [310, 166]);
  await at(p, 'view-us-duty');
  await drag([200, 160], [150, 162], 60);
  await at(p, 'view-us-duty');
  assert.equal(await p.locator('.view.waiting').count(), 0, 'a short, slow drag springs back');
  await drag([200, 620], [190, 240]);
  await at(p, 'view-us-duty');
  assert(await p.evaluate(() => scrollY > 100), 'a vertical drag scrolls');
  // The phone menu covers the full width and closes after a choice.
  await p.locator('#menu').click();
  const sheet = await p.locator('#primary').evaluate(n => {
    const box = n.getBoundingClientRect();
    return [box.left, box.width, box.top - document.querySelector('.bar').getBoundingClientRect().bottom];
  });
  assert.equal(sheet[0], 0);
  assert.equal(sheet[1], 390);
  await p.locator('#primary [data-group=ca]').click();
  await at(p, 'view-market');
  assert.equal(await p.locator('#menu').getAttribute('aria-expanded'), 'false');
  await p.context().close();
}

async function america(browser, address, local) {
  const p = await open(browser, address, { local });
  const text = selector => p.locator(selector).innerText();
  const go = id => p.evaluate(key => portalViews.open(key), id);
  const data = JSON.parse(await p.locator('#us-data').textContent());
  await go('us-duty');
  const dollars = value => Number(value.replace(/[$,]/g, ''));
  assert.equal(await p.locator('#duty-list button').count(), data.duties.length);
  for (const item of data.duties) {
    await p.locator('#duty-list [data-duty=' + item.key + ']').click();
    const statutory = Math.round(item.parts.reduce((a, b) => a + b, 0) * 100) / 100;
    assert.equal(await text('#duty-total'), statutory + '%', item.key);
    for (const [value, processing] of [
      ['1000', 34.58],
      ['100000', 346.4],
      ['2000000', 670.86]
    ]) {
      await p.locator('#duty-value').fill(value);
      const due = (value * statutory) / 100 + processing + value * 0.00125;
      const shown = dollars(await text('#duty-lines .sum dd:last-child'));
      assert(Math.abs(shown - due) <= 1, [item.key, value, shown, due].join(' '));
    }
    const order = data.remedies[item.remedy];
    assert.equal(await p.locator('#duty-remedy').isVisible(), !!order);
    if (order) {
      await p.locator('#duty-remedy').check();
      assert.equal(await text('#duty-total'), Math.round((statutory + order.rate) * 100) / 100 + '%');
      await p.locator('#duty-remedy').uncheck();
    }
  }
  await p.locator('#duty-value').fill('no number');
  assert(!/NaN|Infinity/.test(await text('.duty-panel')));

  await go('us');
  const ranks = (box, key) => p.locator(box + ' > *').evaluateAll((rows, name) => rows.map(row => +row.dataset[name]), key);
  for (const [group, box, field] of [
    ['#us-types-order', '#us-types', 'order'],
    ['#us-goods-order', '#us-stacks', 'origin']
  ])
    for (const button of await p.locator(group + ' button').all()) {
      await button.click();
      const values = await ranks(box, await button.getAttribute('data-' + field));
      assert(values.length >= 10 && values.every((n, i) => !i || n <= values[i - 1]), box);
    }
  const [file] = await Promise.all([p.waitForEvent('download'), p.locator('#us-export').click()]);
  const rows = (await fs.readFile(await file.path(), 'utf8')).replace(/^\uFEFF/, '').trim().split('\r\n');
  assert.equal(
    rows.length,
    1 + data.spend.length * 2 + data.imports.length * 2 + data.goods.length * 4 + data.duties.length * 4
  );
  assert(rows.every(row => row.split('","').length === 5));

  await go('us-rules');
  const total = await p.locator('#us-rule-list article').count();
  assert.equal(total, data.rules.length);
  let sum = 0;
  for (const button of await p.locator('#us-rule-tabs button').all()) {
    await button.click();
    if (await button.getAttribute('data-kind')) sum += await p.locator('#us-rule-list article:visible').count();
  }
  assert.equal(sum, total, 'every rule belongs to one tab');
  await go('us-states');
  assert.equal(await p.locator('#us-states a[href*="harmoninc"]').count(), local ? 1 : 0, 'names stay offline');
  await go('compare');
  assert.equal(await p.locator('.tri-row:not(.tri-head)').count(), 9);
  if (!local) {
    await p.keyboard.press('/');
    await p.locator('#find-input').fill('7604.21.00');
    await p.keyboard.press('Enter');
    await at(p, 'view-us-duty');
    assert.match(await text('#duty-code'), /7604\.21/);
    await p.locator('#lang').click();
    await at(p, 'view-us-duty');
    assert.match(await text('#duty-name'), /extrusions/);
    for (const id of ['us-duty', 'us', 'us-rules', 'us-states', 'compare']) {
      await go(id);
      assert.deepEqual((await text('#' + id)).match(/[^\n]*[\u4e00-\u9fff][^\n]*/g), null, 'English ' + id);
    }
  }
  await p.context().close();
}

// Every Chinese character on screen comes from the site's own Kaiti, so a phone without one shows it too.
async function typeface(browser) {
  if (engine === 'webkit' || engine === 'firefox') return;
  const p = await open(browser, origin + '/research.html');
  const fetched = () =>
    p.evaluate(() =>
      performance.getEntriesByType('resource').flatMap(r => r.name.match(/kai-\w+/) || []).sort().join()
    );
  assert.equal(await fetched(), 'kai-core,kai-home');
  await p.keyboard.press('Shift');
  await p.waitForFunction(() => performance.getEntriesByType('resource').some(r => r.name.includes('kai-research')));
  assert.equal(await fetched(), 'kai-core,kai-home,kai-research');
  const dev = await p.context().newCDPSession(p);
  await dev.send('DOM.enable');
  await dev.send('CSS.enable');
  let seen = 0;
  for (const view of await p.evaluate(() => portalViews.views.map(v => v.id))) {
    await p.evaluate(id => portalViews.open(document.querySelector('#' + id + ' section').id), view);
    await still(p);
    // Fonts still wanted by this view only start loading once it is laid out.
    await p.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    await p.evaluate(() => document.fonts.ready);
    const wanted = await p.evaluate(() => {
      const count = n => (n.textContent.match(/[\u2e80-\u2fff\u3001-\u9fff\uff00-\uffef]/g) || []).length;
      const leaves = [...document.body.querySelectorAll(':not(option, script, style, title, noscript)')].filter(
        n => !n.children.length && count(n) && n.checkVisibility()
      );
      document.querySelectorAll('[data-leaf]').forEach(n => n.removeAttribute('data-leaf'));
      leaves.forEach(n => n.setAttribute('data-leaf', ''));
      return leaves.map(n => [n.textContent.trim().slice(0, 40), count(n)]);
    });
    const { root } = await dev.send('DOM.getDocument');
    const { nodeIds } = await dev.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '[data-leaf]' });
    assert.equal(nodeIds.length, wanted.length);
    const used = await Promise.all(nodeIds.map(nodeId => dev.send('CSS.getPlatformFontsForNode', { nodeId })));
    used.forEach(({ fonts }, i) => {
      const own = fonts.filter(f => f.isCustomFont).reduce((sum, f) => sum + f.glyphCount, 0);
      if (own < wanted[i][1]) issues.push(['not in Kaiti', view, ...wanted[i], fonts]);
    });
    seen += used.length;
  }
  assert(seen > 1000, 'Too few texts checked: ' + seen);
  await p.context().close();
}

async function layout(browser, width) {
  for (const address of [origin + '/research.html', origin + '/en/research.html']) {
    const p = await open(browser, address, { width });
    for (const view of await p.evaluate(() => portalViews.views.map(v => v.id))) {
      await p.evaluate(id => portalViews.open(document.querySelector('#' + id + ' section').id), view);
      const spill = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert(spill <= 1, [address, width, view, spill].join(' '));
      if (engine === 'webkit') continue;
      scans++;
      const found = await p.evaluate(async () =>
        (await axe.run()).violations.map(v => [v.id, v.nodes.slice(0, 3).map(n => n.target.join())])
      );
      if (found.length) issues.push([address, width, view, found]);
    }
    await p.context().close();
  }
}

(async () => {
  const browser = await engines[engine === 'chrome' ? 'chromium' : engine].launch(
    engine === 'chrome' ? { channel: 'chrome' } : {}
  );
  try {
    await Promise.all([
      sliding(browser).then(() => console.log('PASS sliding, history, keys')),
      addresses(browser).then(() => console.log('PASS addresses, no script')),
      languages(browser).then(() => console.log('PASS place kept across languages')),
      typeface(browser).then(() => console.log('PASS Kaiti')),
      touch(browser).then(() => console.log('PASS touch and phone menu')),
      america(browser, origin + '/research.html', false).then(() => console.log('PASS United States, public'))
    ]);
    if (offlineDir)
      await america(browser, pathToFileURL(path.resolve(offlineDir, 'index.html')).href, true).then(() =>
        console.log('PASS United States, offline')
      );
    await Promise.all([320, 1440].map(width => layout(browser, width)));
    assert.deepEqual(issues, []);
    console.log('OK', engine, '16 views, two languages,', scans, 'axe scans');
  } finally {
    if (issues.length) console.error(JSON.stringify(issues).slice(0, 2500));
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});
