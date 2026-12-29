import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {setup,ticket,ownerCode} from './harness.mjs';
import {today} from '../src/common.mjs';
import {punch} from '../src/attendance.mjs';

const {equal,deepEqual}=assert;
const id=()=>crypto.randomUUID();
const point={latitude:0,longitude:0,accuracy:8};
const site=(name='模拟门店')=>({name,latitude:0,longitude:0});
const start=(siteId,location=point)=>({kind:'in',requestId:id(),siteId,location});
const finish=(siteId,shiftId,location=point)=>({...start(siteId,location),kind:'out',shiftId});
const code=()=>randomBytes(20).toString('hex');

async function open(t){
  const box=await setup();
  t.after(()=>box.mf.dispose());
  equal((await box.api('activate',{ticket,code:ownerCode})).code,200);
  return box;
}

async function add(box,name,attendanceOnly=false){
  const offer=await box.api('invite',{name,attendanceOnly});
  equal(offer.code,200);
  const run=(action,body)=>box.as(name,()=>box.api(action,body));
  const login=code();
  equal((await run('activate',{ticket:offer.ticket,code:login})).code,200);
  return {run,id:offer.id,login};
}

await test('Attendance sites start empty, require an owner and protect edits with versions',async t=>{
  const box=await open(t),{api}=box,{run}=await add(box,'示例同事');
  deepEqual((await api('attendance-status')).sites,[]);
  equal((await run('attendance-punch',start(1))).error,'site_missing');
  equal((await run('attendance-site-save',site())).error,'owner_only');
  for(const invalid of [{radius:49},{radius:2001},{radius:200.1},{latitude:91},{longitude:-181},{name:'  '},{latitude:null}]){
    equal((await api('attendance-site-save',{...site(),...invalid})).error,'site_invalid');
  }
  const created=await api('attendance-site-save',site());
  equal(created.code,201);
  const main=created.site;
  deepEqual(main,{...site(),id:main.id,version:1,active:true,radius:200});
  equal((await api('attendance-site-save',site())).error,'site_duplicate');
  const state=await run('attendance-status');
  equal(state.canManage,false);
  deepEqual(state.sites,[{id:main.id,name:main.name,radius:200}]);
  const changed=await api('attendance-site-save',{...main,name:'新门店',radius:50});
  equal(changed.site.version,2);
  equal((await api('attendance-site-save',{...main,name:'旧编辑'})).error,'stale');
  const paused=await api('attendance-site-save',{id:main.id,version:2,active:false});
  deepEqual(paused.site,{...changed.site,active:false,version:3});
  deepEqual((await run('attendance-status')).sites,[]);
  equal((await run('attendance-punch',start(main.id))).error,'site_missing');
  equal((await api('attendance-site-save',{id:main.id,version:3,active:true})).site.active,true);
});

