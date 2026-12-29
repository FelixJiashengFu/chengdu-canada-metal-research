import {createAgent,decideProposal,endAgent,listAgents,openProposals} from './agents.mjs';
import {audit,fail,json,now,openSealed,quota,readJSON,sql} from './common.mjs';
import {customerView,eraseCustomer,listCustomers,saveCustomer} from './customers.mjs';
import {convert,createDeal,dealView,deleteDeal,followUp,listDeals,moveDeal,saveDeal} from './deals.mjs';
import {authorized,changeMember,invite,login,logout,members,ownerOnly,rotate} from './identity.mjs';
import {attention,inquiryDetail,listInquiries,reference,setInquiryState} from './inbox.mjs';
import {mailOn,mailStatus,sendAgain,switchMail,testMail} from './mail.mjs';
import {beginPair,confirmPair,deliver,testWechat} from './notify.mjs';
import {passkeys,register,registerOptions,removePasskey,signin,signinOptions} from './passkey.mjs';
import {addPayment,moveQuote,quoteView,saveQuote,voidPayment} from './quotes.mjs';
import {auditLog,exportPage,overview,readSettings,report,saveSettings} from './reports.mjs';
import {attendance,attendanceStatus,punch,saveSite} from './attendance.mjs';

// Everything here needs a signed-in person. Handlers that only the owner may use check it themselves.
const actions={
  overview,
  attendance,'attendance-status':attendanceStatus,'attendance-punch':punch,'attendance-site-save':saveSite,
  members,
  invite,'member-save':changeMember,
  'passkeys':(env,who)=>passkeys(env,who),'passkey-options':(env,who)=>registerOptions(env,who),
  'passkey-add':register,'passkey-remove':removePasskey,
  convert,'deals':listDeals,'deal':(env,who,body)=>dealView(env,body),'deal-new':createDeal,
  'deal-save':saveDeal,'deal-follow':followUp,'deal-move':moveDeal,'deal-delete':deleteDeal,
  'customers':(env,who,body)=>listCustomers(env,body),'customer':(env,who,body)=>customerView(env,body),
  'customer-save':saveCustomer,'customer-erase':eraseCustomer,
  'quote':(env,who,body)=>quoteView(env,body),'quote-save':saveQuote,'quote-move':moveQuote,
  'payment-add':addPayment,'payment-void':voidPayment,
  'detail':(env,who,body)=>inquiryDetail(env,body),'update':(env,who,body)=>setInquiryState(env,body),
  'agents':(env,who)=>listAgents(env,who),'agent-new':createAgent,'agent-end':endAgent,
  'proposals':env=>openProposals(env),'proposal-decide':decideProposal,
  'mail-switch':switchMail,'mail-test':(env,who)=>testMail(env,who),
  report,'settings':async env=>json({settings:await readSettings(env)}),'settings-save':saveSettings,
  'audit':(env,who)=>auditLog(env,who),'export':exportPage
};
// Form lengths count characters. A full Chinese job can exceed 128 KiB on the
// wire even within all 100 line, 20 contact and individual field limits.
const formKiB=new Map([['deal-new',160],['deal-save',160],['quote-save',160],['settings-save',128],['customer-save',16]]);
// New business actions are not implicitly available to attendance-only staff.
const personal=new Set(['status','members','logout','rotate','passkeys','passkey-options','passkey-add','passkey-remove',
  'attendance-status','attendance','attendance-punch']);

