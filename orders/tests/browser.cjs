/* In-process browser integration. All HTTP requests are served by the local build or Miniflare. */
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {readFile,mkdir}=require('node:fs/promises');
const {resolve,extname,sep}=require('node:path');
const web='https://www.cdlishengmetal.com';
const base='/company/';
const api='https://lisheng-rfq.molastria.workers.dev';
const dir=resolve(process.argv[2]||'../../pages-preview','company');
const screens=resolve(process.argv[3]||'./.cloudflare/test-screens');
const verifyFixture="window.turnstile={render(node,opts){node.textContent='✓ 本地验证测试';setTimeout(()=>opts.callback('local-challenge'),20);return 'demo'},remove(){}};";
const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.webp':'image/webp','.avif':'image/avif','.png':'image/png','.svg':'image/svg+xml'};
(async()=>{
 const {setup,ticket,applicationKey}=await import('./harness.mjs');
 const {mf,settings}=await setup(web);
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const errors=[];
 const context=await browser.newContext({viewport:{width:1280,height:850},reducedMotion:'reduce'});
 context.setDefaultTimeout(6500);
 let appKeyFlow,posted=0,drop=false;
 try{
   await mkdir(screens,{recursive:true});
   await context.route('**/*',async route=>{
     try{
       const req=route.request(),url=new URL(req.url());
       if(url.origin===web&&url.pathname.startsWith(base)){
         const name=resolve(dir,url.pathname.slice(base.length)||'index.html');
         assert(name.startsWith(dir+sep));
         return route.fulfill({body:await readFile(name),contentType:types[extname(name)]});
       }
       if(url.origin===api){
         const headers=await req.allHeaders();
         const res=await mf.dispatchFetch(url.href,{headers,method:req.method(),body:req.postDataBuffer()||undefined});
         if(url.pathname==='/api/inquiries'&&req.method()==='POST'){
           posted++;
           if(drop){drop=false;await res.text();return route.abort('failed');}
         }
         const reply=Object.fromEntries(res.headers);
         delete reply['content-length'];delete reply['transfer-encoding'];delete reply['content-encoding'];
         return route.fulfill({status:res.status,headers:reply,body:Buffer.from(await res.arrayBuffer())});
       }
       if(url.origin==='https://sct.ftqq.com'){
         appKeyFlow=url;
         return route.fulfill({contentType:'text/html',body:'<h1>模拟绑定</h1>'});
       }
       if(url.origin==='https://challenges.cloudflare.com'){
         assert(url.pathname.endsWith('/api.js'));
         return route.fulfill({contentType:'text/javascript',body:verifyFixture});
       }
       throw new Error('Unexpected remote request: '+url.origin);
     }catch(error){errors.push(error.message);return route.abort();}
   });
   const page=await context.newPage(),manager=await context.newPage();
   for(const p of [page,manager]){
     p.on('pageerror',e=>errors.push(e.message));
     p.on('dialog',d=>d.accept());
   }
   const shot=async(p,key)=>{
     await p.evaluate(()=>document.fonts.ready);
     const widths=await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog[open],dialog[open] .dialog-body')].map(d=>d.scrollWidth-d.clientWidth));
     assert(Math.max(...widths)<2,key+' overflow '+widths);
     await p.screenshot({path:resolve(screens,key+'.png')});
   };
   await manager.goto(api+'/admin/#setup='+ticket);
   await manager.locator('#activate:visible').waitFor();
   assert(!manager.url().includes('#setup='));
   await manager.locator('#saved').check();
   await manager.locator('#start').click();
   await manager.locator('#p-access:visible').waitFor();
   await manager.locator('#t-wechat').click();
   await manager.locator('#connect').waitFor();
   await shot(manager,'rfq-config');
   await manager.locator('#back').click();
   await manager.locator('#orders:visible').waitFor();
   await manager.goto(api+'/admin/#wechat');
   await manager.locator('#connect:visible').waitFor();
   await manager.goto('about:blank');
   await manager.goto(api+'/admin/#state=expired&appkey='+applicationKey);
   await manager.locator('#manual:visible').waitFor();
   assert.equal(await manager.locator('#send').isDisabled(),true);
   assert.equal(await manager.locator('#manual').inputValue(),'');
   assert(!manager.url().includes(applicationKey));
   await manager.locator('#manual').fill('incomplete');
   await manager.locator('#send').click();
   await manager.locator('#pair-error').filter({hasText:'单独创建'}).waitFor();
   assert.equal(settings.messages.length,0);
   await manager.locator('#connect').click();
   await manager.waitForURL('https://sct.ftqq.com/**');
   assert(appKeyFlow.searchParams.get('url').startsWith(api+'/admin/#state='));
   assert(!appKeyFlow.searchParams.has('ref'));
   await manager.goto(appKeyFlow.searchParams.get('url').replace('{key}',applicationKey));
   await manager.locator('#send:enabled').waitFor();
   assert(!manager.url().includes(applicationKey));
   await manager.locator('#send').click();
   await manager.locator('#pair-code').waitFor();
   await manager.locator('#pair-code').fill(settings.messages[0].title.match(/\d{6}/)[0]);
   await manager.locator('#confirm-form button').click();
   await manager.locator('#connected:visible').waitFor();
   await manager.locator('#send-test:visible').waitFor();
   assert.equal(settings.messages.length,1);
   await manager.locator('#send-test').click();
   await manager.locator('#check-note').filter({hasText:'已接受测试'}).waitFor();
   assert.equal(settings.messages.length,2);
   assert.equal(await manager.locator('#send-test').isVisible(),false);
   assert.match(settings.messages[1].title,/系统测试/);
   await manager.locator('#check-status').click();
   await shot(manager,'rfq-test');
   await manager.locator('#back').click();
   await manager.locator('#rows .empty').waitFor();

   for(const width of [320,390,768,1024,1440]){
     const en=[390,1024].includes(width);
     await page.setViewportSize({width,height:width<700?840:960});
     await page.goto(web+base+(en?'?lang=en':''));
     // The first architectural photo is a WeChat enquiry. Pick an online railing for checkout.
     await page.locator('#albums .album').first().click();
     await page.locator('#add-photo').click();
     await page.locator('#gallery [data-open-list]').click();
     await page.locator('#project').fill('Project '+width);
     const temporaryDraft=page.locator('#keep-in-tab');
     const usesTabDraft=await temporaryDraft.isVisible();
     if(usesTabDraft){await temporaryDraft.check();}
     await shot(page,'rfq-items-'+width);
     await page.locator('#continue-submit').click();
     await page.locator('#checkout:visible').waitFor();
     await page.locator('#edit-list').click();
     assert.equal(await page.locator('#project').inputValue(),'Project '+width);
     await page.locator('#continue-submit').click();
     await page.locator('#buyer-name').fill('Demo '+width);
     await page.locator('#buyer-method').selectOption('email');
     await page.locator('#buyer-contact').fill('sample@example.org');
     await page.locator('#send-inquiry:enabled').waitFor();
     const before=posted;
     await page.locator('#send-inquiry').click();
     assert.equal(posted,before);
     await page.keyboard.press('Escape');
     if(!await page.locator('#checkout').isVisible()){
       await page.locator('header [data-open-list]').click();
       await page.locator('#continue-submit').click();
     }
     await page.locator('#consent').check();
     await shot(page,'rfq-confirm-'+width);
     if(width===390){
       drop=true;
       await page.locator('#send-inquiry').click();
       await page.locator('#submission-error:visible').waitFor();
       assert.equal(await page.locator('#buyer-contact').inputValue(),'sample@example.org');
     }
     await page.locator('#send-inquiry').click();
     await page.locator('#receipt:visible').waitFor();
     const ref=await page.locator('#reference-number').textContent();
     assert.match(ref,/^LS-\d{6}-[0-9A-F]{10}$/);
     await shot(page,'rfq-done-'+width);
     await page.locator('#finish').click();
     if(usesTabDraft){
       await page.reload();
       await page.locator('header [data-open-list]').click();
       assert.equal(await temporaryDraft.isChecked(),false);
       assert.equal(await page.locator('#project').inputValue(),'');
       assert.equal(await page.locator('.rfq-line').count(),0);
       await page.keyboard.press('Escape');
     }
     await manager.locator('#refresh').click();
     await manager.locator('#rows .row').filter({hasText:ref}).click();
     await manager.locator('#order[open] #body dd').first().waitFor();
     assert.match(await manager.locator('#body').innerText(),/sample@example.org/);
     await manager.locator('#order-state').selectOption('following');
     await manager.locator('#update').click();
     await manager.locator('#order[open]').waitFor({state:'hidden'});
   }
   await manager.locator('#refresh').click();
   await manager.locator('#total').filter({hasText:'5'}).waitFor();
   assert.equal(settings.messages.length,7);
   assert(!JSON.stringify(settings.messages).includes('sample@example.org'));
   await manager.setViewportSize({width:390,height:844});
   await shot(manager,'rfq-inbox');
   await manager.locator('#rows .row').first().click();
   await manager.locator('#order[open] #body dd').first().waitFor();
   await shot(manager,'rfq-detail');
   await page.goto(web+base+'#inquiry');
   await page.locator('#list[open]').waitFor();
   assert.deepEqual(errors,[]);
   console.log('OK 5 breakpoints including dropped-response retry: '+posted+' requests, 5 records, 5 private alert simulations, 1 optional system test plus 1 binding challenge.');
 }catch(error){
   for(const p of context.pages()){console.log('Page state',new URL(p.url()).pathname,await p.locator('#notice:visible,#submission-error:visible').allTextContents().catch(()=>[]));}
   if(errors.length){console.log(errors.slice(0,4));}throw error;
 }finally{await browser.close();await mf.dispose();}
})().catch(/** @param {unknown} error */ error=>{console.error(String(error).slice(0,320));process.exitCode=1;});
