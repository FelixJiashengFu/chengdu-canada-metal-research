import { createHash,randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Miniflare, convertV4MiniflareOptions, Response as CFResponse } from 'miniflare';

export const origin='https://inbox.test';
export const shop='https://shop.test';
export const ticket=randomBytes(32).toString('hex');
export const ownerCode=randomBytes(20).toString('hex');
export const applicationKey='SCT55TA-'+randomBytes(20).toString('hex');

export function example(){
  return {
    requestId:crypto.randomUUID(),name:'测试客户',contact:'sample@example.org',method:'email',
    project:'示例项目',delivery:'2027-02-15',location:'Toronto',notes:'只用于本机测试',
    rows:[{id:'R1',quantity:'4.2',spec:'图纸 XR3',unit:'m'}],language:'zh',policy:'rfq-1',
    website:'',consent:true,token:'local-challenge'
  };
}
export async function setup(host=shop){
  const settings={messages:[],mode:'ok',reply:0};
  const mf=new Miniflare(convertV4MiniflareOptions({
    cf:false,
    modules:true,scriptPath:'.cloudflare/output/v1/workers/default/bundle/index.js',
    compatibilityDate:'2026-12-17',d1Databases:['DB'],bindings:{
      SHOP_ORIGIN:host,INBOX_ORIGIN:origin,SETUP_HASH:createHash('sha256').update(ticket).digest('hex'),
      SETUP_EXPIRES:String(Math.floor(Date.now()/1000)+5000),
      DATA_KEY:randomBytes(32).toString('base64'),RATE_KEY:randomBytes(32).toString('base64'),
      TURNSTILE_SECRET:'for-local-tests-only'
    },
    outboundService:async req=>{
      const url=new URL(req.url);
      if(url.hostname==='challenges.cloudflare.com'){
        const form=new URLSearchParams(await req.text());
        return CFResponse.json({success:form.get('response')==='local-challenge',
          action:'lisheng_rfq',hostname:new URL(host).hostname});
      }
      if(url.hostname==='sctapi.ftqq.com'&&url.pathname==='/push'){
        return CFResponse.json({data:{wxstatus:JSON.stringify({errcode:settings.reply})}});
      }
      if(url.hostname==='sctapi.ftqq.com'&&url.pathname==='/'+applicationKey+'.send'){
        const form=Object.fromEntries(new URLSearchParams(await req.text()));settings.messages.push(form);
        if(settings.mode==='quota'){return CFResponse.json({code:429,message:'限额'},{status:429});}
        if(settings.mode==='offline'){return new CFResponse('gateway error',{status:503});}
        if(settings.mode==='decline'){return CFResponse.json({code:400,message:'invalid'});}
        if(settings.mode==='unknown'){return new CFResponse('incomplete');}
        return CFResponse.json({code:0,data:{pushid:'offline',readkey:'example'}});
      }
      throw new Error('Unexpected outbound request');
    }
  }));
  const db=await mf.getD1Database('DB');
  const schema=await readFile('schema.sql','utf8');
  try {
    for(const s of schema.replaceAll(/^--.*$/gm,'').split(';')){if(s.trim()){await db.prepare(s).run();}}
  }catch(error){await mf.dispose();throw error;}
  let cookie='';
  async function api(action,body={},auth=true){
    const admin=action!=='inquiries'&&action!=='inquiries/quick';
    const route=admin?'/api/admin/'+action:'/api/'+action;
    const headers={'content-type':'application/json','origin':admin?origin:host,'x-lisheng-console':'1'};
    if(admin&&auth&&cookie){headers.cookie=cookie;}
    const r=await mf.dispatchFetch(origin+route,{method:'POST',headers,body:JSON.stringify(body)});
    if(r.headers.has('set-cookie')){cookie=r.headers.get('set-cookie').split(';')[0];}
    const data=await r.json();
    if(['confirm','inquiries','inquiries/quick'].includes(action)&&data.ok && settings.messages.length>0){
      for(let i=0;i<20;i++){
        await new Promise(resolve=>{setTimeout(resolve,20);});
        const busy=await db.prepare("SELECT 1 AS pending FROM rfq WHERE notification IN ('waiting','sending')").first();
        if(!busy){break;}
      }
    }
    return {code:r.status,...data};
  }
  async function maintain(){const worker=await mf.getWorker();await worker.scheduled({scheduledTime:Date.now(),cron:'*/5 * * * *'});}
  return {mf,db,api,maintain,settings};
}
