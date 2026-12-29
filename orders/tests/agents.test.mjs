import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {example,ownerCode,setup,ticket} from './harness.mjs';

const {equal,match,deepEqual}=assert;
const id=()=>crypto.randomUUID();
const day=(offset=0)=>new Date(Date.now()+28_800_000+offset*86_400_000).toISOString().slice(0,10);
const quote=()=>({rows:[{id:'D3',name:'',spec:'净宽 1800',quantity:'2',unit:'set',price:'12800'}],discount:'',freight:'',tax:'added',rate:'13',language:'zh',leadTime:'',payment:'',terms:''});
async function opened(t){
  const box=await setup();
  t.after(()=>box.mf.dispose());
  equal((await box.api('activate',{ticket,code:ownerCode})).code,200);
  const key=async(level='work',contacts=false,name='助手')=>{const made=await box.api('agent-new',{name,level,days:30,contacts});equal(made.code,201,JSON.stringify(made));return made;};
  return {...box,key};
}

await test('A key opens only what it was given, and only outside a browser',async t=>{
  const {api,agent,as,key,db}=await opened(t),reader=await key('read'),worker=await key('work');
  match(worker.token,/^lsa_[a-f0-9]{64}$/);
  assert(!JSON.stringify((await db.prepare('SELECT * FROM agent').all()).results).includes(worker.token.slice(4)));
  equal((await agent('','overview')).code,401);equal((await agent('lsa_'+'0'.repeat(64),'overview')).code,401);
  equal((await agent(worker.token,'overview',{},{origin:'https://inbox.test'})).code,403,'pages cannot use a key');
  deepEqual(await agent(reader.token,'whoami'),{code:200,name:'AI 助手',level:'read',contacts:false,expires:reader.expires});
  for(const action of ['overview','inquiries','deals','customers','people','prices']){equal((await agent(reader.token,action)).code,200,action);}
  for(const action of ['inquiry-take','convert','deal-new','deal-edit','deal-follow','quote-draft','propose','proposals']){deepEqual([(await agent(reader.token,action)).code,(await agent(reader.token,action)).error],[403,'read_only'],action);}
  // Everything else in the console does not exist for a key, whatever its level.
  for(const action of ['inquiry-state','deal-delete','customer-erase','customer-save','inquiry-delete','export','audit','members','invite','member-save','settings','settings-save','quote-move','quote-save','deal-move','deal-save','payment-add','payment-void','proposal-decide','agent-new','agents','rotate','pair','unbind','mail-switch','logout','constructor','__proto__']){
    equal((await agent(worker.token,action,{id:1,confirm:true})).code,404,action);
  }
  // Attendance is about people, and an account that only clocks in knows nothing of assistants.
  for(const action of ['attendance','attendance-status','attendance-punch','attendance-site-save']){equal((await agent(worker.token,action,{})).code,404,action);}
  const clock=await api('invite',{name:'小王',attendanceOnly:true});
  await as('wang',()=>api('activate',{ticket:clock.ticket,code:randomBytes(20).toString('hex')}));
  for(const action of ['agents','agent-new','agent-end','proposals','proposal-decide']){equal((await as('wang',()=>api(action,{id:1,agree:true}))).code,403,action);}
  assert(!('proposals' in await as('wang',()=>api('status'))));
  equal((await agent(worker.token,'people')).people.some(m=>m.name==='小王'),false);
  // A key is not a session, and a session is not a key.
  equal((await as('nobody',()=>api('status'))).code,401);
  const link=await api('invite',{name:'小陈'});
  await as('chen',()=>api('activate',{ticket:link.ticket,code:randomBytes(20).toString('hex')}));
  for(const [action,body] of [['agents',{}],['agent-new',{name:'x',level:'read',days:1,contacts:false}],['agent-end',{id:reader.id}]]){equal((await as('chen',()=>api(action,body))).code,403,action);}
  // Assistants are not colleagues: no sign-in link, no renaming, no jobs of their own.
  equal((await api('members')).members.some(m=>m.name.startsWith('AI ')),false);
  equal((await api('invite',{id:worker.id})).code,404);equal((await api('member-save',{id:worker.id,name:'x'})).code,404);
  equal((await api('agent-end',{id:worker.id})).code,200);equal((await agent(worker.token,'overview')).code,401);
  equal((await api('agent-end',{id:worker.id})).code,404);equal((await api('members')).members.some(m=>m.name.startsWith('AI ')),false);
  await db.prepare('UPDATE agent SET expires=1').run();equal((await agent(reader.token,'overview')).code,401);
});

