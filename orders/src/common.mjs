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
function from64(value) {
  if(typeof Uint8Array.fromBase64==='function'){return Uint8Array.fromBase64(value);}
  const raw=atob(value);
  const bytes=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++){bytes[i]=raw.charCodeAt(i);}
  return bytes;
}

export async function tag(env, purpose, value) {
  const key=await crypto.subtle.importKey('raw',from64(env.RATE_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return hex(await crypto.subtle.sign('HMAC',key,encoder.encode(purpose+'\0'+value)));
}
async function dataKey(env) {
  return crypto.subtle.importKey('raw',from64(env.DATA_KEY),'AES-GCM',false,['encrypt','decrypt']);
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
