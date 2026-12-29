import test from 'node:test';
import assert from 'node:assert/strict';
import {setup, ticket, ownerCode, example, channel} from './harness.mjs';

const route='inquiries/quick';
const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
function enquiry(){
  return {name:'测试客户',email:'contact@example.org',phone:'+86 100 2222 3333',notes:'请报价。第一行\n订单要求',
    website:'',consent:true,policy:'quick-1',language:'zh',requestId:crypto.randomUUID(),token:'local-challenge',
    attachment:{type:'image/png',data:png}};
}

await test('Quick enquiry and optional file are private, time-limited and independent of the catalogue',async t=>{
  const {api,db,mf,maintain,settings}=await setup();
  t.after(()=>mf.dispose());
  assert.equal((await api('activate',{ticket,code:ownerCode})).code,200);
  assert.equal((await api('pair',channel)).code,200);
  const proof=settings.messages.at(-1).code;
  assert.equal((await api('confirm',{code:proof})).code,200);
  const body=enquiry();
  const saved=await api(route,body);
  assert.equal(saved.code,201);
  assert.match(saved.reference,/^LS-\d{6}-[0-9A-F]{10}$/);
  assert.equal((await api(route,body)).reference,saved.reference);
  assert.equal((await api(route,{...body,requestId:crypto.randomUUID()})).reference,saved.reference);
  assert.equal((await api(route,{...body,notes:'Different enquiry'})).code,409);
  assert.equal((await api('detail',{reference:saved.reference},false)).code,401);
  const row=await db.prepare('SELECT * FROM rfq').first();
  assert.equal(row.items,1);
  assert.equal(row.consent_version,'quick-1');
  assert.equal(settings.messages.at(-1).code,saved.reference);
  assert.equal(settings.messages.at(-1).what,'新的快捷询价');
  const list=(await api('list')).orders;
  assert.equal(list[0].quick,1);
  for(const field of [body.email,body.phone,body.name,png]){
    assert(!JSON.stringify([row,settings.messages,saved,list]).includes(field));
  }
  const {order}=await api('detail',{reference:saved.reference});
  assert.equal(order.details.contact,body.email);
  assert.equal(order.details.phone,body.phone);
  assert.equal(order.details.notes,body.notes);
  assert.equal(order.details.attachment.data,png);
  assert.equal(order.details.attachment.size,Buffer.from(png,'base64').length);
  assert.deepEqual(order.details.rows,[]);
  const noFile=await api(route,{...enquiry(),attachment:undefined,phone:'',language:'en'});
  assert.equal(noFile.code,201);
  assert.equal((await api('inquiries',example())).code,201);
  await db.prepare('UPDATE rfq SET received=1 WHERE reference=?').bind(saved.reference).run();
  await maintain();
  assert.equal((await api('detail',{reference:saved.reference})).code,404);
});

await test('Quick enquiry validates consent, address, message, file format, size and challenge',async t=>{
  const {api,db,mf}=await setup();
  t.after(()=>mf.dispose());
  for(const [bad,status] of [
    [{consent:false},400],[{policy:'rfq-1'},400],[{phone:'invalid'},400],[{email:'no'},400],
    [{name:' '},400],[{notes:'\n'},400],[{website:'filled'},400],[{token:'failed'},403],
    [{rows:example().rows},400],[{attachment:{type:'image/svg+xml',data:png}},400],
    [{attachment:{type:'image/jpeg',data:png}},400],[{attachment:{type:'image/png',data:'bad'}},400],
    [{attachment:{type:'application/pdf',data:'x'.repeat(1_340_000)}},400]
  ]){
    const result=await api(route,{...enquiry(),...bad});
    assert.equal(result.code,status,JSON.stringify([Object.keys(bad),result]));
  }
  assert.equal((await api('inquiries',enquiry())).code,400);
  assert.equal((await api(route,example())).code,400);
  assert.equal((await db.prepare('SELECT COUNT(*) AS total FROM rfq').first()).total,0);
});

await test('Maximum-sized document fits the encrypted D1 row and survives retrieval',async t=>{
  const {api,mf,db}=await setup();
  t.after(()=>mf.dispose());
  await api('activate',{ticket,code:ownerCode});
  const file=Buffer.alloc(1_000_000,32);
  file.write('%PDF-1.7\n');
  file.write('%%EOF',file.length-5);
  const attachment={type:'application/pdf',data:file.toString('base64')};
  const r=await api(route,{...enquiry(),attachment});
  assert.equal(r.code,201);
  const row=await db.prepare('SELECT length(details) AS bytes FROM rfq').first();
  assert(row.bytes<2_000_000);
  const saved=(await api('detail',{reference:r.reference})).order.details.attachment;
  assert.equal(saved.data===attachment.data,true);
  const oversized={...attachment,data:Buffer.concat([file,Buffer.from(' ')]).toString('base64')};
  assert.equal((await api(route,{...enquiry(),attachment:oversized})).code,400);
});
