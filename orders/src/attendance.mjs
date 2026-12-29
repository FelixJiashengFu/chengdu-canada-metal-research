// A shift starts and ends on the server. A point supplied by the phone lives
// only inside this request; the database receives just rounded meter readings.
import {BEIJING,day,fail,json,now,repeated,requestKey,sql,today,whole} from './common.mjs';
import {ownerOnly} from './identity.mjs';

const pageSize=30;
const owns=who=>who.role==='owner';
const pointValid=(latitude,longitude)=>Number.isFinite(latitude)&&Math.abs(latitude)<=90&&
  Number.isFinite(longitude)&&Math.abs(longitude)<=180;
const siteColumns='id,name,radius,latitude,longitude,active,version';
const siteQuery=(env,id)=>sql(env.DB,'SELECT '+siteColumns+' FROM attendance_site WHERE id=?',id);
const sitesQuery=(env,who)=>sql(env.DB,owns(who)?
  'SELECT '+siteColumns+' FROM attendance_site ORDER BY active DESC,name,id':
  'SELECT id,name,radius FROM attendance_site WHERE active=1 ORDER BY name,id');
const publicSite=site=>site.active===undefined?site:{...site,active:Boolean(site.active)};

export async function saveSite(env,who,body){
  ownerOnly(who);
  const creating=body.id===undefined;
  const previous=creating?{active:1,radius:200}:await siteQuery(env,whole(body.id,'site_invalid')).first();
  if(!previous){fail(404,'site_missing');}
  if(!creating&&previous.version!==body.version){fail(409,'stale');}
  const {latitude,longitude,radius,name}={...previous,...body};
  const active=body.active===undefined?Boolean(previous.active):body.active;
  if(typeof name!=='string'||!name.trim()||name.trim().length>60||/[\t\r\n]/.test(name)||
    !pointValid(latitude,longitude)||!Number.isInteger(radius)||radius<50||radius>2000||typeof active!=='boolean'){
    fail(400,'site_invalid');
  }
  const args=[name.trim(),latitude,longitude,radius,Number(active)];
  const change=creating?
    sql(env.DB,'INSERT INTO attendance_site(name,latitude,longitude,radius,active,created,updated) VALUES(?,?,?,?,?,unixepoch(),unixepoch()) RETURNING '+siteColumns,...args):
    sql(env.DB,'UPDATE attendance_site SET name=?,latitude=?,longitude=?,radius=?,active=?,updated=unixepoch(),version=version+1 WHERE id=? AND version=? RETURNING '+siteColumns,...args,previous.id,body.version);
  let result;
  try{result=await env.DB.batch([change,sitesQuery(env,who)]);}
  catch(error){if(repeated(error)){fail(409,'site_duplicate');}throw error;}
  const site=result[0].results[0];
  if(!site){fail(409,'stale');}
  return json({ok:true,site:publicSite(site),sites:result[1].results.map(publicSite)},creating?201:200);
}

// List responses deliberately omit request IDs, site coordinates and member metadata.
const shiftColumns='s.id,s.member,m.name,s.work_day,s.clock_in,s.clock_out,'+
  's.in_site,s.in_name,s.in_distance,s.in_accuracy,s.out_site,s.out_name,s.out_distance,s.out_accuracy';
const shifts=' FROM attendance_shift s JOIN member m ON m.id=s.member WHERE ';
const openQuery=(env,member)=>sql(env.DB,'SELECT '+shiftColumns+shifts+'s.clock_out IS NULL'+
  (member===null?'':' AND s.member=?')+' ORDER BY s.id DESC',...(member===null?[]:[member]));
function shift(row){
  if(!row){return null;}
  return {
    id:row.id,member:row.member,name:row.name,day:row.work_day,clockIn:row.clock_in,clockOut:row.clock_out,
    inSite:{id:row.in_site,name:row.in_name,distance:row.in_distance,accuracy:row.in_accuracy},
    outSite:row.clock_out===null?null:{id:row.out_site,name:row.out_name,distance:row.out_distance,accuracy:row.out_accuracy}
  };
}
function status(who,open,sites){
  const stamp=now();
  return {now:stamp,today:today(stamp),canManage:owns(who),open:shift(open.results[0]),sites:sites.results.map(publicSite)};
}
const statusQueries=(env,who)=>[openQuery(env,who.id),sitesQuery(env,who)];
export async function attendanceStatus(env,who){
  const [open,sites]=await env.DB.batch(statusQueries(env,who));
  return json(status(who,open,sites));
}

