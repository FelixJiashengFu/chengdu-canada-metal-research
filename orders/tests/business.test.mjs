import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {setup,ticket,ownerCode,channel,example,statements} from './harness.mjs';
import {authenticator} from './authenticator.mjs';
import {morningReminder} from '../src/notify.mjs';
import {addPayment,moveQuote,voidPayment} from '../src/quotes.mjs';
import {tag} from '../src/common.mjs';

const {equal,match,deepEqual}=assert;
const sha=value=>createHash('sha256').update(value).digest('hex');
const day=(offset=0)=>new Date(Date.now()+28_800_000+offset*86_400_000).toISOString().slice(0,10);
const id=()=>crypto.randomUUID();
/** Every table and index as normalised text. The unused owner table remains only after an upgrade. */
async function shape(db){
  const {results}=await db.prepare("SELECT name,sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT GLOB '_cf*' AND name NOT GLOB 'sqlite*' AND name<>'owner'").all();
  return Object.fromEntries(results.map(r=>[r.name,r.sql.replaceAll(/--.*$/gm,'').replaceAll('IF NOT EXISTS ','').replaceAll(/\s+/g,' ').replaceAll(/ ?([(),]) ?/g,'$1')]));
}
const sorted=list=>list.toSorted((a,b)=>String(a).localeCompare(String(b)));
async function opened(t,options){
  const box=await setup(undefined,options);
  t.after(()=>box.mf.dispose());
  equal((await box.api('activate',{ticket,code:ownerCode})).code,200);
  return box;
}
const person=(name='王经理',value='13800138000')=>({name,company:'成都测试装饰有限公司',contacts:[{method:'phone',value}],address:'',notes:'',language:'zh'});
const job=(title='天府广场大堂')=>({title,location:'成都高新区',delivery:day(40),notes:'',rows:[{id:'D3',name:'',spec:'净宽 1800',quantity:'2',unit:'set'}]});
const offer=(price='12800')=>({rows:[{id:'D3',name:'',spec:'净宽 1800',quantity:'2',unit:'set',price},{id:'',name:'运输与安装',spec:'',quantity:'1',unit:'job',price:'3000'}],
  discount:'600',freight:'',tax:'added',rate:'13',language:'zh',leadTime:'确认图纸后 25 天',payment:'预付 30%',terms:''});
async function settled(db){
  for(let i=0;i<40;i++){
    if(!await db.prepare("SELECT 1 AS busy FROM rfq WHERE mail='sending' OR (mail='waiting' AND mail_at<=unixepoch())").first()){return;}
    await new Promise(resolve=>{setTimeout(resolve,20);});
  }
}
async function newDeal(api,name,phone,title){
  const body={requestId:id(),source:'phone',newCustomer:person(name,phone),details:job(title),due:day()};
  let made=await api('deal-new',body);
  if(made.error==='customer_exists'){made=await api('deal-new',{...body,customer:made.id});}
  equal(made.code,201,JSON.stringify(made));
  return made.number;
}
async function agreed(api,number,details=offer(),currency='CNY'){
  const q=await api('quote-save',{number,requestId:id(),currency,validUntil:day(15),details});
  equal(q.code,201,JSON.stringify(q));
  equal((await api('quote-move',{id:q.id,version:1,state:'sent'})).code,200);
  equal((await api('quote-move',{id:q.id,version:2,state:'accepted'})).code,200);
  return q;
}

await test('The upgrade keeps the login, open sessions and enquiries, drops the relay key, and matches a new install',async t=>{
  const cookie=randomBytes(32).toString('hex'),stamp=Math.floor(Date.now()/1000);
  const box=await setup(undefined,{before:async db=>{
    await db.prepare('INSERT INTO owner(id,login_digest,created) VALUES(1,?,?)').bind(sha(ownerCode),stamp-5000).run();
    await db.prepare('INSERT INTO sessions(digest,expires) VALUES(?,?)').bind(sha(cookie),stamp+5000).run();
    await db.prepare("INSERT INTO rfq(reference,request_key,fingerprint,received,details,items,consent_version) VALUES('LS-261229-AAAAAAAAAA','k','f',?,'x',1,'rfq-1')").bind(stamp).run();
    await db.prepare("UPDATE rfq SET notification='uncertain',signal='unconfirmed'").run();
    await db.prepare('UPDATE wechat SET active_key=?,confirmed=? WHERE id=1').bind('sealed',stamp).run();
  }});
  t.after(()=>box.mf.dispose());
  const {api,db,mf}=box;
  const live=await mf.dispatchFetch('https://inbox.test/api/admin/status',{method:'POST',body:'{}',
    headers:{'content-type':'application/json',origin:'https://inbox.test','x-lisheng-console':'1',cookie:'__Host-ls='+cookie}});
  equal(live.status,200);
  const state=await live.json();
  deepEqual(state.me,{id:1,name:'负责人',role:'owner'});
  equal(state.total,1);equal(state.confirmed,null);
  // States that only the relay used are settled.
  equal((await db.prepare("SELECT notification FROM rfq").first()).notification,'confirmed');
  equal((await db.prepare('SELECT active_key FROM wechat').first()).active_key,null);
  equal((await api('login',{code:ownerCode})).code,200);
  equal((await api('activate',{ticket,code:randomBytes(20).toString('hex')})).code,409);
  const fresh=await setup();t.after(()=>fresh.mf.dispose());
  deepEqual(await shape(db),await shape(fresh.db));
  equal((await statements('migrations/0002_business.sql')).filter(s=>/drop|delete/i.test(s)).length,0);
  const [creation]=await statements('migrations/0004_customer_creation.sql');
  assert.match(creation,/^CREATE TABLE IF NOT EXISTS customer_creation/i);
  await db.prepare(creation).run();
  const additions=await statements('migrations/0003_attendance.sql');
  assert(additions.every(s=>/^CREATE (UNIQUE )?(TABLE|INDEX|VIEW) IF NOT EXISTS attendance_/i.test(s)));
  for(const s of additions){await db.prepare(s).run();}
  deepEqual(await shape(db),await shape(fresh.db));
  // Going back: the previous program treats every session as the owner and reads the old table.
  const changed=randomBytes(20).toString('hex');
  equal((await api('rotate',{code:changed})).code,200);
  const {ticket:join}=await api('invite',{name:'小陈'});
  equal((await box.as('chen',()=>api('activate',{ticket:join,code:randomBytes(20).toString('hex')}))).code,200);
  for(const s of await statements('tools/rollback.sql')){await db.prepare(s).run();}
  deepEqual((await db.prepare('SELECT DISTINCT member FROM sessions').all()).results,[{member:1}]);
  equal((await db.prepare('SELECT login_digest FROM owner').first()).login_digest,sha(changed));
});

const brief=({total:_total,currency:_currency,offered:_offered,offer_currency:_offerCurrency,paid:_paid,...row})=>row;
await test('Workbench preview matches the first eight rows and keeps the original summary API',async t=>{
  const {api}=await opened(t);
  const check=async()=>{
    const plain=await api('overview'),preview=await api('overview',{preview:true});
    const {dueDeals,recentDeals,dueMore,recentMore,...totals}=preview;
    deepEqual(totals,plain);
    for(const [options,rows,more] of [[{due:true},dueDeals,dueMore],[{stage:'open'},recentDeals,recentMore]]){
      const {deals}=await api('deals',options);
      deepEqual(rows,deals.slice(0,8).map(brief));
      equal(more,deals.length>8);
    }
  };
  await check();
  const first=await newDeal(api),{customer}=await api('deal',{number:first});
  await agreed(api,first);
  for(let i=0;i<7;i++){
    equal((await api('deal-new',{requestId:id(),source:'phone',customer:customer.id,details:job('二期'+i),due:day(-(i%3))})).code,201);
  }
  await check();
  const future=await newDeal(api,'李工','13912345678','新项目');
  await api('deal-follow',{number:future,requestId:id(),due:day(1)});
  await check();
  const last=await newDeal(api,'本单联系人','13800138000','本日上门');
  await check();
  equal((await api('overview',{preview:true})).recentDeals[0].name,'本单联系人');
  await api('deal-move',{number:last,stage:'lost',reason:'暂不做'});
  await api('deal-move',{number:first,stage:'done'});
  await check();
});

