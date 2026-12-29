import {BEIJING,boundedResponse,fail,json,now,openSealed,quota,same,seal,sql,tag,today} from './common.mjs';

const provider='https://sctapi.ftqq.com';
const keyFormat=/^SCT[0-9]{1,16}TA-[a-zA-Z0-9_-]{12,180}$/;
const day=86_400;
const apiTimeout=8000;

// Only generated references and counts go to the messaging service. Never pass customer text.
export function notification(order,origin) {
  const ref=order.reference;
  return {
    title:'立圣新询价 '+ref+' · '+order.items+'项',
    desp:'收到一份新的材料询价，共 '+order.items+' 个条目。\n\n询价号：'+ref+
      '\n\n[打开立圣收单台查看]('+origin+'/admin/#ref='+ref+')\n\n请使用内部登录码查看联系人和具体要求。'
  };
}
export async function push(key,content){
  if(!keyFormat.test(key)){return {state:'failed',reason:'wrong_key'};}
  try{
    const response=await fetch(provider+'/'+key+'.send',{
      method:'POST',redirect:'manual',signal:AbortSignal.timeout(apiTimeout),
      body:new URLSearchParams({...content,channel:'9',noip:'1'})
    });
    const data=await boundedResponse(response);
    if(response.status===429 || data?.code===429){return {state:'deferred',reason:'quota'};}
    if(response.status>=500){return {state:'deferred',reason:'gateway'};}
    if(!data || typeof data.code!=='number'){return {state:'uncertain',reason:'unconfirmed'};}
    if(!response.ok || data.code!==0 || (typeof data.data?.code==='number'&&data.data.code!==0)){
      const msg=String(data.message||data.msg||data.data?.message||'');
      if(/限额|次数|额度|限制|太频繁|quota|rate limit/i.test(msg)||data.code===470){return {state:'deferred',reason:'quota'};}
      return {state:'failed',reason:'provider_declined'};
    }
    const id=String(data.data?.pushid||''),readkey=String(data.data?.readkey||'');
    const receipt=id.length>0&&id.length<=80&&readkey.length>0&&readkey.length<=256?{id,readkey}:null;
    return {state:'queued',receipt};
  }catch{
    // The provider may have accepted the POST before the connection broke. Avoid a duplicate.
    return {state:'uncertain',reason:'unconfirmed'};
  }
}
export function wechatResponse(result){
  let status=result?.data?.wxstatus??result?.wxstatus;
  if(typeof status==='string'){
    try{status=JSON.parse(status);}catch{return null;}
  }
  if(!status || typeof status!=='object'){return null;}
  let entry=status['9']??(Array.isArray(status)&&status.length===1?status[0]:status);
  if(typeof entry==='string'){
    try{entry=JSON.parse(entry);}catch{return null;}
  }
  if(entry?.errcode===0 || entry?.errcode==='0'){return 'confirmed';}
  if(typeof entry?.errcode==='number'||/^-?[1-9][0-9]*$/.test(String(entry?.errcode))){return 'failed';}
  return null;
}
async function receiptStatus(env,label,encrypted) {
  try{
    const pair=await openSealed(env,label,encrypted);
    const response=await fetch(provider+'/push?'+new URLSearchParams(pair),{
      signal:AbortSignal.timeout(apiTimeout),redirect:'manual'
    });
    if(response.ok){return wechatResponse(await boundedResponse(response));}
  }catch{ /* Check the receipt on the next sweep. Never repeat an accepted push. */ }
  return null;
}
async function checkReceipt(env,order) {
  const stamp=now();
  let state=await receiptStatus(env,'receipt:'+order.reference,order.receipt);
  if(!state && order.checked>=3){state='uncertain';}
  await sql(env.DB,
    "UPDATE rfq SET notification=?,signal=?,checked=checked+1,next_try=?,receipt=CASE WHEN ? THEN NULL ELSE receipt END WHERE seq=? AND notification='queued' AND checked=?",
    state||'queued',state==='failed'?'wechat_declined':state==='uncertain'?'unconfirmed':null,
    stamp+300,Number(Boolean(state)),order.seq,order.checked).run();
}

