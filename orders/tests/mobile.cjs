/* Run after npm run build. Exercises the actual local Worker over HTTPS.
   NODE_PATH=../site/tests/node_modules node tests/mobile.cjs chrome [screenshots] */
'use strict';
const assert=require('node:assert/strict');
const {mkdir}=require('node:fs/promises');
const path=require('node:path');
const browsers=require('playwright');
const engine=process.argv[2]||'chrome',screens=process.argv[3];
const available=['chrome','webkit','firefox'];
assert(available.includes(engine));
const layouts=[[280,653],[320,568],[344,882],[360,800],[375,667],[390,844],[393,852],[412,915],[430,932],
  [480,960],[568,320],[667,375],[768,1024],[820,1180],[844,390],[896,414],[932,430],[1024,768],[1366,900]];

function checkLayout(){
  const documentOverflow=document.documentElement.scrollWidth-innerWidth;
  const items=[...document.querySelectorAll('dialog[open],dialog[open] .dialog-body,.paper-frame,.pipeline,.steps,.quote-dock,#menu,.shift-book,#home .card,#report .card')];
  const overflow=items.filter(node=>node.offsetWidth>0&&node.scrollWidth>node.clientWidth+1);
  const reasons=overflow.map(node=>(node.id||node.className||node.tagName)+':'+(node.scrollWidth-node.clientWidth));
  if(document.body.innerText.includes('[object HTML')){reasons.push('unrendered element');}
  if(documentOverflow>1){reasons.push('page:'+documentOverflow);}
  const menu=document.querySelector('#menu');
  if(menu.offsetWidth>0&&innerWidth<=860){
    for(const b of menu.querySelectorAll('button:not([hidden])')){
      const box=b.getBoundingClientRect();
      if(box.width<36||box.height<44||box.right>innerWidth+1||box.bottom>innerHeight+1){reasons.push('navigation:'+b.dataset.view);}
    }
  }
  return reasons;
}

