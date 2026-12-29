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
const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.webp':'image/webp','.jpg':'image/jpeg','.avif':'image/avif','.png':'image/png','.svg':'image/svg+xml'};
(async()=>{
 const {setup,ticket,channel}=await import('./harness.mjs');
 const {mf,settings}=await setup(web);
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const errors=[];
 const context=await browser.newContext({viewport:{width:1280,height:850},reducedMotion:'reduce',serviceWorkers:'block'});
 context.setDefaultTimeout(6500);
 let posted=0,quickPosts=0,drop=false;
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
         if(url.pathname==='/api/inquiries/quick'&&req.method()==='POST'){
           quickPosts++;
           if(drop){drop=false;await res.text();return route.abort('failed');}
         }
         if(url.pathname==='/api/inquiries'&&req.method()==='POST'){
           posted++;
           if(drop){drop=false;await res.text();return route.abort('failed');}
         }
         const reply=Object.fromEntries(res.headers);
         delete reply['content-length'];delete reply['transfer-encoding'];delete reply['content-encoding'];
         return route.fulfill({status:res.status,headers:reply,body:Buffer.from(await res.arrayBuffer())});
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
   await manager.locator('#way-test').waitFor();
   await shot(manager,'rfq-config');
   await manager.locator('#back').click();
   await manager.locator('#orders:visible').waitFor();
   await manager.goto(api+'/admin/#wechat');
   await manager.locator('#way-test:visible').waitFor();
   // The other way, and back. A wrong address is explained where it was typed.
   await manager.locator('[name=way][value=group]').check();
   assert(await manager.locator('#way-test').isHidden());
   await manager.locator('#group-address').fill('https://example.org/hook');
   await manager.locator('#way-group [type=submit]').click();
   await manager.locator('#pair-error').filter({hasText:'qyapi.weixin.qq.com'}).waitFor();
   await manager.locator('[name=way][value=test]').check();
   await manager.locator('#wx-appid').fill(channel.appid);
   await manager.locator('#wx-secret').fill('0'.repeat(32));
   await manager.locator('#way-test [type=submit]').click();
   await manager.locator('#pair-error').filter({hasText:'appsecret 不对'}).waitFor();
   settings.followers=[];
   await manager.locator('#wx-secret').fill(channel.secret);
   await manager.locator('#way-test [type=submit]').click();
   await manager.locator('#pair-error').filter({hasText:'还没有人关注'}).waitFor();
   assert.equal(settings.messages.length,0);
   settings.followers=['openid-owner'];
   await manager.locator('#way-test [type=submit]').click();
   await manager.locator('#pair-code').waitFor();
   assert.equal(await manager.locator('#wx-secret').inputValue(),'');
   await manager.locator('#pair-code').fill(settings.messages[0].code);
   await manager.locator('#confirm-form button').click();
   await manager.locator('#connected:visible').waitFor();
   assert.equal(settings.messages.length,1);
   // A change of mind leads back to the present binding.
   assert.equal(await manager.locator('#keep').isVisible(),false);
   await manager.locator('#replace').click();await manager.locator('#way-test:visible').waitFor();await manager.locator('#keep').click();
   await manager.locator('#send-test').click();
   await manager.locator('#notice',{hasText:'测试提醒已发出'}).waitFor();
   assert.equal(settings.messages.length,2);
   assert.equal(settings.messages[1].what,'测试提醒');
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
   await manager.keyboard.press('Escape');

   // An unstructured enquiry must leave a separate in-progress catalogue list intact.
   const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
   for(const width of [390,1440]){
     const withFile=width===390;
     await page.setViewportSize({width,height:width<700?844:960});
     await page.goto(web+base+(withFile?'':'?lang=en'));
     await page.locator('header [data-open-list]').click();
     await page.locator('#project').fill('Keep this list');
     await page.locator('#insert').click();
     await page.keyboard.press('Escape');
     await page.locator('#quick-name').fill('Buyer '+width);
     await page.locator('#quick-phone').fill('bad');
     await page.locator('#quick-email').fill('quick@example.org');
     await page.locator('#quick-message').fill('Please quote '+width+' rails\nSecond line');
     await page.locator('#review-quick').click();
     assert.equal(await page.locator('#quick-phone').getAttribute('aria-invalid'),'true');
     await page.locator('#quick-phone').fill(withFile?'13000000000':'');
     const input=page.locator('#quick-file');
     await input.setInputFiles({name:'unsupported.txt',mimeType:'text/plain',buffer:Buffer.from('not uploaded')});
     assert(await page.locator('#quick-error').isVisible());
     await page.locator('#remove-file').click();
     await input.setInputFiles({name:'large.png',mimeType:'image/png',buffer:Buffer.alloc(1_000_001)});
     assert(await page.locator('#quick-error').isVisible());
     await page.locator('#remove-file').click();
     assert.equal(await page.locator('#quick-error').isVisible(),false);
     if(withFile){await input.setInputFiles({name:'drawing.png',mimeType:'image/png',buffer:png});}
     const before=quickPosts;
     await page.locator('#review-quick').click();
     await page.locator('#send-inquiry:enabled').waitFor();
     assert.match(await page.locator('#summary-items').innerText(),/quick@example\.org/);
     assert.equal(await page.locator('#buyer-contact').isVisible(),false);
     await page.locator('#edit-list').click();
     assert.equal(await page.locator('#quick-name').inputValue(),'Buyer '+width);
     if(withFile){assert.match(await page.locator('#quick-filename').innerText(),/drawing\.png/);}
     await page.locator('#review-quick').click();
     await page.locator('#send-inquiry:enabled').waitFor();
     assert.equal(await page.locator('#consent').isChecked(),false);
     assert.equal(quickPosts,before);
     await page.locator('#consent').check();
     await shot(page,'quick-confirm-'+width);
     if(withFile){
       drop=true;
       await page.locator('#send-inquiry').click();
       await page.locator('#submission-error:visible').waitFor();
       await page.locator('#send-inquiry:enabled').waitFor();
     }
     await page.locator('#send-inquiry').click();
     await page.locator('#receipt:visible').waitFor();
     const ref=await page.locator('#reference-number').textContent();
     await page.locator('#finish').click();
     assert.equal(await page.locator('#quick-email').inputValue(),'');
     assert.equal(await page.locator('#quick-filename').textContent(),'');
     await page.locator('header [data-open-list]').click();
     assert.equal(await page.locator('#project').inputValue(),'Keep this list');
     assert.equal(await page.locator('.rfq-line').count(),1);
     await page.keyboard.press('Escape');
     await manager.locator('#refresh').click();
     await manager.locator('#rows .row').filter({hasText:ref}).click();
     await manager.locator('#order[open] #body dd').first().waitFor();
     const text=await manager.locator('#body').innerText();
     assert(text.includes('quick@example.org')&&text.includes('Please quote '+width+' rails'));
     if(withFile){
       const [file]=await Promise.all([manager.waitForEvent('download'),manager.locator('#save-attachment').click()]);
       assert.equal(file.suggestedFilename(),ref+'.png');
       assert((await readFile(await file.path())).equals(png));
     }else{assert.equal(await manager.locator('#save-attachment').count(),0);}
     const [csv]=await Promise.all([manager.waitForEvent('download'),manager.locator('#save-csv').click()]);
     assert((await readFile(await csv.path(),'utf8')).includes('quick@example.org'));
     await shot(manager,'quick-detail-'+width);
     await manager.keyboard.press('Escape');
   }
   await manager.locator('#refresh').click();
   await manager.locator('#total').filter({hasText:'7'}).waitFor();
   assert.equal(quickPosts,3);
   assert.equal(settings.messages.length,9);
   assert(!JSON.stringify(settings.messages).includes('quick@example.org'));
   console.log('OK two quick enquiries, attachment download, CSV, independent drafts and safe retry');
   await page.goto(web+base+'#inquiry');
   await page.locator('#list[open]').waitFor();
   assert.deepEqual(errors,[]);
   console.log('OK 5 breakpoints including dropped-response retry: '+posted+' requests, 5 records, 5 private alert simulations, 1 optional system test plus 1 binding challenge.');
 }catch(error){
   for(const p of context.pages()){console.log('Page state',new URL(p.url()).pathname,await p.locator('#notice:visible,#submission-error:visible').allTextContents().catch(()=>[]));}
   if(errors.length){console.log(errors.slice(0,4));}throw error;
 }finally{await browser.close();await mf.dispose();}
})().catch(/** @param {unknown} error */ error=>{console.error(String(error.stack||error).slice(0,620));process.exitCode=1;});
