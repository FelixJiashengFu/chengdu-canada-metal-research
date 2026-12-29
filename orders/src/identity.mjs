import {audit,fail,json,now,quota,random,remoteIP,same,sha,sql,text,whole} from './common.mjs';
const seconds=14*86_400;
const cookie=(value,age)=>'__Host-ls='+value+'; Path=/; Max-Age='+age+'; HttpOnly; Secure; SameSite=Lax';
const codeFormat=/^[a-f0-9]{40}$/;
const ticketFormat=/^[a-f0-9]{64}$/;
const inviteAge=48*3600;

export async function session(env,member,extra={}) {
  const key=random(32);
  await env.DB.batch([
    sql(env.DB,'INSERT INTO sessions (digest,expires,member) VALUES(?,?,?)',await sha(key),now()+seconds,member),
    sql(env.DB,'UPDATE member SET seen=? WHERE id=?',now(),member)
  ]);
  return json({ok:true,...extra},200,{'set-cookie':cookie(key,seconds)});
}
/** Returns the signed-in person. A disabled account loses access at its next request. */
export async function authorized(req,env) {
  const value=req.headers.get('cookie')?.match(/(?:^|;\s*)__Host-ls=([a-f0-9]{64})(?:;|$)/)?.[1];
  if(!value){fail(401,'sign_in');}
  const digest=await sha(value);
  const found=await sql(env.DB,
    'SELECT member.id,name,role FROM sessions JOIN member ON member.id=sessions.member WHERE digest=? AND expires>? AND active=1',
    digest,now()).first();
  if(!found){fail(401,'sign_in');}
  return {...found,digest};
}
export const ownerOnly=who=>{if(who.role!=='owner'){fail(403,'owner_only');}};

async function validTicket(ticket,digest,expires){
  return ticketFormat.test(ticket)&&Boolean(digest)&&Number(expires)>now()&&same(await sha(ticket),digest);
}
export async function login(req,env,action,body){
  await quota(env,'login',remoteIP(req),900,12);
  if(action==='activate'){return activate(env,body);}
  const code=String(body.code||'').toLowerCase().replaceAll(/[\s-]/g,'');
  // Codes are 160 random bits, so looking up the digest reveals nothing that can be guessed.
  const found=codeFormat.test(code)?await sql(env.DB,'SELECT id FROM member WHERE login_digest=? AND active=1',await sha(code)).first():null;
  if(!found){fail(403,'login_code');}
  return session(env,found.id);
}
async function activate(env,body){
  const ticket=String(body.ticket||'');
  // The browser generates and displays this random code locally before consuming the invitation.
  const code=String(body.code||'');
  if(!ticketFormat.test(ticket)){fail(403,'invitation');}
  if(!codeFormat.test(code)){fail(400,'login_code');}
  const digest=await sha(ticket),login_digest=await sha(code);
  if(await validTicket(ticket,env.SETUP_HASH,env.SETUP_EXPIRES)){
    const saved=await sql(env.DB,
      "INSERT INTO member(id,name,role,login_digest,created) SELECT 1,'负责人','owner',?,? WHERE NOT EXISTS (SELECT 1 FROM member) RETURNING id",
      login_digest,now()).first();
    if(!saved){fail(409,'already_set');}
    return session(env,1);
  }
  if(await validTicket(ticket,env.RESET_HASH,env.RESET_EXPIRES)){
    // Recovery for a lost code. Only someone with Cloudflare access can create this ticket, and it works once.
    const claimed=await sql(env.DB,
      "INSERT INTO setting(name,body,updated) VALUES('reset',?,?) ON CONFLICT(name) DO UPDATE SET body=excluded.body,updated=excluded.updated WHERE body<>excluded.body RETURNING name",
      digest,now()).first();
    if(!claimed){fail(409,'already_set');}
    await env.DB.batch([
      sql(env.DB,"UPDATE member SET login_digest=?,active=1,role='owner' WHERE id=1",login_digest),
      ...signOutEverywhere(env,1),
      audit(env,{id:1},'access_reset')
    ]);
    return session(env,1);
  }
  const joined=await sql(env.DB,"DELETE FROM ticket WHERE digest=? AND kind='join' AND expires>? RETURNING member",digest,now()).first();
  if(!joined){fail(403,'invitation');}
  const [saved]=await env.DB.batch([
    sql(env.DB,'UPDATE member SET login_digest=? WHERE id=? AND active=1 RETURNING id',login_digest,joined.member),...signOutEverywhere(env,joined.member)]);
  if(!saved.results.length){fail(403,'invitation');}
  return session(env,joined.member);
}
/** Ends open sessions and removes bound devices. */
const signOutEverywhere=(env,member)=>[
  sql(env.DB,'DELETE FROM sessions WHERE member=?',member),
  sql(env.DB,'DELETE FROM passkey WHERE member=?',member)
];
export async function logout(env,who) {
  await sql(env.DB,'DELETE FROM sessions WHERE digest=?',who.digest).run();
  return json({ok:true},200,{'set-cookie':cookie('',0)});
}
/** Someone who had the old code may also have bound a device, so devices are removed unless the person keeps them. */
export async function rotate(env,who,body) {
  const code=String(body.code||'');
  if(!codeFormat.test(code)){fail(400,'login_code');}
  await env.DB.batch([
    sql(env.DB,'UPDATE member SET login_digest=? WHERE id=?',await sha(code),who.id),
    sql(env.DB,'DELETE FROM sessions WHERE member=? AND digest<>?',who.id,who.digest),
    sql(env.DB,'DELETE FROM passkey WHERE member=? AND ?',who.id,Number(body.keepDevices!==true)),
    audit(env,who,'code_changed')
  ]);
  return json({ok:true});
}

