/* Smoke-test the public site without contacting the order API or the verification service. */
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path');
const [folder,channel='chrome',output]=process.argv.slice(2);
const live=folder==='--live';
const url='https://www.cdlishengmetal.com/company/';
const types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.avif':'image/avif','.woff2':'font/woff2','.svg':'image/svg+xml'};
const ids=(prefix,count)=>Array.from({length:count},(_,i)=>prefix+(i+1));
const online=new Set([...ids('R',12),...ids('M',7)]);
const wx=new Set([...ids('R',21).slice(12),...ids('D',5),...ids('C',4)]);
async function run(browser,width){
 const issues=[];
 const mobile=width<500;
 const context=await browser.newContext({
  viewport:{width,height:mobile?844:948},isMobile:mobile,hasTouch:mobile,locale:'zh-CN',
  reducedMotion:'reduce',serviceWorkers:'block'
 });
 // Do not overwrite the developer's clipboard.
 if(!live)await context.addInitScript(()=>{
  Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{window.copiedText=s}}});
 });
 await context.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url());
   if(req.method()!=='GET'||!u.href.startsWith(url)){
     issues.push('unexpected request: '+u.hostname+u.pathname);return route.abort();
   }
   if(live)return route.continue();
   let name=u.pathname.slice(new URL(url).pathname.length)||'index.html';
   const dir=path.resolve(folder,'company'),file=path.resolve(dir,name);
   assert(file.startsWith(dir+path.sep));
   return route.fulfill({body:await fs.readFile(file),contentType:types[path.extname(name)]});
 });
 try{
  const page=await context.newPage();
  page.setDefaultTimeout(live?16000:5000);
  page.on('pageerror',e=>issues.push(e.message));
  page.on('response',r=>{if(r.status()>=400)issues.push(r.status()+' '+new URL(r.url()).pathname)});
  page.on('dialog',d=>d.accept());
  const l=s=>page.locator(s),click=s=>l(s).click();
  const shot=async name=>{
    assert(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog[open],dialog[open] .dialog-body')].every(d=>d.scrollWidth<=d.clientWidth+1)),name);
    if(output){await fs.mkdir(output,{recursive:true});await page.screenshot({path:path.join(output,(live?'live-':'')+name+'-'+width+'.png')})}
  };
  const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:45000});
  assert.equal(response.status(),200);
  await l('#scene-tabs button').first().waitFor();
  assert(await l('body').evaluate(e=>e.classList.contains('online')));
  assert.equal(await l('#project-items .job').count(),17);
  assert.equal(await l('#proof, #show-proof, .private-notice').count(),0);
  await shot('home');
  await click('.case-link');assert.match(await l('#shot-title').innerText(),/西安南飞鸿/);await click('#gallery [data-close]');
  await click('#sign-plaque');
  assert.equal(await l('#plaque-image').evaluate(async e=>{const img=new Image();img.src=e.getAttribute('href');await img.decode();return img.width}),1304);
  await shot('plaque');await click('#plaque-frame [data-close]');
  await click('header [data-open-list]');
  const vals=await l('#product option').evaluateAll(els=>els.map(v=>v.value));
  assert.equal(vals.length,37);
  assert.deepEqual(new Set(vals),new Set([...online,...wx]));
  const add=async id=>{await l('#product').selectOption(id);await click('#insert')};
  const check=async isWechat=>{
    assert.equal(await l('#continue-submit').isVisible(),!isWechat);
    assert.equal(await l('#continue-submit').isDisabled(),isWechat);
    assert.equal(await l('#preview-order').isVisible(),isWechat);
    assert.equal(await l('#wechat-route').isVisible(),isWechat);
    assert.equal(await l('#list .live-intro').isVisible(),!isWechat);
  };
  if(!live||width===390){
    for(const id of vals){
      await add(id);await check(wx.has(id));await click('[data-remove="0"]');
    }
  }
  await add('R1');await check(false);await shot('online');
  await add('D3');await check(true);await shot('mixed');
  await l('#project').fill('门厅 A');
  await l('.line-fields input').first().fill('12 mm');
  await click('#preview-order');await shot('wechat');
  const list=await l('#preview-text').innerText();
  for(const s of ['门厅 A','12 mm','不锈钢玻璃栏杆','感应门'])assert(list.includes(s),s);
  if(!live){
    await click('#copy-wechat');assert.equal(await page.evaluate(()=>window.copiedText),'18200475850');
    await click('#copy-final');assert.equal(await page.evaluate(()=>window.copiedText),list);
  }
  await click('#resume');await click('[data-remove="1"]');await check(false);
  assert.equal(await l('#project').inputValue(),'门厅 A');await click('#clear');
  await page.keyboard.press('Escape');await click('#lang');
  await click('#scene-office');await click('.pick[data-item="D1"]');await click('#use-scene');
  await check(true);await click('#preview-order');assert.equal(await l('#message').isVisible(),false);
  assert.match(await l('#preview-text').innerText(),/Hinged doors/);await shot('english');
  assert.deepEqual(issues,[]);
  console.log(live?'Live':'Local',width,vals.length,'products / mixed / edit / English / project / sign OK. No external calls or orders.');
 }finally{await context.close()}
}
(async()=>{
 const browser=await chromium.launch({channel,headless:true});
 try{for(const w of (live?[390,1280]:[320,390,1280]))await run(browser,w)}
 finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,580));process.exitCode=1});