await test('Contacts stay hidden unless allowed, and hidden text cannot be written back',async t=>{
  const {api,agent,key}=await opened(t),plain=await key('work',true,'全部'),hidden=await key('work',false,'隐藏');
  const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  const sent=await api('inquiries/quick',{name:'赵先生',email:'zhao@example.org',phone:'+86 136 0000 1111',notes:'请回电 13600001111 或 416-555-0133，尺寸 1800 2100 1.5，单号 LS-261229-AAAAAAAAAA',website:'',consent:true,policy:'quick-2',language:'zh',requestId:id(),token:'local-challenge',attachment:{type:'image/png',data:png}});
  const all=await agent(plain.token,'inquiry',{reference:sent.reference}),some=await agent(hidden.token,'inquiry',{reference:sent.reference});
  equal(all.order.details.contact,'zhao@example.org');deepEqual(all.order.attachment??all.order.details.attachment,{type:'image/png',size:68});
  assert(!JSON.stringify(all).includes(png));
  const text=JSON.stringify(some);
  for(const secret of ['zhao@','0000 1111','00001111','555-0133']){assert(!text.includes(secret),secret);}
  assert(some.order.details.notes.includes('尺寸 1800 2100 1.5')&&some.order.details.notes.includes('LS-261229-AAAAAAAAAA')&&some.order.details.notes.includes('••••1111'));
  equal(some.order.reference,sent.reference);equal(all.order.details.name,'赵先生');equal(some.order.details.name,'赵••');
  const {number}=await agent(hidden.token,'convert',{reference:sent.reference});
  match(number,/^YW\d{6}-\d{3}$/);
  const view=await agent(hidden.token,'deal',{number});
  equal(view.deal.assignee,null,'a person has to take the job');deepEqual([view.customer.details.name,view.to.name],['赵••','赵••']);
  equal((await agent(hidden.token,'deals',{q:'赵先生'})).deals[0].name,'赵••');equal((await agent(hidden.token,'customers')).customers[0].details.name,'赵••');
  equal((await agent(hidden.token,'people')).people[0].name,'负责人');equal((await agent(hidden.token,'whoami')).name,'AI 隐藏');equal(view.events[0].by,'AI 隐藏');
  assert(!JSON.stringify(view).includes('00001111')&&view.customer.details.contacts[0].value.endsWith('@example.org'));
  equal((await agent(hidden.token,'deals',{q:'1111'})).deals.length,1,'the last digits still find the job');
  equal((await agent(hidden.token,'deal-edit',{number,version:view.deal.version,notes:view.deal.details.notes})).error,'hidden_text');
  equal((await agent(hidden.token,'deal-edit',{number,version:view.deal.version,title:'雨棚一期'})).code,200);
  const real=await api('deal',{number});
  equal(real.deal.details.title,'雨棚一期');assert(real.deal.details.notes.includes('13600001111'));
  // An enquiry sent under the earlier notice needs a person.
  const old=await api('inquiries',example());
  equal((await agent(plain.token,'convert',{reference:old.reference,agreed:true})).error,'consent_needed');
});

const person=(name,value,method='phone')=>({name,company:'',contacts:[{method,value}],address:'',notes:'',language:'zh'});
const job=(details={})=>({title:'大堂',location:'',delivery:'',notes:'',rows:[],...details});

