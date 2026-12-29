'use strict';

// Render the bilingual cards from the public contact fields and the two approved
// QR images. Keep their embedded marks and patterns intact. No network access.
const { createRequire } = require('node:module');
const path = require('node:path');
const fs = require('node:fs/promises');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const packages = createRequire(path.resolve(__dirname, '../tests/package.json'));
const { chromium } = packages('playwright');
const company = path.resolve(__dirname, '../company');

const styles = `*{box-sizing:border-box}
html,body,header,figure,footer,h1,h2,p{margin:0}
body{width:1800px;height:1080px;color:#0a2f56;background:white;
font:40px/1.4 Arial,'Noto Sans SC','Microsoft YaHei',sans-serif;-webkit-font-smoothing:antialiased}
header,main,footer,.reach,.person,.codes{display:flex;align-items:center}
header{height:260px;padding:0 84px;gap:49px;background:#092c50;color:white;position:relative}

.logo{width:155px;height:146px;flex:none;color:white}
#mark .mark-l{fill:#ef7532}
h1{font-size:56px;line-height:1.32;letter-spacing:.065em;font-weight:650}
header p{font-size:32px;letter-spacing:.032em;line-height:1.5;color:#c9d9e8;margin-top:11px}
html:lang(en) h1{font-size:51px;letter-spacing:.004em;font-weight:600}
html:lang(en) header p{letter-spacing:.12em}
main{height:651px;padding:0 84px;gap:28px;justify-content:space-between}
.person{align-items:baseline;gap:36px;margin-bottom:57px}
h2{font-size:87px;letter-spacing:.075em;line-height:1.28;font-weight:700}
.person p{font-size:38px;color:#49617b;letter-spacing:.01em}
html:lang(en) h2{letter-spacing:.005em}
.reach{height:90px;gap:31px;font-size:45px;line-height:1.3;letter-spacing:.012em;font-weight:500;color:#102c45}
.reach .ic,footer .ic{width:47px;height:47px;stroke-width:1.65;stroke:currentColor;fill:none;stroke-linecap:round;stroke-linejoin:round;flex:none}
.reach .ic{color:#24517b}
.codes{align-self:center;gap:19px;border-left:2px solid #dce4ec;padding-left:32px}
figure{width:437px;text-align:center}
figure>div{height:437px;display:flex;align-items:center;justify-content:center}
figure img{display:block;width:437px;height:437px}
figure:last-child img{width:459px;height:459px}
figcaption{margin-top:4px;font-size:37px;line-height:1.28;font-weight:600;color:#173b60}
footer{height:169px;border-top:2px solid #dce4ec;margin:0 84px;gap:24px;color:#354f69;font-size:33px;font-weight:500}
footer .ic{width:39px;height:39px;color:#24517b}
footer p{max-width:985px}
footer strong{margin-left:auto;white-space:nowrap;color:#0a2f56;font-weight:600;letter-spacing:.008em}
html:lang(en) footer p{font-size:30px;line-height:1.42}`;

async function render() {
  const dest = process.argv[2];
  if (!dest) throw Error('Pass an empty output directory');
  await fs.mkdir(dest, { recursive: true });
  assert.equal((await fs.readdir(dest)).length, 0);
  const html = await fs.readFile(path.join(company, 'index.html'), 'utf8');
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const p = await browser.newPage({
      viewport: { width: 1800, height: 1080 },
      deviceScaleFactor: 1,
      offline: true
    });
    await p.setContent(html.replace(/<script[\s\S]*?<\/script>/g, ''));
    const input = await p.evaluate(() => {
      const one = sel => document.querySelector(sel);
      const text = sel => one(sel).textContent;
      const pair = sel => [text(sel), one(sel).dataset.en];
      const icons = ['mark', 'phone', 'email-icon', 'wechat-icon', 'i-pin']
        .map(id => one('#' + id).outerHTML)
        .join('');
      return {
        icons,
        org: pair('#about-h'),
        person: pair('#tel-china span'),
        email: text('#company-email strong'),
        addr: pair('.contact-address span'),
        phone: text('#tel-china strong'),
        chat: text('#wechat strong')
      };
    });
    const source = async key =>
      'data:image/png;base64,' +
      (await fs.readFile(path.join(company, 'assets/qr-' + key + '.png'))).toString('base64');
    const wechat = await source('wechat'),
      whatsapp = await source('whatsapp');
    const icon = id => '<svg class="ic"><use href="#' + id + '"/></svg>';
    for (const en of [false, true]) {
      const [englishName, role] = input.person[1].split(' · ');
      const top = en ? englishName : input.person[0];
      const sub = en ? role : input.person[1];
      const header =
        '<header><svg class="logo" viewBox="0 0 60 54" fill="currentColor"><use href="#mark"/></svg><div><h1></h1><p></p></div></header>';
      const detail =
        '<div><div class="person"><h2></h2><p></p></div>' +
        ['phone', 'email-icon', 'wechat-icon']
          .map(id => '<div class="reach">' + icon(id) + '<span></span></div>')
          .join('') +
        '</div>';
      const images =
        '<div class="codes"><figure><div><img src="' +
        wechat +
        '"></div><figcaption>' +
        (en ? 'WeChat' : '微信') +
        '</figcaption></figure>' +
        '<figure><div><img src="' +
        whatsapp +
        '"></div><figcaption>WhatsApp</figcaption></figure></div>';
      const footer = '<footer>' + icon('i-pin') + '<p></p><strong>www.cdlishengmetal.com</strong></footer>';
      await p.setContent(
        '<!doctype html><html lang="' +
          (en ? 'en' : 'zh-Hans') +
          '"><meta charset="utf-8"><style>' +
          styles +
          '</style><body><svg style="position:absolute;width:0;height:0"><defs>' +
          input.icons +
          '</defs></svg>' +
          header +
          '<main>' +
          detail +
          images +
          '</main>' +
          footer +
          '</body></html>'
      );
      await p.evaluate(
        async ({ input, top, sub, en }) => {
          const set = (selector, value) => {
            document.querySelector(selector).textContent = value;
          };
          set('header h1', input.org[Number(en)]);
          set('header p', input.org[Number(!en)]);
          set('.person h2', top);
          set('.person p', sub);
          set('footer p', input.addr[Number(en)]);
          [...document.querySelectorAll('.reach span')].forEach((el, i) => {
            el.textContent = [input.phone, input.email, input.chat][i];
          });
          await Promise.all([document.fonts.ready, ...Array.from(document.images, im => im.decode())]);
        },
        { input, top, sub, en }
      );
      const valid = await p.evaluate(
        () =>
          document.documentElement.scrollWidth === 1800 &&
          document.documentElement.scrollHeight === 1080 &&
          Array.from(document.querySelectorAll('.reach span,h1')).every(n => n.offsetHeight < 90)
      );
      assert(valid, 'Check long contact fields before exporting');
      const result = await p.screenshot({ animations: 'disabled' });
      const file = en ? 'contact-en.png' : 'contact.png';
      await fs.writeFile(path.join(dest, file), result, { flag: 'wx' });
      console.log(file, createHash('sha256').update(result).digest('hex'));
    }
  } finally {
    await browser.close();
  }
}
render().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
