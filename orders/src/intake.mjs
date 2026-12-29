import {boundedResponse,contactFormats,day,fail,json,now,quota,random,readJSON,remoteIP,seal,sql,tag,text} from './common.mjs';
import {contactTag,senderContacts} from './customers.mjs';
import {deliverMail,mailOn} from './mail.mjs';
import {deliver} from './notify.mjs';
import {onlineProduct} from './products.mjs';

const units=new Set(['m','m²','t','kg','set','pc']);
// rfq-1 promised deletion after 90 days. rfq-2 also covers the company mailbox and records kept for follow-up.
const policies=new Set(['rfq-1','rfq-2']),quickPolicies=new Set(['quick-1','quick-2']);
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
// A quick enquiry has no catalogue lines. The public cannot supply a product ID,
// a price, a filename or a URL here. An optional file stays in the sealed record.
const maxFileBytes=1_000_000;
const fileTypes=new Set(['application/pdf','image/png','image/jpeg']);
function validateAttachment(file){
  if(!file||typeof file!=='object'||!fileTypes.has(file.type)||typeof file.data!=='string'||!file.data||
     file.data.length>4*Math.ceil(maxFileBytes/3)){fail(400,'attachment');}
  let bytes;
  try{bytes=atob(file.data);}catch{fail(400,'attachment');}
  if(bytes.length>maxFileBytes||btoa(bytes)!==file.data){fail(400,'attachment');}
  const signatures={
    'image/png':bytes.startsWith('\u0089PNG\r\n\u001a\n\u0000\u0000\u0000\rIHDR')&&bytes.endsWith('IEND\u00aeB\u0060\u0082'),
    'image/jpeg':bytes.startsWith('\u00ff\u00d8\u00ff')&&bytes.endsWith('\u00ff\u00d9'),
    'application/pdf':bytes.startsWith('%PDF-')&&bytes.slice(-64).trimEnd().endsWith('%%EOF')
  };
  if(!signatures[file.type]){fail(400,'attachment');}
  return {type:file.type,data:file.data,size:bytes.length};
}
function validateQuick(data){
  if(data.consent!==true || !quickPolicies.has(data.policy)){fail(400,'consent');}
  if('rows' in data){fail(400,'items');}
  const email=text(data.email,160,true),phone=text(data.phone,29);
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||
    (phone&&(!/^[+\d][\d(). -]{5,28}$/.test(phone)||phone.replaceAll(/\D/g,'').length<7))){
    fail(400,'contact');
  }
  const order={kind:'quick',name:text(data.name,60,true),contact:email,method:'email',phone,
    notes:text(data.notes,1000,true,true),language:data.language==='en'?'en':'zh',rows:[]};
  if(data.attachment!==undefined){order.attachment=validateAttachment(data.attachment);}
  return order;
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
  // Reserve storage for catalogue orders. Enforce the attachment budget in
  // the same transaction as insertion, but always allow a previous receipt.
  const limit=data.attachment
    ? " AND (SELECT COALESCE(SUM(length(CAST(details AS BLOB))),0) FROM rfq WHERE consent_version IN ('quick-1','quick-2')) + ? <= 100000000"
    : '';
  const tags=await Promise.all(senderContacts(data).map(contact=>contactTag(env,contact)));
  // One SQLite statement checks content and claims the request key, even across parallel retries.
  const [{results:[inserted]}]=await db.batch([
    sql(db,'INSERT INTO rfq(reference,request_key,fingerprint,received,details,items,next_try,consent_version,test,mail) '+
      'SELECT ?,?,?,?,?,?,?,?,?,CASE WHEN ? AND '+mailOn+" THEN 'waiting' ELSE 'off' END WHERE NOT EXISTS (SELECT 1 FROM rfq WHERE fingerprint=? AND received>=?)"+limit+
      ' ON CONFLICT(request_key) DO NOTHING RETURNING seq,reference,received',
      reference,key,fingerprint,ts,encoded,data.kind==='quick'?1:data.rows.length,ts,isTest?'internal-test':policy,Number(isTest),Number(Boolean(env.MAIL)&&!isTest),
      fingerprint,ts-600,...(data.attachment?[encoded.length]:[])),
    // Keyed digests of the contact, so a removal request finds every enquiry without opening them all.
    sql(db,'INSERT OR IGNORE INTO rfq_contact(tag,reference) SELECT value,? FROM json_each(?) WHERE EXISTS(SELECT 1 FROM rfq WHERE reference=?)',reference,JSON.stringify(tags),reference)
  ]);
  if(inserted){return {...inserted,created:true};}
  const prior=await sql(db,
    'SELECT seq,reference,received,fingerprint FROM rfq WHERE request_key=? OR (fingerprint=? AND received>=?) ORDER BY (request_key=?) DESC,seq DESC LIMIT 1',
    key,fingerprint,ts-600,key).first();
  if(!prior&&data.attachment){fail(409,'attachment_capacity');}
  if(!prior||prior.fingerprint!==fingerprint){fail(409,'request_changed');}
  return {seq:prior.seq,reference:prior.reference,received:prior.received,created:false};
}
export async function receive(req,env,ctx,quick=false){
  const ip=remoteIP(req);
  await quota(env,'submit',ip,600,18);
  const body=await readJSON(req,quick?1_360_000:131_072);
  const key=String(body.requestId||'');
  if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(key)||body.website!==''){fail(400,'invalid_fields');}
  const data=quick?validateQuick(body):validate(body);
  await verifyChallenge(env,body.token,ip);
  await quota(env,'valid',ip,3600,10);
  const order=await saveOrder(env,data,key,false,body.policy);
  if(order.created){
    ctx.waitUntil(deliver(env,new URL(req.url).origin,order.seq).catch(()=>console.warn('rfq_notify_pending')));
    ctx.waitUntil(deliverMail(env,order.seq).catch(()=>console.warn('rfq_mail_pending')));
  }
  return json({ok:true,reference:order.reference,received:order.received},order.created?201:200);
}