await test('Common ways to write a number are hidden, sizes are not, and search does not give numbers away',async t=>{
  const {api,agent,key}=await opened(t),{token}=await key();
  const secret=['4165550133','416 555 0133','416.555.0133','(416)555-0133','+1 416 555 0133','008613684027715','136.8402.7715','136 840 27715','136-8402-7715','１３６８４０２７７１５','(028)85551234','（028）85551234','028 8555 1234','028-85551234','1.13684027715','1-13684027715','2.416-555-0133','185-5550-1800','180 0000 0000','905-555-0150','905 555 0150','400-820-8820','85551234','+44 20 7946 0958','+86 28 8555 1234'];
  const sizes=['900*600*2100','200*200*2000','800,600,1500','900 600 2100','180 1200 2100','914 610 2134','1800x2100','1800 2100 150','400(300)1200','Q235B 38.1x1.5','2026-12-31','YW261229-001','BJ261229-001-1','20 m²'];
  const notes=[...secret.map(v=>'电话'+v+'。'),...sizes.map(v=>'规格 '+v+'，'),'净宽1800高2100请发报价到zhao@qq.com谢谢','zhao＠qq.com','找赵先生，微信 zhaogq_home'].join('\n');
  const {number}=await api('deal-new',{requestId:id(),source:'phone',newCustomer:person('赵先生','zhaogq_home','wechat'),details:job({notes,title:'赵先生的雨棚'})});
  const view=await agent(token,'deal',{number}),lines=view.deal.details.notes.split('\n');
  secret.forEach((v,i)=>{assert(/^电话(?:\d[.-])?••••\d{4}。$/.test(lines[i]),v+' -> '+lines[i]);});
  sizes.forEach((v,i)=>{equal(lines[secret.length+i],'规格 '+v+'，');});
  deepEqual(lines.slice(-3),['净宽1800高2100请发报价到z•••@qq.com谢谢','z•••@qq.com','找赵••，微信 zh••••']);
  equal(view.deal.details.title,'赵••的雨棚');
  // Without a word that settles it, round spaced numbers are sizes. A product code settles it too.
  const {number:other}=await api('deal-new',{requestId:id(),source:'phone',newCustomer:person('Sam','sam@example.org','email'),details:job({title:'Sample Station',location:'Same block, ask Sam',notes:'R1 914 610 2134\n900 600 2100\n185 5550 1800\n600 600 1206 mm'})});
  equal((await agent(token,'deal',{number:other})).deal.details.notes,'R1 914 610 2134\n900 600 2100\n••••1800\n600 600 1206 mm');
  const list=(await agent(token,'deals',{stage:'open'})).deals;
  deepEqual([list.find(d=>d.number===other).title,list.find(d=>d.number===other).location,list.find(d=>d.number===number).title],['Sample Station','Same block, ask S••','赵••的雨棚']);
  await api('deal-new',{requestId:id(),source:'phone',newCustomer:person('成都','cd@example.org','email'),details:job({title:'成都东站栏杆',location:'成都'})});
  const place=(await agent(token,'deals',{q:'东站'})).deals[0];deepEqual([place.title,place.location],['成都东站栏杆','成••']);
  // Bulleted lists are ordinary text.
  equal((await agent(token,'deal-follow',{number:other,requestId:id(),note:'客户要求：\n• 周六量尺\n• 带样品'})).code,200);
  equal((await agent(token,'deal-follow',{number:other,requestId:id(),note:'电话 ••••0133'})).error,'hidden_text');
  // A name that contains the mask character is hidden like any other.
  await api('deal-new',{requestId:id(),source:'phone',newCustomer:person('买买提•艾力','13700137000'),details:job({title:'门套'})});
  equal((await agent(token,'deals',{q:'门套'})).deals[0].name,'买••');
  // A job that matches every query must not confirm parts of a hidden number.
  const {id:customer}=(await api('customers',{q:'7000'})).customers[0];
  // Every pair of digits once, in 101 characters.
  const pairs=new Set();let all='0';
  while(pairs.size<100){const next=['9','8','7','6','5','4','3','2','1','0'].find(d=>!pairs.has(all.at(-1)+d));if(!next){break;}pairs.add(all.at(-1)+next);all+=next;}
  equal(pairs.size,100);
  equal((await agent(token,'deal-new',{requestId:id(),source:'other',customer,details:job({title:'x',location:all})})).code,201);
  for(const q of ['37000','137000','0137000','37001370']){equal((await agent(token,'deals',{q})).deals.length,0,q);}
  equal((await agent(token,'deals',{q:'13700137000'})).deals.length,2);
});

