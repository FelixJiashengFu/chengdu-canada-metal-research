'use strict';

const assert = require('node:assert/strict');

// Run against the isolated production fixture, with no external sites or OS clipboard.
module.exports = async function companyProfile({ browser, fixture, check, origin }) {
  for (const [width, en] of [
    [390, false],
    [1024, true],
    [1440, false]
  ]) {
    const { page: p } = await fixture(browser, width);
    await p.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async value => {
            window.copiedCode = value;
          }
        }
      });
    });
    await p.goto(origin + (en ? '/en/' : '/'));
    const sheet = p.locator('#sheet');
    const opener = p.locator('[data-certificate="1"]');
    await opener.press('Enter');
    assert.equal(await sheet.getAttribute('data-view'), 'credential');
    assert.equal(await sheet.locator('h2').textContent(), en ? 'Work safety licence' : '安全生产许可证');
    assert.equal(await sheet.locator('h3').textContent(), en ? 'Verification' : '核实');
    assert.equal(await sheet.locator('progress').count(), 0);
    await check(p, 'licence-' + width);
    await sheet.locator('.credential-copy').click();
    assert.equal(await p.evaluate(() => window.copiedCode), '91510106667566627H');
    const expiry = ['2027-04-22', '2028-03-10', '2028-10-28', '2028-10-28', '2028-10-28'];
    for (const i of [1, 2, 3, 4, 0]) {
      const dates = await sheet.locator('time').evaluateAll(nodes => nodes.map(n => n.dateTime));
      assert.deepEqual(dates, i === 0 ? [expiry[i]] : [i === 1 ? '2025-03-10' : '2025-10-29', expiry[i]]);
      assert.match(await sheet.locator('.credential-record').textContent(), /成都立圣金属结构有限公司/);
      const registry = await sheet.locator('.credential-lookup a').getAttribute('href');
      assert.equal(new URL(registry).host, i < 2 ? 'jzsc.mohurd.gov.cn' : 'cx.cnca.cn');
      if (i === 4) await check(p, 'management-system-' + width);
      await sheet.locator('.credential-nav').last().click();
    }
    await sheet.locator('.credential-nav').first().click();
    assert.equal(await sheet.locator('time').getAttribute('datetime'), '2027-04-22');
    await p.keyboard.press('Escape');
    await sheet.waitFor({ state: 'hidden' });
    assert(await opener.evaluate(b => b === document.activeElement));

    const image = p.locator('.city-map img');
    await image.scrollIntoViewIfNeeded();
    await p.waitForFunction(() => {
      const map = document.querySelector('.city-map img');
      return map.complete && map.naturalWidth > 0;
    });
    assert.deepEqual(await image.evaluate(el => [el.naturalWidth, el.naturalHeight]), [800, 604]);
    const tab = p.locator('#route-stops .stop');
    const pins = p.locator('#map-points .map-point');
    const projects = p.locator('.route-names button');
    assert.equal(await tab.count(), 7);
    assert.equal(await pins.count(), 7);
    await check(p, 'project-map-' + width);
    const names = new Set();
    const counts = [7, 2, 1, 1, 1, 1, 1];
    for (const [i, count] of counts.entries()) {
      if (i) await pins.nth(i).click();
      assert.equal(await tab.nth(i).getAttribute('aria-pressed'), 'true');
      assert.equal(await pins.nth(i).getAttribute('aria-pressed'), 'true');
      assert.equal(await projects.count(), count);
      assert.equal(await p.locator('#chengdu-note').isVisible(), i === 0);
      for (const name of await projects.allTextContents()) names.add(name);
    }
    assert.equal(names.size, 14);
    await tab.nth(1).press('Enter');
    assert.equal(await pins.nth(1).getAttribute('aria-pressed'), 'true');
    await projects.first().click();
    assert.equal(await sheet.getAttribute('data-view'), 'detail');
    assert.match(await sheet.locator('h2').textContent(), /南飞鸿|Nanfeihong/);
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('#company-email').getAttribute('href'), 'mailto:info@cdlishengmetal.com');
    await p.locator('#copy-email').click();
    assert.equal(await p.evaluate(() => window.copiedCode), 'info@cdlishengmetal.com');
    await p.locator('#view-card').click();
    await p.waitForFunction(() => document.getElementById('contact-card').naturalWidth === 1800);
    await check(p, 'contact-card-' + width);
    for (const key of ['wechat', 'whatsapp']) {
      await p.locator('#card [data-code="' + key + '"]').click();
      await p.locator('#code-viewer[open]').waitFor();
      await p.waitForFunction(() => document.getElementById('code-image').naturalWidth > 0);
      assert.equal(
        await p.locator('#open-chat').getAttribute('href'),
        await p.locator('#chat-' + key).getAttribute('href')
      );
      assert.equal(
        await p.locator('#save-code').getAttribute('href'),
        await p.locator('#code-image').getAttribute('src')
      );
      await check(p, 'contact-qr-' + key + '-' + width);
      await p.keyboard.press('Escape');
      await p.locator('#code-viewer').waitFor({ state: 'hidden' });
      assert(await p.locator('#card').isVisible());
    }
    await p.keyboard.press('Escape');
    await p.locator('#lang').click();
    assert.equal(await tab.nth(1).getAttribute('aria-pressed'), 'true');
    assert.equal(await pins.nth(1).textContent(), en ? '西安' : 'Xi’an');
    await p.close();
  }
  console.log('PASS bilingual credentials, credit-code copy, map and 14 unique project links');
};
