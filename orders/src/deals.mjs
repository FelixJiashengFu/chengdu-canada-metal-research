import {always,claim,day,fail,json,now,openOr,openSealed,repeated,requestKey,seal,sql,text,today,whole} from './common.mjs';
import {contactList,customerExists,customerFields,customerFromRow,customerMatches,joinCustomer,newCustomer,openCustomer,recognise,sameContact,senderContacts} from './customers.mjs';
import {ownerOnly} from './identity.mjs';
import {decimal} from './money.mjs';
import {products,units} from './products.mjs';
import {agrees,index,lookup,plain} from './search.mjs';

const label=id=>'deal:'+id;
const working=new Set(['preparing','making','shipping','installing','done']);
export const stages=new Set(['following','quoted',...working,'lost']);
const sources=new Set(['web','wechat','phone','visit','referral','other']);
const erased={title:'资料已删除',location:'',delivery:'',notes:'',rows:[],person:null};
const numberFormat=/^YW\d{6}-\d{3,}$/;

export function lineFields(row,priced=false){
  if(!row||typeof row!=='object'){fail(400,'items');}
  const id=text(row.id??'',3),unit=text(row.unit,3,true),quantity=text(row.quantity??'',20);
  if((id&&!Object.hasOwn(products,id))||!Object.hasOwn(units,unit)){fail(400,'items');}
  const name=text(row.name??'',80,!id);
  if((quantity||priced)&&!(decimal(quantity,6)>0n)){fail(400,'quantity');}
  return {id,name,spec:text(row.spec??'',300),quantity,unit};
}
/** Who this job is with, when it is someone other than the main contact in the customer record. */
function personField(raw){
  if(raw===undefined||raw===null){return null;}
  const [contact]=raw.value?contactList([raw]):[{method:'phone',value:''}];
  return {name:text(raw.name,60,true),...contact};
}
function dealFields(data){
  if(!data||typeof data!=='object'||!Array.isArray(data.rows)||data.rows.length>100){fail(400,'items');}
  return {title:text(data.title??'',100),location:text(data.location??'',130),delivery:day(data.delivery??''),
    notes:text(data.notes??'',2000,false,true),rows:data.rows.map(row=>lineFields(row)),person:personField(data.person)};
}
/** The name and address block of a quotation. */
export const addressee=(customer,job)=>({name:job.person?.name||customer.name,company:customer.company,
  contacts:job.person?.value?[{method:job.person.method,value:job.person.value}]:customer.contacts,title:job.title,location:job.location});
const dealIndex=(env,id,d,guard)=>index(env,'deal',id,[d.title,d.location,d.person?.name],d.person?.value?[d.person]:[],guard);
const dealMatches=(query,d)=>agrees(query,[d.title,d.location,d.person?.name],d.person?.value?[d.person]:[]);

/** Events are only ever appended. */
export async function addEvent(env,deal,who,kind,body,[when,...args]=always,key=null){
  return sql(env.DB,'INSERT INTO event(deal,member,at,kind,body,request_key) SELECT ?,?,?,?,?,? WHERE '+when,deal,who.id,now(),kind,await seal(env,'event:'+deal,body),key,...args);
}
/** After a customer asked for removal, nothing new is written into the jobs kept for the accounts. */
export const stillKnown=deal=>{if(deal.details==='-'){fail(409,'already_erased');}return deal;};
function dealQuery(env,number){
  if(!numberFormat.test(String(number||''))){fail(400,'reference');}
  return sql(env.DB,'SELECT * FROM deal WHERE number=?',number);
}
export async function findDeal(env,number){
  const row=await dealQuery(env,number).first();
  if(!row){fail(404,'missing');}
  return row;
}
/** Keep the state shown in the enquiry inbox in step while the original enquiry still exists. */
export const syncInquiry=(env,reference,stage,[when,...args]=always)=>sql(env.DB,'UPDATE rfq SET state=? WHERE reference=? AND '+when,
  stage==='done'||stage==='lost'?'closed':stage==='following'?'following':'quoted',reference||'',...args);