// Reproduce a second device saving between the first device's reads and the
// transaction with its history entry. No timer or scheduler assumptions.
async function interleave({db,mf},beforeWrite){
  let writing=false;
  return {...await mf.getBindings(),DB:{
    prepare(query){if(query.startsWith('INSERT INTO event(')){writing=true;}return db.prepare(query);},
    async batch(steps){
      if(writing){writing=false;await beforeWrite();}
      return db.batch(steps);
    }
  }};
}

await test('Concurrent payments cannot cross the confirmed total without explicit confirmation',async t=>{
  const box=await opened(t),{api}=box;
  const number=await newDeal(api),q=await agreed(api,number);
  const pay={number,quoteId:q.id,currency:'CNY',amount:'20000',date:day(),method:'支票',requestId:id()};
  const env=await interleave(box,async()=>equal((await api('payment-add',{...pay,requestId:id()})).code,201));
  await assert.rejects(addPayment(env,{id:1},pay),{message:'overpaid',status:409});
  const view=await api('deal',{number});
  equal(view.payments.length,1);
  equal(view.events.filter(e=>e.kind==='payment').length,1);
  deepEqual((await api('overview')).owing,[{currency:'CNY',amount:q.total-2_000_000,n:1}]);
  equal((await api('payment-add',{...pay,confirm:true})).code,201);
  equal((await api('payment-add',pay)).code,200);
  equal((await api('payment-add',{...pay,method:'现金'})).error,'already_recorded');
  equal((await api('deal',{number})).payments.length,2);
});

await test('Sending a delayed draft never rewinds a job after a colleague agrees a different revision',async t=>{
  const box=await opened(t),{api}=box;
  const number=await newDeal(api);
  const draft=await api('quote-save',{number,requestId:id(),currency:'CNY',validUntil:day(15),details:offer()});
  const env=await interleave(box,()=>agreed(api,number,offer('10000')));
  await assert.rejects(moveQuote(env,{id:1},{id:draft.id,state:'sent',version:1}),{message:'stale',status:409});
  const view=await api('deal',{number});
  equal(view.deal.stage,'preparing');
  equal(view.quotes.find(q=>q.id===draft.id).state,'draft');
  equal(view.quotes.filter(q=>q.state==='accepted').length,1);
  equal(view.events.filter(e=>e.kind==='quote'&&e.body.to==='sent').length,1);
});

await test('Sending a quote checks the customer and project together before freezing the address block',async t=>{
  const box=await opened(t),{api}=box;
  const number=await newDeal(api);
  const draft=await api('quote-save',{number,requestId:id(),currency:'CNY',validUntil:day(15),details:offer()});
  const {customer,deal}=await api('deal',{number});
  const moved={id:draft.id,state:'sent',version:1};
  const changePerson=await interleave(box,async()=>{
    equal((await api('customer-save',{id:customer.id,version:customer.version,details:{...customer.details,name:'陈经理'}})).code,200);
  });
  await assert.rejects(moveQuote(changePerson,{id:1},moved),{message:'stale',status:409});
  const changeProject=await interleave(box,async()=>{
    equal((await api('deal-save',{number,version:deal.version,details:{...deal.details,title:'新项目'}})).code,200);
  });
  await assert.rejects(moveQuote(changeProject,{id:1},moved),{message:'stale',status:409});
  equal((await api('quote-move',{...moved,customerVersion:customer.version})).error,'stale');
  equal((await api('quote-move',{...moved,dealVersion:deal.version})).error,'stale');
  const latest=await api('deal',{number});
  const send={...moved,customerVersion:latest.customer.version,dealVersion:latest.deal.version};
  equal((await api('quote-move',send)).code,200);
  equal((await api('quote-move',send)).repeated,true);
  const {to}=(await api('quote',{id:draft.id})).quote.details;
  deepEqual([to.name,to.title],['陈经理','新项目']);
});

await test('Retrying the same accepted revision does not add events or undo later work',async t=>{
  const box=await opened(t),{api}=box,number=await newDeal(api);
  const draft=await api('quote-save',{number,requestId:id(),currency:'CNY',validUntil:day(15),details:offer()});
  const send={id:draft.id,state:'sent',version:1},accept={id:draft.id,state:'accepted',version:2};
  const other=await interleave(box,async()=>equal((await api('quote-move',send)).code,200));
  equal((await (await moveQuote(other,{id:1},send)).json()).repeated,true);
  equal((await api('quote-move',accept)).code,200);
  equal((await api('deal-move',{number,stage:'shipping'})).code,200);
  const retry=await api('quote-move',accept);
  deepEqual([retry.code,retry.stage,retry.repeated],[200,'shipping',true]);
  const view=await api('deal',{number});
  equal(view.events.filter(e=>e.kind==='quote'&&e.body.to==='accepted').length,1);
  equal(view.deal.stage,'shipping');
  equal((await api('quote-move',{id:draft.id,state:'void',version:3,reason:'改期'})).code,200);
  equal((await api('quote-move',accept)).error,'stale');
});

await test('Reports use Chengdu midnight, leap days and signed monthly totals after refunds and reversals',async t=>{
  const {api,db}=await opened(t),number=await newDeal(api),q=await agreed(api,number);
  const midnight=Date.parse('2024-03-01T00:00:00+08:00')/1000;
  await db.prepare('UPDATE quote SET sent=?,decided=? WHERE id=?').bind(midnight-1,midnight,q.id).run();
  const payment=(amount,date,kind='in')=>({number,requestId:id(),amount,date,kind});
  const first=payment('120.03','2024-02-29'),second=payment('50.04','2024-03-01'),back=payment('130.06','2024-03-01','refund');
  const incoming=await api('payment-add',first);
  equal(incoming.code,201);
  equal((await api('payment-add',second)).code,201);
  const refund=await api('payment-add',back);
  equal(refund.code,201);
  equal((await api('payment-add',back)).code,200);
  equal((await api('payment-add',payment('0.01','2025-02-29'))).error,'date');
  equal((await api('payment-add',payment('1','2024-02-29','invalid'))).code,400);
  const daily=date=>api('report',{from:date,to:date});
  const feb=await daily('2024-02-29'),mar=await daily('2024-03-01');
  deepEqual([feb.sent[0].amount,feb.agreed.length,mar.sent.length,mar.agreed[0].amount],[q.total,0,0,q.total]);
  deepEqual([feb.received[0].amount,mar.received[0].amount],[12_003,-8002]);
  const report=await api('report',{from:'2024-02-29',to:'2024-03-01'});
  deepEqual(report.received,[{currency:'CNY',n:3,amount:4001}]);
  deepEqual(report.paidMonths,[{month:'2024-02',currency:'CNY',amount:12_003},{month:'2024-03',currency:'CNY',amount:-8002}]);
  equal((await api('payment-void',{id:incoming.id,reason:'误录'})).error,'refund_first');
  equal((await api('payment-void',{id:refund.id,reason:'金额有误'})).code,200);
  equal((await api('payment-void',{id:refund.id,reason:'金额有误'})).error,'stale');
  equal((await api('payment-add',back)).error,'already_recorded');
  equal((await daily('2024-03-01')).received[0].amount,5004);
  deepEqual((await api('overview')).owing,[{currency:'CNY',amount:q.total-17_007,n:1}]);
});

