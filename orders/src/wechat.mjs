// Sends notices straight to Tencent, without a relay service in between. Two official ways:
//   test   the WeChat Official Accounts test account, which reaches the owner's personal WeChat
//   group  the address of a message push in an internal WeCom group
// Neither ever receives anything a customer wrote.
import {boundedResponse,fail,json,now,openSealed,seal,sql} from './common.mjs';

const platform='https://api.weixin.qq.com/cgi-bin/',group='https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=';
const groupAddress=/^https:\/\/qyapi\.weixin\.qq\.com\/cgi-bin\/webhook\/send\?key=([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})$/i;
const holders=['{{what.DATA}}','{{code.DATA}}','{{time.DATA}}'];

/** Null means that no usable answer arrived. */
async function ask(url,body){
  try{
    return await boundedResponse(await fetch(url,{
      method:body?'POST':'GET',headers:{'content-type':'application/json'},body:body&&JSON.stringify(body),
      redirect:'manual',signal:AbortSignal.timeout(8000)
    }));
  }catch{return null;}
}
const reasons={40_013:'wechat_account',40_125:'wechat_account',41_004:'wechat_account',40_164:'wechat_address',89_503:'wechat_address',
  40_003:'wechat_unfollowed',43_004:'wechat_unfollowed',40_037:'wechat_template',47_003:'wechat_template',93_000:'group_gone'};
function outcome(data){
  if(data?.errcode===0){return {state:'confirmed'};}
  // No answer, a busy system or a limit: worth another try. Everything else needs a person.
  if(!data||typeof data.errcode!=='number'||data.errcode===-1){return {state:'deferred',reason:'gateway'};}
  if(data.errcode===45_009||data.errcode===45_011){return {state:'deferred',reason:'quota'};}
  return {state:'failed',reason:reasons[data.errcode]||'wechat_declined'};
}

/** An access token lasts two hours. It is kept sealed, so that a notice needs one request in place of two. */
async function accessToken(env,{appid,secret},renew=false){
  const row=renew?null:await sql(env.DB,"SELECT body FROM setting WHERE name='wechat-token' AND updated>?",now()).first();
  if(row){
    const saved=await openSealed(env,'wechat-token',row.body);
    if(saved.appid===appid){return {token:saved.token};}
  }
  let data=await ask(platform+'stable_token',{grant_type:'client_credential',appid,secret});
  if(!data?.access_token&&!reasons[data?.errcode]){
    data=await ask(platform+'token?'+new URLSearchParams({grant_type:'client_credential',appid,secret}));
  }
  if(!data?.access_token){return {reason:outcome(data).reason};}
  await sql(env.DB,"INSERT INTO setting(name,body,updated) VALUES('wechat-token',?,?) ON CONFLICT(name) DO UPDATE SET body=excluded.body,updated=excluded.updated",
    await seal(env,'wechat-token',{appid,token:data.access_token}),now()+Math.max(60,Number(data.expires_in||0)-600)).run();
  return {token:data.access_token};
}
const stale=new Set([40_001,40_014,42_001]);
async function platformCall(env,account,path,body){
  for(const renew of [false,true]){
    const {token,reason}=await accessToken(env,account,renew);
    if(!token){return {reason};}
    const data=await ask(platform+path+'?access_token='+encodeURIComponent(token),body);
    if(renew||!stale.has(data?.errcode)){return {data};}
  }
  return {};
}
/** `key` marks repeats of the same notice, which WeChat then delivers once. */
export async function send(env,channel,{what,code,time,url,key}){
  if(channel.kind==='group'){
    return outcome(await ask(group+channel.key,{msgtype:'text',text:{content:[what,code,time,url].filter(Boolean).join('\n')}}));
  }
  const {data,reason}=await platformCall(env,channel,'message/template/send',{
    touser:channel.openid,template_id:channel.template,url,client_msg_id:key,
    data:{what:{value:what},code:{value:code},time:{value:time}}
  });
  return reason?{state:reason==='gateway'||reason==='quota'?'deferred':'failed',reason}:outcome(data);
}

/** Checks what the owner entered and finds out who can be reached. */
export async function prepare(env,body){
  if(body.kind==='group'){
    const key=groupAddress.exec(String(body.address||'').trim())?.[1];
    if(!key){fail(400,'group_address');}
    return [{kind:'group',key:key.toLowerCase()}];
  }
  const appid=String(body.appid||'').trim(),secret=String(body.secret||'').trim();
  if(!/^wx[a-z0-9]{16}$/.test(appid)||!/^[a-f0-9]{32}$/.test(secret)){fail(400,'wechat_account');}
  const account={kind:'test',appid,secret};
  const {data:people,reason}=await platformCall(env,account,'user/get');
  if(reason||!people||people.errcode){fail(502,reason||outcome(people).reason);}
  // Whoever follows the test account gets a code of their own. The code that comes back decides who is notified.
  const followers=(people.data?.openid||[]).slice(0,5);
  if(!followers.length){fail(409,'wechat_no_follower');}
  const {data:list}=await platformCall(env,account,'template/get_all_private_template');
  const template=list?.template_list?.find(item=>holders.every(holder=>String(item.content).includes(holder)))?.template_id;
  if(!template){fail(409,'wechat_no_template');}
  return followers.map(openid=>({...account,template,openid}));
}
export const accepted=result=>result.state==='confirmed'?json({ok:true}):fail(502,result.reason);
