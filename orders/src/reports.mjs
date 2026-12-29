import {audit,BEIJING,day,fail,json,now,openOr,openSealed,seal,sql,text,today} from './common.mjs';
import {net,openStages,previewLists,previewQuery} from './deals.mjs';
import {ownerOnly} from './identity.mjs';
import {decimal} from './money.mjs';
import {products} from './products.mjs';

const month=column=>"strftime('%Y-%m',"+column+'+'+BEIJING+",'unixepoch')";
/** The first screen: what needs attention now. */
export async function overview(env,who,body={}){
  const date=today(),includeLists=body.preview===true;
  const [counts,due,owing,fresh,preview]=await env.DB.batch([
    sql(env.DB,'SELECT stage,COUNT(*) AS n FROM deal GROUP BY stage'),
    sql(env.DB,'SELECT COUNT(*) AS n,COALESCE(SUM(assignee=?),0) AS mine FROM deal WHERE due IS NOT NULL AND due<=? AND '+openStages,who.id,date),
    sql(env.DB,"SELECT currency,SUM(total-paid) AS amount,COUNT(*) AS n FROM (SELECT currency,total,(SELECT "+net+" FROM payment WHERE deal=quote.deal AND voided IS NULL) AS paid FROM quote WHERE state='accepted') WHERE total>paid GROUP BY currency"),
    sql(env.DB,"SELECT COUNT(*) AS n FROM rfq WHERE state='new' AND test=0"),
    ...(includeLists?[previewQuery(env,date)]:[])
  ]);
  const stages=Object.fromEntries(counts.results.map(r=>[r.stage,r.n]));
  const summary={today:date,stages,due:due.results[0],owing:owing.results,fresh:fresh.results[0].n};
  if(!includeLists){return json(summary);}
  const active=counts.results.reduce((n,r)=>['done','lost'].includes(r.stage)?n:n+r.n,0);
  return json({...summary,...await previewLists(env,preview.results,date,summary.due.n,active)});
}
export async function report(env,who,body){
  const from=day(body.from,true),to=day(body.to,true);
  if(from>to||Date.parse(to)-Date.parse(from)>800*86_400_000){fail(400,'date');}
  const start=Date.parse(from)/1000-BEIJING,end=Date.parse(to)/1000-BEIJING+86_400;
  const [sources,sent,agreed,received,lost,agreedMonths,paidMonths]=await env.DB.batch([
    sql(env.DB,'SELECT source,COUNT(*) AS n,SUM(EXISTS(SELECT 1 FROM quote WHERE deal=deal.id AND state=\'accepted\')) AS won FROM deal WHERE created>=? AND created<? GROUP BY source ORDER BY n DESC',start,end),
    sql(env.DB,'SELECT currency,COUNT(*) AS n,SUM(total) AS amount FROM quote WHERE sent>=? AND sent<? GROUP BY currency',start,end),
    sql(env.DB,"SELECT currency,COUNT(*) AS n,SUM(total) AS amount FROM quote WHERE state='accepted' AND decided>=? AND decided<? GROUP BY currency",start,end),
    sql(env.DB,'SELECT currency,COUNT(*) AS n,'+net+' AS amount FROM payment WHERE voided IS NULL AND paid_on>=? AND paid_on<=? GROUP BY currency',from,to),
    sql(env.DB,"SELECT COUNT(*) AS n FROM deal WHERE stage='lost' AND closed>=? AND closed<?",start,end),
    sql(env.DB,'SELECT '+month('decided')+" AS month,currency,SUM(total) AS amount FROM quote WHERE state='accepted' AND decided>=? AND decided<? GROUP BY month,currency",start,end),
    sql(env.DB,'SELECT substr(paid_on,1,7) AS month,currency,'+net+' AS amount FROM payment WHERE voided IS NULL AND paid_on>=? AND paid_on<=? GROUP BY month,currency',from,to)
  ]);
  return json({from,to,sources:sources.results,sent:sent.results,agreed:agreed.results,received:received.results,lost:lost.results[0].n,
    agreedMonths:agreedMonths.results,paidMonths:paidMonths.results});
}

