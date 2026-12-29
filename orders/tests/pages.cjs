/* Browser regressions using static admin assets and synthetic read-only data.
   Run with NODE_PATH=../site/tests/node_modules node tests/pages.cjs from orders/. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const engines = require('playwright');
const engine = process.argv[2] || 'chrome';
const origin = 'https://console.test';
const root = path.resolve(__dirname, '..');

async function test() {
  const browser = engine === 'chrome' ? await engines.chromium.launch({ channel: 'chrome' }) : await engines[engine].launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    page.setDefaultTimeout(4000);
    const errors = [],
      assets = [],
      calls = [];
    let signedIn = false, failOnce = '',
      release,
      slowRequest;
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/*', async (route) => {
      const req = route.request(),
        url = new URL(req.url());
      if (url.origin !== origin) {
        throw Error('Non-local request');
      }
      if (url.pathname.startsWith('/admin/')) {
        const file = url.pathname.slice(7) || 'index.html';
        assert.match(
          file,
          /^(?:index\.html|(?:style|business|attendance|quote)\.css|manifest\.webmanifest|icon\.svg|(?:apple-touch-icon|icon-192|icon-512)\.png|(?:app|kit|install|attendance|access|business|quote|products|money)\.js)$/
        );
        assets.push(file);
        const asset = ['products.js', 'money.js'].includes(file)
          ? 'src/' + file.replace('.js', '.mjs')
          : 'admin/' + file;
        return route.fulfill({ path: path.join(root, asset) });
      }
      const op = url.pathname.slice('/api/admin/'.length);
      const input = req.postDataJSON();
      calls.push({ op, ...input });
      if(failOnce===op){
        failOnce='';
        return route.fulfill({status:503,json:{error:'unavailable'}});
      }
      if (!signedIn) {
        return route.fulfill({ status: 401, json: { error: 'sign_in' } });
      }
      const label = input.q || input.ref || 'initial';
      let data;
      if (op === 'status') {
        data = { me: { name: 'Demo', role: 'owner' }, total: 30, fresh: 1, attention: 0 };
      } else if (op === 'list') {
        data = {
          orders: [{ reference: label, received: 1_700_000_000, seq: 23, state: 'new', items: 1 }],
          more: !input.before
        };
      } else if (op === 'deals') {
        data = {
          deals: [{ title: label, number: 'B1', stage: 'following', total: null }],
          next: input.before ? null : 23
        };
      } else if (op === 'customers') {
        data = {
          customers: [{ id: 1, details: { name: label, contacts: [] }, deals: 2 }],
          next: input.before ? null : 23
        };
      } else if (op === 'report') {
        if (slowRequest) {
          const start = slowRequest;
          slowRequest = null;
          await new Promise((resolve) => {
            release = resolve;
            start();
          });
        }
        data = {
          ...input,
          sources: [],
          sent: [],
          agreed: [],
          received: [{currency:'CNY',amount:-7000,n:1}],
          agreedMonths: [],
          paidMonths: [{month:input.from.slice(0,7),currency:'CNY',amount:-7000}],
          lost: 0
        };
      } else {
        throw Error('Unexpected operation ' + op);
      }
      return route.fulfill({ json: data });
    });
    await page.goto(origin + '/admin/');
    await page.locator('#login:visible').waitFor();
    assert.equal(assets.includes('quote.js'), false, 'quotation editor loaded on sign-in page');
    assert.equal(assets.includes('business.js'), false, 'business module loaded on sign-in page');
    for (const lazy of ['quote.css','business.css','attendance.css','attendance.js','access.js','money.js','products.js']) {
      assert.equal(assets.includes(lazy),false,'unexpected login dependency '+lazy);
    }
    signedIn = true;
    calls.length = 0;
    await page.goto('about:blank');
    await page.goto(origin + '/admin/#/orders');
    await page.locator('#rows .row').first().waitFor();
    // Fresh load at the inbox must not query status twice.
    calls.length = 0;
    await page.reload();
    await page.locator('#rows .row').first().waitFor();
    assert.equal(calls.filter((r) => r.op === 'status').length, 1);
    for (const [view, op, row, more, start] of [
      ['orders', 'list', '#rows .row', '#more', 0],
      ['deals', 'deals', '#deals .deal-row', '#deals button.center', null],
      ['customers', 'customers', '#customers .customer-row', '#customers button.center', null]
    ]) {
      if (view !== 'orders') {
        await page.locator('[data-view="' + view + '"]').click();
      }
      const search = page.locator('#' + view + ' input[type=search]');
      await page.locator(row).first().waitFor();
      await search.fill('ABCD');
      await page.locator(more).click();
      await page.locator(row).filter({ hasText: 'ABCD' }).first().waitFor();
      assert.equal(calls.filter((r) => r.op === op).at(-1).before, start);
      assert.equal(await page.locator(row).count(), 1, view + ' mixed results from different searches');
      await page.locator(more).click();
      await page.locator(row).nth(1).waitFor();
      assert.equal(calls.filter((r) => r.op === op).at(-1).before, 23);
      await search.fill('WXYZ');
      await search.press('Enter');
      await page.locator(row).filter({ hasText: 'WXYZ' }).first().waitFor();
      await page.waitForLoadState('networkidle');
      assert.equal(calls.filter((r) => r.op === op && (r.q || r.ref) === 'WXYZ').length, 1);
      await search.fill('');
      await page.locator(row).filter({ hasText: 'initial' }).first().waitFor();
      // A failed refresh cannot retain a cursor pointing past the first page.
      failOnce=op;
      await search.press('Enter');
      await page.locator('#'+view+' .list-error').waitFor();
      assert(await page.locator(more).isHidden());
      await page.getByRole('button',{name:'重新加载列表'}).click();
      await page.locator(row).first().waitFor();
      assert.equal(calls.filter(r=>r.op===op).at(-1).before,start);
    }
    await page.locator('[data-view=report]').click();
    const previous = page.getByRole('button', { name: '上月', exact: true });
    const current = page.getByRole('button', { name: '本月', exact: true });
    await current.waitFor();
    const first = new Promise((resolve) => {
      slowRequest = resolve;
    });
    await previous.click();
    await first;
    await current.click();
    await page.locator('#report .chips [aria-pressed=true]').filter({ hasText: '本月' }).waitFor();
    const late = page.waitForResponse((r) => r.url().endsWith('/report'));
    release();
    await (await late).finished();
    await page.waitForLoadState('networkidle');
    assert.equal(await current.getAttribute('aria-pressed'), 'true', 'stale report replaced current range');
    const bar=page.locator('#report .chart .refund').first();
    const axis=page.locator('#report .chart .axis').first();
    assert.equal(await bar.getAttribute('y'),await axis.getAttribute('y1'));
    assert(Number(await bar.getAttribute('height'))>0,'missing refund bar');
    assert.match(await page.locator('#report .cards').innerText(),/−¥70\.00/);
    const currentPeriod=await page.locator('.report-period').innerText();
    failOnce='report';
    await previous.click();
    await page.getByText(/本次查询失败/).waitFor();
    assert.equal(await page.locator('.report-period').innerText(),currentPeriod);
    assert.deepEqual(errors, []);
    console.log(
      'PASS sign-in payload, one status read, 3 filtered lists, pagination, Enter and delayed reports'
    );
  } finally {
    await browser.close();
  }
}
test().catch(
  /** @param {unknown} error */ (error) => {
    console.error(error);
    process.exitCode = 1;
  }
);
