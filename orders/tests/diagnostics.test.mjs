import test from 'node:test';
import {equal,match,doesNotMatch} from 'node:assert/strict';
import {setup,ticket,ownerCode,applicationKey} from './harness.mjs';

const request="INSERT OR IGNORE INTO notification_check(binding,requested) SELECT confirmed,unixepoch() FROM wechat WHERE id=1 AND confirmed IS NOT NULL AND active_key IS NOT NULL";
async function prepared(t){
  const instance=await setup();
  const {mf,api,db,settings}=instance;
  t.after(()=>mf.dispose());
  await db.prepare(request).run();
  equal((await db.prepare('SELECT count(*) n FROM notification_check').first()).n,0);
  await api('activate',{ticket,code:ownerCode});
  equal((await api('test',{confirm:true},false)).code,401);
  equal((await api('test',{confirm:true})).code,409);
  await api('pair',{key:applicationKey});
  const code=settings.messages.at(-1).title.match(/\d{6}/)[0];
  await api('confirm',{code});
  await db.prepare(request).run();
  return {...instance,status:async()=>(await db.prepare('SELECT state FROM notification_check').first()).state};
}
await test('Only the signed-in owner can explicitly request one test and read its receipt status',async t=>{
  const {api,db,settings,maintain,status}=await prepared(t);
  await db.prepare('DELETE FROM notification_check').run();
  equal((await api('test')).code,400);
  equal((await api('test',{confirm:true},false)).code,401);
  equal(settings.messages.length,1);
  const pair=await Promise.all([api('test',{confirm:true}),api('test',{confirm:true})]);
  equal(pair.filter(r=>r.code===200).length,1);
  equal(pair.filter(r=>r.code===409).length,1);
  equal(await status(),'queued');
  equal((await api('status')).testState,'queued');
  await maintain();
  const result=await api('status');
  equal(result.testState,'confirmed');
  equal(result.total,0);equal(settings.messages.length,2);
  doesNotMatch(JSON.stringify(result),/SCT|readkey|offline|example/);
  await db.prepare('UPDATE notification_check SET requested=1').run();
  await maintain();
  equal((await api('status')).testState,null);
  equal(settings.messages.length,2);
});
await test('The single diagnostic is separate from RFQs and runs only once across repeated requests',async t=>{
  const {db,api,settings,maintain,status}=await prepared(t);
  await Promise.all([maintain(),maintain()]);
  await db.prepare(request).run();
  await maintain();await maintain();
  equal(await status(),'confirmed');
  equal(settings.messages.length,2);
  match(settings.messages[1].title,/系统测试/);
  doesNotMatch(JSON.stringify(settings.messages[1]),/SCT|LS-\d|客户|授权码/);
  equal((await api('status')).total,0);
  equal((await db.prepare('SELECT count(*) n FROM rfq').first()).n,0);
});
await test('Never deliver a diagnostic after the intended binding has been removed',async t=>{
  const {api,settings,maintain,status}=await prepared(t);
  await api('unbind');await maintain();
  equal(await status(),'cancelled');
  equal(settings.messages.length,1);
});
await test('Never retry a diagnostic after ambiguous provider response or outage',async t=>{
  const {settings,maintain,status}=await prepared(t);
  settings.mode='offline';await maintain();await maintain();
  equal(await status(),'failed');equal(settings.messages.length,2);
});
