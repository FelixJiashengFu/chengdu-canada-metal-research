/* node verify.cjs absolute-private-preview.html [chrome|msedge] */
'use strict';
const {chromium}=require('playwright'),fs=require('node:fs/promises'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{resolve}=require('node:path');
const [filename,channel='chrome']=process.argv.slice(2);
const target=pathToFileURL(resolve(filename)).href;
const dates=['西安南飞鸿商贸中心','成都地铁30号线','成都地铁8号线二期','天府机场','国贸地产19亩栏杆项目','国贸地产39亩栏杆项目','成德线车站','成眉线车站','煎茶车辆段','西南电力院护栏','沈阳地铁6号线','天津滨海B1线','广州地铁13号线','西安云拓中心','贵阳惠城','杭州绿发中心','成都华商创新港'];
async function downloaded(page,key,raw=false){
 const [dl]=await Promise.all([page.waitForEvent('download'),page.locator(key).click()]);
 assert.equal(await dl.failure(),null);return fs.readFile(await dl.path(),raw?undefined:'utf8');
}
async function fit(p,label){
 const order=await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('.bar,.hero .cta,#project-filters,dialog[open],dialog[open] .dialog-body,dialog[open] .dialog-foot')].map(d=>[d.className||d.tagName,d.scrollWidth-d.clientWidth]).filter(([,delta])=>delta>2));
 assert.deepEqual(order,[],label);
}
(async()=>{
 const b=await chromium.launch({channel,headless:true});
 const failures=[];
 try{
  for(const width of [320,390,768,1024,1440]){
    const page=await b.newPage({viewport:{width,height:width<680?845:936},acceptDownloads:true,reducedMotion:'reduce',offline:true});
    page.setDefaultTimeout(8500);
    page.on('request',r=>{if(/^https?:/.test(r.url()))failures.push([width,'unexpected network request',r.url().slice(0,60)])});
    page.on('dialog',dialog=>dialog.accept());
    page.on('console',m=>{if(['error','warning'].includes(m.type()))failures.push([width,m.text().slice(0,120)])});
    page.on('pageerror',e=>failures.push([width,e.message]));
    const l=s=>page.locator(s),click=s=>l(s).click(),esc=()=>page.keyboard.press('Escape');
    await page.goto(target);await l('#scene-tabs button').first().waitFor();await fit(page,'home');
    assert.equal(await l('h1').count(),1);
    await page.keyboard.press('Tab');assert(await l('.skip').evaluate(el=>el===document.activeElement));
    if(await l('#menu-toggle').isVisible()){
       await click('#menu-toggle');await page.keyboard.press('Tab');assert(await l('nav a').first().evaluate(el=>el===document.activeElement));
       await esc();assert.equal(await l('#menu-toggle').getAttribute('aria-expanded'),'false');
    }
    assert.equal(await l('.album').count(),6);
    assert.equal(await l('#product option').count(),34);
    assert.equal(await l('.architectural').count(),5);
    assert.equal(await l('#proof').count(),0);
    assert.equal(await l('#show-proof').count(),0);
    for(const sku of ['grid','folding','pair','retail','atrium']){
      await click('.architectural[data-photo="'+sku+'"]');await fit(page,sku);
      assert.match(await l('#number').innerText(),/\/ 5$/);await esc();
    }
    assert.equal(await l('#process li').count(),4);
    assert.equal(await l('#project-items .job').count(),17);
    assert.deepEqual((await l('.job strong').allTextContents()).sort(),[...dates].sort());
    await click('#sign-plaque');await l('#plaque-frame:visible').waitFor();await esc();
    assert.equal(await l('#plaque-image').getAttribute('href'),await l('.store-sign img').evaluate(e=>e.src));
    await click('.case-link');assert.match(await l('#shot-title').innerText(),/西安南飞鸿商贸中心/);await esc();
    await click('#hero-next');await click('#hero-prev');await click('#focal-photo');
    assert.match(await l('#shot-title').innerText(),/连接件/);await esc();
    await click('#scene-metro');await page.keyboard.press('ArrowRight');
    assert.equal(await l('#scene-office').getAttribute('aria-selected'),'true');
    await click('.pick[data-item="D1"]');await click('.pick[data-item="D3"]');
    await click('#scene-plant');await click('#scene-office');
    assert.equal(await l('.pick[aria-pressed="true"]').count(),2);
    await click('#use-scene');await fit(page,'inquiry');
    assert.equal(await l('.rfq-line').count(),2);
    assert.match(await l('#lines').innerText(),/感应范围/);
    await l('#project').fill('Demo, "A"');
    await l('.line-fields input').first().fill('=sample');
    await l('input[inputmode=decimal]').first().fill('-1');
    await click('#preview-order');
    assert.equal(await l('input[inputmode=decimal]').first().evaluate(el=>el.validity.valid),false);
    await l('input[inputmode=decimal]').first().fill('2.125');
    await click('#preview-order');await fit(page,'confirm locally');
    assert.match(await l('#preview-text').innerText(),/平开门/);
    const exportText=await downloaded(page,'#save-text');assert.match(exportText,/2\.125/);
    await click('#resume');
    const csv=await downloaded(page,'#export');assert(csv.includes("'=sample")&&csv.includes('Demo, ""A""'));
    const draft=await downloaded(page,'#save',true);assert.equal(JSON.parse(draft).rows.length,2);
    await click('#clear');assert.equal(await l('.rfq-line').count(),0);
    await l('#draft-file').setInputFiles({name:'demo.json',mimeType:'application/json',buffer:draft});await l('.rfq-line').first().waitFor();
    await l('#draft-file').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"fields": []}')});
    await l('#message').filter({hasText:'原清单已保留'}).waitFor();assert.equal(await l('.rfq-line').count(),2);
    await esc();
    for(const [group,n] of Object.entries({rail:8,doors:4,guards:3,more:2,all:17})){
     await click('#project-filters [data-group="'+group+'"]');assert.equal(await l('.job').count(),n);
    }
    for(const [term,id] of [['成德地铁站','cd'],['成眉地铁站','cm'],['感应门','hangzhou'],['B1','tj'],['天津','tj'],['西安云拓','xian'],['南飞鸿','nanfeihong'],['贵阳','guiyang']]){
     await l('#project-query').fill(term);assert.equal(await l('.job').count(),1);assert.equal(await l('.job').getAttribute('data-project'),id);
    }
    await click('.job .similar');assert.equal(await l('.rfq-line').count(),3);
    assert.match(await l('#lines').innerText(),/地弹门/);
    assert.equal(await l('#project').inputValue(),'Demo, "A"');
    await esc();await l('#project-query').fill('找不到的城市');await click('#clear-filters');assert.equal(await l('.job').count(),17);
    await click('#all-photos');await fit(page,'views');
    if(width===1440){
     const names=new Set();
     for(let i=0;i<47;i++){
       const num=await l('#number').innerText();
       assert.equal(num,(i+1)+' / 47');
       const h=await l('#picture svg').boundingBox();assert(h.width>120&&h.height>90);
       names.add(await l('#shot-title').innerText());await page.keyboard.press('ArrowRight');
     }
     assert.equal(names.size,47);
     await page.keyboard.press('ArrowLeft');assert.equal(await l('#number').innerText(),'47 / 47');
    }
    await click('#add-photo');await click('#gallery [data-open-list]');assert.equal(await l('.rfq-line').count(),4);
    await click('#clear');await esc();await click('#lang');await fit(page,'English');
    assert.equal(await l('html').getAttribute('lang'),'en');
    await l('#project-query').fill('Hangzhou');assert.equal(await l('.job').count(),1);
    assert.match(await l('.job').innerText(),/sensor doors/);
    await click('#clear-project-query');await click('#scene-retail');
    await click('.pick[data-item="D2"]');await click('#use-scene');await fit(page,'English list');
    assert.match(await l('#list').ariaSnapshot(),/Request for quotation/);
    await esc();await click('[data-group=steel]');await l('#family-items button').first().click();
    await click('#family [data-open-list]');const englishCsv=await downloaded(page,'#export');
    assert.match(englishCsv,/Hot-dip galvanized plates/);assert.match(englishCsv,/Floor-spring doors/);
    await click('#clear');await esc();
    await click('#view-card');await l('#contact-card').evaluate(img=>img.decode());await fit(page,'contact card');await esc();
    const c=await downloaded(page,'#vcard');assert(c.includes('TEL;TYPE=CELL,VOICE:+8618200475850')&&c.includes('EMAIL;TYPE=INTERNET,WORK:info@cdlishengmetal.com')&&c.includes('WeChat 18200475850'));
    await l('#projects details').nth(1).locator('summary').click();
    assert(await l('#projects details').nth(1).locator('.record').isVisible());
    if(width===390||width===1440){
      await page.goto(target+'?lang=en#inquiry');await l('#list[open]').waitFor();assert.equal(await l('html').getAttribute('lang'),'en');
      await esc();await page.goto(target+'#plant');await l('#scene-plant[aria-selected="true"]').waitFor();
      assert.equal(await l('#send-inquiry').count(),0);
    }
    console.log(channel,width,'offline OK');await page.close();
  }
  assert.deepEqual(failures,[]);
  console.log('PASS: 17 projects, 47 gallery views, storefront detail, 34 catalog IDs, validation and exports. Zero web requests.');
 }finally{await b.close();}
})().catch(e=>{console.error(String(e.stack).slice(0,900));process.exitCode=1;});