await test('A payment dialog cannot charge a replacement quotation or the wrong currency',async t=>{
  const {api}=await opened(t);
  const number=await newDeal(api),first=await agreed(api,number);
  const deposit={number,amount:'100',date:day(),quoteId:first.id,currency:'CNY',requestId:id()};
  equal((await api('payment-add',deposit)).code,201);
  equal((await api('quote-move',{id:first.id,version:3,state:'void',reason:'重报'})).code,200);
  deepEqual((await api('overview')).owing,[]);
  equal((await api('payment-add',{...deposit,requestId:id()})).error,'needs_agreed_quote');
  const next=await agreed(api,number,offer('8000'));
  deepEqual((await api('overview')).owing,[{currency:'CNY',amount:next.total-10_000,n:1}]);
  equal((await api('payment-add',{...deposit,requestId:id(),confirm:true})).error,'payment_changed');
  equal((await api('payment-add',{...deposit,requestId:id(),quoteId:next.id,currency:'CAD'})).error,'payment_changed');
  equal((await api('payment-add',{...deposit,requestId:id(),kind:'refund',currency:'USD'})).error,'payment_changed');
  equal((await api('payment-add',{...deposit,requestId:id(),kind:'refund'})).code,201);
  const {payments}=await api('deal',{number});
  equal(payments.length,2);
  deepEqual((await api('overview')).owing,[{currency:'CNY',amount:next.total,n:1}]);
  equal((await api('report',{from:day(),to:day()})).received[0].amount,0);
});

await test('Concurrent duplicate payments and reversals affect the history and balance once',async t=>{
  const box=await opened(t),{api}=box,number=await newDeal(api),q=await agreed(api,number);
  const owner={id:1,role:'owner'};
  const incoming={number,requestId:id(),amount:'31640',date:day(),quoteId:q.id,currency:'CNY'};
  const pay=await interleave(box,async()=>equal((await api('payment-add',incoming)).code,201));
  equal((await addPayment(pay,owner,incoming)).status,200);
  const {payments}=await api('deal',{number});
  equal(payments.length,1);
  const change={id:payments[0].id,reason:'误录'};
  const reverse=await interleave(box,async()=>equal((await api('payment-void',change)).code,200));
  await assert.rejects(voidPayment(reverse,owner,change),{message:'stale',status:409});
  const view=await api('deal',{number});
  equal(view.events.filter(e=>e.kind==='payment').length,2);
  equal((await api('audit')).entries.filter(e=>e.action==='payment_voided').length,1);
  deepEqual((await api('overview')).owing,[{currency:'CNY',amount:q.total,n:1}]);
});

await test('Full Chinese contact records and 100 custom lines fit the same limits as the UI',async t=>{
  const {api}=await opened(t);
  const contacts=Array.from({length:20},(_,i)=>({method:'email',value:'采购部'+i+'@'+('金'.repeat(18)+'.').repeat(4)+'example.org'}));
  const customer={name:'名'.repeat(60),company:'企'.repeat(100),address:'址'.repeat(200),notes:'记'.repeat(1000),language:'zh',contacts};
  const rows=Array.from({length:100},()=>({id:'',name:'件'.repeat(80),spec:'规'.repeat(300),quantity:'1000000.123456',unit:'m²'}));
  const order={requestId:id(),source:'phone',newCustomer:customer,details:{title:'单'.repeat(100),location:'地'.repeat(130),notes:'项'.repeat(2000),rows}};
  const made=await api('deal-new',order);
  equal(made.code,201);
  const record=await api('deal',{number:made.number});
  deepEqual(record.deal.details.rows,rows);
  equal((await api('customer-save',{id:record.customer.id,version:record.customer.version,details:customer})).code,200);
  const proposal={number:made.number,requestId:id(),currency:'CNY',validUntil:day(5),details:{
    ...offer(),leadTime:'周'.repeat(200),payment:'款'.repeat(400),terms:'约'.repeat(2000),rows:rows.map(row=>({...row,price:'1234.1234'}))
  }};
  const draft=await api('quote-save',proposal);
  equal(draft.code,201);
  deepEqual((await api('quote',{id:draft.id})).quote.details.rows,proposal.details.rows);
  proposal.details.rows.push(proposal.details.rows[0]);
  equal((await api('quote-save',proposal)).error,'items');
  equal((await api('customer-save',{details:{...customer,notes:'记'.repeat(1001)}})).code,400);
});

await test('From website enquiry to agreed price, payment and completion',async t=>{
  const {api,db}=await opened(t);
  const sent=await api('inquiries',{...example(),method:'phone',contact:'+86 138 0013 8000'});
  equal((await api('convert',{reference:sent.reference})).error,'consent_needed');
  const made=await api('convert',{reference:sent.reference,agreed:true});
  equal(made.code,201);equal(made.returning,false);match(made.number,/^YW\d{6}-001$/);
  equal((await api('convert',{reference:sent.reference,agreed:true})).error,'already_converted');
  const inquiry=(await api('detail',{reference:sent.reference})).order;
  equal(inquiry.state,'following');equal(inquiry.job,made.number);
  // The new consent text covers follow-up records, and the same phone number is recognised.
  const again=await api('inquiries',{...example(),project:'二期',method:'phone',contact:'13800138000',policy:'rfq-2'});
  const second=await api('convert',{reference:again.reference});
  equal(second.code,201);equal(second.returning,true);
  let view=await api('deal',{number:made.number});
  equal(view.customer.details.name,'测试客户');equal(view.deal.details.rows[0].id,'R1');equal(view.deal.due,day());
  equal((await api('deal-move',{number:made.number,stage:'making'})).error,'needs_agreed_quote');
  equal((await api('payment-add',{number:made.number,amount:'1',date:day(),requestId:id()})).error,'needs_agreed_quote');
  const q=await agreed(api,made.number);
  match(q.number,/^BJ\d{6}-001-1$/);
  // (2 × 12800 + 3000 − 600) × 1.13
  equal(q.total,3_164_000);
  view=await api('deal',{number:made.number});
  equal(view.deal.stage,'preparing');equal(view.quotes[0].state,'accepted');
  equal((await api('detail',{reference:sent.reference})).order.state,'quoted');
  equal((await api('deal-move',{number:made.number,stage:'lost',reason:'改主意'})).error,'has_agreed_quote');
  const key=id(),deposit={number:made.number,amount:'9492.00',date:day(),method:'对公转账',note:'',requestId:key};
  equal((await api('payment-add',deposit)).code,201);
  equal((await api('payment-add',deposit)).code,200);
  equal((await api('payment-add',{...deposit,requestId:id(),amount:'22148.01'})).error,'overpaid');
  equal((await api('payment-add',{...deposit,requestId:id(),amount:'9492.01',kind:'refund'})).error,'refund_too_large');
  equal((await api('payment-add',{...deposit,requestId:id(),date:day(1)})).error,'date');
  const overview=await api('overview');
  deepEqual(overview.owing,[{currency:'CNY',amount:2_214_800,n:1}]);
  equal((await api('payment-add',{...deposit,requestId:id(),amount:'22148'})).code,201);
  deepEqual((await api('overview')).owing,[]);
  for(const stage of ['making','shipping','installing','done']){equal((await api('deal-move',{number:made.number,stage})).code,200,stage);}
  const list=await api('deals',{stage:'done'});
  equal(list.deals.length,1);equal(list.deals[0].paid,3_164_000);equal(list.deals[0].due,null);
  const r=await api('report',{from:day(-30),to:day()});
  deepEqual(r.agreed,[{currency:'CNY',n:1,amount:3_164_000}]);deepEqual(r.received,[{currency:'CNY',n:2,amount:3_164_000}]);
  deepEqual(r.sources,[{source:'web',n:2,won:1}]);
  equal(r.agreedMonths[0].month,day().slice(0,7));
  // Nothing personal is readable in the stored tables.
  const everything=JSON.stringify(await Promise.all(['customer','deal','event','quote','payment','needle','contact','rfq','audit','setting'].map(async name=>(await db.prepare('SELECT * FROM '+name).all()).results)));
  for(const secret of ['测试客户','13800138000','138 0013','示例项目','对公转账','12800','Toronto','图纸 XR3']){assert(!everything.includes(secret),secret);}
});

