/* Mobile product and RFQ regressions. The production paths are mapped to local files.
 * A simulated receiver records only the test form and never submits to a real service.
 * node site/tests/company-flow.cjs ../company-release [chrome|webkit|firefox] */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const engines = require('playwright');
const [folder, engine = 'chrome'] = process.argv.slice(2);
if (!folder) throw Error('Pass the production directory');
const root = path.resolve(folder);
const site = 'https://www.cdlishengmetal.com';
const errors = [];
const verification = `window.turnstile = {
  render(node, opts) { setTimeout(() => opts.callback('local-fixture'), 5); return 'local'; },
  remove() {}
};`;
async function fixture(browser, { blocked = [], width = 390 } = {}) {
  const p = await browser.newPage({
    viewport: { width, height: width === 320 ? 568 : 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: engine !== 'firefox',
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
    locale: 'zh-CN'
  });
  p.setDefaultTimeout(8000);
  const files = [],
    sent = [];
  let drop = false;
  p.on('pageerror', e => errors.push(e.message));
  await p.route('**/*', route => {
    const req = route.request();
    const { origin, pathname } = new URL(req.url());
    if (req.method() === 'GET' && origin === site) {
      const file = path.resolve(root, '.' + pathname + (pathname.endsWith('/') ? 'index.html' : ''));
      if (file.startsWith(root + path.sep)) {
        files.push(pathname);
        if (blocked.some(suffix => pathname.endsWith(suffix))) return route.abort();
        return route.fulfill({ path: file });
      }
    }
    if (req.method() === 'GET' && origin === 'https://challenges.cloudflare.com') {
      return route.fulfill({ contentType: 'text/javascript', body: verification });
    }
    if (
      origin === 'https://lisheng-rfq.molastria.workers.dev' &&
      ['/api/inquiries', '/api/inquiries/quick'].includes(pathname)
    ) {
      const headers = {
        'access-control-allow-origin': site,
        'access-control-allow-methods': 'POST',
        'access-control-allow-headers': 'content-type'
      };
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      if (req.method() === 'POST') {
        const { token, ...payload } = req.postDataJSON();
        assert.equal(token, 'local-fixture');
        sent.push(payload);
        if (drop) {
          drop = false;
          return route.abort();
        }
        return route.fulfill({
          headers,
          json: {
            ok: true,
            reference: 'LS-261230-' + String(sent.length).padStart(10, '0'),
            received: 1_798_400_000
          }
        });
      }
    }
    errors.push(req.method() + ' ' + pathname);
    return route.abort();
  });
  return {
    p,
    sent,
    files,
    dropNext: () => {
      drop = true;
    },
    tap: s => p.locator(s).first().tap(),
    fill: (s, text) => p.locator(s).first().fill(text)
  };
}

async function orders(browser) {
  const { p, sent, dropNext, tap, fill } = await fixture(browser);
  const submit = async () => {
    await p.locator('#consent').check();
    await tap('#send-inquiry:enabled');
  };
  const fillContact = async () => {
    await fill('#buyer-name', '现场测试');
    await p.locator('#buyer-method').selectOption('email');
    await fill('#buyer-contact', 'example@example.org');
  };
  await p.goto(site + '/#inquiry');
  await tap('#insert');
  await tap('#continue-submit');
  await fillContact();
  dropNext();
  await submit();
  await p.locator('#submission-error:visible').waitFor();
  await tap('#edit-list');
  await tap('#list [data-close]');
  await tap('#lang');
  await tap('header [data-open-list]');
  await tap('#continue-submit');
  await submit();
  await p.locator('#receipt:visible').waitFor();
  assert.equal(sent.length, 2);
  assert.deepEqual(sent[1], sent[0], 'a lost receipt must not change the request on a language switch');
  await tap('#finish');

  // A fresh enquiry with identical details must still reach the server, which
  // owns the time-limited deduplication policy. Never redisplay a cached receipt.
  await tap('#lang');
  await tap('header [data-open-list]');
  p.once('dialog', d => d.accept());
  await tap('#clear');
  await tap('#insert');
  await tap('#continue-submit');
  await fillContact();
  await submit();
  await p.locator('#receipt:visible').waitFor();
  assert.equal(sent.length, 3);
  assert.notEqual(sent[2].requestId, sent[1].requestId);
  assert.deepEqual({ ...sent[2], requestId: sent[1].requestId }, sent[1]);
  assert.match(await p.locator('#reference-number').innerText(), /003$/);
  await tap('#finish');

  await fill('#quick-name', 'Demo');
  await fill('#quick-email', 'example@example.org');
  await fill('#quick-message', 'Test enquiry');
  await tap('#review-quick');
  dropNext();
  await submit();
  await p.locator('#submission-error:visible').waitFor();
  await tap('#edit-list');
  await tap('#lang');
  await tap('#review-quick');
  await submit();
  await p.locator('#receipt:visible').waitFor();
  assert.equal(sent.length, 5);
  assert.deepEqual(sent[4], sent[3], 'quick enquiries must also retry the exact request');
  assert.notEqual(sent[4].requestId, sent[2].requestId);
  await tap('#finish');
  await fill('#quick-name', 'Demo');
  await fill('#quick-email', 'example@example.org');
  await fill('#quick-message', 'One drawing');
  await tap('#review-quick');
  dropNext();
  await submit();
  await p.locator('#submission-error:visible').waitFor();
  await tap('#edit-list');
  await fill('#quick-message', 'Two drawings');
  await tap('#review-quick');
  await submit();
  await p.locator('#receipt:visible').waitFor();
  assert.notEqual(sent[5].requestId, sent[6].requestId, 'changed content needs a fresh request');
  await p.close();
}

async function catalogue(browser) {
  const { p, tap, fill, files } = await fixture(browser);
  await p.goto(site + '/#catalogue');
  const loaded = selector => p.waitForFunction(s => document.querySelector(s)?.naturalWidth > 0, selector);
  await loaded('.catalogue-item img');
  assert(!files.some(s => s.endsWith('/materials.webp')), 'offscreen materials were requested');
  assert(files.filter(s => s.endsWith('-small.webp')).length < 13, 'unexpected catalogue thumbnail burst');
  await fill('#catalogue-search', 'M1');
  await p.locator('.catalogue .crop.steel span').first().waitFor();
  await p.waitForFunction(() =>
    performance.getEntriesByType('resource').some(e => e.name.endsWith('/materials.webp'))
  );
  await fill('#catalogue-search', 'M4');
  await tap('.catalogue-item');
  const option = p.locator('.type-option').nth(1);
  await option.tap();
  await tap('.sheet-photo');
  await tap('#about-photo');
  await p.locator('#gallery').waitFor({ state: 'hidden' });
  assert.equal(await option.getAttribute('aria-pressed'), 'true', 'gallery lost the selected configuration');
  await tap('#sheet [data-close]');
  await p.goto(site + '/#product-D1');
  await tap('#sheet-actions .primary');
  await tap('#sheet [data-close]');
  await p.goto(site + '/#compare-R1,M4');
  await p.locator('.comparison').waitFor();
  assert.match(await p.locator('#sheet-body .sheet-tip').innerText(), /微信/);
  await tap('#sheet-actions .primary');
  assert.equal(await p.locator('.rfq-line').count(), 3);
  assert(await p.locator('#preview-order').isVisible());
  assert(await p.locator('#continue-submit').isHidden());
  await p.close();
}

async function slowAttachment(browser) {
  const { p, fill, tap, sent } = await fixture(browser);
  await p.clock.install();
  let resume;
  const upload = new Promise(resolve => {
    resume = resolve;
  });
  await p.route('**/api/inquiries/quick', async route => {
    if (route.request().method() === 'POST') await upload;
    await route.fallback();
  });
  await p.goto(site);
  await fill('#quick-name', 'Demo');
  await fill('#quick-email', 'example@example.org');
  await fill('#quick-message', 'Sample attachment');
  await p.locator('#quick-file').setInputFiles(path.join(root, 'company/assets/contact.png'));
  await tap('#review-quick');
  await p.locator('#consent').check();
  const posted = p.waitForRequest(r => r.method() === 'POST' && r.url().endsWith('/api/inquiries/quick'));
  await tap('#send-inquiry:enabled');
  await posted;
  // Simulate a transfer that needs more than the 18 seconds for a text-only
  // submission. The user must still be waiting for the original request.
  try {
    await p.clock.fastForward(20000);
    assert.equal(await p.locator('#checkout-form').getAttribute('aria-busy'), 'true');
    assert(await p.locator('#send-inquiry').isDisabled());
    assert(await p.locator('#leave-checkout').isDisabled());
  } finally {
    resume();
  }
  await p.locator('#receipt:visible').waitFor();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].attachment.type, 'image/png');
  await p.close();
}

