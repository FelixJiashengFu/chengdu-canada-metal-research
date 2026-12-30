/* Responsive sweep across all production paths. Serve only the local release files.
   node site/tests/phone-widths.cjs <production> <private> [chrome|webkit|firefox] */
'use strict';
const assert = require('node:assert/strict');
const {readFile} = require('node:fs/promises');
const path = require('node:path');
const engines = require('playwright');
const [primary,offline,engine='chrome'] = process.argv.slice(2);
const widths = [[280,653],[320,568],[344,882],[360,800],[375,667],[390,844],[393,852],[412,915],[430,932],
  [480,960],[568,320],[667,375],[768,1024],[820,1180],[844,390],[896,414],[932,430],[1024,768],[1366,900]];
const site='https://www.cdlishengmetal.com',local='https://offline.test';
const sources=new Map([[site,path.resolve(primary)],[local,path.resolve(offline)]]);
const problems=[];
const count={paths:0,views:0};
(async()=>{
 const sourcesText=await readFile(path.join(primary,'sitemap.xml'),'utf8');
 const urls=[...sourcesText.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
 assert.equal(urls.length,20);
 urls.push(site+'/404.html',...[ '/', '/guide/', '/research/', '/market-brief.html' ].map(p=>local+p));
 const browser=engine==='chrome'?await engines.chromium.launch({channel:'chrome'}):await engines[engine].launch();
 try{
  const ctx=await browser.newContext({locale:'zh-CN',deviceScaleFactor:1,hasTouch:true,isMobile:engine!=='firefox',
    viewport:{width:390,height:844},reducedMotion:'reduce',serviceWorkers:'block'});
  await ctx.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url()),root=sources.get(u.origin);
    if(req.method()!=='GET'||!root){return route.abort();}
    const file=path.resolve(root,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
    assert(file.startsWith(root+path.sep));
    try{await route.fulfill({path:file});}catch(error){if(!req.failure()){throw error;}}
  });
  for(const url of urls){
    const p=await ctx.newPage();
    p.on('pageerror',e=>problems.push([url,e.message]));
    const r=await p.goto(url,{waitUntil:'load'});
    assert(r.ok(),url);
    await p.evaluate(()=>document.fonts.ready);
    count.paths++;
    for(const [width,height] of widths){
      await p.setViewportSize({width,height});
      const info=await p.evaluate(async()=>{
        await new Promise(done=>{requestAnimationFrame(()=>requestAnimationFrame(()=>done()));});
        const win=document.documentElement;
        const clips=[...document.querySelectorAll('header button,header a,main h1,main h2')].filter(node=>{
          const box=node.getBoundingClientRect();
          return box.width>1 && (box.right>innerWidth+2||box.left< -2) && !node.closest('nav,[aria-hidden=true],.slide,.hero-slide');
        });
        const overlay=document.querySelector('#plot-index');
        if(overlay&&overlay.getBoundingClientRect().right>innerWidth+1)clips.push(overlay);
        return {delta:win.scrollWidth-win.clientWidth,width:win.clientWidth,clipped:clips.map(n=>(n.id||n.className||n.textContent.trim()).slice(0,32))};
      });
      // The study slides between views, so each of them has to fit on its own.
      const wide=await p.evaluate(()=>{
        if(typeof portalViews==='undefined')return [];
        const start=portalViews.current.querySelector('section').id,win=document.documentElement,out=[];
        for(const view of portalViews.views){
          portalViews.open(view.querySelector('section').id,{push:false,instantly:true});
          const clipped=[...view.querySelectorAll('h2,h3,#plot-index')].some(node=>node.getBoundingClientRect().right>innerWidth+2);
          if(win.scrollWidth-win.clientWidth>1||clipped)out.push(view.id);
        }
        portalViews.open(start,{push:false,instantly:true});
        return out;
      });
      count.views++;
      if (wide.length)problems.push([url,width,wide]);
      if (info.delta>1 || info.width>width+2 || info.clipped.length){
        problems.push([url,width,info]);
      }
    }
    await p.close();
  }
 }finally{await browser.close();}
 console.log(engine,count,'problems',problems.length);
 if(problems.length){console.error(JSON.stringify(problems.slice(0,16)));process.exitCode=1;}
})().catch(error=>{console.error(error);process.exitCode=1;});