/** An assistant can enter a job, but a person looks after it. */
const responsible=who=>who.level?null:who.id;
/** A person may add a new contact to a known customer. An assistant only names who this job is with. */
async function knownCustomer(env,who,id,fields){
  if(!who.level){return joinCustomer(env,id,fields);}
  const {erased:gone,details:d}=await openCustomer(env,id);
  if(gone){fail(404,'missing');}
  const added=fields.contacts.find(c=>!sameContact(d.contacts,c)),contact=added||fields.contacts[0]||{method:'phone',value:''};
  return {id,steps:[],person:added||fields.name!==d.name?{name:fields.name,...contact}:null};
}
async function activeMember(env,id){
  if(id===null||id===undefined||id===''){return null;}
  const row=await sql(env.DB,'SELECT id FROM member WHERE id=? AND active=1 AND id NOT IN (SELECT member FROM agent)',Number(id)).first();
  if(!row){fail(400,'member');}
  return row.id;
}
/** The job, its index, its first event and a new customer are stored together. */
async function insertDeal(env,who,{customer,steps=[],inquiry=null,key=null,source,details,assignee,due}){
  const prefix='YW'+today().slice(2).replaceAll('-',''),[id,count]=await claim(env,'deal',prefix),number=prefix+'-'+String(count).padStart(3,'0');
  await env.DB.batch([...steps,
    sql(env.DB,"INSERT INTO deal(id,number,request_key,customer,inquiry,source,stage,assignee,due,details,created,updated) VALUES(?,?,?,?,?,?,'following',?,?,?,?,?)",
      id,number,key,customer,inquiry,source,assignee,due||null,await seal(env,label(id),details),now(),now()),
    ...await dealIndex(env,id,details),
    await addEvent(env,id,who,'stage',{to:'following',from:inquiry?'inquiry':source}),
    syncInquiry(env,inquiry,'following')
  ]);
  return number;
}
/** Turn a website enquiry into a tracked job, joining a returning customer when a contact matches. */
export async function convert(env,who,body){
  const reference=String(body.reference||'');
  if(!/^LS-\d{6}-[0-9A-F]{10}$/.test(reference)){fail(400,'reference');}
  const row=await sql(env.DB,'SELECT details,consent_version FROM rfq WHERE reference=? AND test=0',reference).first();
  if(!row){fail(404,'missing');}
  // The first consent text promised removal after 90 days, so keeping more needs the customer's agreement.
  if(row.consent_version.endsWith('-1')&&body.agreed!==true){fail(409,'consent_needed');}
  const existing=async()=>{
    const job=await sql(env.DB,'SELECT number FROM deal WHERE inquiry=?',reference).first();
    return job&&json({error:'already_converted',number:job.number},409);
  };
  const before=await existing();
  if(before){return before;}
  const d=await openSealed(env,'order:'+reference,row.details),contacts=senderContacts(d);
  const fields={name:d.name,company:'',contacts,address:'',notes:'',language:d.language},match=await recognise(env,contacts);
  const customer=match===null?await newCustomer(env,fields):await knownCustomer(env,who,match,fields);
  try{
    const number=await insertDeal(env,who,{customer:customer.id,steps:customer.steps,inquiry:reference,source:'web',assignee:responsible(who),due:today(),
      // A quick enquiry is one message. Its first line names the job until someone gives it a title.
      details:{title:d.project??d.notes.split('\n')[0].slice(0,40),location:d.location??'',delivery:d.delivery??'',notes:d.notes,rows:d.rows.map(r=>({...r,name:''})),person:customer.person||null}});
    return json({ok:true,number,returning:match!==null,attachment:Boolean(d.attachment)},201);
  }catch(error){
    const other=repeated(error)&&await existing();
    if(other){return other;}
    throw error;
  }
}
export async function createDeal(env,who,body){
  const key=requestKey(body.requestId);
  if(!sources.has(body.source)){fail(400,'invalid_fields');}
  const details=dealFields(body.details),due=day(body.due??''),assignee=await activeMember(env,body.assignee===undefined?responsible(who):body.assignee);
  const fields=body.customer&&!body.newCustomer?null:customerFields(body.newCustomer);
  // Only one person with one contact fits on a job. Refusing the rest is better than losing it.
  if(who.level&&body.customer&&fields&&(fields.contacts.length>1||fields.company||fields.address||fields.notes)){fail(400,'one_contact');}
  const existing=()=>sql(env.DB,'SELECT number FROM deal WHERE request_key=?',key).first();
  const before=await existing();
  if(before){return json({ok:true,number:before.number,repeated:true});}
  let customer;
  if(body.customer){
    const id=whole(body.customer);
    if(fields){customer=await knownCustomer(env,who,id,fields);}
    else if((await openCustomer(env,id)).erased){fail(404,'missing');}
    else{customer={id,steps:[]};}
  }else{
    const match=body.separate===true?null:await recognise(env,fields.contacts);
    if(match){return customerExists(env,match);}
    customer=await newCustomer(env,fields);
  }
  try{
    return json({ok:true,number:await insertDeal(env,who,{customer:customer.id,steps:customer.steps,key,source:body.source,
      details:{...details,person:customer.person||details.person},due,assignee})},201);
  }catch(error){
    const other=repeated(error)&&await existing();
    if(other){return json({ok:true,number:other.number,repeated:true});}
    throw error;
  }
}
/** Money received less money returned. Payments that were crossed out do not count. */
export const net="COALESCE(SUM(CASE payment.kind WHEN 'in' THEN payment.amount ELSE -payment.amount END),0)";
export const openStages="stage NOT IN ('done','lost')";
const dueNow='due IS NOT NULL AND due<=? AND '+openStages;
const briefColumns='deal.id,number,deal.customer,stage,assignee,due,deal.created,deal.details,customer.details AS person';
const joinCustomerRow=' FROM deal JOIN customer ON customer.id=deal.customer';
/** Only decode each customer once, even with several jobs for the same customer. */
async function briefRows(env,rows,accept){
  const customers=new Map();
  const result=await Promise.all(rows.map(async({details,person,...row})=>{
    if(!customers.has(row.customer)){customers.set(row.customer,openSealed(env,'customer:'+row.customer,person));}
    const [d,c]=await Promise.all([openOr(env,label(row.id),details,erased),customers.get(row.customer)]);
    if(accept&&!accept(row,d,c)){return null;}
    return {...row,title:d.title,location:d.location,items:d.rows.length,name:d.person?.name||c.name,company:c.company};
  }));
  return result.filter(Boolean);
}
const previewSize=8;
/** Union the two index-ordered shortlists before reading details. No line prices or payment sums are needed on the home screen. */
export function previewQuery(env,date){
  return sql(env.DB,'WITH due_jobs AS (SELECT id FROM deal WHERE '+dueNow+' ORDER BY due,id LIMIT '+previewSize+'), '+
    'recent_jobs AS (SELECT id FROM deal WHERE '+openStages+' ORDER BY id DESC LIMIT '+previewSize+') '+
    'SELECT '+briefColumns+joinCustomerRow+' WHERE deal.id IN (SELECT id FROM due_jobs UNION SELECT id FROM recent_jobs) ORDER BY deal.id DESC',date);
}
export async function previewLists(env,rows,date,dueCount,openCount){
  const list=await briefRows(env,rows);
  const due=list.filter(row=>row.due&&row.due<=date).sort((a,b)=>a.due===b.due?a.id-b.id:a.due<b.due?-1:1);
  return {dueDeals:due.slice(0,previewSize),recentDeals:list.slice(0,previewSize),dueMore:dueCount>previewSize,recentMore:openCount>previewSize};
}
const amounts="(SELECT total FROM quote WHERE deal=deal.id AND state='accepted') AS total,"+
  "(SELECT currency FROM quote WHERE deal=deal.id AND state='accepted') AS currency,"+
  "(SELECT total FROM quote WHERE deal=deal.id AND state='sent' ORDER BY revision DESC LIMIT 1) AS offered,"+
  "(SELECT currency FROM quote WHERE deal=deal.id AND state='sent' ORDER BY revision DESC LIMIT 1) AS offer_currency,"+
  "(SELECT "+net+" FROM payment WHERE deal=deal.id AND voided IS NULL) AS paid";