async function photos(browser) {
  const { p, tap } = await fixture(browser, { blocked: ['banner-small.avif', 'banner.avif'], width: 320 });
  await p.goto(site);
  await p.waitForFunction(() => document.querySelector('#hero-frame img').naturalWidth > 0);
  assert.match(await p.locator('#hero-frame img').evaluate(n => n.currentSrc), /\.webp$/);
  await tap('#all-photos');
  await p.waitForFunction(
    () => document.querySelector('#thumbs button[aria-pressed=true] img')?.naturalWidth > 0
  );
  assert.equal(await p.locator('#thumbs button').count(), 55);
  assert((await p.locator('#thumbs img[src]').count()) < 15, 'hidden gallery images were requested');
  const first = p.locator('#thumbs button').first();
  await first.focus();
  await first.press('End');
  await p.waitForFunction(() => document.querySelector('#thumbs button:last-child img')?.naturalWidth > 0);
  assert.equal(await p.locator('#thumbs button').last().getAttribute('aria-pressed'), 'true');
  await p.close();
  const failures = [
    'banner-small.avif',
    'banner-small.webp',
    'banner.avif',
    'banner.webp',
    'works/grid.webp'
  ];
  const blocked = await fixture(browser, { blocked: failures });
  await blocked.p.goto(site);
  await blocked.p.waitForFunction(() => document.querySelector('#hero-frame img').naturalWidth > 0);
  assert.match(await blocked.p.locator('#hero-frame img').evaluate(n => n.currentSrc), /detail-41\.webp$/);
  await blocked.tap('#all-photos');
  const retry = blocked.p.locator('#picture .photo-retry');
  await retry.waitFor();
  const picture = blocked.p.locator('#picture image');
  assert.match(await picture.getAttribute('href'), /previews\/grid\.webp$/);
  failures.length = 0;
  const loaded = blocked.p.waitForResponse(r => r.url().endsWith('/works/grid.webp') && r.ok());
  await blocked.tap('#picture .photo-retry');
  await loaded;
  assert.match(await picture.getAttribute('href'), /works\/grid\.webp$/);
  assert(await retry.isHidden());
  assert.equal(await blocked.p.locator('#number').innerText(), '1 / 55');
  await blocked.p.close();
}

