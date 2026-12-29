import {boundedResponse,fail,json,now,quota,random,readJSON,remoteIP,seal,sql,tag} from './common.mjs';
import {deliver} from './notify.mjs';

function text(raw,limit,mandatory=false,multiline=false){
  if(typeof raw!=='string'){fail(400,'invalid_fields');}
  const value=raw.trim();
  if((mandatory&&!value)||value.length>limit){fail(400,'invalid_fields');}
  for(const character of value){
    const code=character.charCodeAt(0);
    if(code===127||(code<32&&code!==9&&!(multiline&&(code===10||code===13)))){fail(400,'invalid_fields');}
  }
  return value;
}
const units=new Set(['m','m²','t','kg','set','pc']);
export function validate(data){
  if(data.consent!==true || data.policy!=='rfq-1'){fail(400,'consent');}
  if(!Array.isArray(data.rows)||data.rows.length<1||data.rows.length>100){fail(400,'items');}
  const contact=text(data.contact,160,true);
  const method=text(data.method,8,true);
  const valid={
    phone:/^[+\d][\d(). -]{5,28}$/.test(contact) && contact.replaceAll(/\D/g,'').length>=7,
    email:/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact),
    wechat:/^[+a-zA-Z0-9][\w-]{4,49}$/.test(contact)
  };
  if(!Object.hasOwn(valid,method)||!valid[method]){fail(400,'contact');}
  const delivery=text(data.delivery,10);
  if(delivery){
    const date=new Date(delivery);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(delivery)||!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==delivery){fail(400,'date');}
  }
  const rows=data.rows.map(row=>{
    if(!row||typeof row!=='object'){fail(400,'items');}
    const id=text(row.id,3,true),quantity=text(row.quantity,16),unit=text(row.unit,3,true);
    if(!/^(R([1-9]|1[0-2])|M[1-7])$/.test(id)||!units.has(unit)){fail(400,'items');}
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
  if(data.consent!==true || data.policy!=='quick-1'){fail(400,'consent');}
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
export async function saveOrder(env,data,key,isTest=false){
  const ts=now();
  const reference=(isTest?'TEST':'LS')+'-'+new Date(ts*1000).toISOString().slice(2,10).replaceAll('-','')+'-'+random(5).toUpperCase();
  const fingerprint=await tag(env,'rfq:'+Number(isTest),JSON.stringify(data));
  const encoded=await seal(env,'order:'+reference,data);
  const db=env.DB;
  const quick=data.kind==='quick';
  const policy=quick?'quick-1':'rfq-1';
  // Reserve storage for catalogue orders. Enforce the attachment budget in
  // the same transaction as insertion, but always allow a previous receipt.
  const limit=data.attachment
    ? "AND (SELECT COALESCE(SUM(length(CAST(details AS BLOB))),0) FROM rfq WHERE consent_version='quick-1') + ? <= 100000000 "
    : '';
  // One SQLite statement checks content and claims the request key, even across parallel retries.
  const inserted=await sql(db,
    'INSERT INTO rfq(reference,request_key,fingerprint,received,details,items,next_try,consent_version,test) '+
    'SELECT ?,?,?,?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM rfq WHERE fingerprint=? AND received>=?) '+limit+
    'ON CONFLICT(request_key) DO NOTHING RETURNING seq,reference,received',
    reference,key,fingerprint,ts,encoded,quick?1:data.rows.length,ts,isTest?'internal-test':policy,Number(isTest),
    fingerprint,ts-600,...(data.attachment?[encoded.length]:[])).first();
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
  const order=await saveOrder(env,data,key);
  if(order.created){ctx.waitUntil(deliver(env,new URL(req.url).origin,order.seq).catch(()=>console.warn('rfq_notify_pending')));}
  return json({ok:true,reference:order.reference,received:order.received},order.created?201:200);
}