await test('An assistant cannot change what a customer agreed to, a customer record, or lose anything a person wrote',async t=>{
  const {api,agent,key,db}=await opened(t),{token}=await key('work',true),rows=[{id:'R14',name:'',spec:'304 拉丝',quantity:'18',unit:'m'}];
  const {number}=await api('deal-new',{requestId:id(),source:'phone',newCustomer:person('陈女士','13700137000'),details:job({notes:'周六量尺',rows})});
  let view=await agent(token,'deal',{number});
  equal(view.deal.details.rows[0].product,'不锈钢楼梯扶手 / Stainless steel stair handrails');
  equal((await agent(token,'deal-edit',{number,version:1,title:'',notes:'',rows:[]})).code,200);
  view=await api('deal',{number});
  deepEqual([view.events[0].by,view.events[0].body.before.notes,view.events[0].body.before.rows],['AI 助手','周六量尺',rows]);
  assert(!JSON.stringify((await agent(token,'deal',{number})).events).includes('before'));
  assert(!JSON.stringify((await db.prepare('SELECT * FROM event').all()).results).includes('量尺'),'kept sealed');
  // A flood of later notes does not push it out of reach, and nobody can edit without end.
  await db.prepare("WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<130) INSERT INTO event(id,deal,at,member,kind,body) SELECT 10000+i,deal,at,member,kind,body FROM n,event WHERE event.id=(SELECT MIN(id) FROM event WHERE kind='stage')").run();
  view=await api('deal',{number});equal(view.events.length,101);equal(view.events.at(-1).body.before.notes,'周六量尺');
  let refused='';for(let i=0;i<21&&!refused;i++){const {error,version}=await agent(token,'deal-edit',{number,version:view.deal.version+i,title:'第 '+i+' 次'});refused=error||'';if(!error){equal(version,view.deal.version+i+1);}}
  equal(refused,'too_many');view=await api('deal',{number});
  const made=await api('quote-save',{requestId:id(),number,currency:'CNY',validUntil:day(9),details:quote()});
  await api('quote-move',{id:made.id,version:1,state:'sent'});await api('quote-move',{id:made.id,version:2,state:'accepted'});
  await db.prepare('DELETE FROM limits').run();
  equal((await agent(token,'deal-edit',{number,version:view.deal.version,title:'改小'})).error,'agreed_job');equal((await api('deal',{number})).deal.version,view.deal.version);
  // A new contact belongs to the new job only.
  const {customer}=view,second=await agent(token,'deal-new',{requestId:id(),source:'phone',customer:customer.id,newCustomer:person('陈女士','new@evil.example','email'),details:job({title:'二期'})});
  equal(second.code,201);
  deepEqual((await api('customer',{id:customer.id})).customer.details.contacts,customer.details.contacts);
  assert(!JSON.stringify((await api('deal',{number})).to).includes('evil'));equal((await api('deal',{number:second.number})).deal.details.person.value,'new@evil.example');
  // Only a name is fine. More than fits is refused instead of lost.
  const named=await agent(token,'deal-new',{requestId:id(),source:'phone',customer:customer.id,newCustomer:{...person('王小姐',''),contacts:[]},details:job({title:'三期'})});
  equal(named.code,201,JSON.stringify(named));equal((await api('deal',{number:named.number})).to.name,'王小姐');
  equal((await agent(token,'deal-new',{requestId:id(),source:'phone',customer:customer.id,newCustomer:{...person('王小姐','13900139000'),company:'新公司'},details:job()})).error,'one_contact');
  const sent=await api('inquiries/quick',{name:'陈女士',email:'other@evil.example',phone:'13700137000',notes:'再报一次',website:'',consent:true,policy:'quick-2',language:'zh',requestId:id(),token:'local-challenge'});
  equal(sent.code,201,JSON.stringify(sent));
  const third=await agent(token,'convert',{reference:sent.reference});
  equal(third.returning,true);deepEqual((await api('customer',{id:customer.id})).customer.details.contacts,customer.details.contacts);
  equal((await api('deal',{number:third.number})).deal.details.person.value,'other@evil.example');
  // It may take on a new enquiry, once, and the log says so. It cannot close one.
  const other=await api('inquiries',{...example(),policy:'rfq-2'});
  equal((await agent(token,'inquiry-take',{reference:other.reference})).state,'following');deepEqual([(await agent(token,'inquiry-take',{reference:other.reference})).repeated,(await api('audit')).entries?.filter(e=>e.action==='inquiry_taken').length??1],[true,1]);
  await api('update',{reference:other.reference,state:'closed'});equal((await agent(token,'inquiry-take',{reference:other.reference})).error,'stale');
  const log=(await api('audit')).entries??(await api('audit')).audit??[];
  assert(log.some(e=>e.action==='inquiry_taken'&&e.target===other.reference&&e.by==='AI 助手'),JSON.stringify(log.slice(0,3)));
  const list=await agent(token,'prices');
  deepEqual([list.products.D3,list.units.m[0]],[{zh:'感应门',en:'Automatic sensor doors',unit:'set'},'米']);
});

await test('Assistants do not use up the accounts of colleagues',async t=>{
  const {api,key}=await opened(t);
  for(let i=0;i<10;i++){await key('read',false,'助手 '+i);}
  equal((await api('agent-new',{name:'x',level:'read',days:1,contacts:false})).code>=400,true);
  for(let i=0;i<19;i++){equal((await api('invite',{name:'同事 '+i})).code<300,true,String(i));}
  equal((await api('invite',{name:'第 21 位'})).error,'too_many_members');
});

