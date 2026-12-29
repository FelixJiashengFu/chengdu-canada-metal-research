'use strict';
const assert = require('node:assert/strict');

// Use the local production fixture. No live customer enquiry or OS clipboard.
module.exports = async function chapters({ browser, fixture, check, origin, engine }) {
  const groups = { railings: 4, doors: 10, transit: 12, materials: 7, custom: 4 };
  for (const [width, en] of [
    [390, false],
    [1440, true]
  ]) {
    const { page: p, resources } = await fixture(browser, width, {
      hasTouch: width < 500,
      isMobile: width < 500 && engine !== 'firefox',
      reducedMotion: width < 500 ? 'reduce' : 'no-preference'
    });
    await p.addInitScript(() =>
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async text => {
            window.copyTest = text;
          }
        }
      })
    );
    const loc = s => p.locator(s);
    const click = s => loc(s).click();
    const selected = () => loc('.chapter-tab[aria-selected=true]').getAttribute('id');
    const home = origin + (en ? '/en/' : '/');
    // Locator.click can first scroll the document to centre a sticky control.
    // Act on the displayed header so the pre-click scroll offset is meaningful.
    async function pressHeader(selector) {
      const anchor = loc(selector);
      await anchor.waitFor();
      const box = await anchor.boundingBox();
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      if (width < 500) await p.touchscreen.tap(x, y);
      else await p.mouse.click(x, y);
    }
    async function open(page) {
      if (await loc('#menu-toggle').isVisible()) await pressHeader('#menu-toggle');
      await pressHeader('#navigation [data-page=' + page + ']');
      await loc('body[data-page=' + page + '] .chapter-tab[aria-selected=true]').waitFor();
      assert.equal(new URL(p.url()).pathname, new URL(home + page + '/').pathname);
      assert.equal(await loc('#home-flow').isVisible(), false);
      assert.equal(await loc('h1').count(), 1);
      assert(await loc('#chapters-title').evaluate(el => el === document.activeElement));
      await p.waitForFunction(
        key => document.querySelector('#navigation [aria-current=page]')?.dataset.page === key,
        page
      );
      assert.equal(await p.evaluate(() => scrollY), 0);
    }
    const idle = async () =>
      p.waitForFunction(
        () =>
          !document
            .getElementById('chapters')
            .getAnimations({ subtree: true })
            .some(a => a.playState === 'running' && a.effect.target.classList.contains('chapter-slide'))
      );
    const escape = () => p.keyboard.press('Escape');
    await p.goto(home + '#applications');
    await loc('.pick').first().waitFor();
    assert.equal(await loc('#applications .systems a').count(), 5);
    assert.equal(await loc('#scene-tabs [role=tab]').count(), 5);
    assert(!resources.some(file => file.name.endsWith('chapters.js')));
    await click('#scene-office');
    await click('header [data-open-list]');
    await click('#insert');
    await loc('#project').fill('Sample only');
    await escape();
    const y = await p.evaluate(() => {
      const top = document.getElementById('applications').getBoundingClientRect().top + scrollY + 100;
      window.scrollTo({ top, behavior: 'instant' });
      return scrollY;
    });
    await open('products');
    await check(p, 'ranges-' + width);
    await swipe(p, engine, width, -1);
    await idle();
    assert.equal(await selected(), 'chapter-tab-doors');
    assert.equal(await loc('dialog[open]').count(), 0);
    await swipe(p, engine, width, 1);
    await idle();
    assert.equal(await selected(), 'chapter-tab-railings');
    await loc('#chapters-title').focus();
    assert.equal(await selected(), 'chapter-tab-railings');
    await p.keyboard.press('ArrowLeft');
    assert.equal(await selected(), 'chapter-tab-custom');
    await click('.chapter-controls button:last-child');
    assert.equal(await selected(), 'chapter-tab-railings');
    const show = new Set();
    for (const [family, count] of Object.entries(groups)) {
      await click('#chapter-tab-' + family);
      await idle();
      const current = '#chapter-' + family;
      const codes = await loc('.chapter-items .chapter-item b').allTextContents();
      assert.equal(codes.length, count);
      for (const code of codes) show.add(code);
      await click(current + ' .chapter-cta');
      assert.equal(await loc('#sheet .catalogue-item').count(), count, family);
      assert.deepEqual(
        new Set(await loc('#sheet .catalogue-item .product-code').allTextContents()),
        new Set(codes)
      );
      await escape();
      await click(current + ' .chapter-alt');
      const compared = await loc('.comparison-product .product-code').allTextContents();
      assert(compared.length >= 2 && compared.every(code => codes.includes(code)));
      await escape();
    }
    assert.equal(show.size, 37);
    await loc('.chapter-tab[aria-selected=true]').press('Home');
    assert.equal(await selected(), 'chapter-tab-railings');
    await loc('#chapter-tab-railings').press('ArrowRight');
    assert.equal(await selected(), 'chapter-tab-doors');
    assert.equal(new URL(p.url()).searchParams.get('slide'), 'doors');
    await idle();
    await click('#chapter-doors .chapter-photo');
    await loc('#gallery[open]').waitFor();
    await escape();
    await loc('.chapter-items button').first().click();
    await loc('#sheet[open]').waitFor();
    await click('#sheet-actions .primary');
    await escape();
    assert.equal(await loc('header .badge').textContent(), '2');
    await p.goBack();
    await loc('#home-flow').waitFor();
    assert.equal(new URL(p.url()).hash, '#applications');
    assert.equal(await loc('#scene-office').getAttribute('aria-selected'), 'true');
    await p.waitForFunction(before => Math.abs(scrollY - before) < 4, y);
    await p.evaluate(
      () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    );
    assert(Math.abs((await p.evaluate(() => scrollY)) - y) < 4, 'back lost home position');
    await p.goForward();
    await loc('#chapter-doors').waitFor();
    assert.equal(await selected(), 'chapter-tab-doors');
    await click('#lang');
    assert.equal(await selected(), 'chapter-tab-doors');
    assert.equal(new URL(p.url()).pathname, (en ? '/' : '/en/') + 'products/');
    assert.equal(
      await loc('link[rel=canonical]').getAttribute('href'),
      origin + (en ? '/' : '/en/') + 'products/'
    );
    await click('#lang');
    await open('about');
    await check(p, 'company-history-' + width);
    await swipe(p, engine, width, -1);
    await idle();
    assert.equal(await selected(), 'chapter-tab-2022');
    await swipe(p, engine, width, 1);
    await idle();
    assert.equal(await selected(), 'chapter-tab-2007');
    assert.equal(await loc('dialog[open]').count(), 0);
    for (const key of ['wechat', 'whatsapp']) {
      if (width < 1025) continue;
      await click('.contact-rail [data-code=' + key + ']');
      await loc('#code-image').evaluate(img => img.decode());
      await click('#code-copy');
      assert.equal(
        await p.evaluate(() => window.copyTest),
        key === 'wechat' ? '18200475850' : '+8618200475850'
      );
      assert.equal(
        await loc('#open-chat').getAttribute('href'),
        await loc('#chat-' + key).getAttribute('href')
      );
      assert.equal(await loc('#save-code').getAttribute('download'), 'Lisheng-' + key + '.png');
      await escape();
    }
    await click('#chapter-2007 .chapter-photo');
    await loc('#plaque-frame[open]').waitFor();
    await check(p, 'entrance-sign-' + width);
    await escape();
    await click('#chapter-tab-2022');
    await idle();
    await check(p, 'supply-award-' + width);
    await click('#chapter-tab-2025');
    await idle();
    await loc('.chapter-items button').last().click();
    assert.equal(await loc('#sheet').getAttribute('data-view'), 'credential');
    await escape();
    await click('#chapter-tab-today');
    await loc('.chapter-items button').first().click();
    assert.match(await loc('#sheet-title').innerText(), /30/);
    await escape();
    await click('header [data-open-list]');
    assert.equal(await loc('#project').inputValue(), 'Sample only');
    assert.equal(await loc('.rfq-line').count(), 2);
    await escape();
    await click('.chapter-home');
    await loc('#home-flow').waitFor();
    assert.equal(await loc('#scene-office').getAttribute('aria-selected'), 'true');
    await p.close();
  }
  for (const active of [true, false]) {
    const { page: p } = await fixture(browser, 390, { javaScriptEnabled: active });
    for (const path of ['/en/products/?slide=doors', '/about/?slide=2025']) {
      await p.goto(origin + path);
      const chapter = path.includes('doors') ? 'doors' : '2025';
      if (active) {
        await p.locator('#chapter-' + chapter).waitFor();
        assert(await p.locator('body.online').isVisible());
        await p.locator('#chapter-' + chapter + ' .chapter-cta').click();
        await p.locator(chapter === 'doors' ? '#sheet[open]' : '#qualifications').waitFor();
      } else {
        assert(await p.locator('.chapter-fallback').isVisible());
        await p.locator('.chapter-fallback a').first().click();
        assert.equal(new URL(p.url()).pathname, chapter === 'doors' ? '/en/products/railings/' : '/');
      }
    }
    await p.close();
  }
  console.log(
    'PASS two chapter pages, 37 products, history and language, original QR targets, script-free links and in-memory RFQ'
  );
};

async function swipe(p, engine, width, direction) {
  const box = await p.locator('.chapter-slide:not([hidden]):not([inert]) .chapter-photo').boundingBox();
  const x = Math.round(box.x + box.width * (direction < 0 ? 0.78 : 0.22));
  const y = Math.round(box.y + box.height * 0.38);
  const to = Math.round(x + direction * box.width * 0.54);
  if (engine === 'chrome' && width < 500) {
    const cdp = await p.context().newCDPSession(p);
    const contact = (type, px) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: px ? [{ x: px, y }] : [] });
    await contact('touchStart', x);
    for (let i = 1; i <= 8; i++) await contact('touchMove', Math.round(x + ((to - x) * i) / 8));
    await contact('touchEnd');
    await cdp.detach();
  } else {
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(to, y, { steps: 10 });
    await p.mouse.up();
  }
}