await test('Attendance punch validates both positions and saves meter readings without device coordinates',async t=>{
  const box=await open(t),{api,db}=box,{run}=await add(box,'测试员工');
  const a=(await api('attendance-site-save',{...site(),radius:50})).site;
  for(const invalid of [null,{...point,latitude:-91},{...point,longitude:181},{...point,accuracy:0},{latitude:0,longitude:0}]){
    equal((await run('attendance-punch',start(a.id,invalid))).error,'location_invalid');
  }
  equal((await run('attendance-punch',start(a.id,{...point,accuracy:50.1}))).error,'location_inaccurate');
  // The decision is made before rounding. 0.000451 degrees is just over 50 m.
  const far={...point,latitude:0.000451};
  equal((await run('attendance-punch',start(a.id,far))).error,'out_of_range');
  equal((await run('attendance-punch',{...start(a.id),member:1})).code,400);
  equal((await run('attendance-punch',{...start(a.id),clockIn:1})).code,400);
  equal((await run('attendance')).rows.length,0);
  const device={latitude:0.00015314,longitude:0.00028923,accuracy:3.4};
  const began=await run('attendance-punch',start(a.id,device));
  equal(began.code,201);
  deepEqual(began.open.inSite,{id:a.id,name:a.name,distance:36,accuracy:4});
  equal(began.row.day,today(began.row.clockIn));
  equal(began.row.outSite,null);
  equal(began.row.clockOut,null);
  equal((await run('attendance-punch',finish(a.id,began.row.id,far))).error,'out_of_range');
  equal((await run('attendance-status')).open.id,began.row.id);
  await api('attendance-site-save',{...a,active:false,name:'曾用名'});
  equal((await run('attendance-punch',finish(a.id,began.row.id))).error,'site_missing');
  const b=(await api('attendance-site-save',{...site('模拟工地'),latitude:1,longitude:1,radius:2000})).site;
  equal((await run('attendance-punch',finish(b.id,began.row.id,{latitude:1,longitude:1,accuracy:101}))).error,'location_inaccurate');
  const ended=await run('attendance-punch',finish(b.id,began.row.id,{latitude:1,longitude:1,accuracy:100}));
  equal(ended.open,null);
  deepEqual(ended.row.inSite,began.row.inSite);
  deepEqual(ended.row.outSite,{id:b.id,name:b.name,distance:0,accuracy:100});
  assert(ended.row.clockOut>=began.row.clockIn);
  const raw=JSON.stringify((await db.prepare('SELECT * FROM attendance_shift').all()).results);
  for(const field of ['latitude','longitude',String(device.latitude),String(device.longitude)]){assert(!raw.includes(field));}
  const response=JSON.stringify(await run('attendance'));
  for(const field of ['latitude','longitude','in_key','out_key']){assert(!response.includes(field));}
});

await test('A site disabled between GPS validation and saving cannot accept the old reading',async t=>{
  const {api,db}=await open(t);
  const a=(await api('attendance-site-save',site())).site;
  let reading=true;
  const env={DB:{
    prepare:query=>db.prepare(query),
    async batch(statements){
      const result=await db.batch(statements);
      if(reading){
        reading=false;
        equal((await api('attendance-site-save',{id:a.id,version:a.version,active:false})).code,200);
      }
      return result;
    }
  }};
  await assert.rejects(punch(env,{role:'owner',id:1},start(a.id)),{message:'site_missing',status:409});
  equal((await api('attendance')).summary.count,0);
});

await test('Attendance-only accounts do not consume a business seat when all 20 are in use',async t=>{
  const box=await open(t),{api,db}=box;
  await db.batch(Array.from({length:19},(_,i)=>db.prepare("INSERT INTO member(name,role,created) VALUES(?,'staff',unixepoch())").bind('业务'+i)));
  equal((await api('invite',{name:'新同事'})).error,'too_many_members');
  const employee=await add(box,'考勤员工',true);
  equal((await employee.run('status')).me.attendanceOnly,true);
  equal((await db.prepare('SELECT COUNT(*) AS n FROM member WHERE active=1').first()).n,20);
  equal((await api('invite',{name:'新同事'})).error,'too_many_members');
});

await test('Concurrent attendance clicks, missed replies, multiple shifts and delayed clock-outs',async t=>{
  const {api}=await open(t);
  const a=(await api('attendance-site-save',site())).site,b=(await api('attendance-site-save',site('工地二'))).site;
  const punch=body=>api('attendance-punch',body);
  const original=start(a.id);
  const double=await Promise.all([punch(original),punch(original)]);
  deepEqual(double.map(r=>r.code).sort(),[200,201]);
  equal(double[0].row.id,double[1].row.id);
  const first=double[0].row.id;
  equal((await punch(start(a.id))).error,'already_in');
  equal((await punch({...original,siteId:b.id})).error,'punch_conflict');
  equal((await punch({...finish(a.id,first),requestId:original.requestId})).error,'punch_conflict');
  const close=finish(a.id,first);
  const duplicate=await Promise.all([punch(close),punch(close)]);
  deepEqual(duplicate.map(r=>r.repeated).sort(),[false,true]);
  equal((await punch(finish(a.id,first))).error,'not_clocked_in');
  const race=await Promise.all([punch(start(a.id)),punch(start(b.id))]);
  deepEqual(race.map(r=>r.code).sort(),[201,409]);
  const next=race.find(r=>r.code===201).row.id;
  equal((await punch(finish(a.id,first))).error,'shift_changed');
  const stale=await punch({...close,location:{...point,latitude:1}});
  equal(stale.repeated,true);
  equal(stale.row.id,first);
  equal(stale.open.id,next);
  equal((await punch({...close,shiftId:next})).error,'punch_conflict');
  const retry=await punch(original);
  equal(retry.row.id,first);
  equal(retry.open.id,next);
  const out=await Promise.all([punch(finish(a.id,next)),punch(finish(b.id,next))]);
  deepEqual(out.map(r=>r.code).sort(),[200,409]);
  deepEqual((await api('attendance')).rows.map(r=>r.id),[next,first]);
});