async function tabDraft(browser) {
  const { p, tap, fill } = await fixture(browser);
  // Mock only this tab's optional draft. Pretend a later guide visit wrote it
  // after the current page entered the back/forward cache.
  await p.addInitScript(() => {
    let draft = null;
    Object.defineProperty(window, 'sessionStorage', {
      value: {
        getItem: () => draft,
        setItem: (_key, value) => {
          draft = value;
        },
        removeItem: () => {
          draft = null;
        }
      }
    });
    window.restoreDraft = (project = 'Guide project') => {
      draft = JSON.stringify({
        format: 'lisheng-rfq-1',
        fields: [project, '', '', ''],
        rows: [{ id: 'R1', spec: 'A1', quantity: '2', unit: 'm' }]
      });
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    };
  });
  await p.goto(site);
  await p.evaluate(() => window.restoreDraft());
  await tap('header [data-open-list]');
  assert.equal(await p.locator('#project').inputValue(), 'Guide project');
  assert(await p.locator('#keep-in-tab').isChecked());
  await tap('#continue-submit');
  await p.evaluate(() => window.restoreDraft());
  assert(await p.locator('#checkout').isVisible());
  await tap('#edit-list');
  assert.equal(await p.locator('.rfq-line').count(), 1);
  await tap('#continue-submit');
  await p.evaluate(() => window.restoreDraft('Changed project'));
  await p.locator('#list[open]').waitFor();
  assert(await p.locator('#checkout').isHidden());
  assert.equal(await p.locator('#project').inputValue(), 'Changed project');
  await p.locator('#keep-in-tab').uncheck();
  await fill('#project', 'Unstored edit');
  await p.evaluate(() => window.restoreDraft());
  assert.equal(await p.locator('#project').inputValue(), 'Unstored edit');
  assert(!(await p.locator('#keep-in-tab').isChecked()));
  await p.close();
}

(async () => {
  const browser =
    engine === 'chrome'
      ? await engines.chromium.launch({ channel: 'chrome' })
      : await engines[engine].launch();
  try {
    for (const check of [orders, slowAttachment, catalogue, photos, tabDraft]) {
      await check(browser);
      assert.deepEqual(errors, []);
      console.log('PASS', engine, check.name);
    }
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
