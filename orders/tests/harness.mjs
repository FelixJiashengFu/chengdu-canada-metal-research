import { createHash,randomBytes,randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Miniflare, convertV4MiniflareOptions, Response as CFResponse } from 'miniflare';

export const origin='https://inbox.test';
export const shop='https://shop.test';
export const ticket=randomBytes(32).toString('hex');
export const ownerCode=randomBytes(20).toString('hex');
export const channel={kind:'test',appid:'wx'+randomBytes(8).toString('hex'),secret:randomBytes(16).toString('hex')};
export const groupKey='https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key='+randomUUID();

export function example(){
  return {
    requestId:crypto.randomUUID(),name:'测试客户',contact:'sample@example.org',method:'email',
    project:'示例项目',delivery:'2027-02-15',location:'Toronto',notes:'只用于本机测试',
    rows:[{id:'R1',quantity:'4.2',spec:'图纸 XR3',unit:'m'}],language:'zh',policy:'rfq-1',
    website:'',consent:true,token:'local-challenge'
  };
}
/** Statements from a schema or migration file, without comments. */
export const statements=async path=>(await readFile(path,'utf8')).replaceAll(/^\s*--.*$/gm,'').split(';').map(s=>s.trim()).filter(Boolean);

/** Answers like the test account and the WeCom group push, and keeps what would have been shown. */
async function tencent(url,req,settings){
  const body=req.method==='POST'?await req.json():{},path=url.pathname.replace('/cgi-bin/','');
  if(path==='stable_token'||path==='token'){
    const given=path==='token'?Object.fromEntries(url.searchParams):body;
    if(settings.mode==='offline'){return ['gateway error',{status:503}];}
    if(given.appid!==channel.appid||given.secret!==channel.secret){return [{errcode:40_125,errmsg:'invalid appsecret'}];}
    settings.tokens++;return [{access_token:'token-'+settings.tokens,expires_in:7200}];
  }
  if(url.hostname==='api.weixin.qq.com'&&!/^token-\d+$/.test(url.searchParams.get('access_token'))){return [{errcode:40_014}];}
  if(path==='user/get'){return [{total:settings.followers.length,count:settings.followers.length,data:{openid:settings.followers}}];}
  if(path==='template/get_all_private_template'){return [{template_list:[{template_id:'other',content:'{{first.DATA}}'},{template_id:'template-1',content:settings.template}]}];}
  if(settings.mode==='offline'){return ['gateway error',{status:503}];}
  if(settings.mode==='expired'){settings.mode='ok';return [{errcode:40_001,errmsg:'invalid credential'}];}
  const failing={quota:45_009,unfollowed:43_004,removed:93_000}[settings.mode];
  if(failing){return [{errcode:failing,errmsg:'refused'}];}
  if(path==='webhook/send'){
    const [what,code,time,link]=body.text.content.split('\n');
    settings.messages.push({group:url.searchParams.get('key'),what,code,time,url:link});
  }else{
    if(settings.messages.some(m=>m.key&&m.key===body.client_msg_id&&m.to===body.touser)){return [{errcode:0}];}
    settings.messages.push({to:body.touser,template:body.template_id,key:body.client_msg_id,url:body.url,...Object.fromEntries(Object.entries(body.data).map(([name,item])=>[name,item.value]))});
  }
  return [{errcode:0,errmsg:'ok'}];
}
export async function setup(host=shop,{before=null,bindings={},httpsPort=0}={}){
  // Optional real HTTPS loopback for mobile engines. Ordinary unit tests keep
  // using the existing in-process origin and do not require a fixed port.
  const inbox=httpsPort?'https://127.0.0.1:'+httpsPort:origin;
  const settings={messages:[],mode:'ok',followers:['openid-owner'],template:'{{what.DATA}}\n编号：{{code.DATA}}\n时间：{{time.DATA}}',tokens:0,mails:[],mail:'ok'};
  const mf=new Miniflare(convertV4MiniflareOptions({
    cf:false,...(httpsPort?{https:true,host:'127.0.0.1',port:httpsPort}:null),workers:[{
    name:'console',modules:true,scriptPath:'.cloudflare/output/v1/workers/default/bundle/index.js',
    compatibilityDate:'2026-12-17',d1Databases:['DB'],serviceBindings:{MAIL:{name:'mail',entrypoint:'Mail'}},bindings:{
      MAIL_TO:'info@company.test',MAIL_FROM:'rfq@company.workers.test',
      SHOP_ORIGIN:host,INBOX_ORIGIN:inbox,SETUP_HASH:createHash('sha256').update(ticket).digest('hex'),
      SETUP_EXPIRES:String(Math.floor(Date.now()/1000)+5000),
      DATA_KEY:randomBytes(32).toString('base64'),RATE_KEY:randomBytes(32).toString('base64'),
      TURNSTILE_SECRET:'for-local-tests-only',...bindings
    },
    outboundService:async req=>{
      const url=new URL(req.url);
      if(url.hostname==='challenges.cloudflare.com'){
        const form=new URLSearchParams(await req.text());
        return CFResponse.json({success:form.get('response')==='local-challenge',
          action:'lisheng_rfq',hostname:new URL(host).hostname});
      }
      if(['api.weixin.qq.com','qyapi.weixin.qq.com'].includes(url.hostname)){return CFResponse.json(...await tencent(url,req,settings));}
      throw new Error('Unexpected outbound request');
    }
  },{
    name:'mail',modules:true,compatibilityDate:'2026-12-17',script:`import {WorkerEntrypoint} from 'cloudflare:workers';
      export class Mail extends WorkerEntrypoint {
        async send(mail){
          const reply=await fetch('https://mail.test/',{method:'POST',body:JSON.stringify(mail)});
          if(!reply.ok){throw new Error(await reply.text());}
          return {messageId:'local'};
        }
      }
      export default {fetch(){return new Response('mail');}};`,
    outboundService:async req=>{
      if(settings.mail!=='ok'){return new CFResponse(settings.mail,{status:500});}
      settings.mails.push(JSON.parse(await req.text()));
      return new CFResponse('ok');
    }
  }]}));
  const db=await mf.getD1Database('DB');
  try {
    for(const s of await statements(before?'tests/schema-before.sql':'schema.sql')){await db.prepare(s).run();}
    if(before){
      await before(db);
      for(const name of ['0002_business.sql','0003_attendance.sql','0004_customer_creation.sql','0005_agents.sql']){
        for(const s of await statements('migrations/'+name)){await db.prepare(s).run();}
      }
    }
  }catch(error){await mf.dispose();throw error;}
  // Each person in a test keeps a separate cookie.
  const jar={owner:''};
  let person='owner';
  async function api(action,body={},auth=true){
    const cookie=jar[person]||'',who=person;
    const admin=action!=='inquiries'&&action!=='inquiries/quick';
    const route=admin?'/api/admin/'+action:'/api/'+action;
    const headers={'content-type':'application/json','origin':admin?inbox:host,'x-lisheng-console':'1'};
    if(admin&&auth&&cookie){headers.cookie=cookie;}
    const r=await mf.dispatchFetch(inbox+route,{method:'POST',headers,body:JSON.stringify(body)});
    if(r.headers.has('set-cookie')){jar[who]=r.headers.get('set-cookie').split(';')[0];}
    const data=await r.json();
    if(['confirm','inquiries','inquiries/quick'].includes(action)&&data.ok){
      for(let i=0;i<20;i++){
        await new Promise(resolve=>{setTimeout(resolve,20);});
        const busy=await db.prepare("SELECT 1 AS pending FROM rfq WHERE notification IN ('waiting','sending') OR mail='sending' OR (mail='waiting' AND mail_tries=0)").first();
        if(!busy){break;}
      }
    }
    return {code:r.status,...data};
  }
  /** A request as the command line tool sends it: a key, no cookie and no origin. */
  async function agent(token,action,body={},headers={}){
    const r=await mf.dispatchFetch(origin+'/api/agent/'+action,{method:'POST',headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:null),...headers},body:JSON.stringify(body)});
    return {code:r.status,...await r.json()};
  }
  async function maintain(){const worker=await mf.getWorker();await worker.scheduled({scheduledTime:Date.now(),cron:'*/5 * * * *'});}
  const as=async(name,run)=>{const last=person;person=name;try{return await run();}finally{person=last;}};
  return {mf,db,api,agent,as,maintain,settings};
}
