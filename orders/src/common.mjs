const encoder = new TextEncoder();
const decoder = new TextDecoder();
export const now = () => Math.floor(Date.now()/1000);
export class Problem extends Error {
  constructor(status, reason) { super(reason); this.status=status; }
}
export const fail=(status,reason)=>{throw new Problem(status,reason);};
export const sql=(db,query,...values)=>db.prepare(query).bind(...values);
export const json=(value,status=200,headers={})=>Response.json(value,{
  status,headers:{'cache-control':'private, no-store','x-content-type-options':'nosniff',...headers}
});
const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
export const random=length=>hex(crypto.getRandomValues(new Uint8Array(length)));
export const sha=async value=>hex(await crypto.subtle.digest('SHA-256',encoder.encode(value)));
export async function same(left,right) {
  const hashed=await Promise.all([left,right].map(v=>crypto.subtle.digest('SHA-256',encoder.encode(v))));
  return crypto.subtle.timingSafeEqual(hashed[0],hashed[1]);
}
function to64(bytes) {
  if(typeof bytes.toBase64==='function'){return bytes.toBase64();}
  let data='';
  for(let i=0;i<bytes.length;i+=4096){data+=String.fromCharCode(...bytes.subarray(i,i+4096));}
  return btoa(data);
}
export function from64(value) {
  if(typeof Uint8Array.fromBase64==='function'){return Uint8Array.fromBase64(value);}
  const raw=atob(value);
  const bytes=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++){bytes[i]=raw.charCodeAt(i);}
  return bytes;
}

export async function tag(env, purpose, value) {
  return hex(await crypto.subtle.sign('HMAC',await macKey(env),encoder.encode(purpose+'\0'+value)));
}
// Lists open many records in one request. Import each secret once per isolate.
const imported=new Map();
function dataKey(env) {
  if(!imported.has(env.DATA_KEY)){
    imported.set(env.DATA_KEY,crypto.subtle.importKey('raw',from64(env.DATA_KEY),'AES-GCM',false,['encrypt','decrypt']));
  }
  return imported.get(env.DATA_KEY);
}
function macKey(env) {
  const label='mac:'+env.RATE_KEY;
  if(!imported.has(label)){
    imported.set(label,crypto.subtle.importKey('raw',from64(env.RATE_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign']));
  }
  return imported.get(label);
}
export async function seal(env, label, value) {
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const body=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(label)},
    await dataKey(env),encoder.encode(JSON.stringify(value)));
  return to64(iv)+'.'+to64(new Uint8Array(body));
}
export async function openSealed(env,label,value) {
  const [iv,body]=value.split('.');
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:from64(iv),additionalData:encoder.encode(label)},
    await dataKey(env),from64(body));
  return JSON.parse(decoder.decode(plain));
}

/** Erased records keep a dash in place of their sealed text. */
export const openOr=(env,label,value,blank)=>value==='-'?blank:openSealed(env,label,value);

export async function readJSON(request,max=8192) {
  if (!request.body || !/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||'')){fail(415,'json_required');}
  if (Number(request.headers.get('content-length'))>max){fail(413,'size');}
  const reader=request.body.getReader();
  const chunks=[];
  let size=0;
  for(;;) {
    const {value,done}=await reader.read();
    if(done){break;}
    size+=value.length;
    if(size>max){await reader.cancel();fail(413,'size');}
    chunks.push(value);
  }
  const bytes=new Uint8Array(size);
  let i=0;
  for(const chunk of chunks){bytes.set(chunk,i);i+=chunk.length;}
  try{
    const data=JSON.parse(decoder.decode(bytes));
    if(data && typeof data==='object' && !Array.isArray(data)){return data;}
  }catch{ /* Never echo request content on parse failure. */ }
  fail(400,'json_invalid');
}

// Bucket keys are keyed digests. No raw IP or contact information enters quota tables.
export async function quota(env,category,identifier,period,limit){
  const bucket=Math.floor(now()/period);
  const label=await tag(env,'rate:'+category+':'+bucket,identifier);
  const saved=await sql(env.DB,
    'INSERT INTO limits(label,uses,expires) VALUES(?,1,?) ON CONFLICT(label) DO UPDATE SET uses=uses+1 WHERE uses<? RETURNING uses',
    label,(bucket+1)*period,limit).first();
  if(!saved){fail(429,'too_many');}
}
/** Trim and check one text field. Control characters are refused, line breaks only where allowed. */
export function text(raw,limit,mandatory=false,multiline=false){
  if(typeof raw!=='string'){fail(400,'invalid_fields');}
  const value=raw.trim();
  if((mandatory&&!value)||value.length>limit){fail(400,'invalid_fields');}
  for(const character of value){
    const code=character.charCodeAt(0);
    if(code===127||(code<32&&code!==9&&!(multiline&&(code===10||code===13)))){fail(400,'invalid_fields');}
  }
  return value;
}
export function day(raw,mandatory=false){
  const value=text(raw,10,mandatory);
  if(value){
    const date=new Date(value);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value){fail(400,'date');}
  }
  return value;
}
export const contactFormats={
  phone:value=>/^[+\d][\d(). -]{5,28}$/.test(value)&&value.replaceAll(/\D/g,'').length>=7,
  email:value=>/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value),
  wechat:value=>/^[+a-zA-Z0-9][\w-]{4,49}$/.test(value)
};
// The business day follows Chengdu, wherever the person or the server is.
export const BEIJING=28_800;
export const today=(stamp=now())=>new Date((stamp+BEIJING)*1000).toISOString().slice(0,10);
export const whole=(value,reason='invalid_fields')=>Number.isSafeInteger(value)&&value>0?value:fail(400,reason);
export const audit=(env,who,action,target=null)=>
  sql(env.DB,'INSERT INTO audit(at,member,action,target) VALUES(?,?,?,?)',now(),who.id,action,target===null?null:String(target));
/** Row numbers come from counters that only go up, so the number of a deleted record is never used again. */
export async function claim(env,...labels){
  const rows=await env.DB.batch(labels.map(label=>sql(env.DB,
    'INSERT INTO counter(label,value) VALUES(?,1) ON CONFLICT(label) DO UPDATE SET value=value+1 RETURNING value',label)));
  return rows.map(row=>row.results[0].value);
}
/** The browser makes one key per form, so a repeated request after a lost reply is recognised. */
export function requestKey(raw){
  const key=String(raw||'');
  if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(key)){fail(400,'invalid_fields');}
  return key;
}
export const repeated=error=>/UNIQUE/i.test(String(error?.message));
/** A condition shared by every statement of a batch, followed by its values. The statement that
    changes the condition runs last, so the batch applies completely or not at all. */
export const always=['1'];
export const remoteIP=req=>req.headers.get('cf-connecting-ip')||'local';

export async function boundedResponse(response){
  if(!response.body){return null;}
  const reader=response.body.getReader();
  let n=0,text='';
  const dec=new TextDecoder();
  for(;;) {
    const {value,done}=await reader.read();
    if(done){break;}
    n+=value.byteLength;
    if(n>32_768){await reader.cancel();return null;}
    text+=dec.decode(value,{stream:true});
  }
  try{return JSON.parse(text+dec.decode());}catch{return null;}
}
