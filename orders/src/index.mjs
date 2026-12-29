import admin from '../admin/index.html?raw';
import app from '../admin/app.js?raw';
import kit from '../admin/kit.js?raw';
import business from '../admin/business.js?raw';
import quote from '../admin/quote.js?raw';
import access from '../admin/access.js?raw';
import styles from '../admin/style.css?raw';
import moneySource from './money.mjs?raw';
import productSource from './products.mjs?raw';
import {fail,json,Problem} from './common.mjs';
import {manage} from './manager.mjs';
import {receive} from './intake.mjs';
import {deliverMail} from './mail.mjs';
import {maintain} from './notify.mjs';

const pages=new Map([
  ['/admin/',[admin,'text/html']],
  ['/admin/style.css',[styles,'text/css']],
  ...Object.entries({app,kit,business,quote,access,money:moneySource,products:productSource}).map(([name,body])=>['/admin/'+name+'.js',[body,'text/javascript']])
]);
function asset(body,type) {
  return new Response(body,{headers:{
    'content-type':type+'; charset=utf-8','cache-control':'private, no-store',
    'content-security-policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; object-src 'none'; form-action 'none'; frame-ancestors 'none'",
    'permissions-policy':'microphone=(), camera=(), geolocation=()',
    'referrer-policy':'no-referrer','x-frame-options':'DENY','x-content-type-options':'nosniff',
    'x-robots-tag':'noindex, nofollow, noarchive'
  }});
}
export async function handler(request,env,ctx) {
  const url=new URL(request.url);
  const path=url.pathname,method=request.method;
  const origin=request.headers.get('origin');
  const quick=path==='/api/inquiries/quick';
  const intake=quick||path==='/api/inquiries';
  const publicForm=intake&&origin===env.SHOP_ORIGIN;
  const cors={'access-control-allow-origin':env.SHOP_ORIGIN,'vary':'Origin'};
  let response;
  try{
    if(method==='GET'&&(path==='/'||path==='/admin')){return Response.redirect(url.origin+'/admin/',302);}
    if(method==='GET'&&pages.has(path)){return asset(...pages.get(path));}
    if(method==='GET'&&path==='/api/health'){return json({status:'ok',version:1,quickEnquiry:true});}
    if(publicForm&&method==='OPTIONS'){
      return new Response(null,{status:204,headers:{...cors,'access-control-allow-methods':'POST',
        'access-control-allow-headers':'content-type','access-control-max-age':'600'}});
    }
    if(method!=='POST'){fail(404,'missing');}
    if(intake){
      if(!publicForm){fail(403,'origin');}
      response=await receive(request,env,ctx,quick);
    }else if(path.startsWith('/api/admin/')){
      if(origin!==url.origin || request.headers.get('x-lisheng-console')!=='1'){fail(403,'origin');}
      response=await manage(request,env,ctx,path.slice(11));
    }else {fail(404,'missing');}
  }catch(error){
    if(error?.constructor===Problem){response=json({error:error.message},error.status);}
    else{
      console.error(JSON.stringify({event:'rfq_operation_failed',surface:publicForm?'intake':'manager'}));
      response=json({error:'unavailable'},503);
    }
  }
  if(publicForm){for(const [key,value] of Object.entries(cors)){response.headers.set(key,value);}}
  return response;
}
export default {
  fetch:handler,
  async scheduled(_event,env,ctx){
    ctx.waitUntil(maintain(env).catch(()=>console.error('rfq_maintenance_failed')));
    ctx.waitUntil(deliverMail(env).catch(()=>console.error('rfq_mail_failed')));
  }
};