await test('Quotations: drafts, revisions, stale edits and one agreed price',async t=>{
  const {api}=await opened(t);
  const number=await newDeal(api);
  const base={number,currency:'CNY',validUntil:day(10),details:offer()},add=(extra={})=>api('quote-save',{...base,requestId:id(),...extra});
  const q=await add();
  equal((await api('quote-save',{...base,number:undefined,id:q.id,version:1,details:offer('100')})).total,Math.round((200+3000-600)*113));
  equal((await api('quote-save',{...base,id:q.id,version:1})).error,'stale');
  equal((await api('quote-move',{id:q.id,version:1,state:'sent'})).error,'stale');
  equal((await api('quote-move',{id:q.id,version:2,state:'accepted'})).error,'stale');
  equal((await api('quote-move',{id:q.id,version:2,state:'sent'})).stage,'quoted');
  equal((await api('quote-save',{...base,id:q.id,version:3})).error,'quote_fixed','a sent quotation is fixed');
  const [r2,r3]=await Promise.all([add(),add()]);
  deepEqual(sorted([r2.number,r3.number].map(n=>n.slice(-2))),['-2','-3']);
  await api('quote-move',{id:r2.id,version:1,state:'sent'});
  const race=await Promise.all([api('quote-move',{id:q.id,version:3,state:'accepted'}),api('quote-move',{id:r2.id,version:2,state:'accepted'})]);
  deepEqual(sorted(race.map(r=>r.code)),[200,409]);
  equal(race.find(r=>r.code===409).error,'already_accepted');
  const [winner,version]=race[0].code===200?[q.id,4]:[r2.id,3];
  equal((await api('quote-move',{id:winner,version,state:'void'})).code,400,'a reason is required');
  equal((await api('quote-move',{id:winner,version,state:'void',reason:'客户改方案'})).stage,'quoted');
  equal((await api('deal-move',{number,stage:'lost',reason:'预算取消'})).code,200);
  equal((await add()).error,'deal_closed');
  for(const bad of [{details:{...offer(),rows:[]}},{details:{...offer(),discount:'999999'}},{details:{...offer(),rate:'x'}},{currency:'EUR'},{validUntil:'2026-02-30'},{details:offer('-5')},{details:offer('1.00001')}]){
    equal((await add(bad)).code,400,JSON.stringify(bad).slice(0,60));
  }
  const second=await newDeal(api,'李工','13900139000');
  const late=await add({number:second,validUntil:day(-1)});
  equal((await api('quote-move',{id:late.id,version:1,state:'sent'})).error,'quote_expired');
});

await test('Colleagues work on jobs. Only the owner manages people, money corrections and exports',async t=>{
  const {api,as,db}=await opened(t);
  const staffCode=randomBytes(20).toString('hex');
  const link=await api('invite',{name:'小陈'});
  equal(link.code,200);match(link.ticket,/^[a-f0-9]{64}$/);
  equal((await as('chen',()=>api('activate',{ticket:link.ticket,code:staffCode}))).code,200);
  equal((await as('chen',()=>api('activate',{ticket:link.ticket,code:staffCode}))).code,403,'one use');
  const number=await as('chen',()=>newDeal(api));
  equal((await as('chen',()=>api('status'))).me.role,'staff');
  await as('chen',()=>agreed(api,number));
  equal((await as('chen',()=>api('payment-add',{number,amount:'100',date:day(),requestId:id()}))).code,201);
  const view=await as('chen',()=>api('deal',{number}));
  equal(view.payments[0].by,'小陈');
  const blocked={'invite':{name:'x'},'member-save':{id:1,name:'x'},'settings-save':{settings:{}},'audit':{},'export':{table:'deals'},
    'payment-void':{id:view.payments[0].id,reason:'x'},'quote-move':{id:view.quotes[0].id,version:3,state:'void',reason:'x'},
    'deal-delete':{number,confirm:true},'customer-erase':{id:1,confirm:true},'inquiry-delete':{reference:'LS-261229-AAAAAAAAAA',confirm:true},'mail-switch':{on:false},'mail-test':{},'pair':channel,'unbind':{},'test':{confirm:true},'confirm':{code:'1'}};
  for(const [action,body] of Object.entries(blocked)){
    const reply=await as('chen',()=>api(action,body));
    deepEqual([reply.code,reply.error],[403,'owner_only'],action);
  }
  for(const action of ['overview','members','passkeys','deals','deal','customers','customer','quote','report','settings','convert','deal-new','deal-save','deal-follow','deal-move','customer-save','quote-save','payment-add',...Object.keys(blocked)]){
    equal((await api(action,{},false)).code,401,action);
  }
  equal((await api('deal-delete',{number,confirm:true})).error,'has_money');
  equal((await api('payment-void',{id:view.payments[0].id,reason:'录错'})).code,200);
  equal((await api('payment-void',{id:view.payments[0].id,reason:'录错'})).error,'stale');
  equal((await api('deals',{q:'天府广场'})).deals[0].paid,0);
  equal((await api('member-save',{id:1,name:'付经理',active:false})).error,'owner_required');
  equal((await api('member-save',{id:link.id,name:'小陈',active:false})).code,200);
  equal((await as('chen',()=>api('status'))).code,401,'access ends at once');
  equal((await as('chen',()=>api('login',{code:staffCode}))).code,403);
  equal((await api('invite',{id:link.id})).code,404);
  assert((await api('audit')).entries.some(e=>e.action==='payment_voided'));
  equal((await db.prepare('SELECT COUNT(*) n FROM ticket').first()).n,0);
});

await test('Search, follow-up dates, merging by contact and removal on request',async t=>{
  const {api,db}=await opened(t);
  const first=await newDeal(api,'王经理','13800138000','天府广场大堂');
  const other=await newDeal(api,'Sarah O’Neil','+1 416 555 0133','Union Station canopy');
  const same=await newDeal(api,'老王','+86 138-0013-8000','锦江写字楼');
  equal((await api('customers')).customers.length,2);
  const find=async q=>sorted((await api('deals',{q})).deals.map(d=>d.number));
  deepEqual(await find('天府'),[first]);deepEqual(await find('王经理'),sorted([first,same]));deepEqual(await find('0133'),[other]);
  deepEqual(await find('union station'),[other]);deepEqual(await find("o'neil"),[other]);deepEqual(await find(first),[first]);
  deepEqual(await find('府天'),[]);deepEqual(await find('%'),[]);
  equal((await api('customers',{q:'测试装饰'})).customers.length,2);
  equal((await api('customer-save',{details:person('新人','138 0013 8000')})).error,'customer_exists');
  equal((await api('deals',{due:true})).deals.length,3);
  equal((await api('deal-follow',{requestId:id(),number:first,note:'已电话沟通，周五给图纸',due:day(3),assignee:1})).code,200);
  equal((await api('deal-follow',{requestId:id(),number:first,note:'',due:day(3),assignee:1})).error,'nothing_to_save');
  equal((await api('deals',{due:true})).deals.length,2);
  const view=await api('deal',{number:first});
  equal(view.events[0].body.note,'已电话沟通，周五给图纸');
  const edit={number:first,version:view.deal.version,details:{...view.deal.details,title:'天府二街大堂'}};
  equal((await api('deal-save',edit)).code,200);equal((await api('deal-save',edit)).code,200,'a repeated save is not a conflict');
  equal((await api('deal-save',{...edit,details:{...edit.details,title:'另一个改法'}})).error,'stale');
  deepEqual(await find('广场'),[]);deepEqual(await find('二街'),[first]);
  await agreed(api,first);
  equal((await api('payment-add',{number:first,amount:'500',date:day(),method:'微信',note:'王经理转',requestId:id()})).code,201);
  const erased=await api('customer-erase',{id:view.customer.id,confirm:true});
  deepEqual([erased.removed,erased.kept],[1,1]);
  deepEqual(await find('王经理'),[]);deepEqual(await find('二街'),[]);
  const left=await api('deal',{number:first});
  equal(left.customer.details.name,'已删除的客户');equal(left.deal.details.title,'资料已删除');equal(left.payments[0].amount,50_000);equal(left.payments[0].details.note,'');
  equal(left.events.length,0);
  equal((await api('quote',{id:left.quotes[0].id})).quote.details.erased,true);
  equal((await api('deal',{number:same})).code,404);
  const pages=await api('export',{table:'deals'});
  equal(pages.rows.length,2);equal(pages.next,null);
  equal((await api('deal-delete',{number:other,confirm:true})).code,200);
  equal((await db.prepare("SELECT COUNT(*) n FROM needle WHERE kind='deal'").first()).n,0);
});