const defaults={rate:'13',validDays:15,leadTime:'',payment:'',terms:'',english:{leadTime:'',payment:'',terms:''},prices:{},reminder:false};
const wording=s=>({leadTime:text(s?.leadTime??'',200),payment:text(s?.payment??'',400,false,true),terms:text(s?.terms??'',2000,false,true)});
export async function readSettings(env){
  const row=await sql(env.DB,"SELECT body,updated FROM setting WHERE name='console'").first();
  return row?{...defaults,...await openSealed(env,'setting:console',row.body)}:defaults;
}
export async function saveSettings(env,who,body){
  ownerOnly(who);
  const s=body.settings||{},prices={};
  if(typeof s.prices!=='object'||s.prices===null){fail(400,'invalid_fields');}
  for(const [id,price] of Object.entries(s.prices)){
    if(!Object.hasOwn(products,id)){fail(400,'items');}
    const value=text(price,20);
    if(value){if(decimal(value,4)===null){fail(400,'amount');}prices[id]=value;}
  }
  const rate=text(s.rate??'',6);
  if(rate&&(decimal(rate,2)===null||decimal(rate,2)>10_000n)){fail(400,'amount');}
  if(!Number.isInteger(s.validDays)||s.validDays<1||s.validDays>365){fail(400,'invalid_fields');}
  const value={rate,validDays:s.validDays,...wording(s),english:wording(s.english),prices,reminder:s.reminder===true};
  await env.DB.batch([
    sql(env.DB,"INSERT INTO setting(name,body,updated) VALUES('console',?,?) ON CONFLICT(name) DO UPDATE SET body=excluded.body,updated=excluded.updated",
      await seal(env,'setting:console',value),now()),
    // The scheduled task reads this flag without opening the sealed settings.
    sql(env.DB,"INSERT INTO setting(name,body,updated) VALUES('reminder',?,?) ON CONFLICT(name) DO UPDATE SET body=excluded.body,updated=excluded.updated",value.reminder?'on':'off',now()),
    audit(env,who,'settings_changed')
  ]);
  return json({ok:true});
}
export async function auditLog(env,who){
  ownerOnly(who);
  const rows=await sql(env.DB,"SELECT audit.id,at,action,CASE WHEN action IN ('invited','member_changed','member_disabled','agent_added','agent_ended') THEN (SELECT name FROM member WHERE id=audit.target) ELSE target END AS target,member.name AS by FROM audit LEFT JOIN member ON member.id=audit.member ORDER BY audit.id DESC LIMIT 60").all();
  return json({entries:rows.results});
}

const tables={
  customers:['SELECT id,details,created,erased FROM customer WHERE id>? ORDER BY id LIMIT 41','customer:'],
  deals:['SELECT id,number,customer,inquiry,source,stage,due,created,closed,details FROM deal WHERE id>? ORDER BY id LIMIT 41','deal:'],
  quotes:['SELECT id,(SELECT number FROM deal WHERE id=quote.deal) AS job,number,state,currency,total,valid_until,created,sent,decided,details FROM quote WHERE id>? ORDER BY id LIMIT 41','quote:'],
  payments:['SELECT id,(SELECT number FROM deal WHERE id=payment.deal) AS job,kind,amount,currency,paid_on,created,voided,details FROM payment WHERE id>? ORDER BY id LIMIT 41','payment:']
};
/** A readable copy for the owner's own backup, fetched page by page. */
export async function exportPage(env,who,body){
  ownerOnly(who);
  if(!Object.hasOwn(tables,body.table)){fail(400,'invalid_fields');}
  const after=Number.isSafeInteger(body.after)&&body.after>0?body.after:0,[query,label]=tables[body.table];
  if(!after){await audit(env,who,'exported',body.table).run();}
  const rows=(await sql(env.DB,query,after).all()).results;
  const page=await Promise.all(rows.slice(0,40).map(async row=>({...row,details:row.details?await openOr(env,label+row.id,row.details,null):null})));
  return json({rows:page,next:rows.length>40?page.at(-1).id:null});
}
