/* Run against a public and/or private build with Node 20+, Playwright and installed Chrome. */
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {resolve,sep,extname}=require('node:path');
const {pathToFileURL}=require('node:url');
const {createServer}=require('node:http');
const [publicPath,privatePath,channel='chrome']=process.argv.slice(2);
const errors=[];
const viewports=[320,390,768,1024,1440];
const mime={'.js':'application/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.pdf':'application/pdf','.csv':'text/csv'};
const prefix='/chengdu-canada-metal-research/';
async function serve(folder){
  const base=resolve(folder);
  const server=createServer(async(req,res)=>{
    try{
      const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
      assert(path.startsWith(prefix));
      const file=resolve(base,path.slice(prefix.length)+(path.endsWith('/')?'index.html':''));
      assert(file.startsWith(base+sep));
      const body=await fs.readFile(file);
      res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});
      res.end(body);
    }catch{res.writeHead(404);res.end();}
  });
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  return [server,'http://127.0.0.1:'+server.address().port+prefix];
}
async function visit(browser,url,width=1440){
  const page=await browser.newPage({viewport:{width,height:width<500?844:950},reducedMotion:'reduce',acceptDownloads:true});
  page.setDefaultTimeout(7000);
  page.on('pageerror',e=>errors.push([page.url(),e.message]));
  page.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push([page.url(),m.text().slice(0,240)]);});
  page.on('requestfailed',r=>{if(r.failure()?.errorText!=='net::ERR_ABORTED')errors.push([r.url(),r.failure()]);});
  page.on('response',r=>{if(r.status()>=400)errors.push([r.url(),r.status()]);});
  page.on('dialog',d=>d.accept());
  page.on('request',r=>{
    if(r.url().startsWith('http')&&!r.url().startsWith('http://127.0.0.1:'))errors.push(['nonlocal',r.url()]);
  });
  await page.goto(url);await page.evaluate(()=>document.fonts.ready);
  return page;
}
async function fit(page,label){
  const spill=await page.evaluate(()=>{
    const doc=document.documentElement;
    const diff=doc.scrollWidth-doc.clientWidth;
    const dialogs=[...document.querySelectorAll('dialog[open],dialog[open]>.dialog-body')];
    return [diff,...dialogs.map(d=>d.scrollWidth-d.clientWidth)];
  });
  assert(Math.max(...spill)<=1,label+' viewport overflow '+spill);
}
async function download(page,id){
  const [item]=await Promise.all([page.waitForEvent('download'),page.locator(id).click()]);
  assert.equal(await item.failure(),null);
  return fs.readFile(await item.path(),'utf-8');
}
async function navigation(page){
  await page.keyboard.press('Tab');
  assert.equal(await page.locator('.skip').evaluate(el=>el===document.activeElement),true);
  const mobile=page.locator('.menu,.hamburger').first();
  if(await mobile.isVisible()){
    await mobile.click();
    assert.equal(await mobile.getAttribute('aria-expanded'),'true');
    await page.keyboard.press('Tab');
    assert.equal(await page.locator('header nav a').first().evaluate(el=>el===document.activeElement),true);
    await page.keyboard.press('Escape');
    assert.equal(await mobile.getAttribute('aria-expanded'),'false');
    assert(await mobile.evaluate(el=>el===document.activeElement));
  }
}
async function researchNavigation(p){
  await navigation(p);
  const menu=p.locator('#menu'),head=p.locator('.sitehead');
  const opacity=()=>head.evaluate(el=>getComputedStyle(el,'::before').opacity);
  const compact=await p.evaluate(()=>matchMedia('(max-width: 58.75em)').matches);
  assert.equal(await menu.isVisible(),compact);
  assert.equal(await opacity(),'0');
  if(compact){
    await menu.click();
    assert.equal(await opacity(),'1');
    await p.locator('#primary a').last().focus();
    await p.keyboard.press('Tab');
    assert.equal(await menu.getAttribute('aria-expanded'),'false');
    assert(await p.locator('main :focus').count());
    await menu.click();
  }
  // Jump past the lazy project list. Its first render must not displace the target.
  await p.locator('#primary a[href="#market"]').click();
  await p.locator('#china-list .cn-row').first().waitFor({state:'attached'});
  const aligned=()=>p.waitForFunction(()=>Math.abs(document.querySelector('#market').getBoundingClientRect().top-
    document.querySelector('.sitehead').getBoundingClientRect().bottom)<1);
  await aligned();
  await p.locator('.sitehead.solid #primary a[href="#market"][aria-current="location"]').waitFor({state:'attached'});
  assert.equal(await menu.getAttribute('aria-expanded'),'false');
  assert(await p.locator('#market').evaluate(el=>el===document.activeElement));
  assert.equal(await opacity(),'1');
  if(await p.locator('#lang').count()){
    for(const label of [/^\d+ projects?$/, /^全部项目 \d+ 个$/]){
      // Avoid scrolling a sticky control into the viewport before pressing it.
      const box=await p.locator('#lang').boundingBox();
      await p.mouse.click(box.x+box.width/2,box.y+box.height/2);
      await p.locator('#china-status').filter({hasText:label}).waitFor();
      await aligned();
      assert.equal(new URL(p.url()).hash,'#market');
    }
  }
  await head.locator('.brand').click();
  await p.locator('.sitehead:not(.solid) #primary a[href="#home"][aria-current="location"]').waitFor({state:'attached'});
  assert.equal(await opacity(),'0');
}
// Every interactive section has to answer: no empty panels, no dead buttons, in both languages.
async function explore(p,width){
  const text=s=>p.locator(s).innerText();
  for(const key of ['provinces','records','checks','sources']){
    await p.locator('[data-fact='+key+']').click();
    assert(await p.locator('#fact .fact-row').count()>=2);await fit(p,'fact '+key+' '+width);
    await p.keyboard.press('Escape');
  }
  await p.locator('[data-fact=checks]').click();
  const sums=(await p.locator('#fact .fact-row b').allTextContents()).map(Number);
  assert.equal(sums.reduce((a,b)=>a+b),208);
  await p.locator('#fact .fact-row').nth(2).click();
  assert.equal(await p.locator('.column').nth(7).getAttribute('aria-pressed'),'true');
  for(const code of ['ON','QC','NS','NB','NL','PE']){
    await p.locator('.region-link[data-prov='+code+']').click();
    assert.equal(await p.locator('#province-detail .cover-row').count(),10);
    assert(await p.locator('#province-detail .ref-link').count()>=1);
    await fit(p,'province '+code+' '+width);
  }
  await p.locator('#close-mix').click();
  const titles=new Set();
  for(let i=0;i<7;i++){
    await p.locator('#part-buttons button').nth(i).click();
    titles.add(await text('#part-panel h3'));
    assert(await p.locator('.part.chosen polygon').count()>0);
  }
  assert.equal(titles.size,7);
  for(const v of ['0','100']){await p.locator('#facade-slider').fill(v);await fit(p,'facade '+v+' '+width);}
  const chapters=new Set();
  for(let i=0;i<17;i++){await p.locator('.column').nth(i).click();chapters.add(await text('#chapter-panel h3'));}
  assert.equal(chapters.size,17);
  const terms=await p.locator('.term').count();assert.equal(terms,21);
  for(let i=0;i<terms;i++){await p.locator('.term').nth(i).click();assert((await text('#term-panel')).length>20);}
  await p.locator('#term-search').fill('zzzz');assert.equal(await p.locator('.term').count(),0);
  await p.locator('#term-search').fill('');
  for(const v of ['0','480','1425']){await p.locator('#clock-slider').fill(v);assert.equal(await p.locator('.clock-row').count(),4);}
  for(let i=0;i<6;i++){
    await p.locator('.option').first().click();
    assert.equal(await p.locator('.option.right').count(),1);
    await p.locator('#quiz-card .btn').click();
  }
  assert.match(await text('.score'),/^\d \/ 6$/);await p.locator('#quiz-card .btn').click();
  await fit(p,'explore '+width);
}
async function overview(browser,base){
  for(const width of viewports){
    const p=await visit(browser,base,width);
    await researchNavigation(p);
    assert.equal(await p.locator('h1').count(),1);
    for(let i=0;i<4;i++){
      assert.equal(await p.locator('.page:visible').count(),1);
      await fit(p,'overview '+width+' '+i);
      await p.locator('#next').click();
    }
    assert.equal(await p.locator('#position').textContent(),'01');
    await explore(p,width);
    const stats=[['',400],['G',178],['P',116],['W',89],['T',17]];
    for(const [value,n] of stats){
      await p.locator('#business').selectOption(value);
      assert.equal((await p.locator('.region-link b').allTextContents()).reduce((a,b)=>a+(+b),0),n);
      assert.equal(await p.locator('.region-link').count(),6);
    }
    await p.locator('.region-link[data-prov="PE"]').click();
    assert.equal(await p.locator('#breakdown button').count(),4);
    assert.deepEqual(await p.locator('#breakdown b').allTextContents(),['5','1','5','0']);
    await p.locator('#breakdown button').first().click();
    assert.equal(await p.locator('#business').inputValue(),'G');
    await p.locator('#reset-map').click();
    await p.locator('.region[data-prov="ON"]').focus();
    await p.keyboard.press('Enter');
    assert.match(await p.locator('#mix-name').textContent(),/189/);
    await p.locator('#lang').click();
    assert.match(await p.locator('#mix-name').textContent(),/Ontario/);
    assert.match(await p.locator('.corporate').getAttribute('href'),/lang=en/);
    await p.locator('#close-mix').click();
    await explore(p,width);
    for(let i=0;i<4;i++){
      await p.locator('#previous').click();
      await fit(p,'overview EN '+width+' '+i);
    }
    await p.locator('#lang').click();
    assert.match(await p.locator('.corporate').getAttribute('href'),/company\/(index.html)?$/);
    assert.equal(await p.locator('a[download]').count(),0);
    assert.equal(await p.locator('#repo-link').getAttribute('href'),'https://github.com/FelixJiashengFu/chengdu-canada-metal-research');
    assert.equal(await p.locator('#members .btn').getAttribute('href'),'https://github.com/FelixJiashengFu/chengdu-canada-metal-research/archive/refs/heads/main.zip');
    assert.equal(await p.locator('#member-files details a').count(),7);
    if(width===1440)console.log('Overview header tree:',(await p.locator('header').ariaSnapshot()).slice(0,470));
    await p.close();
  }
  console.log('OK public overview, aggregates, 4 topics and keyboard at',viewports);
}
async function details(p,width){
  const title=()=>p.locator('#sheet-title').innerText(),names=new Set();
  await p.locator('#choose-another').click();
  assert.equal(await p.locator('.catalogue-item').count(),37);
  for(let i=0;i<37;i++){
    await p.locator('.catalogue-item').nth(i).click();names.add(await title());
    assert(await p.locator('#sheet .sheet-block').count()>=3);
    if(i%6===0)await fit(p,'product '+i+' '+width);
    await p.locator('#sheet-back').click();
  }
  assert.equal(names.size,37);await p.keyboard.press('Escape');
  const more=p.locator('#more-projects');
  assert.equal(await p.locator('.job:visible').count(),await more.isVisible()?8:17);
  if(await more.isVisible())await more.click();
  assert.equal(await p.locator('.job:visible').count(),17);
  for(let i=0;i<17;i++){
    await p.locator('.job-open').nth(i).click();names.add(await title());
    assert((await p.locator('#sheet-body').innerText()).length>40);await fit(p,'project '+i+' '+width);
    await p.keyboard.press('Escape');
  }
  assert.equal(names.size,54);
  for(let i=0;i<5;i++){await p.locator('[data-cred="'+i+'"]').click();assert.match(await p.locator('.validity').innerText(),/20\d\d\.\d\d\.\d\d/);await p.keyboard.press('Escape');}
  for(let i=0;i<4;i++){
    await p.locator('[data-step="'+i+'"]').click();
    for(const box of await p.locator('.prep input').all())await box.check();
    await fit(p,'step '+i+' '+width);await p.keyboard.press('Escape');
  }
  let points=0;
  assert.equal(await p.locator('#closeup-tabs button').count(),10);
  for(let i=0;i<10;i++){
    await p.locator('#closeup-tabs button').nth(i).click();
    const n=await p.locator('#closeup-photo .dot').count();points+=n;
    for(let k=0;k<n;k++){await p.locator('#closeup-list button').nth(k).click();assert.equal(await p.locator('.dot[aria-pressed=true]').innerText(),String(k+1));}
  }
  assert.equal(points,41);
}
async function company(browser,url){
  for(const width of viewports){
    const p=await visit(browser,url,width);
    await navigation(p);
    await fit(p,'company '+width);
    assert.equal(await p.locator('.album').count(),6);
    assert.equal(await p.locator('.job').count(),17);
    assert.equal(await p.locator('#product option').count(),37);
    await details(p,width);
    await p.locator('.case-link').click();
    assert.match(await p.locator('#shot-title').innerText(),/西安南飞鸿商贸中心/);
    await p.keyboard.press('Escape');
    await p.locator('#sign-plaque').click();
    await p.locator('#plaque-frame[open]').waitFor();
    await p.keyboard.press('Escape');
    assert.deepEqual(await p.locator('.contact-lines a').evaluateAll(els=>els.map(a=>[a.getAttribute('href'),a.querySelector('strong').textContent])),
      [['tel:+8618200475850','+86 182 0047 5850'],['mailto:info@cdlishengmetal.com','info@cdlishengmetal.com']]);
    assert.equal(await p.locator('#estimate').count(),0);
    assert.equal(await p.locator('#wechat strong').textContent(),'18200475850');
    const card=await download(p,'#vcard');
    assert(card.includes('TEL;TYPE=CELL,VOICE:+8618200475850')&&card.includes('EMAIL;TYPE=INTERNET,WORK:info@cdlishengmetal.com')&&card.match(/TEL;TYPE=/g).length===1&&card.includes('NOTE:WeChat 18200475850'));
    await p.locator('#view-card').click();
    await p.locator('#contact-card').evaluate(img=>img.decode());
    await fit(p,'Contact card '+width);
    const [png]=await Promise.all([p.waitForEvent('download'),p.locator('#download-card').click()]);
    assert.equal(png.suggestedFilename(),'立圣金属-微信名片.png');
    assert.equal((await fs.stat(await png.path())).size,(await fs.stat(resolve(__dirname,'../company/assets/contact.png'))).size);
    await p.keyboard.press('Escape');
    const headline=()=>p.locator('#main-title').innerText(),slides=new Set([await headline()]);
    for(let i=0;i<3;i++){
      await p.locator('#hero-next').click();slides.add(await headline());
      assert.equal(await p.locator('#slide-steps [aria-pressed=true]').count(),1);
    }
    assert.equal(slides.size,4);
    await p.locator('#hero-next').click();assert.equal(await headline(),'不锈钢工程与门窗系统');
    await p.locator('[data-system=doors]').click();
    assert.equal(await p.locator('#catalogue-group').inputValue(),'door');
    assert.equal(await p.locator('.catalogue-item').count(),10);await p.keyboard.press('Escape');
    const cities=await p.locator('.stop').count();let listed=0;
    assert.equal(cities,+await p.locator('#city-total').textContent());
    for(let i=0;i<cities;i++){await p.locator('.stop').nth(i).click();listed+=await p.locator('.route-names button').count();}
    assert.equal(listed,14);await fit(p,'cities '+width);
    await p.locator('.route-names button').first().click();await p.locator('#sheet[open]').waitFor();await p.keyboard.press('Escape');
    if(width>760){
      assert.equal(await p.locator('#cases-prev').getAttribute('aria-disabled'),'true');
      while(await p.locator('#cases-next').getAttribute('aria-disabled')==='false'){await p.locator('#cases-next').click();await p.waitForTimeout(60);}
      await p.locator('#cases-prev').click();
    }
    await p.locator('#all-photos').click();
    await fit(p,'gallery '+width);
    await p.locator('#zoom-in').click();assert.equal(await p.locator('#zoom-level').innerText(),'150%');await p.locator('#zoom-out').click();
    assert.equal(await p.locator('#thumbs button').count(),55);
    if(width===1440){
      const seen=new Set();
      for(let i=0;i<55;i++){
        seen.add(await p.locator('#shot-title').textContent());
        assert.equal(await p.locator('#number').textContent(),(i+1)+' / 55');
        const rect=await p.locator('#picture svg').boundingBox();
        assert(rect.width>120 && rect.height>100);
        await p.keyboard.press('ArrowRight');
      }
      assert.equal(seen.size,55);
      await p.keyboard.press('ArrowLeft');assert.equal(await p.locator('#number').textContent(),'55 / 55');
    }
    await p.locator('#add-photo').click();
    await p.locator('#gallery [data-open-list]').click();
    assert.equal(await p.locator('.rfq-line').count(),1);
    await fit(p,'RFQ '+width);
    await p.locator('#project').fill('Demo, "A"');
    await p.locator('.line-fields input').first().fill('=demo');
    await p.locator('#lines [inputmode=decimal]').fill('-2');
    await p.locator('#export').click();
    assert.equal(await p.locator('#lines [inputmode=decimal]').evaluate(el=>el.validity.valid),false);
    await p.locator('#lines [inputmode=decimal]').fill('2.125');
    await p.locator('#insert').click();
    const draft=await download(p,'#save');
    assert.equal(JSON.parse(draft).rows.length,2);
    const csv=await download(p,'#export');
    assert(csv.includes("'=demo")&&csv.includes('2.125')&&csv.includes('Demo, ""A""'));
    await p.locator('#clear').click();
    assert.equal(await p.locator('.rfq-line').count(),0);
    await p.locator('#draft-file').setInputFiles({name:'sample.json',mimeType:'application/json',buffer:Buffer.from(draft)});
    await p.locator('.rfq-line').first().waitFor();
    assert.equal(await p.locator('.rfq-line').count(),2);
    await p.locator('#draft-file').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"bad":true}')});
    await p.locator('#message').filter({hasText:'原清单已保留'}).waitFor();
    assert.equal(await p.locator('.rfq-line').count(),2);
    await p.keyboard.press('Escape');
    await p.locator('#lang').click();
    await fit(p,'company EN '+width);
    await details(p,width);
    await p.locator('#view-card').click();
    await p.locator('#contact-card').evaluate(img=>img.decode());
    assert.equal(await p.locator('#download-card').getAttribute('download'),'Lisheng-Metal-Contact.png');
    await p.keyboard.press('Escape');
    await p.locator('[data-group=steel]').click();
    await p.locator('#family-items article .outline').first().click();
    await p.locator('#family [data-open-list]').click();
    assert.equal(await p.locator('.rfq-line').count(),3);
    await fit(p,'RFQ EN '+width);
    const csvEN=await download(p,'#export');
    assert.match(csvEN,/Hot-dip galvanized plates/);
    if(width===1440){
      const tree=await p.locator('#list').ariaSnapshot();
      assert.match(tree,/Request for quotation/);assert.match(tree,/Export CSV/);
      console.log('Company RFQ tree:',tree.slice(0,355));
    }
    await p.keyboard.press('Escape');
    await p.locator('#lang').click();
    await p.locator('#projects details').nth(1).locator('summary').click();
    assert(await p.locator('#projects details').nth(1).locator('.record').isVisible());
    await p.close();
  }
  console.log('OK company, 55 gallery views, saved contact, input validation, drafts, two languages and CSV at',viewports);
}
async function members(browser,base){
  for(const width of viewports){
    const p=await visit(browser,base+'index.html',width);
    await researchNavigation(p);
    await fit(p,'members '+width);
    for(let i=0;i<6;i++){await p.locator('#province-tabs button').nth(i).click();assert.equal(await p.locator('#province-detail .cover-row').count(),10);}
    assert.equal(await p.locator('#peek-tabs button').count(),17);
    for(let i=0;i<17;i++){await p.locator('#peek-tabs button').nth(i).click();assert(await p.locator('#peek-table th').count()>1);}
    for(let i=0;i<3;i++)await p.locator('.evidence summary').nth(i).click();
    await fit(p,'members open '+width);
    await p.keyboard.press('/');await p.locator('#lucky').click();assert(await p.locator('#results .hit').count()>0);await p.keyboard.press('Escape');
    await p.locator('#part-buttons button').nth(3).click();await p.locator('#part-panel .cover-row').first().click();
    await p.locator('#companyRows tbody tr').first().waitFor();
    assert.match(await p.locator('#resultCount').textContent(),/^36 条/);
    await p.locator('#lucky-firm').click();await p.locator('[data-turn="1"]').click();
    assert.match(await p.locator('.dossier-nav span').innerText(),/\/ 36 份/);await fit(p,'dossier '+width);
    await p.keyboard.press('Escape');await p.locator('.portal-home').click();
    await p.locator('#business').selectOption('G');
    await p.locator('.region-link[data-prov="ON"]').click();
    await p.locator('#companyRows tbody tr').first().waitFor();
    assert.match(await p.locator('#resultCount').textContent(),/^81 条/);
    await fit(p,'directory '+width);
    await p.locator('#query').fill('does-not-exist-anywhere-123456');
    assert.equal(await p.locator('#export').isDisabled(),true);
    await p.locator('#reset').click();
    assert.match(await p.locator('#resultCount').textContent(),/^400 条/);
    await p.locator('[data-pick]').nth(0).check();
    await p.locator('[data-pick]').nth(1).check();
    await p.locator('#tray-compare').click();
    await p.locator('#profile[open]').waitFor();
    assert.match(await p.locator('#modalTitle').textContent(),/并排对照/);
    await fit(p,'compare '+width);
    await p.keyboard.press('Escape');
    await p.locator('.portal-home').click();
    await p.locator('#lookup').waitFor({state:'attached'});
    await p.keyboard.press('/');
    await p.locator('#query').fill('C01');
    await p.locator('#scopes button').last().click();
    const duplicates=await p.locator('#results .hit small').allTextContents();
    assert(duplicates.some(s=>s.includes('企业调查 · C01'))&&duplicates.some(s=>s.includes('工程手册 · C01')));
    await p.locator('#scopes button').first().click();
    await p.locator('#query').fill('ON-003');await p.keyboard.press('Enter');
    await p.locator('#profile[open]').waitFor();
    assert.match(await p.locator('#modalTitle').textContent(),/Alumicor/);
    await p.keyboard.press('Escape');
    await p.locator('.portal-home').click();
    await p.locator('.materials td a').nth(1).click();
    await p.locator('#companyRows tbody tr').first().waitFor();
    assert.equal(await p.locator('#product').inputValue(),'M2');
    assert.equal(await p.locator('#level').inputValue(),'2');
    await p.locator('.portal-home').click();
    await p.locator('#references button').click();
    await p.locator('#query').fill('S0001');await p.keyboard.press('Enter');
    await p.locator('#sourceRows tbody tr').first().waitFor();
    assert.equal(await p.locator('#srcq').inputValue(),'S0001');
    assert.equal(await p.locator('#sourceRows tbody tr').count(),1);
    await p.locator('.portal-home').click();
    await p.locator('.totals a').nth(3).click();
    await p.locator('#tasks:visible').waitFor();
    await fit(p,'tasks '+width);
    assert.equal(await p.locator('article.task').count(),208);
    await p.locator('.task .tick').first().check();
    assert.equal(await p.locator('#done-count').textContent(),'1 / 208');
    const json=JSON.parse(await download(p,'#export'));
    assert.equal(json.items[0].status,'done');
    await p.locator('#topnav a[href="#finance"]').click();
    const sum=await p.locator('#totalcash').textContent();
    await p.locator('#v-days').fill('65');
    assert.notEqual(await p.locator('#totalcash').textContent(),sum);
    await fit(p,'finance '+width);
    await p.locator('#topnav a[href="#report"]').click();
    await p.locator('#finder').click();
    await p.locator('#keyword').fill('焊工');
    assert(await p.locator('#found .hit').count()>0);
    await p.keyboard.press('Escape');
    await p.close();
  }
  console.log('OK private directory, filters, comparison, search, company/source links, 208 checks, export and cash calculation');
}
(async()=>{
  const browser=await chromium.launch({channel,headless:true});
  const servers=[];
  try{
    if(publicPath&&publicPath!=='-'){
      const [server,base]=await serve(publicPath);servers.push(server);
      await overview(browser,base);await company(browser,base+'company/');
    }
    if(privatePath&&privatePath!=='-'){
      const isCheckout=await fs.access(resolve(privatePath,'site/generated/guide.html')).then(()=>true,()=>false);
      if(isCheckout){
        await members(browser,pathToFileURL(resolve(privatePath)).href+'/');
      }else{
        const [server,base]=await serve(privatePath);servers.push(server);
        await members(browser,base);
        await company(browser,pathToFileURL(resolve(privatePath,'company/index.html')).href);
      }
    }
    assert.deepEqual(errors,[]);
    console.log('OK no console, script, load or unexpected remote request errors');
  }finally{
    if(errors.length)console.error(errors.slice(0,10));
    await browser.close();
    for(const server of servers)server.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