async function status(env,who){
  if(who.attendanceOnly){return json({ok:true,me:{id:who.id,name:who.name,role:who.role,attendanceOnly:true}});}
  // The navigation bar refreshes on every screen. Read all values in one trip.
  const config=await sql(env.DB,
    "SELECT active_key,confirmed,expiry,failures,(SELECT COUNT(*) FROM proposal WHERE state='open') AS proposals,"+mailOn+" AS mail,counts.*"+
    " FROM wechat CROSS JOIN (SELECT COUNT(*) AS total, COALESCE(SUM(state='new'),0) AS fresh,"+
    "COALESCE(SUM("+attention+"),0) AS attention FROM rfq WHERE test=0) counts WHERE wechat.id=1").first();
  const way=config.active_key?(await openSealed(env,'wechat',config.active_key)).kind:null;
  return json({ok:true,me:{id:who.id,name:who.name,role:who.role},confirmed:config.confirmed,pending:config.expiry>now()&&config.failures<5?config.expiry:null,
    way,mail:await mailStatus(env,config.mail),proposals:config.proposals,total:config.total,fresh:config.fresh,attention:config.attention});
}
export async function manage(req,env,ctx,action){
  const data=await readJSON(req,(formKiB.get(action)??8)*1024);
  if(action==='activate'||action==='login'){return login(req,env,action,data);}
  if(action==='passkey-challenge'){return signinOptions(req,env);}
  if(action==='passkey-login'){return signin(req,env,data);}
  const who=await authorized(req,env);
  if(who.attendanceOnly&&!personal.has(action)){fail(403,'attendance_only');}
  if(Object.hasOwn(actions,action)){return actions[action](env,who,data);}
  const origin=new URL(req.url).origin;
  switch(action){
    case 'logout':return logout(env,who);
    case 'rotate':return rotate(env,who,data);
    case 'status':return status(env,who);
    case 'list':return listInquiries(env,data);
    case 'pair':ownerOnly(who);return beginPair(env,data,String(who.id));
    case 'test':ownerOnly(who);return testWechat(env);
    case 'confirm':{
      ownerOnly(who);
      const confirmed=await confirmPair(env,data,String(who.id));
      // Enquiries that came before this were sent by email. Only fresh ones nobody has handled are worth a message now.
      await sql(env.DB,"UPDATE rfq SET notification='confirmed',signal=NULL WHERE notification IN ('waiting','deferred') AND (state<>'new' OR received<?)",now()-86_400).run();
      await audit(env,who,'wechat_bound').run();
      ctx.waitUntil(deliver(env,origin).catch(()=>console.warn('rfq_waiting')));
      return json({ok:true,confirmed});
    }
    case 'unbind':
      ownerOnly(who);
      await audit(env,who,'wechat_unbound').run();
      await env.DB.batch([sql(env.DB,'UPDATE wechat SET active_key=NULL,confirmed=NULL,pending_key=NULL,proof=NULL,expiry=0 WHERE id=1'),
        sql(env.DB,"DELETE FROM setting WHERE name='wechat-token'")]);
      return json({ok:true});
  }
  const ref=reference(data.reference);
  if(action==='inquiry-delete'){
    ownerOnly(who);
    if(data.confirm!==true){fail(400,'confirmation_required');}
    const gone=await sql(env.DB,'DELETE FROM rfq WHERE reference=? AND test=0 AND NOT EXISTS(SELECT 1 FROM deal WHERE inquiry=rfq.reference) RETURNING seq',ref).first();
    if(!gone){fail(409,'has_job');}
    await env.DB.batch([sql(env.DB,'DELETE FROM rfq_contact WHERE reference=?',ref),audit(env,who,'inquiry_deleted',ref)]);
    return json({ok:true});
  }
  if(action==='mail-send'){return sendAgain(env,ref);}
  if(action==='retry'){
    const cfg=await sql(env.DB,'SELECT confirmed FROM wechat WHERE id=1').first();
    if(!cfg?.confirmed){fail(409,'not_bound');}
    await quota(env,'retry','admin',60,4);
    const updated=await sql(env.DB,
      "UPDATE rfq SET notification='waiting',attempts=0,signal=NULL,next_try=? WHERE reference=? AND notification IN ('failed','deferred','waiting') AND test=0 RETURNING seq",
      now(),ref).first();
    if(!updated){fail(409,'not_retryable');}
    await deliver(env,origin,updated.seq);
    return json({ok:true});
  }
  fail(404,'missing');
}