export async function members(env){
  const rows=await sql(env.DB,
    'SELECT id,name,role,active,created,seen,login_digest IS NOT NULL AS joined,(SELECT COUNT(*) FROM passkey WHERE member=member.id) AS passkeys FROM member ORDER BY id').all();
  return json({members:rows.results});
}
/** Creates a colleague, or a fresh link for one who has not joined, or has lost the code or a device. */
export async function invite(env,who,body){
  ownerOnly(who);
  await quota(env,'invite','owner',3600,20);
  let id=body.id;
  if(id===undefined){
    const saved=await sql(env.DB,"INSERT INTO member(name,role,created) SELECT ?,'staff',? WHERE (SELECT COUNT(*) FROM member WHERE active=1)<20 RETURNING id",
      text(body.name,30,true),now()).first();
    if(!saved){fail(409,'too_many_members');}
    id=saved.id;
  }else if(id===1||!await sql(env.DB,'SELECT 1 AS found FROM member WHERE id=? AND active=1',Number(id)).first()){fail(404,'missing');}
  const ticket=random(32),expires=now()+inviteAge;
  await env.DB.batch([
    sql(env.DB,"DELETE FROM ticket WHERE kind='join' AND member=?",id),
    // The old code and devices stop working now, not only when the new link is opened.
    sql(env.DB,'UPDATE member SET login_digest=NULL WHERE id=?',id),...signOutEverywhere(env,id),
    sql(env.DB,"INSERT INTO ticket(digest,kind,member,expires) VALUES(?,'join',?,?)",await sha(ticket),id,expires),
    audit(env,who,'invited',id)
  ]);
  return json({ok:true,id,ticket,expires});
}
export async function changeMember(env,who,body){
  ownerOnly(who);
  const id=whole(body.id),name=text(body.name,30,true);
  if(!await sql(env.DB,'SELECT 1 AS found FROM member WHERE id=?',id).first()){fail(404,'missing');}
  if(body.active===false){
    if(id===1){fail(409,'owner_required');}
    await env.DB.batch([
      sql(env.DB,'UPDATE member SET name=?,active=0,login_digest=NULL WHERE id=?',name,id),
      ...signOutEverywhere(env,id),sql(env.DB,'DELETE FROM ticket WHERE member=?',id),audit(env,who,'member_disabled',id)
    ]);
    return json({ok:true});
  }
  const saved=await sql(env.DB,'UPDATE member SET name=?,active=CASE WHEN ? THEN 1 ELSE active END WHERE id=? AND (active=1 OR ?=0 OR (SELECT COUNT(*) FROM member WHERE active=1)<20) RETURNING id',
    name,Number(body.active===true),id,Number(body.active===true)).first();
  if(!saved){fail(409,'too_many_members');}
  await audit(env,who,'member_changed',id).run();
  return json({ok:true});
}
