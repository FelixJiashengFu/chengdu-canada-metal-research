/* npm run build, then NODE_PATH=../site/tests/node_modules node tests/attendance-browser.cjs [chrome|webkit|firefox]
   The Worker, D1, people and geolocation are all local fixtures. */
'use strict';
const assert=require('node:assert/strict');
const {readFile}=require('node:fs/promises');
const engines=require('playwright');
const axe=require('axe-core');
const engine=process.argv[2]||'chrome';
const available=['chrome','webkit','firefox'];
assert(available.includes(engine));

function simulatedGPS(){
  const state={mode:'near',calls:0,pending:[],watches:0,drop:false};
  window.clockTest=state;
  // Drop one real, successful local response at the client. The browser still
  // performs the whole request using the same login as every other action.
  const send=window.fetch.bind(window);
  window.fetch=async(...args)=>{
    const reply=await send(...args);
    if(state.drop&&new URL(reply.url).pathname==='/api/admin/attendance-punch'&&reply.ok){
      state.drop=false;
      await reply.arrayBuffer();
      throw new TypeError('Simulated lost response');
    }
    return reply;
  };
  Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
    getCurrentPosition(success,failure){
      state.calls++;
      const mode=state.mode;
      const answer=()=>{
        if(mode==='denied'){failure({code:1,PERMISSION_DENIED:1,message:'denied'});return;}
        success({coords:{latitude:mode==='away'?10.5:10.25,longitude:140.25,accuracy:mode==='coarse'?400:8},timestamp:Date.now()});
      };
      if(mode==='pending'){state.pending.push(answer);}else{setTimeout(answer,0);}
    },
    watchPosition(){state.watches++;throw new Error('Continuous tracking is not expected');}
  }});
}

async function fixtureRows(db,member,site){
  const start=Date.parse('2024-01-02T08:00:00+08:00')/1000;
  await db.batch(Array.from({length:62},(_,i)=>{
    const stamp=start+i*300;
    return db.prepare('INSERT INTO attendance_shift(member,work_day,clock_in,in_key,in_site,in_name,in_distance,in_accuracy,'+
      'clock_out,out_key,out_site,out_name,out_distance,out_accuracy) VALUES(?,?,?,?,?,?,6,8,?,?,?,?,6,8)')
      .bind(member,'2024-01-02',stamp,crypto.randomUUID(),site,'模拟工地',stamp+120,crypto.randomUUID(),site,'模拟工地');
  }));
}