(async()=>{
  const {fill}=await import('../tools/demo.mjs');
  const {setup,ticket,ownerCode}=await import('./harness.mjs');
  const box=await setup(undefined,{httpsPort:8950+available.indexOf(engine)});
  let browser;
  try{
    const base=(await box.mf.ready).origin;
    const {api,db,settings}=box;
    await api('activate',{ticket,code:ownerCode});
    await api('member-save',{id:1,name:'付经理（演示）'});
    await fill(api,db,settings);
    await api('attendance-site-save',{name:'示例工地 · 站厅入口',latitude:10,longitude:120,radius:200,active:true});
    browser=engine==='chrome'?await browsers.chromium.launch({channel:'chrome'}):await browsers[engine].launch();
    const context=await browser.newContext({locale:'zh-CN',timezoneId:'America/Toronto',viewport:{width:390,height:844},
      hasTouch:true,ignoreHTTPSErrors:true,isMobile:engine!=='firefox',deviceScaleFactor:2,reducedMotion:'reduce',serviceWorkers:'block'});
    const errors=[],calls=[];
    await context.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.origin!==base){errors.push('unexpected external call');return route.abort();}
      if(url.pathname.startsWith('/api/admin/')){calls.push(url.pathname.split('/').at(-1));}
      return route.continue();
    });
    const p=await context.newPage();
    await p.addInitScript(()=>{
      Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:cb=>cb({coords:{latitude:10.00005,longitude:120.00003,accuracy:8},timestamp:Date.now()})}});
    });
    p.setDefaultTimeout(12_000);
    p.on('pageerror',e=>errors.push(e.message));
    const loc=s=>p.locator(s),visit=async(key,target)=>{
      await loc('#menu [data-view='+key+']').tap();
      await loc(target).first().waitFor();
    };
    let samples=0;
    async function shot(name){
      if(!screens){return;}
      await mkdir(screens,{recursive:true});
      await p.evaluate(()=>window.scrollTo(0,0));await p.waitForTimeout(310);
      await p.screenshot({path:path.join(screens,engine+'-'+name+'.png'),animations:'disabled',caret:'hide'});
    }
    async function audit(name){
      for(const [width,height] of layouts){
        await p.setViewportSize({width,height});
        await p.evaluate(()=>new Promise(resolve=>{requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()));}));
        const issues=await p.evaluate(checkLayout);
        if(issues.length){errors.push([name,width,issues]);}
        samples++;
      }
      if(name==='home'||name==='report'){await shot('desktop-'+name);}
      await p.setViewportSize({width:390,height:844});await shot(name);
    }
    await p.goto(base+'/admin/');
    await loc('#login:visible').waitFor();await audit('login');
    const assets=await p.evaluate(()=>performance.getEntriesByType('resource').map(entry=>new URL(entry.name).pathname));
    for(const file of ['quote.css','business.css','quote.js','attendance.js','attendance.css','business.js','money.js','access.js','products.js']){
      assert(!assets.includes('/admin/'+file),'unexpected startup work: '+file);
    }
    await loc('#login-code').fill(ownerCode);calls.length=0;
    await loc('#sign-in button').tap();await loc('#home .pipeline').waitFor();
    assert.equal(calls.filter(x=>x==='deals').length,0);
    assert.equal(calls.filter(x=>x==='overview').length,1);
    await audit('home');
    await visit('attendance','#clock-site');
    await loc('#punch').tap();
    await loc('#punch-note[data-kind=success]').waitFor();
    await loc('.shift-row').first().waitFor();
    await audit('attendance');
    await loc('#add-site').tap();await loc('#site-name').waitFor();await audit('add-site');
    await loc('dialog[open] .dialog-head button').tap();
    await visit('orders','#rows .row');await audit('inbox');
    await loc('#rows .row').first().tap();await loc('#order[open]').waitFor();await audit('inquiry');
    await loc('#order [data-close]').tap();
    await visit('deals','#deals .deal-row');await audit('deals');
    const find=loc('#deal-search');
    await find.fill('0011');await find.press('Enter');
    await p.waitForFunction(()=>document.querySelectorAll('#deals .deal-row').length===1);
    await loc('#deals .deal-row').first().tap();await loc('#deal-timeline').waitFor();
    await audit('deal');
    await loc('.jump-deal [aria-controls=deal-buyer]').tap();
    await loc('#deal-buyer').waitFor();await p.goBack();await find.waitFor();
    assert.equal(await find.inputValue(),'0011','returning to a search should keep the query');
    await loc('#deals .deal-row').first().tap();await loc('#deal-offers a').first().tap();
    await loc('.paper').waitFor();await audit('quote-reading');
    await loc('#quote .actions button').filter({hasText:'复制成新一版'}).tap();
    await loc('.quote-form').waitFor();await audit('quote-editing');
    const editor=loc('.quote-form');
    const list=editor.locator('.line');
    const line=list.first();
    await line.locator('.l-name').fill('不锈钢玻璃栏杆');
    await line.locator('.l-price').fill('');
    await line.locator('.l-name').fill('测试品');
    await line.locator('.l-name').blur();
    await line.locator('.l-name').fill('不锈钢玻璃栏杆');
    await line.locator('.l-name').blur();
    assert.equal(await line.locator('.l-price').inputValue(),'680');
    await line.locator('.remove-line').tap();
    await editor.getByLabel('币种').selectOption('CAD');
    await editor.getByRole('button',{name:'撤销删除'}).tap();
    assert.equal(await line.locator('.l-price').inputValue(),'','a removed CNY suggestion must not return as CAD');
    await editor.getByLabel('币种').selectOption('CNY');
    await line.locator('.l-qty').fill('0');
    const attempts=calls.filter(x=>x==='quote-save').length;
    await loc('.quote-dock .outline').tap();
    await line.locator('.l-qty[aria-invalid=true]').waitFor();
    assert.equal(calls.filter(x=>x==='quote-save').length,attempts,'invalid quantity must stay local');
    await line.locator('.l-qty').fill('2');
    assert.equal(await line.locator('.l-total').innerText(),'¥1,360.00');
    const dock=loc('.quote-dock');
    assert(await dock.isVisible());
    await dock.getByText('条件',{exact:true}).tap();
    await loc('.quote-form textarea').last().waitFor();
    // Reply delays must not hide work or silently change the active page.
    p.once('dialog',dialog=>dialog.accept());
    await visit('customers','.customer-row');await audit('customers');
    await loc('.customer-row').first().tap();await loc('#customer .box form,#customer form.box').first().waitFor();await audit('customer');
    await visit('report','#report .chart');await audit('report');
    await visit('settings','#p-access .box');await audit('settings');
    await loc('#t-quotes').tap();await loc('#p-quotes .prices').waitFor();await audit('prices');
    await loc('#t-wechat').tap();await loc('#p-wechat:visible').waitFor();await audit('notifications');
    await loc('#t-data').tap();await loc('#p-data .box').first().waitFor();await audit('backups');
    // Exercise an older embedded browser's feature set without changing its user agent.
    await p.addInitScript(()=>{
      if(window.HTMLDialogElement){
        Object.defineProperty(HTMLDialogElement.prototype,'showModal',{value:undefined,configurable:true});
      }
      Object.defineProperty(crypto,'randomUUID',{value:undefined,configurable:true});
    });
    await p.reload();
    await loc('#t-access').tap();
    await loc('#invite-attendance').tap();
    await loc('dialog.front[open] input').waitFor();
    await loc('dialog.front[open]').getByRole('button',{name:'取消'}).tap();
    await visit('attendance','#punch');
    await loc('#punch').tap();
    await loc('dialog.front[open]').getByRole('button',{name:'确认下班'}).tap();
    await loc('#punch-note[data-kind=success]').waitFor();
    assert.equal(await loc('.compat-open').count(),0);
    await visit('orders','#rows .row');
    await loc('#rows .row').first().tap();
    await loc('#order.front[open] [data-close]').tap();
    assert.equal(await loc('#order[open]').count(),0);
    console.log(engine,samples,'mobile and desktop layout checks,',errors.length,'issues');
    assert.deepEqual(errors,[]);
  }finally{await browser?.close();await box.mf.dispose();}
})().catch(/** @param {unknown} error */ error=>{console.error(error);process.exitCode=1;});
