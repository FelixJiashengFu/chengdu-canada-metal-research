import {BEIJING,fail,json,now,openSealed,quota,same,seal,sql,tag,today} from './common.mjs';
import {accepted,prepare,send} from './wechat.mjs';

const day=86_400;
const minute=stamp=>new Date((stamp+BEIJING)*1000).toISOString().slice(5,16).replace('T',' ');

// Only generated references and counts leave the system here. Never pass customer text.
export const notification=(order,origin)=>({
  what:order.quick?'新的快捷询价':'新询价 '+order.items+' 项',code:order.reference,time:minute(order.received),
  url:origin+'/admin/#ref='+order.reference,key:order.reference
});

/** One fixed message, sent when the owner asks for it. */
export async function testWechat(env){
  const row=await sql(env.DB,'SELECT active_key FROM wechat WHERE id=1').first();
  if(!row?.active_key){fail(409,'not_bound');}
  await quota(env,'wechat-test','owner',3600,10);
  return accepted(await send(env,await openSealed(env,'wechat',row.active_key),{what:'测试提醒',code:'收到即表示正常',time:minute(now()),url:env.INBOX_ORIGIN+'/admin/'}));
}
export async function beginPair(env,body,owner) {
  await quota(env,'bind','owner',3600,20);
  const channels=await prepare(env,body),stamp=now(),expires=stamp+600;
  const lock=await sql(env.DB,'UPDATE wechat SET sent=? WHERE id=1 AND sent<=? RETURNING sent',stamp,stamp-60).first();
  if(!lock){fail(429,'cooldown');}
  const sent=await Promise.all(channels.map(async channel=>{
    const code=String(100_000+crypto.getRandomValues(new Uint32Array(1))[0]%900_000);
    const result=await send(env,channel,{what:'微信绑定验证码',code,time:'10 分钟内有效'});
    return {result,channel,proof:await tag(env,'binding',owner+':'+code)};
  }));
  const reached=sent.filter(item=>item.result.state==='confirmed');
  if(!reached.length){fail(502,sent[0].result.reason);}
  await sql(env.DB,'UPDATE wechat SET pending_key=?,proof=?,expiry=?,failures=0 WHERE id=1 AND sent=?',
    await seal(env,'wechat-pending',reached.map(({channel,proof})=>({channel,proof}))),'sealed',expires,stamp).run();
  return json({ok:true,expires});
}
export async function confirmPair(env,body,owner) {
  const code=String(body.code||'').trim();
  const row=await sql(env.DB,
    'UPDATE wechat SET failures=failures+1 WHERE id=1 AND pending_key IS NOT NULL AND expiry>? AND failures<5 RETURNING pending_key',
    now()).first();
  if(!row){fail(400,'code_expired');}
  const typed=await tag(env,'binding',owner+':'+code),waiting=await openSealed(env,'wechat-pending',row.pending_key);
  let chosen=null;
  for(const item of waiting){if(await same(item.proof,typed)){chosen=item.channel;}}
  if(!/^\d{6}$/.test(code)||!chosen){fail(400,'code_invalid');}
  const saved=await sql(env.DB,
    'UPDATE wechat SET active_key=?,confirmed=?,pending_key=NULL,proof=NULL,expiry=0,failures=0 WHERE id=1 AND pending_key=? AND expiry>? RETURNING confirmed',
    await seal(env,'wechat',chosen),now(),row.pending_key,now()).first();
  if(!saved){fail(400,'code_expired');}
  return saved.confirmed;
}

async function pushOne(env,origin,seq,channel) {
  const stamp=now();
  // One conditional claim covers the immediate and recovery handlers.
  const row=await sql(env.DB,
    "UPDATE rfq SET notification='sending',next_try=?,attempts=attempts+1 WHERE seq=? AND notification IN ('waiting','deferred') AND next_try<=? AND test=0 RETURNING reference,items,received,attempts,consent_version IN ('quick-1','quick-2') AS quick",
    stamp+180,seq,stamp).first();
  if(!row){return;}
  const result=await send(env,channel,notification(row,origin)),again=result.state==='deferred'&&row.attempts<6;
  await sql(env.DB,
    "UPDATE rfq SET notification=?,signal=?,sent_at=?,next_try=? WHERE seq=? AND notification='sending' AND attempts=?",
    again?'deferred':result.state==='deferred'?'failed':result.state,result.reason||null,result.state==='confirmed'?now():null,
    now()+(result.reason==='quota'?3600:300*row.attempts),seq,row.attempts).run();
}
export async function deliver(env,origin,seq=null) {
  const row=await sql(env.DB,'SELECT active_key FROM wechat WHERE id=1').first();
  if(!row?.active_key){return;}
  const channel=await openSealed(env,'wechat',row.active_key);
  if(seq!==null) {await pushOne(env,origin,seq,channel);return;}
  const due=await sql(env.DB,
    "SELECT seq FROM rfq WHERE notification IN ('waiting','deferred') AND next_try<=? AND test=0 ORDER BY seq LIMIT 4",now()).all();
  for(const order of due.results){await pushOne(env,origin,order.seq,channel);}
}
/** One message each morning, with counts only, and only when the owner has switched it on. */
export async function morningReminder(env,stamp=now()){
  if(new Date((stamp+BEIJING)*1000).getUTCHours()!==9){return;}
  const channel=await sql(env.DB,
    "SELECT active_key,(SELECT body FROM setting WHERE name='reminder') AS wanted FROM wechat WHERE id=1").first();
  if(channel?.wanted!=='on'||!channel.active_key){return;}
  const due=await sql(env.DB,"SELECT COUNT(*) AS n FROM deal WHERE due IS NOT NULL AND due<=? AND stage NOT IN ('done','lost')",today(stamp)).first();
  if(!due.n){return;}
  const claim=await sql(env.DB,"INSERT INTO limits(label,uses,expires) VALUES(?,1,?) ON CONFLICT(label) DO UPDATE SET uses=uses+1 WHERE uses<3 RETURNING uses",
    'reminder:'+today(stamp),stamp+2*day).first();
  if(!claim){return;}
  const result=await send(env,await openSealed(env,'wechat',channel.active_key),{
    what:'今日待跟进 '+due.n+' 项',code:'今天到期或已过期',time:today(stamp),url:env.INBOX_ORIGIN+'/admin/#due',key:'reminder-'+today(stamp)});
  // Without an answer the next two runs try again. The message may have arrived all the same, so not more often.
  if(result.state!=='deferred'){await sql(env.DB,'UPDATE limits SET uses=3 WHERE label=?','reminder:'+today(stamp)).run();}
}
export async function maintain(env) {
  const n=now();
  await env.DB.batch([
    sql(env.DB,'DELETE FROM sessions WHERE expires<=?',n),
    sql(env.DB,'DELETE FROM limits WHERE expires<=?',n),
    sql(env.DB,'DELETE FROM ticket WHERE expires<=?',n),
    sql(env.DB,'DELETE FROM audit WHERE at<?',n-730*day),
    sql(env.DB,'UPDATE wechat SET pending_key=NULL,proof=NULL,expiry=0 WHERE pending_key IS NOT NULL AND expiry<=?',n),
    sql(env.DB,'DELETE FROM rfq WHERE received<?',n-90*day),
    sql(env.DB,'DELETE FROM rfq_contact WHERE reference NOT IN (SELECT reference FROM rfq)'),
    sql(env.DB,"UPDATE rfq SET notification='waiting' WHERE notification='sending' AND next_try<=?",n)
  ]);
  if(env.INBOX_ORIGIN){
    await deliver(env,env.INBOX_ORIGIN);
    await morningReminder(env,n);
  }
}