(async()=>{
  const {setup,ticket,ownerCode}=await import('./harness.mjs');
  const httpsPort=8930+available.indexOf(engine);
  const box=await setup(undefined,{httpsPort});
  let browser;
  try{
    const origin=(await box.mf.ready).origin;
    assert.equal(origin,'https://127.0.0.1:'+httpsPort);
    assert.equal((await box.api('activate',{ticket,code:ownerCode})).code,200);
    browser=engine==='chrome'?await engines.chromium.launch({channel:'chrome'}):await engines[engine].launch();
    const context=await browser.newContext({viewport:{width:390,height:844},locale:'zh-CN',acceptDownloads:true,ignoreHTTPSErrors:true,
      reducedMotion:'reduce',serviceWorkers:'block',hasTouch:true,isMobile:engine!=='firefox'});
    await context.addInitScript(simulatedGPS);
    if(engine==='chrome'){await context.addInitScript({content:axe.source});}
    const errors=[],calls=[];
    // Only the demo harness' HTTPS loopback and temporary certificate are used.
    await context.route('**/*',route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin!==origin){errors.push('Unexpected request to '+url.origin);return route.abort();}
      if(url.pathname.startsWith('/api/admin/')){calls.push(url.pathname.split('/').at(-1));}
      return route.continue();
    });
    const p=await context.newPage();
    p.setDefaultTimeout(10_000);
    p.on('pageerror',e=>errors.push(e.message));
    const at=selector=>p.locator(selector);
    const menu=key=>at('#menu [data-view='+key+']').tap();
    const prompt=()=>at('dialog[open]').last();
    const punch=at('#punch');
    const count=async()=>(await box.db.prepare('SELECT COUNT(*) AS n FROM attendance_shift').first()).n;
    const hits=()=>calls.filter(op=>op==='attendance-punch').length;
    const locate=mode=>p.evaluate(value=>{window.clockTest.mode=value;},mode);
    const reads=()=>p.evaluate(()=>window.clockTest.calls);
    const ready=async pattern=>{
      await at('#punch:enabled').filter({hasText:pattern}).waitFor();
      await p.waitForFunction(()=>!document.querySelector('#punch')?.closest('[inert]'));
    };
    const note=pattern=>at('#punch-note').filter({hasText:pattern}).waitFor();
    const check=async label=>{
      const issues=await p.evaluate(async audit=>{
        const nodes=[document.documentElement,...document.querySelectorAll('dialog[open],dialog[open] .dialog-body')];
        const result=nodes.flatMap(n=>n.scrollWidth>n.clientWidth+1?[n.tagName+' overflow']:[]);
        if(window.clockTest.watches){result.push('unexpected watch');}
        if(audit){result.push(...(await window.axe.run()).violations.map(v=>v.id+' '+v.nodes[0].target.join(' ')));}
        return result;
      },engine==='chrome');
      assert.deepEqual(issues,[],label);
    };
    const owner=async()=>{
      await at('#login-code').fill(ownerCode);
      await at('#sign-in button').click();
      await at('#menu [data-view=attendance]:visible').waitFor();
      await menu('attendance');
    };
    const response=op=>p.waitForResponse(r=>r.url()===origin+'/api/admin/'+op);
    await p.goto(origin+'/admin/');
    await owner();
    await at('#add-site').waitFor();
    assert.equal(await reads(),0);
    assert(!await punch.isVisible()||await punch.isDisabled(),'No punch without a configured place');
    await at('#add-site').tap();
    await at('#site-name').fill('模拟工地');
    assert.equal(await at('#site-radius').inputValue(),'200');
    assert.equal(await reads(),0);
    await at('#locate-site').tap();
    await p.waitForFunction(()=>Number(document.querySelector('#site-latitude').value)===10.25);
    assert.equal(Number(await at('#site-longitude').inputValue()),140.25);
    assert.equal(await reads(),1);
    await check('site editor');
    const [saved]=await Promise.all([response('attendance-site-save'),prompt().locator('button[type=submit]').tap()]);
    assert(saved.ok());
    const {site}=await saved.json();
    await ready(/上班打卡/);
    const siteRow=at('.site-line').filter({hasText:'模拟工地'});
    await siteRow.waitFor();
    await siteRow.getByRole('button',{name:'编辑'}).tap();
    assert.equal(await at('#site-radius').inputValue(),'200');
    await at('#site-radius').fill('180');
    await prompt().locator('button[type=submit]').tap();
    await siteRow.filter({hasText:'180 米'}).waitFor();
    await siteRow.getByRole('button',{name:'停用'}).tap();
    await prompt().getByText(/最后一个启用的地点/).waitFor();
    await prompt().getByRole('button',{name:'确认停用'}).tap();
    await siteRow.filter({hasText:'已停用'}).waitFor();
    assert(await punch.isDisabled());
    await siteRow.getByRole('button',{name:'启用'}).tap();
    await ready(/上班打卡/);
    assert.equal(await reads(),1,'Editing a radius or toggling availability never requests another fix');
    if(await at('#clock-site').isEnabled()){await at('#clock-site').selectOption(String(site.id));}
    await check('owner attendance');
    for(const [mode,pattern] of [['denied',/拒绝|允许|授权|权限/],['coarse',/精度|精确|误差/],['away',/超出|范围外|不在/]]){
      const n=await reads();
      await locate(mode);
      await punch.tap();
      await note(pattern);
      await ready(/上班打卡/);
      assert.equal(await reads(),n+1,mode);
      assert.equal(await count(),0,mode);
    }

    // Taps while GPS is pending cannot create more requests or start tracking.
    await locate('pending');
    const before=hits(),n=await reads();
    await punch.tap();
    await p.waitForFunction(()=>window.clockTest.pending.length===1);
    const rect=await punch.boundingBox();
    await p.touchscreen.tap(rect.x+rect.width/2,rect.y+rect.height/2);
    assert.equal(await reads(),n+1);
    await p.evaluate(()=>window.clockTest.pending.shift()());
    await ready(/下班打卡/);
    assert.equal(hits(),before+1);
    assert.equal(await count(),1);
    await p.reload();
    await ready(/下班打卡/);
    assert.equal(await reads(),0);
    await punch.tap();
    await prompt().getByRole('button',{name:'取消'}).tap();
    await ready(/下班打卡/);
    assert.equal(await reads(),0,'Cancelled checkout never reads GPS');
    await punch.tap();
    await prompt().getByRole('button',{name:'确认下班'}).tap();
    await ready(/上班打卡/);
    assert.equal(await reads(),1);
    assert.equal(await count(),1);
    await at('.shift-row').first().waitFor();

    // No offline submission or delayed background replay when the network returns.
    const prior=hits();
    await context.setOffline(true);
    await p.waitForFunction(()=>!navigator.onLine);
    if(await punch.isEnabled()){await punch.tap();}
    await context.setOffline(false);
    await p.waitForFunction(()=>navigator.onLine);
    await ready(/上班打卡/);
    assert.equal(hits(),prior);
    assert.equal(await count(),1);

    // The same device is handed to a timekeeping-only employee. No owner
    // history, member picker or edit controls survive the account change.
    await menu('settings');
    await p.getByRole('button',{name:'添加打卡员工'}).tap();
    await prompt().locator('input').fill('模拟打卡员工');
    const [invited]=await Promise.all([response('invite'),prompt().getByRole('button',{name:'生成开通链接'}).tap()]);
    const {id:employee,attendanceOnly}=await invited.json();
    assert.equal(attendanceOnly,true);
    const join=await at('dialog[open] input[readonly]').inputValue();
    await prompt().getByRole('button',{name:'关闭'}).tap();
    await at('#logout').click();
    await at('#login:visible').waitFor();
    const since=calls.length;
    await p.goto(join);
    await at('#saved').check();
    await at('#start').click();
    await at('#menu [data-view=attendance]:visible').waitFor();
    await menu('attendance');
    await ready(/上班打卡/);
    assert.equal(await at('.shift-row').count(),0);
    for(const selector of ['#add-site','#attendance-member','#menu [data-view=deals]','#menu [data-view=orders]']){
      assert.equal(await at(selector).isVisible(),false,selector);
    }
    assert(!calls.slice(since).some(op=>['overview','deals','list','customers','report'].includes(op)));
    await check('employee attendance');
    await p.goto(origin+'/admin/#/home');
    await p.waitForURL('**/#/attendance');
    await ready(/上班打卡/);

    // The request succeeds on the server but the reply never reaches the phone.
    const sent=hits();
    await p.evaluate(()=>{window.clockTest.drop=true;});
    await punch.tap();
    await note(/未收到确认|核对本次打卡/);
    assert(await punch.isDisabled(),'An ambiguous reply requires a status check first');
    assert.equal(await count(),2);
    await at('#check-punch').tap();
    await ready(/下班打卡/);
    await p.reload();
    await ready(/下班打卡/);
    assert.equal(hits(),sent+1);
    assert.equal(await reads(),0);
    await punch.tap();
    await prompt().getByRole('button',{name:'确认下班'}).tap();
    await ready(/上班打卡/);
    assert.equal(await at('.shift-row').count(),1);

    // A history export includes every page of the selected interval only.
    await at('#logout').click();
    await at('#login:visible').waitFor();
    await fixtureRows(box.db,employee,site.id);
    await owner();
    await at('#attendance-member').selectOption(String(employee));
    await at('#attendance-from').fill('2024-01-02');
    await at('#attendance-to').fill('2024-01-02');
    await at('#attendance-query').click();
    await at('.shift-row').nth(29).waitFor();
    await at('#attendance-more').tap();
    await at('.shift-row').nth(59).waitFor();
    assert.equal(await at('.shift-row').count(),60);
    const [file]=await Promise.all([p.waitForEvent('download'),at('#attendance-export').click()]);
    const csv=await readFile(await file.path(),'utf8');
    assert.equal(csv.trim().split(/\r?\n/).length,63);
    assert.equal((csv.match(/模拟打卡员工/g)||[]).length,62);
    assert(!/经度|纬度|longitude|latitude|140\.25/.test(csv));
    await at('#attendance-more').tap();
    await at('.shift-row').nth(61).waitFor();
    assert.equal(await at('.shift-row').count(),62);
    await at('#attendance-member').selectOption('');
    await at('#check-punch').tap();
    await at('#check-punch:enabled').waitFor();
    assert.match(await at('.shift-book').innerText(),/模拟打卡员工 · 2024-01-02/);
    for(const width of [320,390,768,1280]){
      await p.setViewportSize({width,height:844});
      await check('history '+width);
    }
    assert.deepEqual(errors,[]);
    await context.unrouteAll({behavior:'wait'});
    console.log('PASS '+engine+' attendance: site setup, GPS denial/accuracy/range, tap races, offline and lost receipts, account transitions, history and 62-row CSV');
  }finally{
    try{await browser?.close();}finally{await box.mf.dispose();}
  }
})().catch((/** @type {unknown} */ error)=>{console.error(error);process.exitCode=1;});
