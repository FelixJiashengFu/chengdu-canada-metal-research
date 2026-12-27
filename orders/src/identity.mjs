import {fail,now,sql,random,same,sha,quota,remoteIP,json} from './common.mjs';
const seconds=14*86_400;
const cookie=(value,age)=>'__Host-ls='+value+'; Path=/; Max-Age='+age+'; HttpOnly; Secure; SameSite=Lax';
async function session(db,extra={}) {
  const key=random(32);
  await sql(db,'INSERT INTO sessions (digest,expires) VALUES(?,?)',await sha(key),now()+seconds).run();
  return json({ok:true,...extra},200,{'set-cookie':cookie(key,seconds)});
}
export async function authorized(req,env) {
  const value=req.headers.get('cookie')?.match(/(?:^|;\s*)__Host-ls=([a-f0-9]{64})(?:;|$)/)?.[1];
  if(!value){fail(401,'sign_in');}
  const digest=await sha(value);
  const record=await sql(env.DB,'SELECT expires FROM sessions WHERE digest=? AND expires>?',digest,now()).first();
  if(!record){fail(401,'sign_in');}
  return digest;
}
export async function login(req,env,action,body){
  await quota(env,'login',remoteIP(req),900,12);
  if(action==='activate'){
    const ticket=String(body.ticket||'');
    if(!/^[a-f0-9]{64}$/.test(ticket)||!(Number(env.SETUP_EXPIRES)>now())||
       !await same(await sha(ticket),env.SETUP_HASH)){fail(403,'invitation');}
    // The browser generates and displays this random code locally before consuming the invitation.
    const code=String(body.code||'');
    if(!/^[a-f0-9]{40}$/.test(code)){fail(400,'login_code');}
    const saved=await sql(env.DB,'INSERT OR IGNORE INTO owner(id,login_digest,created) VALUES(1,?,?) RETURNING id',await sha(code),now()).first();
    if(!saved){fail(409,'already_set');}
    return session(env.DB);
  }
  const owner=await sql(env.DB,'SELECT login_digest FROM owner WHERE id=1').first();
  const code=String(body.code||'').toLowerCase().replaceAll(/[\s-]/g,'');
  if(!owner||!/^[a-f0-9]{40}$/.test(code)||!await same(owner.login_digest,await sha(code))){fail(403,'login_code');}
  return session(env.DB);
}
export async function logout(env,digest) {
  await sql(env.DB,'DELETE FROM sessions WHERE digest=?',digest).run();
  return json({ok:true},200,{'set-cookie':cookie('',0)});
}
export async function rotate(env,digest,body) {
  const code=String(body.code||'');
  if(!/^[a-f0-9]{40}$/.test(code)){fail(400,'login_code');}
  await env.DB.batch([
    sql(env.DB,'UPDATE owner SET login_digest=? WHERE id=1',await sha(code)),
    sql(env.DB,'DELETE FROM sessions WHERE digest<>?',digest)
  ]);
  return json({ok:true});
}
