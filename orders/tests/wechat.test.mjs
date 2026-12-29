import test from 'node:test';
import assert from 'node:assert/strict';
import {channel,example,groupKey,ownerCode,setup,ticket} from './harness.mjs';

const {deepEqual,equal,match}=assert;
async function opened(t,bind=channel){
  const box=await setup(),{api,settings,db}=box;
  t.after(()=>box.mf.dispose());
  equal((await api('activate',{ticket,code:ownerCode})).code,200);
  if(bind){
    equal((await api('pair',bind)).code,200);
    equal((await api('confirm',{code:settings.messages.at(-1).code})).code,200);
  }
  return {...box,detail:async reference=>(await api('detail',{reference})).order,due:()=>db.prepare('UPDATE rfq SET next_try=0').run(),again:()=>db.prepare('UPDATE wechat SET sent=0').run()};
}
const enquiry=(extra={})=>({...example(),policy:'rfq-2',...extra});

await test('Binding explains what is missing, and the code decides which follower is notified',async t=>{
  const {api,settings,db,again}=await opened(t,null);
  equal((await api('test')).error,'not_bound');
  for(const bad of [{kind:'test',appid:'x',secret:channel.secret},{...channel,secret:'SECRET'},{}]){equal((await api('pair',bad)).error,'wechat_account');}
  equal((await api('pair',{...channel,secret:'0'.repeat(32)})).error,'wechat_account');
  settings.followers=[];equal((await api('pair',channel)).error,'wechat_no_follower');
  settings.followers=['openid-colleague','openid-owner'];
  const template=settings.template;settings.template='{{first.DATA}}';equal((await api('pair',channel)).error,'wechat_no_template');settings.template=template;
  equal(settings.messages.length,0);
  equal((await api('pair',channel)).code,200);equal((await api('pair',channel)).error,'cooldown');
  equal(settings.messages.length,2);equal(new Set(settings.messages.map(m=>m.code)).size,2);
  equal((await api('confirm',{code:'000000'})).error,'code_invalid');
  equal((await api('confirm',{code:settings.messages.find(m=>m.to==='openid-owner').code})).code,200);
  const {way,confirmed}=await api('status');
  equal(way,'test');assert(confirmed>0);
  equal((await api('test')).code,200);
  deepEqual([settings.messages.at(-1).to,settings.messages.at(-1).what],['openid-owner','测试提醒']);
  // Neither the account nor the token can be read from the database.
  const stored=JSON.stringify([(await db.prepare('SELECT * FROM wechat').all()).results,(await db.prepare('SELECT * FROM setting').all()).results]);
  for(const secret of [channel.secret,channel.appid,'token-','openid-']){assert(!stored.includes(secret),secret);}
  // An unfinished change keeps the present recipient. Five wrong codes end it.
  await again();await api('pair',channel);
  for(let i=0;i<5;i++){equal((await api('confirm',{code:'999999'})).error,'code_invalid');}
  equal((await api('confirm',{code:settings.messages.at(-1).code})).error,'code_expired');
  await api('test');equal(settings.messages.at(-1).to,'openid-owner');
  equal((await api('unbind')).code,200);equal((await api('status')).way,null);
  equal((await db.prepare("SELECT COUNT(*) n FROM setting WHERE name='wechat-token'").first()).n,0);
});

await test('Notices are repeated after an outage, explained when a person is needed, and never doubled',async t=>{
  const {api,settings,maintain,detail,due}=await opened(t);
  settings.mode='offline';
  const one=await api('inquiries',enquiry());
  equal(one.code,201);
  deepEqual([(await detail(one.reference)).notification,(await detail(one.reference)).signal],['deferred','gateway']);
  settings.mode='ok';await due();await maintain();
  equal((await detail(one.reference)).notification,'confirmed');
  deepEqual([settings.messages.at(-1).what,settings.messages.at(-1).code],['新询价 1 项',one.reference]);
  equal((await api('retry',{reference:one.reference})).code,409);
  // An access token that was replaced elsewhere is fetched again within the same notice.
  const tokens=settings.tokens;settings.mode='expired';
  const two=await api('inquiries',enquiry({project:'二期'}));
  equal((await detail(two.reference)).notification,'confirmed');equal(settings.tokens,tokens+1);
  settings.mode='unfollowed';
  const three=await api('inquiries',enquiry({project:'三期'}));
  deepEqual([(await detail(three.reference)).notification,(await detail(three.reference)).signal],['failed','wechat_unfollowed']);
  deepEqual((await api('list',{state:'attention'})).orders.map(o=>o.reference),[three.reference]);
  settings.mode='ok';equal((await api('retry',{reference:three.reference})).code,200);
  equal((await detail(three.reference)).notification,'confirmed');
  settings.mode='offline';
  const four=await api('inquiries',enquiry({project:'四期'}));
  for(let i=0;i<7;i++){await due();await maintain();}
  equal((await detail(four.reference)).notification,'failed');
  const count=settings.messages.length;settings.mode='ok';await due();await maintain();equal(settings.messages.length,count);
  assert(!/Toronto|XR3|示例项目|sample@example/.test(JSON.stringify(settings.messages)));
});

await test('A WeCom group can be used in place of personal WeChat',async t=>{
  const {api,settings,detail}=await opened(t,null);
  for(const address of ['','https://evil.example/cgi-bin/webhook/send?key='+crypto.randomUUID(),groupKey+'&x=1',groupKey.replace('https','http')]){equal((await api('pair',{kind:'group',address})).error,'group_address');}
  equal((await api('pair',{kind:'group',address:groupKey})).code,200);
  equal(settings.messages[0].what,'微信绑定验证码');
  equal((await api('confirm',{code:settings.messages[0].code})).code,200);equal((await api('status')).way,'group');
  const one=await api('inquiries',enquiry());
  equal((await detail(one.reference)).notification,'confirmed');match(settings.messages.at(-1).url,/#ref=LS-/);equal(settings.messages.at(-1).code,one.reference);
  settings.mode='removed';
  const two=await api('inquiries',enquiry({project:'二期'}));
  equal((await detail(two.reference)).signal,'group_gone');
});

await test('Binding later sends only what is fresh and unhandled, from whichever device the code is typed on',async t=>{
  const {api,as,settings,db,maintain,detail}=await opened(t,null),sent=[];
  for(const project of ['旧的','已处理','新的']){sent.push((await api('inquiries',enquiry({project}))).reference);}
  await db.prepare('UPDATE rfq SET received=received-90000 WHERE reference=?').bind(sent[0]).run();
  equal((await api('update',{reference:sent[1],state:'closed'})).code,200);
  equal((await api('pair',channel)).code,200);
  equal((await as('phone',()=>api('login',{code:ownerCode}))).code,200);
  equal((await as('phone',()=>api('confirm',{code:settings.messages.at(-1).code}))).code,200);
  await maintain();
  deepEqual(settings.messages.filter(m=>m.what.startsWith('新询价')).map(m=>m.code),[sent[2]]);
  equal((await api('status')).attention,0);equal((await detail(sent[0])).sent_at,null);
});

await test('Without WeChat the email is the notice, and nothing is reported as waiting',async t=>{
  const {api,settings}=await opened(t,null);
  equal((await api('inquiries',enquiry())).code,201);
  equal(settings.messages.length,0);equal(settings.mails.length,1);
  equal((await api('status')).attention,0);deepEqual((await api('list',{state:'attention'})).orders,[]);
});