export async function listDeals(env,who,body){
  const clauses=[],args=[],query=text(body.q??'',60),byDate=body.due===true;
  const add=(clause,...values)=>{clauses.push(clause);args.push(...values);};
  if(stages.has(body.stage)){add('stage=?',body.stage);}
  else if(body.stage==='open'){add(openStages);}
  else if(body.stage==='working'){add("stage IN ('preparing','making','shipping','installing')");}
  if(body.mine===true){add('assignee=?',who.id);}
  if(byDate){add(dueNow,today());}
  if(body.owing===true){add("COALESCE((SELECT total FROM quote WHERE deal=deal.id AND state='accepted'),0)>(SELECT "+net+" FROM payment WHERE deal=deal.id AND voided IS NULL)");}
  const normalized=plain(query),code=/^[a-z0-9]{2,16}$/.test(normalized)?normalized:'';
  // A short numeric lookup is a serial suffix. Keep the date separator so
  // YW261230-010 cannot match "001"; six digits still allow a YYMMDD lookup.
  const suffix=/^\d{2,5}$/.test(code);
  if(query){
    const matches=(await Promise.all([lookup(env,'deal','deal.id',query),lookup(env,'customer','deal.customer',query)])).filter(Boolean);
    if(suffix){matches.push(['number LIKE ?','%'+code]);}
    else if(code){matches.push(["replace(number,'-','') LIKE ?",'%'+code+'%']);}
    if(!matches.length){return json({deals:[],next:null});}
    add('('+matches.map(m=>m[0]).join(' OR ')+')',...matches.flatMap(m=>m.slice(1)));
  }
  if(body.before){
    if(byDate){const due=day(body.before.due,true);add('(due>? OR (due=? AND deal.id>?))',due,due,whole(body.before.id));}
    else{add('deal.id<?',whole(body.before));}
  }
  const rows=(await sql(env.DB,'SELECT '+briefColumns+','+amounts+joinCustomerRow+
    (clauses.length?' WHERE '+clauses.join(' AND '):'')+' ORDER BY '+(byDate?'due,deal.id':'deal.id DESC')+' LIMIT 21',...args).all()).results;
  const list=await briefRows(env,rows.slice(0,20),(row,d,c)=>{
    const byNumber=code&&(suffix?row.number.endsWith(code):plain(row.number).includes(code));
    return !query||byNumber||dealMatches(query,d)||customerMatches(query,c);
  });
  // The cursor is the last row that was read, also when the closer check left it out.
  const last=rows.length>20?rows[19]:null;
  return json({deals:list,next:last&&(byDate?{due:last.due,id:last.id}:last.id)});
}
export async function dealView(env,body){
  // A simultaneous payment or quote change must not mix different snapshots on one screen.
  const {number}=body,job='(SELECT id FROM deal WHERE number=?)';
  const [project,person,events,quotes,payments]=await env.DB.batch([
    dealQuery(env,number),
    sql(env.DB,'SELECT id,details,created,updated,version,erased FROM customer WHERE id=(SELECT customer FROM deal WHERE number=?)',number),
    sql(env.DB,'SELECT event.id,at,kind,body,member.name AS by FROM event LEFT JOIN member ON member.id=event.member WHERE deal='+job+
      // Edits by assistants hold the earlier text, so later notes must not push them out of reach.
      ' AND (event.id IN (SELECT id FROM event WHERE deal='+job+" ORDER BY id DESC LIMIT 100) OR (kind='edit' AND event.member IN (SELECT member FROM agent))) ORDER BY event.id DESC",number,number),
    sql(env.DB,'SELECT id,number,revision,state,currency,total,valid_until,updated,sent,decided,version FROM quote WHERE deal='+job+' ORDER BY revision DESC',number),
    sql(env.DB,'SELECT payment.id,kind,amount,currency,paid_on,details,payment.created,voided,member.name AS by FROM payment LEFT JOIN member ON member.id=payment.member WHERE deal='+job+' ORDER BY paid_on DESC,payment.id DESC',number)
  ]);
  const row=project.results[0];
  if(!row){fail(404,'missing');}
  const [details,customer,history,ledger]=await Promise.all([
    openOr(env,label(row.id),row.details,erased),customerFromRow(env,person.results[0]),
    Promise.all(events.results.map(async e=>({...e,body:await openSealed(env,'event:'+row.id,e.body)}))),
    Promise.all(payments.results.map(async p=>({...p,details:await openOr(env,'payment:'+p.id,p.details,{method:'',note:''})})))
  ]);
  const {request_key:_key,...deal}=row;
  return json({deal:{...deal,details},customer,to:addressee(customer.details,details),quotes:quotes.results,
    events:history,payments:ledger});
}
export async function saveDeal(env,who,body){
  const row=stillKnown(await findDeal(env,body.number)),details=dealFields(body.details),version=whole(body.version);
  // What the customer agreed to is changed by people. Before that, an edit by an assistant keeps the earlier text.
  const open=who.level?" AND NOT EXISTS(SELECT 1 FROM quote WHERE deal=deal.id AND state='accepted')":'';
  if(who.level&&await sql(env.DB,"SELECT 1 FROM quote WHERE deal=? AND state='accepted'",row.id).first()){fail(409,'agreed_job');}
  const {person:_person,...before}=who.level?await openSealed(env,label(row.id),row.details):{};
  const same=['EXISTS(SELECT 1 FROM deal WHERE id=? AND version=?'+open+')',row.id,version];
  const saved=(await env.DB.batch([...await dealIndex(env,row.id,details,same),await addEvent(env,row.id,who,'edit',who.level?{what:'details',before}:{what:'details'},same),
    sql(env.DB,'UPDATE deal SET details=?,updated=?,version=version+1 WHERE id=? AND version=?'+open+' RETURNING version',
      await seal(env,label(row.id),details),now(),row.id,version)])).at(-1).results[0];
  if(saved){return json({ok:true,version:saved.version});}
  // The first answer may have been lost on the way. The same content again is not a conflict.
  const current=await findDeal(env,body.number);
  if(JSON.stringify(await openOr(env,label(row.id),current.details,erased))!==JSON.stringify(details)){fail(409,'stale');}
  return json({ok:true,version:current.version});
}
/** A note about a call or visit. The date and the person only change when they are sent. */
export async function followUp(env,who,body){
  const key=requestKey(body.requestId),row=stillKnown(await findDeal(env,body.number)),note=text(body.note??'',2000,false,true),changes=[],args=[],event={note};
  if(body.due!==undefined){
    const due=day(body.due??'');
    if(due!==(row.due||'')){changes.push('due=?');args.push(due||null);event.due=due;}
  }
  if(body.assignee!==undefined){
    const assignee=await activeMember(env,body.assignee);
    if(assignee!==row.assignee){
      changes.push('assignee=?');args.push(assignee);
      event.assignee=(await sql(env.DB,'SELECT name FROM member WHERE id=?',assignee??0).first())?.name??'';
    }
  }
  const before=()=>sql(env.DB,'SELECT 1 AS found FROM event WHERE request_key=?',key).first();
  if(await before()){return json({ok:true});}
  if(!note&&!changes.length){fail(400,'nothing_to_save');}
  try{
    await env.DB.batch([await addEvent(env,row.id,who,'note',event,always,key),
      sql(env.DB,'UPDATE deal SET '+['updated=?',...changes].join(',')+' WHERE id=?',now(),...args,row.id)]);
  }catch(error){
    if(!repeated(error)||!await before()){throw error;}
  }
  return json({ok:true});
}
export async function moveDeal(env,who,body){
  const row=await findDeal(env,body.number),to=String(body.stage||''),typed=text(body.reason??'',300,to==='lost',true),reason=row.details==='-'?'':typed;
  if(!stages.has(to)){fail(400,'invalid_status');}
  if(to===row.stage){return json({ok:true});}
  if(body.from&&body.from!==row.stage){fail(409,'stale');}
  // The agreed quotation decides which half of the process a job is in.
  const agreed=working.has(to),ends=to==='done'||to==='lost';
  const ready=["EXISTS(SELECT 1 FROM deal WHERE id=? AND stage=? AND EXISTS(SELECT 1 FROM quote WHERE deal=deal.id AND state='accepted')=?)",row.id,row.stage,Number(agreed)];
  const saved=(await env.DB.batch([
    await addEvent(env,row.id,who,'stage',{from:row.stage,to,reason},ready),syncInquiry(env,row.inquiry,to,ready),
    sql(env.DB,'UPDATE deal SET stage=?,updated=?,closed=?,due=CASE WHEN ? THEN NULL ELSE due END WHERE id=? AND '+ready[0]+' RETURNING id',
      to,now(),ends?now():null,Number(ends),row.id,...ready.slice(1))
  ])).at(-1).results[0];
  if(!saved){fail(409,(await findDeal(env,body.number)).stage===row.stage?agreed?'needs_agreed_quote':'has_agreed_quote':'stale');}
  return json({ok:true});
}
export async function deleteDeal(env,who,body){
  ownerOnly(who);
  const row=await findDeal(env,body.number);
  if(body.confirm!==true){fail(400,'confirmation_required');}
  const unused=["EXISTS(SELECT 1 FROM deal WHERE id=? AND NOT EXISTS(SELECT 1 FROM payment WHERE deal=deal.id) AND NOT EXISTS(SELECT 1 FROM quote WHERE deal=deal.id AND state='accepted'))",row.id];
  const gone=(await env.DB.batch([
    sql(env.DB,'DELETE FROM event WHERE deal=? AND '+unused[0],row.id,row.id),
    sql(env.DB,'DELETE FROM proposal WHERE deal=? AND '+unused[0],row.id,row.id),
    sql(env.DB,"DELETE FROM needle WHERE kind='deal' AND target=? AND "+unused[0],row.id,row.id),
    sql(env.DB,"INSERT INTO audit(at,member,action,target) SELECT ?,?,'deal_deleted',? WHERE "+unused[0],now(),who.id,row.number,row.id),
    sql(env.DB,'DELETE FROM quote WHERE deal=? AND '+unused[0],row.id,row.id),
    sql(env.DB,'DELETE FROM deal WHERE id=? AND '+unused[0]+' RETURNING id',row.id,row.id)
  ])).at(-1).results[0];
  if(!gone){fail(409,'has_money');}
  return json({ok:true});
}
