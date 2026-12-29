import {boundedResponse,contactFormats,day,fail,json,now,quota,random,readJSON,remoteIP,seal,sql,tag,text} from './common.mjs';
import {deliverMail,mailOn} from './mail.mjs';
import {deliver} from './notify.mjs';
import {onlineProduct} from './products.mjs';

const units=new Set(['m','m²','t','kg','set','pc']);
// rfq-1 promised deletion after 90 days. rfq-2 also covers the company mailbox and records kept for follow-up.
const policies=new Set(['rfq-1','rfq-2']);
export function validate(data){
  if(data.consent!==true || !policies.has(data.policy)){fail(400,'consent');}
  if(!Array.isArray(data.rows)||data.rows.length<1||data.rows.length>100){fail(400,'items');}
  const contact=text(data.contact,160,true);
  const method=text(data.method,8,true);
  if(!Object.hasOwn(contactFormats,method)||!contactFormats[method](contact)){fail(400,'contact');}
  const delivery=day(data.delivery);
  const rows=data.rows.map(row=>{
    if(!row||typeof row!=='object'){fail(400,'items');}
    const id=text(row.id,3,true),quantity=text(row.quantity,16),unit=text(row.unit,3,true);
    if(!onlineProduct.test(id)||!units.has(unit)){fail(400,'items');}
    if(quantity&&(!/^\d{1,12}(?:\.\d{1,6})?$/.test(quantity)||!(Number(quantity)>0))){fail(400,'quantity');}
    return {id,spec:text(row.spec,300),quantity,unit};
  });
  return {
    name:text(data.name,60,true),contact,method,
    project:text(data.project,100),location:text(data.location,130),delivery,
    notes:text(data.notes,1000,false,true),rows,language:data.language==='en'?'en':'zh'
  };
}
export async function verifyChallenge(env,token,ip){
  if(!env.TURNSTILE_SECRET||typeof token!=='string'||!token||token.length>2048){fail(403,'verification');}
  let result;
  try {
    const reply=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
      method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET,response:token,remoteip:ip}),
      redirect:'manual',signal:AbortSignal.timeout(8000)
    });
    if(reply.ok){result=await boundedResponse(reply);}
  }catch{ /* Treat a timeout as unavailable, never as a passed challenge. */ }
  if(!result){fail(503,'unavailable');}
  if(result.success!==true||result.hostname!==new URL(env.SHOP_ORIGIN).hostname||result.action!=='lisheng_rfq'){
    fail(403,'verification');
  }
}
export async function saveOrder(env,data,key,isTest=false,policy='rfq-1'){
  const ts=now();
  const reference=(isTest?'TEST':'LS')+'-'+new Date(ts*1000).toISOString().slice(2,10).replaceAll('-','')+'-'+random(5).toUpperCase();
  const fingerprint=await tag(env,'rfq:'+Number(isTest),JSON.stringify(data));
  const encoded=await seal(env,'order:'+reference,data);
  const db=env.DB;
  // One SQLite statement checks content and claims the request key, even across parallel retries.
  const inserted=await sql(db,
    'INSERT INTO rfq(reference,request_key,fingerprint,received,details,items,next_try,consent_version,test,mail) '+
    'SELECT ?,?,?,?,?,?,?,?,?,CASE WHEN ? AND '+mailOn+" THEN 'waiting' ELSE 'off' END WHERE NOT EXISTS (SELECT 1 FROM rfq WHERE fingerprint=? AND received>=?) "+
    'ON CONFLICT(request_key) DO NOTHING RETURNING seq,reference,received',
    reference,key,fingerprint,ts,encoded,data.rows.length,ts,isTest?'internal-test':policy,Number(isTest),Number(Boolean(env.MAIL)&&!isTest),fingerprint,ts-600).first();
  if(inserted){return {...inserted,created:true};}
  const prior=await sql(db,
    'SELECT seq,reference,received,fingerprint FROM rfq WHERE request_key=? OR (fingerprint=? AND received>=?) ORDER BY (request_key=?) DESC,seq DESC LIMIT 1',
    key,fingerprint,ts-600,key).first();
  if(!prior||prior.fingerprint!==fingerprint){fail(409,'request_changed');}
  return {seq:prior.seq,reference:prior.reference,received:prior.received,created:false};
}
export async function receive(req,env,ctx){
  const ip=remoteIP(req);
  await quota(env,'submit',ip,600,18);
  const body=await readJSON(req,131_072);
  const key=String(body.requestId||'');
  if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(key)||body.website!==''){fail(400,'invalid_fields');}
  const data=validate(body);
  await verifyChallenge(env,body.token,ip);
  await quota(env,'valid',ip,3600,10);
  const order=await saveOrder(env,data,key,false,body.policy);
  if(order.created){
    ctx.waitUntil(deliver(env,new URL(req.url).origin,order.seq).catch(()=>console.warn('rfq_notify_pending')));
    ctx.waitUntil(deliverMail(env,order.seq).catch(()=>console.warn('rfq_mail_pending')));
  }
  return json({ok:true,reference:order.reference,received:order.received},order.created?201:200);
}
