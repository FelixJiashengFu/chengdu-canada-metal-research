import {fail,json,now,openSealed,quota,readJSON,sql} from './common.mjs';
import {authorized,login,logout,rotate} from './identity.mjs';
import {beginPair,confirmPair,deliver,requestCheck} from './notify.mjs';

const fields="seq,reference,received,items,state,notification,signal,attempts,next_try,sent_at,consent_version='quick-1' AS quick";
async function status(env){
  const config=await sql(env.DB,
    "SELECT confirmed,expiry,failures,(SELECT expires FROM limits WHERE label='provider_pause') AS pause, (SELECT state FROM notification_check WHERE binding=wechat.confirmed) AS testState FROM wechat WHERE id=1").first();
  const counts=await sql(env.DB,
    "SELECT COUNT(*) AS total, COALESCE(SUM(state='new'),0) AS fresh,COALESCE(SUM(notification IN ('waiting','deferred','failed','uncertain')),0) AS attention FROM rfq WHERE test=0").first();
  return json({ok:true,confirmed:config.confirmed,pending:config.expiry>now()&&config.failures<5?config.expiry:null,
    pause:config.pause>now()?config.pause:null,testState:config.testState,...counts});
}
async function list(env,body){
  const clauses=['test=0'],args=[];
  if(['new','following','quoted','closed'].includes(body.state)){
    clauses.push('state=?');args.push(body.state);
  }else if(body.state==='attention'){clauses.push("notification IN ('waiting','deferred','failed','uncertain')");}
  if(Number.isSafeInteger(body.before)&&body.before>0){clauses.push('seq<?');args.push(body.before);}
  if(body.ref){
    const ref=String(body.ref).trim().toUpperCase();
    if(!/^[A-Z0-9-]{2,26}$/.test(ref)){fail(400,'reference');}
    clauses.push('reference LIKE ?');args.push('%'+ref+'%');
  }
  const rows=await sql(env.DB,'SELECT '+fields+' FROM rfq WHERE '+clauses.join(' AND ')+' ORDER BY seq DESC LIMIT 21',...args).all();
  return json({orders:rows.results.slice(0,20),more:rows.results.length>20});
}
export async function manage(req,env,ctx,action){
  const data=await readJSON(req);
  if(action==='activate'||action==='login'){return login(req,env,action,data);}
  const session=await authorized(req,env);
  const origin=new URL(req.url).origin;
  switch(action){
    case 'logout':return logout(env,session);
    case 'rotate':return rotate(env,session,data);
    case 'status':return status(env);
    case 'list':return list(env,data);
    case 'pair':return beginPair(env,data,session);
    case 'test':{
      if(data.confirm!==true){fail(400,'confirmation_required');}
      return requestCheck(env);
    }
    case 'confirm':{
      const confirmed=await confirmPair(env,data,session);
      await sql(env.DB,"DELETE FROM limits WHERE label='provider_pause'").run();
      ctx.waitUntil(deliver(env,origin).catch(()=>console.warn('rfq_waiting')));
      return json({ok:true,confirmed});
    }
    case 'unbind':
      await sql(env.DB,'UPDATE wechat SET active_key=NULL,confirmed=NULL,pending_key=NULL,proof=NULL,expiry=0 WHERE id=1').run();
      return json({ok:true});
  }
  const ref=String(data.reference||'');
  if(!/^LS-\d{6}-[0-9A-F]{10}$/.test(ref)){fail(400,'reference');}
  if(action==='detail'){
    const row=await sql(env.DB,'SELECT '+fields+',details FROM rfq WHERE reference=? AND test=0',ref).first();
    if(!row){fail(404,'missing');}
    row.details=await openSealed(env,'order:'+ref,row.details);
    return json({order:row});
  }
  if(action==='update'){
    const state=String(data.state||'');
    if(!['new','following','quoted','closed'].includes(state)){fail(400,'invalid_status');}
    const updated=await sql(env.DB,'UPDATE rfq SET state=? WHERE reference=? AND test=0 RETURNING state',state,ref).first();
    if(!updated){fail(404,'missing');}
    return json({ok:true,state:updated.state});
  }
  if(action==='retry'){
    const cfg=await sql(env.DB,'SELECT confirmed FROM wechat WHERE id=1').first();
    if(!cfg?.confirmed){fail(409,'not_bound');}
    if(await sql(env.DB,"SELECT 1 as paused FROM limits WHERE label='provider_pause' AND expires>?",now()).first()){fail(429,'quota');}
    await quota(env,'retry','admin',60,4);
    const updated=await sql(env.DB,
      "UPDATE rfq SET notification='waiting',attempts=0,signal=NULL,next_try=?,receipt=NULL WHERE reference=? AND notification IN ('failed','uncertain','deferred','waiting') AND test=0 RETURNING seq",
      now(),ref).first();
    if(!updated){fail(409,'not_retryable');}
    await deliver(env,origin,updated.seq);
    return json({ok:true});
  }
  fail(404,'missing');
}