export async function attendance(env,who,body){
  const all=owns(who),member=body.member===undefined?(all?null:who.id):whole(body.member);
  if(!all&&member!==who.id){fail(403,'owner_only');}
  const current=today(),defaults=body.from===undefined&&body.to===undefined;
  if((body.from===undefined)!==(body.to===undefined)){fail(400,'date');}
  const from=defaults?current.slice(0,8)+'01':day(body.from,true),to=defaults?current:day(body.to,true);
  if(from>to){fail(400,'date');}
  let where='s.work_day BETWEEN ? AND ?';
  const args=[from,to];
  if(member!==null){where+=' AND s.member=?';args.push(member);}
  const totals=sql(env.DB,'SELECT COUNT(*) AS count,COUNT(s.clock_out) AS completed,'+
    'COALESCE(SUM(s.clock_out-s.clock_in),0) AS seconds,COUNT(DISTINCT s.member) AS people'+
    ' FROM attendance_shift s WHERE '+where,...args);
  if(body.before!==undefined&&body.before!==null){where+=' AND s.id<?';args.push(whole(body.before));}
  const history=sql(env.DB,'SELECT '+shiftColumns+shifts+where+' ORDER BY s.id DESC LIMIT '+(pageSize+1),...args);
  // Overnight shifts stay available to the person clocking out and to their
  // manager even when their start falls outside the selected history interval.
  const [open,sites,records,summary,team]=await env.DB.batch([...statusQueries(env,who),history,totals,...(all?[openQuery(env,member)]:[])]);
  const rows=records.results.slice(0,pageSize).map(shift);
  return json({...status(who,open,sites),from,to,rows,summary:summary.results[0],next:records.results.length>pageSize?rows.at(-1).id:null,
    ...(all?{openShifts:team.results.map(shift)}:null)});
}

function measure(site,location){
  const {latitude,longitude,accuracy}=location||{};
  if(!pointValid(latitude,longitude)||!Number.isFinite(accuracy)||accuracy<=0){fail(400,'location_invalid');}
  if(accuracy>Math.min(100,site.radius)){fail(400,'location_inaccurate');}
  const radians=Math.PI/180;
  const a=Math.sin((latitude-site.latitude)*radians/2)**2+
    Math.cos(latitude*radians)*Math.cos(site.latitude*radians)*Math.sin((longitude-site.longitude)*radians/2)**2;
  const distance=2*6_371_008.8*Math.asin(Math.sqrt(Math.min(1,a)));
  if(distance>site.radius){fail(400,'out_of_range');}
  return {distance:Math.round(distance),accuracy:Math.ceil(accuracy)};
}
const priorQuery=(env,key)=>sql(env.DB,'SELECT '+shiftColumns+',s.in_key=? AS entering'+shifts+'s.in_key=? OR s.out_key=?',key,key,key);
const unused='NOT EXISTS(SELECT 1 FROM attendance_shift WHERE in_key=? OR out_key=?)';

export async function punch(env,who,body){
  const {kind,location}=body,entering=kind==='in',key=requestKey(body.requestId);
  const siteId=whole(body.siteId,'site_missing'),shiftId=entering?null:whole(body.shiftId,'shift_changed');
  if(!['in','out'].includes(kind)||Object.keys(body).some(k=>!['kind','requestId','shiftId','siteId','location'].includes(k))||
    (entering&&body.shiftId!==undefined&&body.shiftId!==null)){fail(400,'invalid_fields');}
  // Replays acknowledge exactly one prior punch. GPS jitter and subsequent
  // site edits must not turn an already committed action into a second shift.
  const receipt=(saved,open,sites,duplicate)=>{
    if(saved.member!==who.id||Boolean(saved.entering)!==entering||
      (entering?saved.in_site!==siteId:saved.out_site!==siteId||saved.id!==shiftId)){fail(409,'punch_conflict');}
    return json({ok:true,...status(who,open,sites),row:shift(saved),repeated:duplicate},duplicate||!entering?200:201);
  };
  const [prior,selection]=await env.DB.batch([priorQuery(env,key),siteQuery(env,siteId)]);
  if(prior.results.length){
    const [open,sites]=await env.DB.batch(statusQueries(env,who));
    return receipt(prior.results[0],open,sites,true);
  }
  const site=selection.results[0];
  if(!site?.active){fail(409,'site_missing');}
  const {distance,accuracy}=measure(site,location);
  // The site version and shift state are checked again in the write. A delayed
  // clock-out can only finish the exact shift shown when the button was tapped.
  const validSite='id=? AND version=? AND active=1';
  const write=entering?
    sql(env.DB,'INSERT INTO attendance_shift(member,work_day,clock_in,in_key,in_site,in_name,in_distance,in_accuracy) '+
      "SELECT ?,date(unixepoch()+?,'unixepoch'),unixepoch(),?,id,name,?,? FROM attendance_site WHERE "+validSite+
      ' AND NOT EXISTS(SELECT 1 FROM attendance_shift WHERE member=? AND clock_out IS NULL) AND '+unused+' RETURNING id',
      who.id,BEIJING,key,distance,accuracy,siteId,site.version,who.id,key,key):
    sql(env.DB,'UPDATE attendance_shift SET clock_out=unixepoch(),out_key=?,out_site=?,out_name=?,out_distance=?,out_accuracy=? '+
      'WHERE member=? AND id=? AND clock_out IS NULL AND clock_in<=unixepoch() AND EXISTS(SELECT 1 FROM attendance_site WHERE '+validSite+
      ') AND '+unused+' RETURNING id',key,siteId,site.name,distance,accuracy,who.id,shiftId,siteId,site.version,key,key);
  const [changed,recorded,open,sites]=await env.DB.batch([write,priorQuery(env,key),...statusQueries(env,who)]);
  if(recorded.results.length){return receipt(recorded.results[0],open,sites,!changed.results.length);}
  const current=open.results[0];
  if(entering&&current){fail(409,'already_in');}
  if(!entering&&!current){fail(409,'not_clocked_in');}
  if(!entering&&current.id!==shiftId){fail(409,'shift_changed');}
  fail(409,'site_missing');
}
