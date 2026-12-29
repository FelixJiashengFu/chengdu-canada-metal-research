// Sign in with a fingerprint, face or device PIN. The site only ever holds the public key.
import {audit,fail,from64,json,now,quota,random,remoteIP,sha,sql,text} from './common.mjs';
import {session} from './identity.mjs';

const encoder=new TextEncoder();
const life=300;
const url64=value=>{
  if(typeof value!=='string'||!/^[\w-]{1,4096}$/.test(value)){fail(400,'passkey');}
  try{return from64(value.replaceAll('-','+').replaceAll('_','/'));}catch{return fail(400,'passkey');}
};
const equal=(left,right)=>left.length===right.length&&crypto.subtle.timingSafeEqual(left,right);
const digest=async bytes=>new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));

async function challenge(env,kind,member=null){
  const value=random(32);
  await sql(env.DB,'INSERT INTO ticket(digest,kind,member,expires) VALUES(?,?,?,?)',await sha(value),kind,member,now()+life).run();
  return value;
}
/** The browser signs exactly this origin and a challenge that can be used once. */
async function clientData(env,encoded,type,kind){
  const bytes=url64(encoded);
  let data;
  try{data=JSON.parse(new TextDecoder().decode(bytes));}catch{fail(400,'passkey');}
  if(data?.type!==type||data.origin!==env.INBOX_ORIGIN||data.crossOrigin===true){fail(403,'passkey');}
  const value=new TextDecoder().decode(url64(data.challenge));
  const used=await sql(env.DB,'DELETE FROM ticket WHERE digest=? AND kind=? AND expires>? RETURNING member',await sha(value),kind,now()).first();
  if(!used){fail(403,'passkey_expired');}
  return {bytes,member:used.member};
}
async function authenticator(env,encoded){
  const bytes=url64(encoded);
  if(bytes.length<37||!equal(bytes.slice(0,32),await digest(encoder.encode(new URL(env.INBOX_ORIGIN).hostname)))){fail(403,'passkey');}
  // Bit 0: the person was present. Bit 2: fingerprint, face or PIN was checked.
  if((bytes[32]&5)!==5){fail(403,'passkey');}
  return {bytes,flags:bytes[32],counter:new DataView(bytes.buffer,bytes.byteOffset).getUint32(33)};
}
export async function registerOptions(env,who){
  const rows=await sql(env.DB,'SELECT id FROM passkey WHERE member=?',who.id).all();
  if(rows.results.length>=8){fail(409,'too_many_passkeys');}
  return json({challenge:await challenge(env,'register',who.id),host:new URL(env.INBOX_ORIGIN).hostname,
    user:await sha('lisheng-member:'+who.id),name:who.name,exclude:rows.results.map(r=>r.id)});
}
export async function register(env,who,body){
  const client=await clientData(env,body.client,'webauthn.create','register');
  if(client.member!==who.id){fail(403,'passkey');}
  const auth=await authenticator(env,body.authenticator);
  const id=url64(body.id);
  const length=auth.bytes.length>55?new DataView(auth.bytes.buffer,auth.bytes.byteOffset).getUint16(53):0;
  if(!(auth.flags&64)||length!==id.length||!equal(auth.bytes.slice(55,55+length),id)){fail(400,'passkey');}
  const algorithm=body.algorithm===-257?-257:-7;
  if(body.algorithm!==algorithm){fail(400,'passkey');}
  await publicKey(algorithm,url64(body.publicKey));
  const saved=await sql(env.DB,
    'INSERT INTO passkey(id,member,public_key,algorithm,counter,label,created) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING RETURNING id',
    body.id,who.id,body.publicKey,algorithm,auth.counter,text(body.label,40,true),now()).first();
  if(!saved){fail(409,'passkey_exists');}
  await audit(env,who,'passkey_added').run();
  return json({ok:true});
}
async function publicKey(algorithm,spki){
  try{
    return await crypto.subtle.importKey('spki',spki,
      algorithm===-7?{name:'ECDSA',namedCurve:'P-256'}:{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  }catch{return fail(400,'passkey');}
}
/** WebAuthn returns an ECDSA signature as DER. WebCrypto expects two 32-byte numbers. */
export function rawSignature(der){
  const out=new Uint8Array(64);
  if(der[0]!==0x30||der[1]!==der.length-2){return null;}
  let at=2;
  for(const end of [32,64]){
    const size=der[at+1];
    if(der[at]!==2||!size||at+2+size>der.length){return null;}
    let part=der.slice(at+2,at+2+size);
    while(part.length>1&&part[0]===0){part=part.slice(1);}
    if(part.length>32){return null;}
    out.set(part,end-part.length);
    at+=2+size;
  }
  return at===der.length?out:null;
}
export async function signinOptions(req,env){
  await quota(env,'passkey',remoteIP(req),900,30);
  return json({challenge:await challenge(env,'signin'),host:new URL(env.INBOX_ORIGIN).hostname});
}
export async function signin(req,env,body){
  await quota(env,'login',remoteIP(req),900,12);
  const client=await clientData(env,body.client,'webauthn.get','signin');
  const auth=await authenticator(env,body.authenticator);
  const saved=await sql(env.DB,
    'SELECT passkey.id,member,public_key,algorithm,counter FROM passkey JOIN attendance_access a ON a.id=passkey.member WHERE passkey.id=? AND a.active=1',
    String(body.id||'')).first();
  if(!saved){fail(403,'passkey_unknown');}
  let signature=url64(body.signature);
  if(saved.algorithm===-7){signature=rawSignature(signature);}
  const signed=new Uint8Array(auth.bytes.length+32);
  signed.set(auth.bytes);signed.set(await digest(client.bytes),auth.bytes.length);
  const valid=signature&&await crypto.subtle.verify(
    saved.algorithm===-7?{name:'ECDSA',hash:'SHA-256'}:'RSASSA-PKCS1-v1_5',
    await publicKey(saved.algorithm,url64(saved.public_key)),signature,signed);
  if(!valid){fail(403,'passkey');}
  // Devices that count uses must always move forward. Synced passkeys report zero.
  const moved=await sql(env.DB,'UPDATE passkey SET counter=?,used=? WHERE id=? AND ((counter=0 AND ?=0) OR counter<?) RETURNING id',
    auth.counter,now(),saved.id,auth.counter,auth.counter).first();
  if(!moved){fail(403,'passkey');}
  return session(env,saved.member);
}
export async function passkeys(env,who){
  const rows=await sql(env.DB,'SELECT id,label,created,used FROM passkey WHERE member=? ORDER BY created',who.id).all();
  return json({passkeys:rows.results});
}
export async function removePasskey(env,who,body){
  const gone=await sql(env.DB,'DELETE FROM passkey WHERE id=? AND member=? RETURNING id',String(body.id||''),who.id).first();
  if(!gone){fail(404,'missing');}
  await audit(env,who,'passkey_removed').run();
  return json({ok:true});
}