// An authenticated owner can request a single diagnostic for the current binding.
// A failed POST is never retried. Only read-only receipt requests can repeat.
export async function requestCheck(env) {
  const stamp=now();
  const channel=await sql(env.DB,
    "SELECT confirmed,(SELECT expires FROM limits WHERE label='provider_pause') AS pause FROM wechat WHERE id=1 AND active_key IS NOT NULL").first();
  if(!channel?.confirmed){fail(409,'not_bound');}
  if(channel.pause>stamp){fail(429,'quota');}
  const row=await sql(env.DB,
    'INSERT OR IGNORE INTO notification_check(binding,requested) SELECT confirmed,? FROM wechat WHERE id=1 AND confirmed=? AND active_key IS NOT NULL RETURNING binding',
    stamp,channel.confirmed).first();
  if(!row){fail(409,'test_already_requested');}
  await checkChannel(env,stamp,row.binding);
  return json({ok:true});
}
async function checkChannel(env,stamp,binding=null){
  const job=await sql(env.DB,
    "SELECT binding,requested,state,receipt,checked FROM notification_check WHERE state IN ('requested','queued') AND (? IS NULL OR binding=?) ORDER BY requested LIMIT 1",binding,binding).first();
  if(!job){return;}
  const label='channel-check:'+job.binding;
  if(job.state==='queued'){
    const status=job.receipt?await receiptStatus(env,label,job.receipt):null;
    const state=status||(job.checked>=3?'uncertain':'queued');
    await sql(env.DB,
      "UPDATE notification_check SET state=?,updated=?,checked=checked+1,receipt=CASE WHEN ? THEN NULL ELSE receipt END WHERE binding=? AND state='queued' AND checked=?",
      state,stamp,Number(state!=='queued'),job.binding,job.checked).run();
    return;
  }
  const claim=await sql(env.DB,
    "UPDATE notification_check SET state='sending',updated=? WHERE binding=? AND state='requested' AND requested>? AND binding=(SELECT confirmed FROM wechat WHERE id=1 AND active_key IS NOT NULL) RETURNING binding",
    stamp,job.binding,stamp-900).first();
  if(!claim){
    await sql(env.DB,"UPDATE notification_check SET state='cancelled',updated=? WHERE binding=? AND state='requested'",stamp,job.binding).run();
    return;
  }
  const owner=await sql(env.DB,'SELECT active_key FROM wechat WHERE id=1 AND confirmed=?',claim.binding).first();
  if(!owner?.active_key){
    await sql(env.DB,"UPDATE notification_check SET state='cancelled',updated=? WHERE binding=?",now(),claim.binding).run();
    return;
  }
  const result=await push(await openSealed(env,'wechat',owner.active_key),{
    title:'立圣收单台 · 系统测试',
    desp:'付经理，您好！这是一条询价通知测试消息，无需报价或回复。\n\n[打开立圣收单台]('+env.INBOX_ORIGIN+'/admin/)'
  });
  const receipt=result.receipt?await seal(env,label,result.receipt):null;
  await sql(env.DB,
    "UPDATE notification_check SET state=?,updated=?,signal=?,receipt=? WHERE binding=? AND state='sending'",
    result.state==='deferred'?'failed':result.state,now(),result.reason||null,receipt,claim.binding).run();
}

export async function beginPair(env,body,sessionDigest) {
  const appKey=String(body.key||'').trim();
  if(!keyFormat.test(appKey)){fail(400,'wrong_key');}
  await quota(env,'bind','owner',3600,5);
  const stamp=now();
  const lock=await sql(env.DB,
    'UPDATE wechat SET sent=? WHERE id=1 AND sent<=? RETURNING sent',stamp,stamp-60).first();
  if(!lock){fail(429,'cooldown');}
  const code=String(100_000+crypto.getRandomValues(new Uint32Array(1))[0]%900_000);
  const result=await push(appKey,{title:'立圣微信绑定码 '+code,
    desp:'立圣收单台的绑定确认码为 **'+code+'**，10 分钟内有效。\n\n仅在本人打开的立圣后台输入。请勿转发给任何人。'});
  if(result.state!=='queued'){fail(502,result.reason);}
  const expires=stamp+600;
  const encrypted=await seal(env,'wechat',appKey);
  await sql(env.DB,
    'UPDATE wechat SET pending_key=?,proof=?,expiry=?,failures=0 WHERE id=1 AND sent=?',
    encrypted,await tag(env,'binding',sessionDigest+':'+code),expires,stamp).run();
  return json({ok:true,expires});
}
export async function confirmPair(env,body,sessionDigest) {
  const code=String(body.code||'').trim();
  const row=await sql(env.DB,
    'UPDATE wechat SET failures=failures+1 WHERE id=1 AND pending_key IS NOT NULL AND expiry>? AND failures<5 RETURNING proof',
    now()).first();
  if(!row){fail(400,'code_expired');}
  if(!/^\d{6}$/.test(code)||!await same(row.proof,await tag(env,'binding',sessionDigest+':'+code))){fail(400,'code_invalid');}
  const saved=await sql(env.DB,
    'UPDATE wechat SET active_key=pending_key,confirmed=?,pending_key=NULL,proof=NULL,expiry=0,failures=0 WHERE id=1 AND proof=? AND expiry>? RETURNING confirmed',
    now(),row.proof,now()).first();
  if(!saved){fail(400,'code_expired');}
  return saved.confirmed;
}

