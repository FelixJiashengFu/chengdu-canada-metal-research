'use strict';

const assert = require('node:assert/strict');

// This suite only runs in production.cjs's sandboxed fixture. All resources
// are local, submissions are blocked, and the OS clipboard is never touched.
module.exports = async function buyerJourney({ browser, fixture, check, origin, engine }) {
  for (const [width, en] of [
    [320, true],
    [390, false],
    [1440, false]
  ]) {
    const { page: p } = await fixture(browser, width);
    await p.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async text => {
            window.testLink = text;
          }
        }
      });
    });
    const home = origin + (en ? '/en/' : '/');
    const loc = s => p.locator(s).first();
    const click = s => loc(s).click();
    const key = k => p.keyboard.press(k);
    const find = value => loc('#catalogue-search').fill(value);
    const choose = id => click('[data-compare-id="' + id + '"]');
    const view = label => check(p, 'buyer-' + width + '-' + label);
    const count = () => p.locator('.rfq-line').count();
    await p.goto(home + '?ref=private-preview');
    await loc('#finder-input').fill(en ? 'mallS automatic' : '商场 自动门');
    await loc('#finder-input').press('Enter');
    await loc('.catalogue-item').waitFor();
    assert.equal(await loc('.catalogue-meta .product-code').textContent(), 'D3');
    await choose('D3');
    await find('Ｒ１');
    await choose('R1');
    await find('无障碍 扶手');
    await choose('R2');
    await find('');
    await loc('#catalogue-online').check();
    assert.equal(await p.locator('.catalogue-item').count(), 19);
    await choose('R3');
    assert.equal(await loc('[data-compare-id="R3"]').getAttribute('aria-pressed'), 'false');
    assert.equal(await p.locator('#compare-picks button').count(), 3);
    await view('selected');
    await click('#compare-start');
    assert.equal(await p.locator('.comparison-product').count(), 3);
    assert.equal(await p.locator('.comparison-group dd').count(), 15);
    await view('comparison');
    await click('#sheet-body > .link');
    assert.equal(await p.evaluate(() => window.testLink), home + '#compare-D3,R1,R2');
    await click('.comparison-product');
    await click('#sheet-back');
    assert.equal(await p.locator('.comparison-product').count(), 3);
    await click('#sheet-actions .outline');
    assert(await loc('#catalogue-online').isChecked());
    await click('#compare-picks button');
    await click('#compare-start');
    await view('two');
    await click('#sheet-actions .primary');
    assert.equal(await count(), 2);
    assert(await loc('#continue-submit').isVisible());
    await loc('.line-fields input').fill('Drawing F-2');
    await loc('[inputmode=decimal]').fill('0.1');
    await p.locator('[inputmode=decimal]').nth(1).fill('0.2');
    assert((await loc('#line-summary').innerText()).includes('0.3 '));
    await p.locator('.line-fields select').nth(1).selectOption('kg');
    assert.match(await loc('#line-summary').innerText(), /0\.1 .*0\.2 /s);
    await click('[data-duplicate="0"]');
    assert.equal(await count(), 3);
    assert.equal(await p.locator('.line-fields input').nth(2).inputValue(), 'Drawing F-2');
    assert.equal(await p.locator('[inputmode=decimal]').nth(1).inputValue(), '0.1');
    await loc('[inputmode=decimal]').fill('0.000001');
    assert((await loc('#line-summary').innerText()).includes('0.100001 '));
    await click('#lines .link');
    await click('#sheet-actions .primary');
    await key('Escape');
    assert.equal(await count(), 4);
    assert.equal(await loc('header .badge').textContent(), '4');
    await view('lines');
    await loc('#project').fill('Local project');
    await loc('#notes').fill('Plain text <b>field</b>');
    assert.equal(await loc('#keep-in-tab').isChecked(), false);
    await loc('#keep-in-tab').check();
    await loc('#location').fill('Site B');
    await click('#continue-submit');
    await loc('#buyer-name').fill('Test contact');
    await loc('#buyer-contact').fill('5550101');
    await click('#edit-list');
    await view('draft');
    await key('Escape');
    await click('[data-guide=doors]');
    await loc('#D3 .request-link').click();
    await p.locator('#sheet[open]').waitFor();
    await click('#sheet-actions .outline');
    assert.equal(await count(), 4);
    assert.equal(await loc('#project').inputValue(), 'Local project');
    assert.equal(await loc('#location').inputValue(), 'Site B');
    assert.equal(await loc('#notes').inputValue(), 'Plain text <b>field</b>');
    assert(await loc('#keep-in-tab').isChecked());
    await click('#continue-submit');
    assert.equal(await loc('#buyer-name').inputValue(), '');
    assert.equal(await loc('#buyer-contact').inputValue(), '');
    await click('#edit-list');
    await key('Escape');
    await p.goto(home + '#compare-R1,R2,D3');
    await click('#sheet-actions .primary');
    assert.equal(await count(), 5);
    assert(await loc('#preview-order').isVisible());
    await click('#preview-order');
    assert((await loc('#preview-text').innerText()).includes('0.100001 '));
    await click('#resume');
    await loc('#keep-in-tab').uncheck();
    await p.reload();
    await click('header [data-open-list]');
    assert.equal(await count(), 0);
    assert.equal(await loc('#project').inputValue(), '');
    await click('#insert');
    await loc('#keep-in-tab').check();
    p.once('dialog', d => d.accept());
    await click('#clear');
    assert.equal(await loc('#keep-in-tab').isChecked(), false);
    await p.reload();
    assert(await loc('header .badge').isHidden());
    await p.close();
  }
  if (engine === 'chrome') {
    const { page: p } = await fixture(browser, 390);
    await p.addInitScript(() => {
      Object.defineProperty(window, 'sessionStorage', {
        get() {
          throw new Error('Storage disabled in fixture');
        }
      });
    });
    await p.goto(origin + '/#inquiry');
    await p.locator('#list[open]').waitFor();
    assert(await p.locator('#keep-in-tab').isDisabled());
    await p.locator('#insert').click();
    assert.equal(await p.locator('.rfq-line').count(), 1);
    await p.close();
    await checkLimits({ browser, fixture, origin });
  }
  console.log('PASS search, comparison links, RFQ synchronization, precise quantities and opt-in drafts');
};