await test('Passkey sign-in accepts only this site, a fresh challenge and the registered key',async t=>{
  const {api,as,db}=await opened(t);
  const phone=authenticator();
  const add=async(key,label)=>api('passkey-add',key.create((await api('passkey-options')).challenge,label));
  equal((await add(authenticator({site:'https://evil.test'}))).code,403);
  equal((await add(authenticator({verified:false}))).code,403);
  equal((await add(phone)).code,200);
  const enter=async(key=phone,options={},challenge=null)=>as('visitor',async()=>api('passkey-login',key.get(challenge||(await api('passkey-challenge')).challenge,options)));
  const good=await enter();
  equal(good.code,200);equal((await as('visitor',()=>api('status'))).me.id,1);
  const used=(await api('passkey-challenge')).challenge;
  equal((await enter(phone,{},used)).code,200);
  equal((await enter(phone,{},used)).error,'passkey_expired');
  equal((await enter(phone,{},'0'.repeat(64))).error,'passkey_expired');
  equal((await enter(phone,{tamper:true})).code,403);
  equal((await enter()).code,200);
  equal((await enter(phone,{replay:true})).code,403,'a copied key cannot reuse its counter');
  equal((await enter(authenticator())).error,'passkey_unknown');
  // A registration challenge is not a sign-in challenge.
  equal((await enter(phone,{},(await api('passkey-options')).challenge)).error,'passkey_expired');
  const saved=await api('passkeys');
  equal(saved.passkeys[0].label,'测试手机');
  equal((await api('passkey-remove',{id:phone.id})).code,200);
  equal((await enter()).error,'passkey_unknown');
  await db.prepare('UPDATE ticket SET expires=1').run();
});

await test('A lost code can be replaced once with a recovery link, without losing records',async t=>{
  const reset=randomBytes(32).toString('hex'),fresh=randomBytes(20).toString('hex');
  const {api,as}=await opened(t,{bindings:{RESET_HASH:sha(reset),RESET_EXPIRES:String(Math.floor(Date.now()/1000)+900)}});
  const number=await newDeal(api);
  equal((await as('recovered',()=>api('activate',{ticket:reset,code:fresh}))).code,200);
  equal((await api('status')).code,401,'old devices are signed out');
  equal((await api('login',{code:ownerCode})).code,403);
  equal((await as('recovered',()=>api('deal',{number}))).customer.details.name,'王经理');
  equal((await as('again',()=>api('activate',{ticket:reset,code:ownerCode}))).code,409);
});