async function pushOne(env,origin,seq,activeKey) {
  const stamp=now();
  // One conditional claim covers the immediate and recovery handlers.
  const row=await sql(env.DB,
    "UPDATE rfq SET notification='sending',next_try=?,attempts=attempts+1 WHERE seq=? AND notification IN ('waiting','deferred') AND next_try<=? AND test=0 RETURNING reference,items,attempts",
    stamp+180,seq,stamp).first();
  if(!row){return;}
  const key=await openSealed(env,'wechat',activeKey);
  const result=await push(key,notification(row,origin));
  const receipt=result.receipt?await seal(env,'receipt:'+row.reference,result.receipt):null;
  let state=result.state;
  if(state==='deferred'&&row.attempts>=4){state='failed';}
  const delay=result.reason==='quota'?day:state==='deferred'?300*row.attempts:60;
  await sql(env.DB,
    "UPDATE rfq SET notification=?,signal=?,receipt=?,sent_at=?,next_try=?,checked=0 WHERE seq=? AND notification='sending' AND attempts=?",
    state,result.reason||null,receipt,state==='queued'?now():null,now()+delay,seq,row.attempts).run();
  if(result.reason==='quota'){
    await sql(env.DB,
      "INSERT INTO limits(label,uses,expires) VALUES('provider_pause',1,?) ON CONFLICT(label) DO UPDATE SET expires=excluded.expires",
      now()+day).run();
  }
}
export async function deliver(env,origin,seq=null) {
  const settings=await sql(env.DB,
    "SELECT active_key,(SELECT expires FROM limits WHERE label='provider_pause') AS pause FROM wechat WHERE id=1").first();
  if(!settings?.active_key || settings.pause>now()){return;}
  if(seq!==null) {await pushOne(env,origin,seq,settings.active_key);return;}
  const due=await sql(env.DB,
    "SELECT seq FROM rfq WHERE notification IN ('waiting','deferred') AND next_try<=? AND test=0 ORDER BY seq LIMIT 4",now()).all();
  for(const order of due.results){
    await pushOne(env,origin,order.seq,settings.active_key);
    if(await sql(env.DB,"SELECT 1 AS paused FROM limits WHERE label='provider_pause' AND expires>?",now()).first()){break;}
  }
}
/** At most one message each morning, with counts only, and only when the owner has switched it on. */
export async function morningReminder(env,stamp=now()){
  if(new Date((stamp+BEIJING)*1000).getUTCHours()!==9){return;}
  const channel=await sql(env.DB,
    "SELECT active_key,(SELECT expires FROM limits WHERE label='provider_pause') AS pause,(SELECT body FROM setting WHERE name='reminder') AS wanted FROM wechat WHERE id=1").first();
  if(channel?.wanted!=='on'||!channel.active_key||channel.pause>stamp){return;}
  const due=await sql(env.DB,"SELECT COUNT(*) AS n FROM deal WHERE due IS NOT NULL AND due<=? AND stage NOT IN ('done','lost')",today(stamp)).first();
  if(!due.n){return;}
  const claim=await sql(env.DB,"INSERT INTO limits(label,uses,expires) VALUES(?,1,?) ON CONFLICT(label) DO NOTHING RETURNING label",
    'reminder:'+today(stamp),stamp+2*day).first();
  if(!claim){return;}
  const result=await push(await openSealed(env,'wechat',channel.active_key),{
    title:'立圣今日待跟进 · '+due.n+'项',
    desp:'有 '+due.n+' 个业务单今天到期或已过期，请安排跟进。\n\n[打开立圣业务系统]('+env.INBOX_ORIGIN+'/admin/#due)'
  });
  if(result.reason==='quota'){
    await sql(env.DB,"INSERT INTO limits(label,uses,expires) VALUES('provider_pause',1,?) ON CONFLICT(label) DO UPDATE SET expires=excluded.expires",stamp+day).run();
  }
}
export async function maintain(env) {
  const n=now();
  await env.DB.batch([
    sql(env.DB,'DELETE FROM sessions WHERE expires<=?',n),
    sql(env.DB,'DELETE FROM notification_check WHERE requested<?',n-7*day),
    sql(env.DB,"UPDATE notification_check SET state='uncertain',updated=? WHERE state='sending' AND updated<?",n,n-180),
    sql(env.DB,'DELETE FROM limits WHERE expires<=?',n),
    sql(env.DB,'DELETE FROM ticket WHERE expires<=?',n),
    sql(env.DB,'DELETE FROM audit WHERE at<?',n-730*day),
    sql(env.DB,'UPDATE wechat SET pending_key=NULL,proof=NULL,expiry=0 WHERE pending_key IS NOT NULL AND expiry<=?',n),
    sql(env.DB,'DELETE FROM rfq WHERE received<?',n-90*day),
    sql(env.DB,'DELETE FROM rfq_contact WHERE reference NOT IN (SELECT reference FROM rfq)'),
    sql(env.DB,"UPDATE rfq SET notification='uncertain',signal='unconfirmed' WHERE notification='sending' AND next_try<=?",n)
  ]);
  const pending=await sql(env.DB,
    "SELECT seq,reference,receipt,checked FROM rfq WHERE notification='queued' AND receipt IS NOT NULL AND next_try<=? ORDER BY next_try LIMIT 4",n).all();
  for(const order of pending.results){await checkReceipt(env,order);}
  if(env.INBOX_ORIGIN){
    await deliver(env,env.INBOX_ORIGIN);
    await checkChannel(env,n);
    await morningReminder(env,n);
  }
}
