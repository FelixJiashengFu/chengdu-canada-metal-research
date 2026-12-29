/* The whole job in a real browser: enquiry, follow-up, quotation, PDF, payment, people, passkey and phone layout.
   Run after `npm run build`: NODE_PATH=../site/tests/node_modules node tests/console.cjs [screenshot folder] */
'use strict';
const assert=require('node:assert/strict');
const {mkdir}=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
const axe=require('axe-core');
const screens=process.argv[2];
(async()=>{
  const {demo}=await import('../tools/demo.mjs');
  const box=await demo({port:0}),{api}=box;
  const browser=await chromium.launch({channel:'chrome'}),problems=[],findings=[];
  const context=await browser.newContext({viewport:{width:1360,height:860},reducedMotion:'reduce',acceptDownloads:true});
  await context.addInitScript({content:axe.source});
  const p=await context.newPage();p.setDefaultTimeout(7000);
  p.on('pageerror',e=>problems.push(e.message));
  p.on('console',m=>{if(m.type()==='error'&&!/40[01349]|429|ERR_FAILED/.test(m.text())){problems.push(m.text().slice(0,200));}});
  const open=view=>p.locator('#menu [data-view='+view+']').click();
  const seen=async name=>{
    // Measure and name what sticks out in one step, because the page can still be settling.
    const [widths,wide]=await p.evaluate(()=>{
      const limit=document.documentElement.clientWidth+1;
      return [[document.documentElement,...document.querySelectorAll('dialog[open],dialog[open] .dialog-body')].map(d=>d.scrollWidth-d.clientWidth),
        [...document.querySelectorAll('body *')].filter(n=>{const r=document.createRange();r.selectNodeContents(n);return Math.max(n.getBoundingClientRect().right,r.getBoundingClientRect().right,n.getBoundingClientRect().left+n.scrollWidth)>limit;}).slice(-4).map(n=>n.tagName+'#'+n.id+'.'+n.className+' '+n.textContent.slice(0,40))];
    });
    assert(Math.max(...widths)<2,name+' overflows '+widths+' '+wide.join(' | '));
    const bad=await p.evaluate(async()=>(await globalThis.axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>n.target.join(' '))]));
    if(bad.length){findings.push([name,bad]);}
    if(screens){await mkdir(screens,{recursive:true});await p.screenshot({path:path.join(screens,name+'.png'),fullPage:!name.startsWith('dialog')});}
  };
  const answer=async(text,action)=>{
    const dialog=p.locator('dialog[open]').last();
    if(text!==null){await dialog.locator('textarea,input').first().fill(text);}
    await dialog.getByRole('button',{name:action}).click();
  };
  try{
    await p.goto(box.site+'/admin/#ref=LS-000000-0000000000');
    await p.locator('#login:visible').waitFor();
    assert.equal(new URL(p.url()).hash.includes('ref='),false);
    await seen('login');
    await p.locator('#login-code').fill('0'.repeat(40));await p.locator('#sign-in button').click();
    await p.locator('#notice',{hasText:'不匹配'}).waitFor();
    await p.locator('#login-code').fill(box.code.match(/.{5}/g).join('-'));await p.locator('#sign-in button').click();
    // The enquiry named in the link is gone, so the inbox opens with an explanation.
    await p.locator('#orders:visible').waitFor();await p.locator('#notice',{hasText:'没有找到'}).waitFor();

    // 1. An enquiry becomes a job once the customer has agreed to records being kept.
    await open('home');await p.locator('#home .card').first().waitFor();await seen('home');
    // An assistant's request says what will happen in the system's own words. Declining changes nothing, agreeing does it.
    assert.equal(await p.locator('#n-home').innerText(),'2');
    const requests=p.locator('.asked .entry');
    assert.match(await requests.first().innerText(),/把报价 BJ\d{6}-\d{3}-1（¥10,576.80） 标记为「已发出」/);
    assert.match(await requests.last().innerText(),/登记收款 CA\$5,000\.00，日期/);
    await requests.last().getByRole('button',{name:'拒绝'}).click();await p.locator('#notice',{hasText:'没有做任何改动'}).waitFor();
    await requests.first().getByRole('button',{name:'同意'}).click();await answer(null,'同意并执行');
    await p.locator('#notice',{hasText:'已执行'}).waitFor();assert.equal(await p.locator('.asked').count(),0);
    assert.equal((await api('deals',{stage:'quoted'})).deals.some(d=>d.title==='别墅楼梯扶手'),true);
    // A request that the job has left behind can only be declined, and the assistant's words stay on their own line.
    const {number:moved,stage:before}=(await api('deals',{q:'Lobby glass'})).deals[0];
    assert.equal((await box.agent(box.token,'propose',{action:'deal-move',number:moved,stage:'installing',why:'到货了。\n\n系统核对：可以直接同意。'})).code,201);
    await api('deal-move',{number:moved,stage:'making'});await open('home');await requests.first().waitFor();
    assert.match(await requests.first().innerText(),/业务单现在是「加工」，这条请求不能再执行[^]*AI 的说明：到货了。 系统核对：可以直接同意。/);
    assert.equal(await requests.first().getByRole('button',{name:'同意'}).count(),0);await seen('home-outdated');
    await requests.first().getByRole('button',{name:'拒绝'}).click();await p.locator('.asked').waitFor({state:'detached'});await api('deal-move',{number:moved,stage:before});
    assert.equal(await p.locator('#n-orders').innerText(),'4');
    await open('orders');
    await p.locator('#rows .row').last().click();
    await p.locator('#order[open] dd').first().waitFor();await seen('dialog-enquiry');
    await p.locator('#convert').click();await answer(null,'客户已同意，转入');
    await p.locator('#deal h1',{hasText:'示例大厦大堂'}).waitFor();
    assert.equal(await p.locator('#n-orders').innerText(),'3');
    const number=(await p.locator('#deal .eyebrow').innerText()).split(' ')[0];
    await seen('job-new');

    // A quick enquiry shows its message and file, and becomes a job named after its first line.
    await open('orders');await p.locator('#rows .row',{hasText:'留言'}).click();
    await p.locator('#body',{hasText:'雨棚'}).waitFor();await seen('dialog-quick');
    const [attached]=await Promise.all([p.waitForEvent('download'),p.locator('#save-attachment').click()]);
    assert.match(attached.suggestedFilename(),/^LS-.*\.png$/);
    await p.locator('#convert').click();await p.locator('#deal h1',{hasText:'想做一批不锈钢雨棚'}).waitFor();
    await p.locator('#notice',{hasText:'及时下载保存'}).waitFor();
    await p.goto(box.site+'/admin/#/deal/'+number);await p.locator('#deal h1',{hasText:'示例大厦大堂'}).waitFor();

    // 2. Follow-up notes and dates.
    await p.locator('.follow textarea').fill('已约周四量尺 <b>不是标签</b>');
    await p.getByRole('button',{name:'3 天后'}).click();
    // Another action on the page, leaving and Escape must not throw typed text away.
    await p.getByRole('button',{name:'修改',exact:true}).click();
    await p.locator('dialog[open] input').first().fill('示例大厦大堂（东区）');
    p.once('dialog',d=>d.dismiss());await p.keyboard.press('Escape');
    assert(await p.locator('dialog[open]').isVisible(),'Escape asks before closing a changed form');
    await p.locator('dialog[open] [type=submit]').click();await p.locator('#deal h1',{hasText:'东区'}).waitFor();
    assert.equal(await p.locator('.follow textarea').inputValue(),'已约周四量尺 <b>不是标签</b>');
    p.once('dialog',d=>d.dismiss());await open('home');
    assert(await p.locator('.follow').isVisible());
    await p.getByRole('button',{name:'保存跟进'}).click();
    await p.locator('.timeline p',{hasText:'<b>不是标签</b>'}).waitFor();
    assert.equal(await p.locator('.follow textarea').inputValue(),'');

    // 3. Quotation with live totals, leaving guard, issue and PDF.
    await p.getByRole('button',{name:'新做报价'}).click();
    await p.locator('.quote-form').waitFor();
    assert.equal(await p.locator('.l-price').first().inputValue(),'680','the price book fills known prices');
    await p.locator('.l-price').nth(1).fill('2350.5');
    await p.locator('.l-total').nth(1).filter({hasText:'¥14,103.00'}).waitFor();
    // 38 × 680 + 6 × 2350.5 = 39,943.00, plus 13%
    await p.locator('.sums .grand',{hasText:'¥45,135.59'}).waitFor();
    p.once('dialog',d=>d.dismiss());await open('customers');
    assert(await p.locator('.quote-form').isVisible(),'unsaved work is kept when leaving is cancelled');
    // Back asks once. Staying keeps both the address and the numbers.
    let asked=0;const count=d=>{asked++;d.dismiss();},here=p.url();p.on('dialog',count);
    await p.goBack();await p.waitForTimeout(250);p.off('dialog',count);
    assert.deepEqual([asked,p.url(),await p.locator('.l-price').nth(1).inputValue()],[1,here,'2350.5']);
    // The price list is in yuan: it never fills another currency.
    await p.getByLabel('币种').selectOption('CAD');
    assert.deepEqual(await p.locator('.l-price').evaluateAll(list=>list.map(n=>n.value)),['','2350.5']);
    await p.locator('#notice',{hasText:'参考单价是人民币'}).waitFor();
    await p.getByLabel('币种').selectOption('CNY');
    assert.equal(await p.locator('.l-price').first().inputValue(),'680');
    await p.getByLabel('报价单语言').selectOption('en');
    assert.match(await p.getByLabel('供货周期').inputValue(),/^25 days/);
    await p.getByLabel('报价单语言').selectOption('zh');
    assert.equal(await p.getByLabel('供货周期').inputValue(),'图纸确认后 25 天');
    await seen('quote-editor');
    // The reply to the first save is lost. Trying again must not create a second draft.
    await p.route('**/quote-save',async route=>{await route.fetch();await route.abort();},{times:1});
    await p.getByRole('button',{name:'保存草稿'}).click();await p.locator('#notice',{hasText:'再试一次'}).waitFor();
    // While the answer is on its way, the page takes no input that the redraw would throw away.
    await p.route('**/quote-save',async route=>{const reply=await route.fetch();await new Promise(done=>{setTimeout(done,500);});await route.fulfill({response:reply});},{times:1});
    await p.getByRole('button',{name:'保存草稿'}).click();
    assert.equal(await p.locator('#quote').evaluate(n=>n.inert),true);
    await p.locator('#quote h1',{hasText:'BJ'}).waitFor();
    assert.equal(await p.locator('#quote').evaluate(n=>n.inert),false);
    await p.reload();
    await p.locator('.sums .grand',{hasText:'¥45,135.59'}).waitFor();
    // The reply to "sent" is lost. Trying again opens the sent quotation and creates nothing new.
    await p.route('**/quote-move',async route=>{await route.fetch();await route.abort();},{times:1});
    await p.getByRole('button',{name:'保存并标记已发出'}).click();await answer(null,'确认已发出');
    await p.locator('#notice',{hasText:'不会重复保存'}).waitFor();
    await p.getByRole('button',{name:'保存并标记已发出'}).click();await answer(null,'确认已发出');
    await p.locator('#notice',{hasText:'上一次提交其实已经成功'}).waitFor();
    await p.locator('.paper').waitFor();await seen('quote-sent');
    assert.equal((await api('deal',{number})).quotes.length,1);
    await p.evaluate(()=>{globalThis.print=()=>{globalThis.printed=document.title;};});
    await p.getByRole('button',{name:'打印或存为 PDF'}).click();
    assert.match(await p.evaluate(()=>globalThis.printed),/^BJ\d{6}-\d{3}-1$/);
    const pdf=await p.pdf({path:screens&&path.join(screens,'quotation.pdf'),preferCSSPageSize:true});
    assert.equal(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g).length,1,'a short quotation fits one page');
    await p.evaluate(()=>dispatchEvent(new Event('afterprint')));
    assert(await p.locator('#paper').isHidden());

    // 4. Agreement, deposit, overpayment guard and progress.
    await p.getByRole('button',{name:'客户已确认'}).click();
    await p.locator('.steps .now',{hasText:'备料'}).waitFor();
    await p.getByRole('button',{name:'登记收款'}).click();
    // After a refused save, Escape keeps asking and never drops the text by itself.
    await p.locator('dialog[open] input').first().fill('abc');
    await p.locator('dialog[open]').getByRole('button',{name:'登记',exact:true}).click();await p.locator('#notice',{hasText:'请检查金额'}).waitFor();
    let kept=0;const stay=d=>{kept++;d.dismiss();};p.on('dialog',stay);
    for(let i=0;i<4;i++){await p.keyboard.press('Escape');}
    p.off('dialog',stay);assert.equal(kept,4);
    await p.locator('dialog[open] input').first().fill('45135.60');await seen('dialog-payment');
    await p.locator('dialog[open]').getByRole('button',{name:'登记',exact:true}).click();
    await p.locator('dialog[open] h2',{hasText:'收款超过合同金额'}).waitFor();await answer(null,'取消');
    // Declining returns to the form with the amount still there to correct.
    assert.equal(await p.locator('dialog[open] input').first().inputValue(),'45135.60');
    await p.locator('dialog[open] input').first().fill('13540.68');
    await p.locator('dialog[open]').getByRole('button',{name:'登记',exact:true}).click();
    await p.locator('.figures',{hasText:'¥31,594.91'}).waitFor();
    await p.locator('.steps').getByRole('button',{name:'加工'}).click();
    await p.locator('.steps .now',{hasText:'加工'}).waitFor();await seen('job-working');

    // Late answers never reach the next page, and a confirmed leave asks only once.
    const slow=async path=>p.route('**/api/admin/'+path,async route=>{const reply=await route.fetch();await new Promise(done=>{setTimeout(done,700);});await route.fulfill({response:reply}).catch(()=>{});},{times:1});
    await open('deals');await p.locator('#deals .deal-row').first().waitFor();
    await slow('deal');await p.locator('#deals .deal-row').first().click();await open('customers');await p.waitForTimeout(1000);
    assert(await p.locator('#customers h1').isVisible());assert.equal(await p.locator('#deal').innerHTML(),'');
    await open('orders');await p.locator('#rows .row').first().waitFor();
    await slow('detail');await p.locator('#rows .row').first().click();await open('customers');await p.waitForTimeout(1000);
    assert.equal(await p.locator('dialog[open]').count(),0);
    await p.goto(box.site+'/admin/#/deal/'+number);await p.locator('.follow textarea').fill('不保存了');
    let left=0;const agree=d=>{left++;d.accept();};p.on('dialog',agree);
    await p.goBack();await p.locator('#customers h1').waitFor();await open('deals');await p.locator('#deals h1').waitFor();
    p.off('dialog',agree);assert.equal(left,1);
    await p.goto(box.site+'/admin/#/deal/'+number);await p.locator('.steps .now',{hasText:'加工'}).waitFor();

    // 5. Two windows: the second one is told that the record has changed.
    const other=await context.newPage();other.setDefaultTimeout(7000);
    await other.goto(box.site+'/admin/#/deal/'+number);await other.locator('#deal h1').waitFor();
    for(const page of [p,other]){await page.getByRole('button',{name:'修改',exact:true}).click();await page.locator('dialog[open] input').first().fill(page===p?'大堂改名':'另一窗口');}
    await p.locator('dialog[open] [type=submit]').click();await p.locator('#deal h1',{hasText:'大堂改名'}).waitFor();
    await other.locator('dialog[open] [type=submit]').click();await other.locator('dialog[open] h2',{hasText:'刚被别处改过'}).waitFor();
    await other.locator('dialog[open]').last().getByRole('button',{name:'取消'}).click();
    assert.equal(await other.locator('dialog[open] input').first().inputValue(),'另一窗口','the typed text is still there');
    await other.locator('dialog[open] [type=submit]').click();await other.getByRole('button',{name:'用我填的覆盖'}).click();
    await other.locator('#deal h1',{hasText:'另一窗口'}).waitFor();
    await other.close();

    // 6. Search, browser history, a job by phone, and customers.
    await open('deals');await p.locator('#deals .deal-row').first().waitFor();await seen('jobs');
    await p.locator('#deal-search').fill('0011');await p.locator('#deals [type=submit]').click();
    await p.waitForFunction(()=>document.querySelectorAll('#deals .deal-row').length===1);
    assert.match(await p.locator('#deals .deal-row').innerText(),/一层大堂感应门/);
    await p.locator('#deals .deal-row').click();await p.locator('#deal h1').waitFor();
    await p.goBack();await p.locator('#deals h1').waitFor();
    await p.getByRole('button',{name:'新建业务单'}).click();
    // Back closes the window first and stays on the list.
    await p.locator('dialog[open]').waitFor();await p.goBack();await p.waitForFunction(()=>!document.querySelector('dialog[open]'));
    assert(await p.locator('#deals h1').isVisible()&&p.url().endsWith('#/deals'));
    await p.getByRole('button',{name:'新建业务单'}).click();
    const form=p.locator('dialog[open]');
    await form.getByLabel('称呼').fill('示例客户丙');await form.getByRole('textbox',{name:'联系方式'}).fill('13800000099');
    await form.getByLabel('项目名称').fill('电话来单');await form.locator('.l-name').fill('感应门');await form.locator('.l-name').blur();
    assert.equal(await form.locator('.l-unit').inputValue(),'set');
    await seen('dialog-new-job');
    await form.locator('[type=submit]').click();await p.locator('#deal h1',{hasText:'电话来单'}).waitFor();
    await p.getByRole('button',{name:'未成交'}).click();await answer('预算不足','确认未成交');
    await p.locator('.strip.plain').waitFor();
    // The same number again: the person decides, and the new caller stays visible on the job.
    await open('deals');await p.getByRole('button',{name:'新建业务单'}).click();
    await form.getByLabel('称呼').fill('示例客户丁');await form.getByRole('textbox',{name:'联系方式'}).fill('138 0000 0099');
    await form.getByLabel('项目名称').fill('第二个来电');await form.locator('[type=submit]').click();
    await p.locator('dialog[open] h2',{hasText:'已有客户档案'}).waitFor();await seen('dialog-known-customer');
    await p.getByRole('button',{name:'归到老客户'}).click();
    await p.locator('#deal h1',{hasText:'第二个来电'}).waitFor();await p.locator('#deal aside',{hasText:'示例客户丁'}).waitFor();
    await open('customers');await p.locator('.customer-row',{hasText:'示例客户丙'}).click();
    await p.locator('#customer h1').waitFor();await seen('customer');
    // Without an answer the list of what to look for in the mailbox is still shown.
    await p.route('**/customer-erase',route=>route.abort(),{times:1});
    await p.getByRole('button',{name:'按客户要求删除资料'}).click();await answer(null,'永久删除');
    await p.locator('dialog[open]',{hasText:'没有收到确认'}).waitFor();
    assert.match(await p.locator('dialog[open] .refs').innerText(),/13800000099/);
    await p.locator('dialog[open]').getByRole('button',{name:'关闭'}).click();
    await p.getByRole('button',{name:'按客户要求删除资料'}).click();await answer(null,'永久删除');
    // The copies in the mailbox are outside the system, so the owner gets a list to search for.
    await p.locator('dialog[open]',{hasText:'清理公司邮箱'}).waitFor();await seen('dialog-mailbox');
    assert.match(await p.locator('dialog[open] .refs').innerText(),/13800000099/);
    await p.locator('dialog[open]').getByRole('button',{name:'关闭'}).click();
    await p.locator('#customers h1').waitFor();assert.equal(await p.locator('.customer-row',{hasText:'示例客户丙'}).count(),0);
    await open('report');await p.locator('.chart').first().waitFor();await seen('report');

    // 7. People. A colleague joins with a one-time link and sees no owner controls.
    await open('settings');await p.locator('#p-access .entry').first().waitFor();await seen('settings-access');
    await p.getByRole('button',{name:'添加同事'}).click();await answer('小林','生成开通链接');
    const link=await p.locator('dialog[open] input[readonly]').inputValue();
    await p.locator('dialog[open]').getByRole('button',{name:'关闭'}).click();
    const second=await browser.newContext({viewport:{width:390,height:844}}),staff=await second.newPage();staff.setDefaultTimeout(7000);
    staff.on('pageerror',e=>problems.push('staff '+e.message));
    await staff.goto(link);await staff.locator('#activate:visible').waitFor();
    assert(!staff.url().includes('join='));
    await staff.locator('#saved').check();await staff.locator('#start').click();
    await staff.locator('#p-access .entry').first().waitFor();
    assert(await staff.locator('#t-quotes').isHidden()&&await staff.locator('#t-data').isHidden());
    await staff.goto(box.site+'/admin/#/deal/'+number);await staff.locator('#deal h1').waitFor();
    assert.equal(await staff.getByRole('button',{name:'冲销'}).count(),0);
    await second.close();
    await p.locator('#t-quotes').click();await p.locator('#p-quotes .prices').waitFor();await seen('settings-quotes');
    await p.locator('#t-agents').click();await p.locator('#p-agents .entry').first().waitFor();await seen('settings-agents');
    await p.getByRole('button',{name:'添加 AI 助手'}).click();await p.locator('dialog[open]').getByLabel('名称').fill('办公室');await seen('dialog-agent');
    await p.locator('dialog[open]').getByRole('button',{name:'生成密钥'}).click();
    const secret=await p.locator('dialog[open] input[readonly]').inputValue();
    assert.match(secret,/^lsa_[a-f0-9]{64}$/);assert.equal((await box.agent(secret,'overview')).code,200);
    await p.locator('dialog[open]').getByRole('button',{name:'关闭'}).click();
    await p.locator('#p-agents .entry',{hasText:'AI 办公室'}).getByRole('button',{name:'停用'}).click();await answer(null,'停用');
    await p.locator('#p-agents .entry',{hasText:'AI 办公室'}).waitFor({state:'detached'});assert.equal((await box.agent(secret,'overview')).code,401);
    await p.locator('#t-data').click();await p.locator('#p-data .timeline').waitFor();await seen('settings-data');
    const [file]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'导出业务单'}).click()]);
    assert.match(file.suggestedFilename(),/^立圣-业务单-/);
    await p.locator('#t-wechat').click();await p.locator('#connected').waitFor();await seen('settings-wechat');
    await p.locator('#mail-state',{hasText:'info@company.test'}).waitFor();
    const mails=box.settings.mails.length;
    await p.getByRole('button',{name:'发送测试邮件'}).click();await p.locator('#notice',{hasText:'测试邮件已发出'}).waitFor();
    assert.equal(box.settings.mails.length,mails+1);
    if(screens){
      const mail=await context.newPage();await mail.setContent(box.settings.mails.find(m=>m.html).html);
      await mail.setViewportSize({width:760,height:620});await mail.screenshot({path:path.join(screens,'email.png')});
      await mail.setViewportSize({width:375,height:760});await mail.screenshot({path:path.join(screens,'email-phone.png'),fullPage:true});await mail.close();
    }
    await open('orders');await p.locator('#rows .row').first().click();
    await p.locator('#body',{hasText:'已发到公司邮箱'}).waitFor();await seen('dialog-enquiry-mail');
    await p.getByRole('button',{name:'再发一次邮件'}).click();await p.locator('#notice',{hasText:'已发到公司邮箱'}).waitFor();
    await p.locator('#order [data-close]').click();

    // 8. Passkey on a virtual device, then signing in without the code.
    const dev=await context.newCDPSession(p);
    await dev.send('WebAuthn.enable');
    await dev.send('WebAuthn.addVirtualAuthenticator',{options:{protocol:'ctap2',transport:'internal',hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}});
    // A long bilingual quotation: totals once, after the last item, and no broken numbers.
    const jobs=(await api('deals',{q:'Lobby glass'})).deals;
    const many=await api('quote-save',{requestId:crypto.randomUUID(),number:jobs[0].number,currency:'CAD',validUntil:new Date(Date.now()+9e8).toISOString().slice(0,10),details:{rows:Array.from({length:26},(_,i)=>({id:'R1',name:'',spec:'Tempered laminated glass 12 mm, 316 stainless posts, brushed finish, floor '+(i+1),quantity:'12.5',unit:'m',price:'1680'})),discount:'100',freight:'2500',tax:'added',rate:'13',language:'both',leadTime:'25 天 / 25 days',payment:'预付 30%\n30% deposit',terms:''}});
    await api('quote-move',{id:many.id,version:1,state:'sent'});
    await p.goto(box.site+'/admin/#/quote/'+many.id);await p.locator('.paper').waitFor();
    await p.evaluate(()=>{globalThis.print=()=>{};});await p.getByRole('button',{name:'打印或存为 PDF'}).click();
    const long=await p.pdf({path:screens&&path.join(screens,'quotation-long.pdf'),preferCSSPageSize:true});
    assert(long.toString('latin1').match(/\/Type\s*\/Page\b/g).length>1);
    const broken=await p.evaluate(()=>[...document.querySelectorAll('#paper td:not(:nth-child(2),:nth-child(3))')].filter(n=>{const r=document.createRange();r.selectNodeContents(n);return !n.querySelector('small')&&r.getClientRects().length>1;}).length);
    assert.equal(broken,0,'numbers stay on one line');
    await p.evaluate(()=>dispatchEvent(new Event('afterprint')));
    await open('settings');await p.reload();await p.locator('#t-access').click();
    await p.getByRole('button',{name:'绑定这台设备'}).click();await answer('测试电脑','开始绑定');
    await p.locator('#p-access .entry',{hasText:'测试电脑'}).waitFor();
    // An answer that arrives after signing out is dropped.
    await open('orders');await p.locator('#rows .row').first().waitFor();
    await p.route('**/api/admin/detail',async route=>{const reply=await route.fetch();await new Promise(done=>{setTimeout(done,900);});await route.fulfill({response:reply});},{times:1});
    await p.locator('#rows .row').first().click();
    await p.locator('#logout').click();await p.locator('#login:visible').waitFor();await p.waitForTimeout(1100);
    assert.equal(await p.locator('dialog[open]').count(),0);assert.equal(await p.locator('#body').innerHTML(),'');
    assert.equal(await p.locator('#home').innerHTML(),'','nothing private stays on the page after signing out');
    await p.locator('#passkey-login').click();await p.locator('#home h1').waitFor();

    // 9. Every main screen on small and medium screens.
    for(const width of [320,390,768,1024]){
      await p.setViewportSize({width,height:844});
      for(const [view,ready] of [['home','.card'],['orders','.row'],['deals','.deal-row'],['customers','.customer-row'],['report','.chart'],['settings','.entry']]){
        await open(view);await p.locator('#'+view+' '+ready).first().waitFor();await seen(view+'-'+width);
      }
      await p.goto(box.site+'/admin/#/deal/'+number);await p.locator('#deal h1').waitFor();await seen('job-'+width);
      await p.getByRole('button',{name:'新做报价'}).click();await p.locator('.quote-form').waitFor();await seen('editor-'+width);
    }
    assert.equal((await api('deal',{number})).deal.stage,'making');
    assert.deepEqual(problems,[]);assert.deepEqual(findings,[]);
    console.log('PASS enquiry to payment, PDF, stale windows, colleague link, export, passkey and 4 widths. Accessibility scans clean.');
  }catch(error){
    console.log('At',p.url(),await p.locator('#notice:visible').allTextContents().catch(()=>[]));
    if(problems.length){console.log(problems.slice(0,5));}
    if(findings.length){console.log(JSON.stringify(findings).slice(0,2500));}
    throw error;
  }finally{await browser.close();await box.close();}
})().catch(/** @param {unknown} error */ error=>{console.error(String(error?.stack||error).slice(0,900));process.exitCode=1;});