await test('Settings and the optional morning reminder',async t=>{
  const {api,db,settings,mf}=await opened(t);
  await newDeal(api);
  equal((await api('settings')).settings.rate,'13');
  const chosen={rate:'9',validDays:20,leadTime:'25 天',payment:'预付 30%',terms:'',prices:{D3:'12800',R1:''},reminder:true};
  equal((await api('settings-save',{settings:{...chosen,prices:{ZZ:'1'}}})).code,400);
  equal((await api('settings-save',{settings:{...chosen,rate:'101'}})).code,400);
  equal((await api('settings-save',{settings:chosen})).code,200);
  deepEqual((await api('settings')).settings.prices,{D3:'12800'});
  await api('pair',channel);
  await api('confirm',{code:settings.messages.at(-1).code});
  const env=await mf.getBindings(),before=settings.messages.length;
  const nine=Math.floor(Date.parse(day()+'T09:10:00+08:00')/1000);
  const original=globalThis.fetch,posts=[];
  globalThis.fetch=async(url,init)=>{
    if(!String(url).includes('template/send')){return Response.json({access_token:'t',expires_in:7200});}
    posts.push(JSON.parse(init.body));return Response.json({errcode:0});
  };
  try{
    await morningReminder(env,nine-7200);equal(posts.length,0);
    // WeChat does not answer at first: the next run within the hour sends it.
    const answers=globalThis.fetch;globalThis.fetch=async()=>{throw new Error('offline');};
    await morningReminder(env,nine-300);globalThis.fetch=answers;
    await morningReminder(env,nine);await morningReminder(env,nine+300);
    // An hour without any answer: three tries, not twelve.
    let tries=0;globalThis.fetch=async()=>{tries++;throw new Error('offline');};
    for(let i=0;i<10;i++){await morningReminder(env,nine+7*86_400+i*300);}
    globalThis.fetch=answers;equal(tries,3);
    equal(posts.length,1);match(posts[0].data.what.value,/待跟进 1 项/);match(posts[0].url,/#due$/);assert(!JSON.stringify(posts).includes('王经理'));
    await api('settings-save',{settings:{...chosen,reminder:false}});
    await morningReminder(env,nine+86_400);equal(posts.length,1);
  }finally{globalThis.fetch=original;}
  equal(settings.messages.length,before);
  equal((await db.prepare("SELECT body FROM setting WHERE name='reminder'").first()).body,'off');
});

await test('A failure halfway stores nothing, and a repeated request after a lost reply stores nothing twice',async t=>{
  const {api,db}=await opened(t);
  const sent=await api('inquiries',{...example(),policy:'rfq-2'}),count=async table=>(await db.prepare('SELECT COUNT(*) n FROM '+table).first()).n;
  await db.prepare("CREATE TRIGGER broken BEFORE INSERT ON event BEGIN SELECT RAISE(ABORT,'offline'); END").run();
  equal((await api('convert',{reference:sent.reference})).code,503);
  deepEqual([await count('deal'),await count('customer'),await count('needle')],[0,0,0]);
  await db.prepare('DROP TRIGGER broken').run();
  const {number}=await api('convert',{reference:sent.reference});
  const twice=await api('convert',{reference:sent.reference});
  deepEqual([twice.code,twice.number],[409,number],'the second person is led to the same job');
  const body={requestId:id(),source:'phone',newCustomer:person('赵六','13700137000'),details:job()};
  const [a,b]=await Promise.all([api('deal-new',body),api('deal-new',body)]);
  equal(a.number,b.number);equal(await count('deal'),2);equal(await count('customer'),2);
  const draft={requestId:id(),number,currency:'CNY',validUntil:day(9),details:offer()};
  const first=await api('quote-save',draft),again=await api('quote-save',{...draft,details:offer('99')});
  equal(again.id,first.id);equal(again.total,Math.round((198+3000-600)*113));equal(await count('quote'),1);
  equal((await api('quote-save',{...draft,id:first.id,version:1,details:offer('99')})).version,2,'the same content is not a conflict');
  equal((await api('quote-save',{...draft,id:first.id,version:1,details:offer('98')})).error,'stale');
  await db.prepare("CREATE TRIGGER broken BEFORE UPDATE OF stage ON deal BEGIN SELECT RAISE(ABORT,'offline'); END").run();
  equal((await api('quote-move',{id:first.id,version:2,state:'sent'})).code,503);
  equal((await api('quote',{id:first.id})).quote.state,'draft');
  await db.prepare('DROP TRIGGER broken').run();
  equal((await api('quote-move',{id:first.id,version:2,state:'sent'})).code,200);
  equal((await api('quote-move',{id:first.id,version:3,state:'accepted'})).code,200);
  const pay={number,amount:'100',date:day(),requestId:id()};
  equal((await api('payment-add',pay)).code,201);equal((await api('payment-add',pay)).code,200);
  equal((await api('payment-add',{...pay,amount:'90'})).error,'already_recorded');equal(await count('payment'),1);
});

await test('Numbers of deleted records are never used again',async t=>{
  const {api,db}=await opened(t);
  const old=await newDeal(api,'客户甲','13600136000','旧项目');
  await api('deal-follow',{requestId:id(),number:old,note:'只属于甲'});
  const stale=await api('quote-save',{requestId:id(),number:old,currency:'CNY',validUntil:day(9),details:offer()});
  equal((await api('deal-delete',{number:old,confirm:true})).code,200);
  const fresh=await newDeal(api,'客户乙','13500135000','新项目');
  const mine=await api('quote-save',{requestId:id(),number:fresh,currency:'CNY',validUntil:day(9),details:offer('1')});
  assert(mine.id!==stale.id);
  equal((await api('quote-save',{id:stale.id,version:1,currency:'CNY',validUntil:day(9),details:offer('999')})).code,404);
  equal((await api('quote',{id:mine.id})).quote.details.rows[0].price,'1');
  await db.prepare("CREATE TRIGGER broken BEFORE DELETE ON quote BEGIN SELECT RAISE(ABORT,'offline'); END").run();
  equal((await api('deal-delete',{number:fresh,confirm:true})).code,503);
  equal((await api('deal',{number:fresh})).events.length,2,'nothing is removed when one step fails');
});

await test('Refunds after a cancelled price, and never two currencies in one balance',async t=>{
  const {api}=await opened(t);
  const number=await newDeal(api),q=await agreed(api,number),deposit={number,date:day(),amount:'5000'};
  await api('payment-add',{...deposit,requestId:id()});
  equal((await api('quote-move',{id:q.id,version:3,state:'void',reason:'客户取消'})).code,200);
  const cad=await api('quote-save',{requestId:id(),number,currency:'CAD',validUntil:day(9),details:offer()});
  await api('quote-move',{id:cad.id,version:1,state:'sent'});
  equal((await api('quote-move',{id:cad.id,version:2,state:'accepted'})).error,'other_currency');
  const back={...deposit,kind:'refund'};
  equal((await api('payment-add',{...back,amount:'5000.01',requestId:id()})).error,'refund_too_large');
  const race=await Promise.all([api('payment-add',{...back,amount:'3000',requestId:id()}),api('payment-add',{...back,amount:'3000',requestId:id()})]);
  deepEqual(sorted(race.map(r=>r.code)),[201,409]);
  equal((await api('payment-add',{...back,amount:'2000',requestId:id()})).code,201);
  equal((await api('payment-add',{...back,amount:'1',requestId:id()})).error,'refund_too_large');
  equal((await api('quote-move',{id:cad.id,version:2,state:'accepted'})).code,200);
  const {payments}=await api('deal',{number}),incoming=payments.find(p=>p.kind==='in'),refund=payments.find(p=>p.kind==='refund');
  equal(refund.currency,'CNY');
  equal((await api('payment-void',{id:incoming.id,reason:'x'})).error,'refund_first');
  equal((await api('payment-void',{id:refund.id,reason:'x'})).error,'currency_changed');
  // The same holds while no price is agreed, and the next refund uses the currency that is held.
  equal((await api('payment-add',{...deposit,requestId:id()})).code,201);
  equal((await api('quote-move',{id:cad.id,version:3,state:'void',reason:'x'})).code,200);
  equal((await api('payment-void',{id:refund.id,reason:'x'})).error,'currency_changed');
  equal((await api('payment-add',{...back,amount:'1500',requestId:id()})).code,201);
  const latest=(await api('deal',{number})).payments;
  deepEqual([latest[0].kind,latest[0].currency],['refund','CAD']);
  equal((await api('payment-void',{id:latest[0].id,reason:'x'})).code,200);
  equal((await api('payment-void',{id:latest[1].id,reason:'x'})).code,200);
  const third=await api('quote-save',{requestId:id(),number,currency:'CAD',validUntil:day(9),details:offer()});
  await api('quote-move',{id:third.id,version:1,state:'sent'});await api('quote-move',{id:third.id,version:2,state:'accepted'});
  equal((await api('deals',{})).deals[0].paid,0);
  equal((await api('payment-add',{...deposit,requestId:id()})).code,201);
  equal((await api('deal',{number})).payments[0].currency,'CAD');
});

await test('A sent quotation keeps its customer and project, and notes never undo a colleague’s date',async t=>{
  const {api}=await opened(t);
  const number=await newDeal(api),q=await agreed(api,number);
  let view=await api('deal',{number});
  equal((await api('deal-save',{number,version:view.deal.version,details:{...view.deal.details,title:'二层走廊',location:'重庆',person:{name:'新联系人',method:'phone',value:'13400134000'}}})).code,200);
  equal((await api('customer-save',{id:view.customer.id,version:1,details:{...view.customer.details,company:'另一家公司'}})).code,200);
  const {to}=(await api('quote',{id:q.id})).quote.details;
  deepEqual([to.name,to.company,to.title,to.location,to.contacts[0].value],['王经理','成都测试装饰有限公司','天府广场大堂','成都高新区','13800138000']);
  view=await api('deal',{number});
  deepEqual([view.to.name,view.to.company,view.to.contacts[0].value],['新联系人','另一家公司','13400134000']);
  equal((await api('deals',{q:'4000'})).deals.length,1);equal((await api('deals',{q:'新联系人'})).deals[0].name,'新联系人');
  await api('deal-follow',{requestId:id(),number,note:'',due:day(30)});
  equal((await api('deal-follow',{requestId:id(),number,note:'只写一句'})).code,200);
  view=await api('deal',{number});
  equal(view.deal.due,day(30));deepEqual(view.events[0].body,{note:'只写一句'});
});

await test('Short deal numbers match the serial suffix, never digits joined across the date separator',async t=>{
  const {api,db}=await opened(t);
  // Keep the 30th deterministic even on days when stripping "-" happens to work.
  const first=await newDeal(api,'甲','13912345678','展厅栏杆');
  const second=await newDeal(api,'乙','13987654321','入口玻璃');
  const serial='YW261230-001',other='YW261230-010';
  for(const [old,number] of [[first,serial],[second,other]]){
    await db.prepare('UPDATE deal SET number=? WHERE number=?').bind(number,old).run();
  }
  const find=async q=>sorted((await api('deals',{q})).deals.map(row=>row.number));
  for(const q of ['001','01','００１',serial,'yw261230001','261230001','5678','展厅']){
    deepEqual(await find(q),[serial],q);
  }
  for(const q of ['010','10','4321','入口']){deepEqual(await find(q),[other],q);}
  deepEqual(await find('261230'),[serial,other]);
  deepEqual(await find('1230'),[]);
});

await test('Long lists: every due job and every match can be reached',async t=>{
  const {api}=await opened(t);
  const {number:first}=await api('deal-new',{requestId:id(),source:'phone',newCustomer:person(),details:job('项目零'),due:day(-1)});
  const {customer}=await api('deal',{number:first}),numbers=[first];
  for(let i=1;i<48;i++){numbers.push((await api('deal-new',{requestId:id(),source:'phone',customer:customer.id,details:job('项目'+i),due:day(-(i%5))})).number);}
  const every=async body=>{
    const found=[];
    for(let before=null,page=0;page<9;page++){const r=await api('deals',{...body,before});found.push(...r.deals);before=r.next;if(!before){break;}}
    return found;
  };
  const due=await every({due:true});
  deepEqual(sorted(due.map(d=>d.number)),sorted(numbers));
  deepEqual(due.map(d=>d.due),sorted(due.map(d=>d.due)),'oldest first');
  equal((await every({q:'王经理'})).length,48);equal((await every({q:'项目'})).length,48);
  equal((await every({q:first.slice(-3)})).length,1);
  const long='Glass and stainless steel railings for Union Station canopy';
  await api('deal-new',{requestId:id(),source:'phone',customer:customer.id,details:job(long),due:''});
  equal((await every({q:long})).length,1);
});

await test('Removal on request covers every enquiry of that person, and shared contacts are kept apart',async t=>{
  const {api,db,mf}=await opened(t);
  const ask=(contact,project)=>api('inquiries',{...example(),method:'phone',contact,project,policy:'rfq-2'});
  const one=await ask('13812345678','一期'),chat=await api('inquiries',{...example(),method:'wechat',contact:'13812345678',project:'三期',policy:'rfq-2'}),two=await ask('+86 138 1234 5678','二期'),other=await ask('13988887777','别人');
  const {number}=await api('convert',{reference:one.reference}),{customer}=await api('deal',{number});
  // A second customer may share the number, for example a company switchboard.
  equal((await api('customer-save',{details:person('同号的人','13812345678')})).name,'测试客户');
  const shared=await api('customer-save',{separate:true,details:person('同号的人','13812345678')});
  equal(shared.code,201);
  equal((await api('inquiry-delete',{reference:one.reference,confirm:true})).error,'has_job');
  const erased=await api('customer-erase',{id:customer.id,confirm:true});
  deepEqual([erased.removed,erased.kept,erased.enquiries],[1,0,3]);
  deepEqual(sorted(erased.references),sorted([one,two,chat].map(r=>r.reference)),'named, so the copies in the mailbox can be found');
  deepEqual(erased.contacts,['13812345678']);
  for(const {reference} of [one,two,chat]){equal((await api('detail',{reference})).code,404);}
  equal((await api('detail',{reference:other.reference})).code,200);
  equal((await api('customer-save',{details:person('再来','13812345678')})).id,shared.id,'the number still belongs to the other customer');
  equal((await api('inquiry-delete',{reference:other.reference,confirm:true})).code,200);
  equal((await db.prepare('SELECT COUNT(*) n FROM rfq').first()).n,0);
  // Digit pairs of a phone number and job numbers are not in the index, so it cannot be read back.
  const env=await mf.getBindings(),stored=new Set((await db.prepare('SELECT tag FROM needle').all()).results.map(r=>r.tag));
  for(const piece of ['13','38','56','78']){assert(!stored.has((await tag(env,'needle:customer',piece)).slice(0,20)),piece);}
  assert(stored.has((await tag(env,'needle:customer','@5678')).slice(0,20)));
  equal((await api('customers',{q:'5678'})).customers.length,1);equal((await api('customers',{q:'+86 138-1234-5678'})).customers.length,1);
});

await test('A new caller at a known number stays visible, and a new code or link removes bound devices',async t=>{
  const {api,as}=await opened(t);
  await newDeal(api);
  const body={requestId:id(),source:'phone',details:job('新人来电'),newCustomer:{...person('赵新人'),contacts:[{method:'phone',value:'13800138000'},{method:'wechat',value:'zhao_new1'}]}};
  const asked=await api('deal-new',body);
  deepEqual([asked.code,asked.error,asked.name],[409,'customer_exists','王经理']);
  const {number}=await api('deal-new',{...body,customer:asked.id}),view=await api('deal',{number});
  equal(view.customer.details.contacts.length,2);deepEqual(view.deal.details.person,{name:'赵新人',method:'wechat',value:'zhao_new1'});
  equal((await api('deals',{q:'赵新人'})).deals.length,1);equal((await api('customers',{q:'zhao_new1'})).customers.length,1);
  const bind=async key=>api('passkey-add',key.create((await api('passkey-options')).challenge,'设备'));
  const enter=(who,key)=>as(who,async()=>api('passkey-login',key.get((await api('passkey-challenge')).challenge)));
  const stolen=authenticator(),kept=authenticator(),phone=authenticator();
  await bind(stolen);equal((await enter('thief',stolen)).code,200);
  equal((await api('rotate',{code:randomBytes(20).toString('hex')})).code,200);
  equal((await enter('thief',stolen)).error,'passkey_unknown');
  await bind(kept);equal((await api('rotate',{code:ownerCode,keepDevices:true})).code,200);equal((await enter('other',kept)).code,200);
  const colleague=await api('invite',{name:'小陈'}),code=randomBytes(20).toString('hex');
  await as('chen',async()=>{await api('activate',{ticket:colleague.ticket,code});await bind(phone);});
  await api('invite',{id:colleague.id});
  equal((await as('chen',()=>api('status'))).code,401,'a new link ends access at once');
  equal((await enter('lost',phone)).error,'passkey_unknown');equal((await as('lost',()=>api('login',{code}))).code,403);
  await api('member-save',{id:colleague.id,name:'小陈',active:false});
  await api('member-save',{id:colleague.id,name:'陈工'});
  equal((await api('members')).members.find(m=>m.id===colleague.id).active,0,'a new name does not reopen an account');
  await api('member-save',{id:colleague.id,name:'陈工',active:true});equal((await api('invite',{id:colleague.id})).code,200);
});

await test('Contacts match across spellings, large records keep every contact, and erased jobs stay blank',async t=>{
  const {api}=await opened(t);
  const save=(name,contacts,extra={})=>api('customer-save',{details:{...person(name),contacts},...extra});
  const toronto=await save('Alex',[{method:'phone',value:'+1 416 555 0101'}]);
  for(const value of ['416-555-0101','1-416-555-0101','1 (416) 555-0101','1.416.555.0101','001 416 555 0101']){equal((await save('Alex again',[{method:'phone',value}])).id,toronto.id,value);}
  equal((await save('Alex chat',[{method:'wechat',value:'4165550101'}])).id,toronto.id);
  for(const q of ['4165550101','+1 (416) 555-0101','0101']){equal((await api('customers',{q})).customers.length,1,q);}
  // A Chinese mobile also starts with 1. It is not a North American number with a country code.
  equal((await save('王女士',[{method:'phone',value:'+86 141 6555 0101'}])).code,201);
  for(const value of ['138-0000-1234','138 0000 1234','13800001234']){assert([201,409].includes((await save('李女士',[{method:'phone',value}])).code));}
  equal((await api('customers',{q:'138 0000 1234'})).customers.length,1);
  const many=Array.from({length:19},(_,i)=>({method:'phone',value:'1390000'+String(1000+i)})),busy=await save('大公司',many);
  const caller={requestId:id(),source:'phone',customer:busy.id,details:job('新来电')};
  const next=wechat=>({...person('小孙'),contacts:[many[0],{method:'wechat',value:wechat}]});
  equal((await api('deal-new',{...caller,newCustomer:next('sun_metal')})).code,201);
  equal((await api('deal-new',{...caller,requestId:id(),newCustomer:next('one_too_many')})).error,'too_many_contacts');
  equal((await api('customers',{q:'sun_metal'})).customers.length,1);
  const number=await newDeal(api,'李总','13700000001'),q=await agreed(api,number),{customer}=await api('deal',{number});
  equal((await api('customer-erase',{id:customer.id,confirm:true})).kept,1);
  // A window that was left open cannot write the person back.
  const late=await api('payment-add',{number,amount:'300',date:day(),method:'微信',note:'李总 13700000001',requestId:id()});
  equal(late.code,201);
  equal((await api('payment-void',{id:late.id,reason:'李总说错了'})).code,200);
  equal((await api('quote-move',{id:q.id,version:3,state:'void',reason:'李总取消'})).code,200);
  equal((await api('deal-move',{number,stage:'lost',reason:'李总不做了'})).code,200);
  assert(!JSON.stringify([await api('deal',{number}),await api('export',{table:'payments'})]).includes('李总'));
});

await test('Each new enquiry is emailed to the company mailbox once, in full, and only there',async t=>{
  const {api,as,db,settings,maintain}=await opened(t),{mails}=settings;
  const send=(extra={})=>api('inquiries',{...example(),policy:'rfq-2',...extra});
  const first=await send({name:'<b>王</b>',project:'大堂栏杆',method:'phone',contact:'13812345678',notes:'第一行\n<script>x</script>'});
  equal(first.code,201);equal(mails.length,1);
  const [mail]=mails;
  deepEqual([mail.to,mail.replyTo,mail.from.email],['info@company.test','info@company.test','rfq@company.workers.test']);
  match(mail.subject,/^新询价　大堂栏杆　1 项　LS-/);
  for(const part of ['<b>王</b>','13812345678','大堂栏杆','Toronto','2027-02-15','第一行','图纸 XR3','4.2 米','/admin/#ref='+first.reference]){assert(mail.text.includes(part),part);}
  assert(!/<script|<b>/.test(mail.html));assert(mail.html.includes('&lt;b&gt;王'));
  let {order}=await api('detail',{reference:first.reference});
  equal(order.mail,'sent');
  await maintain();equal(mails.length,1);
  // A customer who left an email address can be answered with Reply.
  const reply=await send({project:'二期',method:'email',contact:'buyer@example.org'});
  equal(mails[1].replyTo,'buyer@example.org');
  // A mistyped address must not stop the email.
  for(const contact of ['name.@qq.com','a..b@163.com','<x@y.com>','a,b@c.com']){
    equal((await send({project:'二期',method:'email',contact})).code,201,contact);
    const typo=mails.pop();equal(typo.replyTo,'info@company.test',contact);assert(typo.text.includes(contact)&&typo.text.includes('格式有误'));
  }
  // The earlier notice did not mention email, so only the number is sent.
  const old=await send({project:'旧网页',policy:'rfq-1'});
  assert(mails[2].text.includes(old.reference)&&!JSON.stringify(mails[2]).includes('旧网页')&&!JSON.stringify(mails[2]).includes('测试客户'));
  // Failures never lose the enquiry. They are repeated later and then shown.
  settings.mail='E_RECIPIENT_NOT_ALLOWED';
  const failed=await send({project:'三期'});
  ({order}=await api('detail',{reference:failed.reference}));
  deepEqual([failed.code,order.mail,order.mail_note],[201,'waiting','mail_recipient']);
  equal((await api('mail-test')).error,'mail_recipient');
  settings.mail='E_RECIPIENT_SUPPRESSED';equal((await api('mail-test')).error,'mail_suppressed');settings.mail='E_RECIPIENT_NOT_ALLOWED';
  for(let i=0;i<5;i++){await db.prepare("UPDATE rfq SET mail_at=0 WHERE mail='waiting'").run();await maintain();await settled(db);}
  equal((await api('detail',{reference:failed.reference})).order.mail,'failed');
  equal((await api('status')).attention>0&&(await api('list',{state:'attention'})).orders.some(o=>o.reference===failed.reference),true);
  settings.mail='ok';
  equal((await api('mail-send',{reference:failed.reference})).code,200);equal(mails.length,4);
  // An attempt that was cut off is repeated.
  await db.prepare("UPDATE rfq SET mail='sending',mail_at=1 WHERE reference=?").bind(reply.reference).run();
  await maintain();await settled(db);equal(mails.length,5);
  equal((await api('mail-test')).code,200);match(mails[5].subject,/邮件测试/);
  equal((await api('mail-switch',{on:false})).code,200);
  equal((await send({project:'四期'})).code,201);equal(mails.length,6);
  equal((await api('mail-send',{reference:reply.reference})).error,'mail_off');
  await api('mail-switch',{on:true});await maintain();await settled(db);equal(mails.length,6,'nothing old arrives in a heap');
  const link=await api('invite',{name:'小陈'});
  await as('chen',()=>api('activate',{ticket:link.ticket,code:randomBytes(20).toString('hex')}));
  equal((await as('chen',()=>api('mail-switch',{on:false}))).code,403);
  equal(settings.messages.length,0,'WeChat never receives any of this');
});

await test('Quick enquiries: email with the file, conversion, and removal by either contact',async t=>{
  const {api,db,settings}=await opened(t),{mails}=settings;
  const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  const quick=(extra={})=>api('inquiries/quick',{name:'赵先生',email:'zhao@example.org',phone:'13600001111',notes:'想做一批雨棚\n下周量尺',website:'',consent:true,policy:'quick-2',
    language:'zh',requestId:id(),token:'local-challenge',attachment:{type:'image/png',data:png},...extra});
  const first=await quick();
  equal(first.code,201,JSON.stringify(first));equal(mails.length,1);
  const [mail]=mails;
  equal(mail.replyTo,'zhao@example.org');match(mail.subject,/^新询价　赵先生　留言　LS-/);
  deepEqual(mail.attachments,[{content:png,filename:first.reference+'.png',type:'image/png',disposition:'attachment'}]);
  for(const part of ['13600001111','下周量尺',first.reference+'.png']){assert(mail.text.includes(part)&&mail.html.includes(part),part);}
  assert(!mail.text.includes('产品清单'));
  equal((await api('list')).orders[0].quick,1);
  // The earlier quick form did not mention email or longer storage.
  const old=await quick({policy:'quick-1',email:'other@example.org',phone:'',notes:'旧网页',attachment:undefined});
  assert(!JSON.stringify(mails[1]).includes('旧网页')&&!mails[1].attachments);
  equal((await api('convert',{reference:old.reference})).error,'consent_needed');
  const made=await api('convert',{reference:first.reference});
  equal(made.code,201);equal(made.attachment,true);
  const view=await api('deal',{number:made.number});
  deepEqual([view.deal.details.title,view.deal.details.notes,view.deal.details.rows],['想做一批雨棚','想做一批雨棚\n下周量尺',[]]);
  deepEqual(view.customer.details.contacts.map(c=>c.value),['zhao@example.org','13600001111']);
  assert(!JSON.stringify(view).includes(png));
  // Found by email, by phone, and one that arrived before the contact digests existed.
  const byMail=await quick({phone:'',notes:'二期',attachment:undefined}),byPhone=await quick({email:'new@example.org',notes:'三期',attachment:undefined}),before=await quick({notes:'四期'});
  await db.prepare('DELETE FROM rfq_contact WHERE reference=?').bind(before.reference).run();
  const erased=await api('customer-erase',{id:view.customer.id,confirm:true});
  deepEqual(sorted(erased.references),sorted([first,byMail,byPhone,before].map(r=>r.reference)));
  deepEqual((await api('list')).orders.map(o=>o.reference),[old.reference]);
  deepEqual((await db.prepare('SELECT DISTINCT reference FROM rfq_contact').all()).results,[{reference:old.reference}]);
});

await test('A retried customer form without contact details creates only one record',async t=>{
  const {api,db}=await opened(t);
  const body={requestId:id(),details:{...person(),contacts:[]}};
  const [a,b]=await Promise.all([api('customer-save',body),api('customer-save',body)]);
  deepEqual([a.code,b.code].sort((x,y)=>x-y),[200,201]);
  equal(a.id,b.id);
  const retried=await api('customer-save',{...body,details:{...body.details,name:'新备注'}});
  equal(retried.id,a.id);equal(retried.repeated,true);
  equal((await db.prepare('SELECT COUNT(*) n FROM customer').first()).n,1);
  equal((await api('customer',{id:a.id})).customer.details.name,body.details.name);
});