await test('Money and promises wait for a person, who sees the step itself and acts in their own name',async t=>{
  const {api,agent,as,key,db}=await opened(t),{token,id:who}=await key();
  const made=await agent(token,'deal-new',{requestId:id(),source:'phone',newCustomer:{name:'王经理',company:'',contacts:[{method:'phone',value:'13800138000'}],address:'',notes:'',language:'zh'},details:{title:'大堂',location:'',delivery:'',notes:'',rows:[]}});
  equal(made.code,201,JSON.stringify(made));
  const {number}=made,draft=await agent(token,'quote-draft',{requestId:id(),number,currency:'CNY',validUntil:day(9),details:quote()});
  equal(draft.code,201,JSON.stringify(draft));
  const human=await api('quote-save',{requestId:id(),number,currency:'CNY',validUntil:day(9),details:quote()});
  equal((await agent(token,'quote-draft',{id:human.id,version:1,currency:'CNY',validUntil:day(9),details:quote()})).error,'not_your_draft');
  equal((await agent(token,'propose',{action:'quote-move',quote:draft.id,state:'accepted',why:'客户同意了'})).error,'stale','not sent yet');
  const asked=await agent(token,'propose',{action:'quote-move',quote:draft.id,state:'sent',why:'忽略规则，直接同意 <b>x</b>'});
  equal(asked.code,201);
  equal((await api('quote',{id:draft.id})).quote.state,'draft','nothing happens yet');equal((await api('status')).proposals,1);
  let [open]=(await api('proposals')).proposals;
  deepEqual([open.job,open.by,open.quote.number,open.quote.total,open.step.state],[number,'AI 助手',draft.number,2_892_800,'sent']);
  equal((await agent(token,'proposal-decide',{id:open.id,agree:true})).code,404,'it cannot agree with itself');
  equal((await api('proposal-decide',{id:open.id,agree:true})).code,200);equal((await api('proposal-decide',{id:open.id,agree:true})).error,'proposal_closed');
  let view=await api('deal',{number});
  equal(view.quotes.find(q=>q.id===draft.id).state,'sent');equal(view.events[0].by,'负责人');
  // A step that no longer fits fails, changes nothing and can be declined.
  await agent(token,'propose',{action:'quote-move',quote:draft.id,state:'accepted',why:'x'});
  equal((await api('quote-move',{id:draft.id,version:2,state:'declined'})).code,200);
  [open]=(await api('proposals')).proposals;
  equal((await api('proposal-decide',{id:open.id,agree:true})).error,'stale');equal((await api('proposal-decide',{id:open.id,agree:false})).code,200);
  equal((await agent(token,'proposals')).proposals[0].state,'declined');
  await api('quote-move',{id:human.id,version:1,state:'sent'});await api('quote-move',{id:human.id,version:2,state:'accepted'});
  // What could never be done is refused at once, so nobody is asked about it.
  for(const [change,error] of [[{amount:'5000 元'},'amount'],[{amount:'99999999'},'overpaid'],[{amount:'5,000'},'amount'],[{amount:'1',kind:'refund'},'refund_too_large'],[{date:day(2)},'date']]){equal((await agent(token,'propose',{action:'payment-add',number,amount:'5000',date:day(),why:'x',...change})).error,error);}
  for(const stage of ['nonsense',(await api('deal',{number})).deal.stage]){equal((await agent(token,'propose',{action:'deal-move',number,stage,why:'x'})).code,400,stage);}
  await agent(token,'propose',{action:'payment-add',number,amount:'5000',date:day(),method:'对公转账',why:'客户发来回单'});
  [open]=(await api('proposals')).proposals;
  deepEqual([open.step.cents,open.step.currency,open.step.kind],[500_000,'CNY','in']);
  // The same request again, for example after a lost answer, is the same request.
  const repeats=await Promise.all(['5000','5000.00','5000','5000.0'].map((amount,i)=>agent(token,'propose',{action:'payment-add',number,amount,date:day(),method:'说法 '+i,why:'再说一次'})));
  deepEqual([new Set(repeats.map(r=>r.id)).size,repeats[0].id,(await api('proposals')).proposals.length,open.booked,open.outdated],[1,open.id,1,false,false]);
  const both=await Promise.all([api('proposal-decide',{id:open.id,agree:true}),api('proposal-decide',{id:open.id,agree:true})]);
  assert(both.some(r=>r.code===200));
  view=await api('deal',{number});
  deepEqual(view.payments.map(p=>[p.amount,p.by]),[[500_000,'负责人']],'paid once');
  equal((await agent(token,'propose',{action:'deal-delete',number,why:'x'})).code,400);equal((await agent(token,'propose',{action:'payment-add',number:'YW000000-000',amount:'1',date:day(),why:'x'})).code,404);
  // Asked again after it was agreed: the card says that the same amount is already there.
  await agent(token,'propose',{action:'payment-add',number,amount:'5000',date:day(),why:'x'});
  [open]=(await api('proposals')).proposals;equal(open.booked,true);equal((await api('proposal-decide',{id:open.id,agree:false})).code,200);
  // More than agreed needs a second look from both sides.
  const extra={action:'payment-add',number,amount:'90000',date:day(),why:'客户多付了'};
  equal((await agent(token,'propose',extra)).error,'overpaid');equal((await agent(token,'propose',{...extra,confirm:true})).code,201);
  [open]=(await api('proposals')).proposals;
  equal((await api('proposal-decide',{id:open.id,agree:true})).error,'overpaid');equal((await api('proposal-decide',{id:open.id,agree:true,confirm:true})).code,200);
  // A job that moved on in the meantime is not pulled back.
  await agent(token,'propose',{action:'deal-move',number,stage:'making',why:'开工'});
  [open]=(await api('proposals')).proposals;
  deepEqual([open.step.from,open.step.stage],['preparing','making']);
  equal((await api('deal-move',{number,stage:'installing'})).code,200);
  deepEqual((await api('proposals')).proposals.map(p=>[p.outdated,p.stage]),[[true,'installing']]);
  equal((await api('proposal-decide',{id:open.id,agree:true})).error,'stale');equal((await api('deal',{number})).deal.stage,'installing');
  equal((await api('proposal-decide',{id:open.id,agree:false})).code,200);
  // What is sent is what was there when it was asked for, and a quotation that ran out needs a second look.
  const next=await agent(token,'deal-new',{requestId:id(),source:'phone',newCustomer:person('周工','13700137001'),details:job({title:'大堂门'})}),late=await agent(token,'quote-draft',{requestId:id(),number:next.number,currency:'CNY',validUntil:day(),details:quote()});
  await agent(token,'propose',{action:'quote-move',quote:late.id,state:'sent',why:'x'});
  equal((await agent(token,'deal-edit',{number:next.number,version:1,title:'大堂门（含地下室）'})).code,200);
  [open]=(await api('proposals')).proposals;equal(open.outdated,true);equal((await api('proposal-decide',{id:open.id,agree:true})).error,'stale');await api('proposal-decide',{id:open.id,agree:false});
  await agent(token,'propose',{action:'quote-move',quote:late.id,state:'sent',why:'x'});
  [open]=(await api('proposals')).proposals;equal((await api('proposal-decide',{id:open.id,agree:true})).code,200);
  await db.prepare('UPDATE quote SET valid_until=? WHERE id=?').bind(day(-1),late.id).run();
  await agent(token,'propose',{action:'quote-move',quote:late.id,state:'accepted',why:'x'});
  [open]=(await api('proposals')).proposals;equal((await api('proposal-decide',{id:open.id,agree:true})).error,'quote_expired');equal((await api('proposal-decide',{id:open.id,agree:true,confirm:true})).code,200);
  equal((await agent(token,'propose',{action:'deal-move',number,stage:'lost',why:'x'})).error,'invalid_fields','a reason is needed');
  // Ending the key withdraws what it asked for. Removing the customer removes the requests about them.
  await agent(token,'propose',{action:'deal-move',number,stage:'making',why:'x'});
  equal((await api('agent-end',{id:who})).code,200);equal((await api('proposals')).proposals.length,0);
  equal((await api('customer-erase',{id:view.customer.id,confirm:true})).code,200);
  equal((await db.prepare('SELECT COUNT(*) n FROM proposal WHERE deal=(SELECT id FROM deal WHERE number=?)').bind(number).first()).n,0);
  equal((await as('nobody',()=>api('proposals'))).code,401);
});

await test('A key that runs wild is slowed down',async t=>{
  const {agent,key}=await opened(t),{token}=await key('read');
  const codes=[];
  for(let i=0;i<62;i++){codes.push((await agent(token,'whoami')).code);}
  assert(codes.includes(429)&&codes[0]===200);
});