async function checkLimits({ browser, fixture, origin }) {
  const { page } = await fixture(browser, 1280);
  const list = page.locator('#list');
  const badge = page.locator('header .badge');
  const files = page.locator('#draft-file');
  const importRows = async length => {
    const data = {
      format: 'lisheng-rfq-1',
      fields: ['Limit test', '', '', ''],
      rows: Array.from({ length }, (_, i) => ({
        id: 'M2',
        spec: 'Piece ' + (i + 1),
        quantity: '0.1',
        unit: 'm'
      }))
    };
    await files.setInputFiles({
      name: 'test.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data))
    });
  };
  await page.goto(origin + '/#inquiry');
  await importRows(99);
  await page.locator('.rfq-line').nth(98).waitFor();
  assert.equal(await badge.textContent(), '99');
  assert.match(await page.locator('#line-summary').innerText(), /9\.9 米/);
  await page.keyboard.press('Escape');
  for (const id of ['R1', 'R2']) await page.locator('.pick[data-item="' + id + '"]').click();
  await page.locator('#use-scene').click();
  assert.equal(await badge.textContent(), '99');
  assert.equal(await page.locator('.pick[aria-pressed=true]').count(), 2);
  assert.equal(await list.isVisible(), false);
  await page.locator('.pick[data-item="R2"]').click();
  await page.locator('#use-scene').click();
  assert.equal(await page.locator('.rfq-line').count(), 100);
  assert.equal(await page.locator('#insert').isDisabled(), true);
  assert.equal(await page.locator('[data-duplicate]:enabled').count(), 0);
  await importRows(101);
  await page.locator('#message').filter({ hasText: '原清单已保留' }).waitFor();
  assert.equal(await page.locator('.rfq-line').count(), 100);
  assert.equal(await page.locator('.line-fields input').first().inputValue(), 'Piece 1');
  await page.close();
  console.log('PASS 99, 100 and 101 lines, no partial adds or overwritten list');
}