await test('Attendance-only colleagues stay separate across activation, renaming, renewal and disable/restore',async t=>{
  const box=await open(t),{api,db}=box;
  const colleague=await add(box,'业务同事'),employee=await add(box,'打卡员工',true);
  const main=(await api('attendance-site-save',site())).site;
  const status=await employee.run('status');
  deepEqual(status,{code:200,ok:true,me:{id:employee.id,name:'打卡员工',role:'staff',attendanceOnly:true}});
  deepEqual((await employee.run('members')).members.map(m=>m.id),[employee.id]);
  equal((await employee.run('members')).members[0].attendanceOnly,true);
  const current=async()=>(await api('members')).members.find(m=>m.id===employee.id);
  deepEqual([(await current()).attendanceOnly,(await current()).active],[true,1]);
  deepEqual((await colleague.run('members')).members.map(m=>m.id),[1,colleague.id]);
  equal((await employee.run('passkeys')).code,200);
  for(const action of ['overview','deals','deal-new','quote','payment-add','list','customers','report','settings','audit','export','invite','attendance-site-save']){
    equal((await employee.run(action)).error,'attendance_only',action);
  }
  equal((await colleague.run('overview')).code,200);
  const details={title:'业务单',rows:[]};
  const job={requestId:id(),newCustomer:{name:'示例',contacts:[]},source:'phone',assignee:employee.id,details};
  equal((await api('deal-new',job)).error,'member');
  const shift=await employee.run('attendance-punch',start(main.id));
  equal(shift.row.member,employee.id);
  const member={id:employee.id,name:'打卡员工二'};
  equal((await api('member-save',member)).code,200);
  equal((await current()).attendanceOnly,true);
  const renewed=await api('invite',{id:employee.id});
  equal(renewed.attendanceOnly,true);
  equal((await employee.run('status')).code,401);
  const login=code();
  equal((await employee.run('activate',{ticket:renewed.ticket,code:login})).code,200);
  equal((await employee.run('logout')).code,200);
  equal((await employee.run('login',{code:login})).code,200);
  equal((await employee.run('status')).me.attendanceOnly,true);
  equal((await employee.run('attendance-punch',finish(main.id,shift.row.id))).row.name,member.name);
  equal((await api('member-save',{...member,active:false})).code,200);
  equal((await current()).active,0);
  equal((await employee.run('status')).code,401);
  equal((await api('member-save',{...member,active:true})).code,200);
  equal((await current()).active,1);
  equal((await current()).attendanceOnly,true);
  equal((await api('invite',{id:employee.id})).attendanceOnly,true);
  // A pre-attendance Worker always reads a disabled account. Even the legacy
  // account restore operation cannot turn it into a business account.
  equal((await db.prepare('SELECT active FROM member WHERE id=?').bind(employee.id).first()).active,0);
  await assert.rejects(db.prepare('UPDATE member SET active=1 WHERE id=?').bind(employee.id).run(),/foreign key/i);
  deepEqual((await db.prepare('SELECT id FROM member WHERE active=1 ORDER BY id').all()).results,[{id:1},{id:colleague.id}]);
});

