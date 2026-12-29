// The enquiry inbox, read by the console and by assistants.
import {audit,fail,json,openSealed,sql} from './common.mjs';

export const fields="seq,reference,received,items,state,notification,signal,attempts,next_try,sent_at,mail,mail_note,mail_at,consent_version IN ('quick-1','quick-2') AS quick";
// Without a bound WeChat nothing waits for it: the email is the notice.
export const attention="(((SELECT confirmed FROM wechat WHERE id=1) IS NOT NULL AND notification IN ('waiting','deferred','failed')) OR mail='failed')";
const states=new Set(['new','following','quoted','closed']);
export function reference(raw){
  const ref=String(raw||'');
  if(!/^LS-\d{6}-[0-9A-F]{10}$/.test(ref)){fail(400,'reference');}
  return ref;
}
export async function listInquiries(env,body){
  const clauses=['test=0'],args=[];
  if(states.has(body.state)){
    clauses.push('state=?');args.push(body.state);
  }else if(body.state==='attention'){clauses.push(attention);}
  if(Number.isSafeInteger(body.before)&&body.before>0){clauses.push('seq<?');args.push(body.before);}
  if(body.ref){
    const ref=String(body.ref).trim().toUpperCase();
    if(!/^[A-Z0-9-]{2,26}$/.test(ref)){fail(400,'reference');}
    clauses.push('reference LIKE ?');args.push('%'+ref+'%');
  }
  const rows=await sql(env.DB,'SELECT '+fields+' FROM rfq WHERE '+clauses.join(' AND ')+' ORDER BY seq DESC LIMIT 21',...args).all();
  return json({orders:rows.results.slice(0,20),more:rows.results.length>20});
}
export async function inquiryDetail(env,body){
  const ref=reference(body.reference);
  const row=await sql(env.DB,'SELECT '+fields+',details,consent_version AS consent,(SELECT number FROM deal WHERE inquiry=rfq.reference) AS job FROM rfq WHERE reference=? AND test=0',ref).first();
  if(!row){fail(404,'missing');}
  row.details=await openSealed(env,'order:'+ref,row.details);
  return json({order:row});
}
/** An assistant may only take on a new enquiry. The log names it, because the enquiry then leaves the "new" list. */
export async function takeInquiry(env,who,body){
  const ref=reference(body.reference);
  const row=await sql(env.DB,"UPDATE rfq SET state='following' WHERE reference=? AND state='new' AND test=0 RETURNING seq",ref).first();
  if(!row){
    // Asked again after a lost answer.
    const now=await sql(env.DB,'SELECT state FROM rfq WHERE reference=? AND test=0',ref).first();
    if(now?.state==='following'){return json({ok:true,state:'following',repeated:true});}
    fail(now?409:404,now?'stale':'missing');
  }
  await audit(env,who,'inquiry_taken',ref).run();
  return json({ok:true,state:'following'});
}
export async function setInquiryState(env,body){
  const ref=reference(body.reference),state=String(body.state||'');
  if(!states.has(state)){fail(400,'invalid_status');}
  const updated=await sql(env.DB,'UPDATE rfq SET state=? WHERE reference=? AND test=0 RETURNING state',state,ref).first();
  if(!updated){fail(404,'missing');}
  return json({ok:true,state:updated.state});
}