await test('Overnight and cross-month shifts stay visible and belong to their start day',async t=>{
  const box=await open(t),{api,db}=box,employee=await add(box,'外勤',true);
  const a=(await api('attendance-site-save',site())).site;
  const startTime=Date.parse('2024-02-29T23:58:00+08:00')/1000;
  const began=await employee.run('attendance-punch',start(a.id));
  await db.prepare('UPDATE attendance_shift SET work_day=?,clock_in=? WHERE id=?').bind(today(startTime),startTime,began.row.id).run();
  const personal=await employee.run('attendance');
  deepEqual([personal.from,personal.to],[today().slice(0,8)+'01',today()]);
  equal(personal.open.id,began.row.id);
  deepEqual(personal.rows,[]);
  deepEqual(personal.summary,{count:0,completed:0,seconds:0,people:0});
  const filtered=await api('attendance',{member:employee.id});
  equal(filtered.open,null);
  equal(filtered.openShifts[0].id,began.row.id);
  equal((await api('attendance-punch',finish(a.id,began.row.id))).error,'not_clocked_in');
  const ending=await employee.run('attendance-punch',finish(a.id,began.row.id));
  equal(ending.open,null);
  const range={from:'2024-02-29',to:'2024-02-29'};
  const dayOne=await api('attendance',range);
  equal(dayOne.rows[0].day,range.from);
  deepEqual(dayOne.summary,{count:1,completed:1,people:1,seconds:ending.row.clockOut-startTime});
  equal((await api('attendance')).rows.length,0);
  equal((await api('attendance',{from:'2024-01-02'})).error,'date');
  equal((await api('attendance',{from:'2024-01-02',to:'2024-01-01'})).error,'date');
  equal((await api('attendance',{from:'2024-02-30',to:'2024-03-01'})).error,'date');
});

await test('Attendance totals cover all pages, owner filters and employee history remain distinct',async t=>{
  const box=await open(t),{api,db}=box,employee=await add(box,'外勤一',true),colleague=await add(box,'业务二');
  const a=(await api('attendance-site-save',site())).site;
  const first=Date.parse('2024-01-01T08:00:00+08:00')/1000;
  const shifts=Array.from({length:64},(_,i)=>{
    const stamp=first+i*3600;
    return db.prepare('INSERT INTO attendance_shift(member,work_day,clock_in,in_key,in_site,in_name,in_distance,in_accuracy,'+
      'clock_out,out_key,out_site,out_name,out_distance,out_accuracy) VALUES(?,?,?,?,?,?,1,5,?,?,?,?,2,6)')
      .bind(i%2?employee.id:colleague.id,today(stamp),stamp,id(),a.id,a.name,stamp+900,id(),a.id,a.name);
  });
  await db.batch(shifts);
  const range={from:'2024-01-01',to:'2024-01-04'};
  const list=async(run,options,summary)=>{
    const rows=[];
    let before=null;
    do{
      const page=await run('attendance',{...range,...options,before});
      equal(page.code,200);
      deepEqual(page.summary,summary);
      assert(page.rows.length<=30);
      if(page.next!==null){equal(page.next,page.rows.at(-1).id);}
      rows.push(...page.rows);
      before=page.next;
      assert(rows.length<=summary.count);
    }while(before!==null);
    equal(rows.length,summary.count);
    equal(new Set(rows.map(r=>r.id)).size,summary.count);
    return rows;
  };
  const combined=await list(api,{},{count:64,completed:64,people:2,seconds:64*900});
  const single={count:32,completed:32,people:1,seconds:32*900};
  const ownerFilter=await list(api,{member:employee.id},single);
  deepEqual(ownerFilter,combined.filter(r=>r.member===employee.id));
  deepEqual(await list(employee.run,{},single),ownerFilter);
  deepEqual(await list(colleague.run,{},single),combined.filter(r=>r.member===colleague.id));
  equal((await employee.run('attendance',{...range,member:colleague.id})).error,'owner_only');
  equal((await colleague.run('attendance',{...range,member:employee.id})).error,'owner_only');
  const oneDay=await api('attendance',{from:'2024-01-01',to:'2024-01-01'});
  deepEqual(oneDay.summary,{count:16,completed:16,people:2,seconds:16*900});
});
