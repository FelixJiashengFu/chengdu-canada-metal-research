// Access for AI assistants. A key is created by the owner, shown once, and can be ended at any time.
// Assistants read enquiries written by strangers, so text they read must never be able to spend money,
// promise a price or delete a record: those steps are only proposed here, and a person decides.
import {audit,claim,fail,json,now,openSealed,quota,random,readJSON,seal,sha,sql,tag,text,today,whole} from './common.mjs';
import {customerView,listCustomers} from './customers.mjs';
import {convert,createDeal,dealView,findDeal,followUp,listDeals,moveDeal,saveDeal,stages} from './deals.mjs';
import {ownerOnly} from './identity.mjs';
import {inquiryDetail,listInquiries,takeInquiry} from './inbox.mjs';
import {addPayment,ledgerQueries,moveQuote,paymentCurrency,paymentFields,quoteView,saveQuote} from './quotes.mjs';
import {products,units} from './products.mjs';
import {overview,readSettings,report} from './reports.mjs';

const tokenFormat=/^lsa_[a-f0-9]{64}$/;
const day=86_400;
const HIDDEN='•';

export async function listAgents(env,who){
  ownerOnly(who);
  const rows=await sql(env.DB,'SELECT member AS id,name,level,contacts,agent.created,expires,used FROM agent JOIN member ON member.id=agent.member WHERE active=1 ORDER BY member DESC').all();
  return json({agents:rows.results});
}
export async function createAgent(env,who,body){
  ownerOnly(who);
  await quota(env,'agent-new','owner',3600,10);
  const name=text(body.name,20,true),level=String(body.level||''),days=whole(body.days);
  if(!['read','work'].includes(level)||days>365||typeof body.contacts!=='boolean'){fail(400,'invalid_fields');}
  const token='lsa_'+random(32),digest=await sha(token),stamp=now();
  const made=await env.DB.batch([
    sql(env.DB,"INSERT INTO member(name,role,created) SELECT ?,'staff',? WHERE (SELECT COUNT(*) FROM agent JOIN member ON member.id=agent.member WHERE active=1)<10 RETURNING id",'AI '+name,stamp),
    sql(env.DB,'INSERT INTO agent(member,digest,level,contacts,created,expires) SELECT id,?,?,?,?,? FROM member WHERE name=? AND created=? AND id NOT IN (SELECT member FROM agent) ORDER BY id DESC LIMIT 1',digest,level,Number(body.contacts),stamp,stamp+days*day,'AI '+name,stamp)
  ]);
  const id=made[0].results[0]?.id;
  if(!id){fail(409,'too_many_agents');}
  await audit(env,who,'agent_added',id).run();
  return json({ok:true,id,token,expires:stamp+days*day},201);
}
export async function endAgent(env,who,body){
  ownerOnly(who);
  const id=whole(body.id);
  // The row stays, so the name in old records is still known to belong to an assistant.
  const gone=await sql(env.DB,"UPDATE agent SET digest='ended:'||member WHERE member=? AND digest NOT LIKE 'ended:%' RETURNING member",id).first();
  if(!gone){fail(404,'missing');}
  await env.DB.batch([
    sql(env.DB,'UPDATE member SET active=0 WHERE id=?',id),
    sql(env.DB,"UPDATE proposal SET state='declined',decided=?,decider=? WHERE member=? AND state='open'",now(),who.id,id),
    audit(env,who,'agent_ended',id)
  ]);
  return json({ok:true});
}

async function agentFrom(req,env){
  const token=req.headers.get('authorization')?.match(/^Bearer (\S+)$/)?.[1]||'';
  if(!tokenFormat.test(token)){fail(401,'agent_key');}
  const found=await sql(env.DB,'SELECT member.id,name,role,level,contacts,expires FROM agent JOIN member ON member.id=agent.member WHERE digest=? AND expires>? AND active=1',await sha(token),now()).first();
  if(!found){fail(401,'agent_key');}
  await quota(env,'agent',String(found.id),60,60);
  return found;
}

// Names and contacts stay hidden unless the owner allowed them for this key. The ends are kept so that a person
// can still say "the customer whose number ends in 8000". Sizes such as 900*600*2100 must stay readable.
const gap=String.raw`[ .\-－]`,phones=[
  String.raw`(?:(?:\+|00)?86${gap}?)?1[3-9]\d(?:${gap}?\d{4}${gap}?\d{4}|${gap}\d{3}${gap}\d{5})`,
  String.raw`(?:(?:\+|00)86${gap}?)?(?:[(（]0\d{2,3}[)）]|0\d{2,3})${gap}?\d{3,4}${gap}?\d{4}`,
  String.raw`(?:(?:\+|00|(?<![a-z]))1${gap}?)?[(（][2-9]\d{2}[)）]${gap}?\d{3}${gap}?\d{4}`,
  String.raw`(?:(?:\+|00|(?<![a-z]))1${gap}?)?[2-9]\d{2}(?:${gap}[2-9]\d{2}${gap}\d{4}|[2-9]\d{6})`,
  String.raw`[48]00${gap}\d{4}${gap}\d{3}`,
  String.raw`\+\d(?:[ -]?(?:\(0\))?\d){7,14}`,
  String.raw`(?<=(?:电话|手机|座机|tel|phone|call)[^\d\n]{0,6})[2-9]\d{2,3}[ -]?\d{4}`
];
// A list number such as "1." may stand directly before a phone number, a longer number may not.
const phoneText=new RegExp(String.raw`(?<!\d)(?<!\d{3}[.-])(?:${phones.join('|')})(?!\d|\.\d)`,'gi');
const mailText=/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
/** Spaced numbers can be a phone number or a size. The words around them decide, and otherwise round numbers are sizes. */
function isSize(found,at,whole){
  if(!/^[1-9]\d{2} \d{3,4} \d{4}$/.test(found)){return false;}
  const before=whole.slice(Math.max(0,at-12),at),after=whole.slice(at+found.length,at+found.length+4);
  if(/电话|手机|微信|联系|致电|tel|phone|call|cell|mobile/i.test(before)){return false;}
  if(/(?:规格|尺寸|净宽|净高|宽度|高度|厚度|长度|(?<![a-z])[rdcm]\d{1,2})[ ：:]{0,2}$/i.test(before)||/^ ?(?:mm|cm|毫米|厘米)/i.test(after)){return true;}
  const sides=found.split(' ').map(Number);
  return !found.startsWith('1')&&sides.every(side=>side%5===0)&&sides[2]>=1000&&sides[2]<=6000;
}
const hiddenPhone=value=>HIDDEN.repeat(4)+value.replaceAll(/\D/g,'').slice(-4);
const hiddenMail=value=>value.slice(0,1)+HIDDEN.repeat(3)+value.slice(value.lastIndexOf('@'));
const hiddenName=value=>value?Array.from(value)[0]+HIDDEN.repeat(2):value;
const hiddenContact=(method,value)=>!value?'':method==='phone'?hiddenPhone(value):method==='email'?hiddenMail(value):value.slice(0,2)+HIDDEN.repeat(4);
const asTyped=value=>value.replaceAll(/[０-９＠＋]/g,c=>String.fromCodePoint(c.codePointAt(0)-0xFE_E0));
const hideText=value=>asTyped(value).replaceAll(mailText,hiddenMail).replaceAll(phoneText,(found,at,whole)=>isSize(found,at,whole)?found:hiddenPhone(found));
/** Records about a customer, as opposed to products, colleagues and assistants, which also have names. */
const aboutCustomer=value=>typeof value.name==='string'&&(Array.isArray(value.contacts)||(typeof value.method==='string')||('stage' in value&&'number' in value)||value.error==='customer_exists');
/** Fields where people type freely, so a name or contact given elsewhere in the answer may be repeated. */
const typed=new Set(['title','location','delivery','notes','note','spec','address','reason','why','project','company','terms','payment','leadTime']);
const codes=new Set(['number','reference','inquiry','job','requestId']);
/** The names and contacts of one record. */
function knownIn(value,found=new Map()){
  if(Array.isArray(value)){value.forEach(item=>knownIn(item,found));}
  else if(value&&typeof value==='object'){
    if(aboutCustomer(value)&&Array.from(value.name).length>1){found.set(value.name,hiddenName(value.name));}
    for(const contact of [value.value,value.contact]){
      if(typeof value.method==='string'&&typeof contact==='string'&&contact.length>3){found.set(contact,hiddenContact(value.method,contact));}
    }
    Object.values(value).forEach(item=>knownIn(item,found));
  }
  return found;
}
/** Sam is not part of Sample, and a customer called 成都 does not hide 成都东站. */
const asWord=real=>new RegExp((/^[a-z]/i.test(real)?'(?<![a-z])':'')+real.replaceAll(/[$()*+.?[\\\]^{|}]/g,String.raw`\$&`)+
  (/[a-z]$/i.test(real)?'(?![a-z])':/^\p{Script=Han}{2}$/u.test(real)?'(?![市区县省镇乡村路街站东西南北])':''),'gi');
const asWords=known=>[...known].sort((a,b)=>b[0].length-a[0].length).map(([real,shorter])=>[asWord(real),shorter]);
function hide(value,words,key=''){
  if(Array.isArray(value)){return value.map(item=>hide(item,words,key));}
  if(value&&typeof value==='object'){
    const out=Object.fromEntries(Object.entries(value).map(([name,item])=>[name,hide(item,words,key==='rows'&&name==='name'?'title':name)]));
    if(aboutCustomer(value)){out.name=hiddenName(value.name);}
    for(const name of ['value','contact']){if(typeof value.method==='string'&&typeof value[name]==='string'){out[name]=hiddenContact(value.method,value[name]);}}
    return out;
  }
  if(typeof value!=='string'||codes.has(key)){return value;}
  if(key==='phone'){return value&&hiddenPhone(value);}
  return hideText(typed.has(key)?words.reduce((text,[real,shorter])=>text.replaceAll(real,()=>shorter),value):value);
}
/** Each row of a list is a record of its own: one customer's name must not cut holes into another's text. */
function hideAnswer(data){
  const own=knownIn(Object.fromEntries(Object.entries(data).filter(([,value])=>!Array.isArray(value)))),words=asWords(own);
  const out=hide(Object.fromEntries(Object.entries(data).map(([key,value])=>[key,Array.isArray(value)?null:value])),words);
  for(const [key,value] of Object.entries(data)){if(Array.isArray(value)){out[key]=value.map(item=>hide(item,asWords(knownIn(item,new Map(own))),key));}}
  return out;
}
/** Text that was hidden on the way out must not overwrite the real text on the way in. */
function refuseHidden(value){
  if(typeof value==='string'){if(value.includes(HIDDEN.repeat(2))){fail(400,'hidden_text');}}
  else if(value&&typeof value==='object'){Object.values(value).forEach(item=>refuseHidden(item));}
}
/** A catalogue code says nothing to an assistant, so rows also carry the product's name. */
function named(value){
  if(Array.isArray(value)){return value.map(item=>named(item));}
  if(!value||typeof value!=='object'){return value;}
  return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,key==='rows'&&Array.isArray(item)?
    item.map(row=>Object.hasOwn(products,row.id)?{...row,product:products[row.id].slice(0,2).join(' / ')}:row):named(item)]));
}
async function shown(who,response){
  const data=named(await response.json());
  return json(who.contacts?data:hideAnswer(data),response.status);
}

/** Files from strangers stay in the console, where a person decides to open them. */
async function inquiry(env,who,body){
  const {order}=await (await inquiryDetail(env,body)).json(),{attachment,...details}=order.details;
  return json({order:{...order,details,attachment:attachment?{type:attachment.type,size:attachment.size}:null}});
}
/** Earlier text is kept for people, who may want to put it back. */
async function deal(env,who,body){
  const view=await (await dealView(env,body)).json();
  return json({...view,events:view.events.map(event=>({...event,body:{...event.body,before:undefined}}))});
}
/** Only the named fields change. Who the job is with is left to people. */
async function editDeal(env,who,body){
  const view=await (await dealView(env,{number:body.number})).json(),{details}=view.deal;
  await quota(env,'agent-edit',String(view.deal.id),day,20);
  const next=Object.fromEntries(['title','location','delivery','notes','rows'].map(key=>[key,body[key]===undefined?details[key]:body[key]]));
  return saveDeal(env,who,{number:body.number,version:body.version,details:{...next,person:details.person}});
}
async function draftQuote(env,who,body){
  if(body.id!==undefined){
    const row=await sql(env.DB,'SELECT member FROM quote WHERE id=?',whole(body.id)).first();
    if(!row){fail(404,'missing');}
    if(row.member!==who.id){fail(403,'not_your_draft');}
  }
  return saveQuote(env,who,body);
}
const prices=async env=>{
  const {rate,validDays,leadTime,payment,terms,english,prices:list}=await readSettings(env);
  return json({rate,validDays,leadTime,payment,terms,english,pricesCNY:list,units,
    products:Object.fromEntries(Object.entries(products).map(([id,[zh,en,unit]])=>[id,{zh,en,unit}]))});
};
const people=async env=>json({people:(await sql(env.DB,'SELECT id,name FROM member WHERE active=1 AND id NOT IN (SELECT member FROM agent) ORDER BY id').all()).results});

const from={sent:['draft'],accepted:['sent'],declined:['sent'],void:['draft','sent']};
/** What may be proposed, and which fields are taken over. The essence tells one request from another, whatever the wording. The version is read now, so a later change makes the step fail. */
async function proposed(env,body){
  const action=String(body.action||'');
  if(action==='quote-move'){
    const state=String(body.state||''),quote=await sql(env.DB,'SELECT quote.id,quote.version,quote.state,quote.valid_until,deal.number AS job,deal.version AS jobVersion FROM quote JOIN deal ON deal.id=quote.deal WHERE quote.id=?',whole(body.quote)).first();
    if(!quote){fail(404,'missing');}
    if(!Object.hasOwn(from,state)){fail(400,'invalid_status');}
    if(!from[state].includes(quote.state)){fail(409,'stale');}
    if(state==='sent'&&quote.valid_until<today()){fail(409,'quote_expired');}
    // Sending freezes the project text as well, so that must still be the same.
    return {number:quote.job,essence:[quote.id,quote.version,state],step:{id:quote.id,version:quote.version,state,reason:text(body.note??'',300,false,true),...(state==='sent'?{jobVersion:quote.jobVersion}:null)}};
  }
  const number=String(body.number||'');
  if(action==='deal-move'){
    const deal=await findDeal(env,number),stage=String(body.stage||'');
    if(!stages.has(stage)||stage===deal.stage){fail(400,'invalid_status');}
    return {number,essence:[deal.stage,stage],step:{number,from:deal.stage,stage,reason:text(body.note??'',300,stage==='lost',true)}};
  }
  if(action==='payment-add'){
    const deal=await findDeal(env,number),{kind,amount,date}=paymentFields(body),{currency,agreed}=paymentCurrency(await env.DB.batch(ledgerQueries(env,deal.id)),{kind,amount},{confirm:body.confirm});
    return {number,essence:[kind,amount,currency,date],step:{number,kind,amount:String(body.amount),cents:amount,currency,...(kind==='in'?{quoteId:agreed.id}:null),date,method:text(body.method??'',60),note:'',requestId:crypto.randomUUID()}};
  }
  return fail(400,'proposal_action');
}
const stillActive=(env,who)=>sql(env.DB,'SELECT 1 FROM member JOIN agent ON agent.member=member.id WHERE id=? AND active=1 AND expires>?',who.id,now()).first();
async function propose(env,who,body){
  const {number,essence,step}=await proposed(env,body),deal=await findDeal(env,number),why=text(body.why,300,true,true);
  if(deal.details==='-'){fail(409,'already_erased');}
  const answer={ok:true,state:'open',note:'waiting for a person to agree in the console'};
  const mark=await tag(env,'proposal',JSON.stringify([who.id,deal.id,body.action,...essence])),[id]=await claim(env,'proposal');
  const saved=await sql(env.DB,`INSERT INTO proposal(id,member,deal,action,details,mark,created) SELECT ?,member.id,?,?,?,?,? FROM member JOIN agent ON agent.member=member.id
    WHERE member.id=? AND active=1 AND expires>? AND (SELECT COUNT(*) FROM proposal WHERE member=? AND state='open')<20 ON CONFLICT DO NOTHING RETURNING id`,
  id,deal.id,body.action,await seal(env,'proposal:'+id,{step,why}),mark,now(),who.id,now(),who.id).first();
  if(saved){return json({...answer,id},201);}
  // Asking again for the same thing, for example after a lost answer, does not put it on the list twice.
  const same=await sql(env.DB,"SELECT id FROM proposal WHERE mark=? AND state='open'",mark).first();
  if(same){return json({...answer,id:same.id,repeated:true});}
  return fail(...await stillActive(env,who)?[429,'too_many_proposals']:[401,'agent_key']);
}
async function opened(env,rows){
  return Promise.all(rows.map(async row=>({...row,details:undefined,...await openSealed(env,'proposal:'+row.id,row.details)})));
}
const columns='SELECT proposal.id,action,proposal.details,proposal.state,proposal.created,proposal.decided,member.name AS by,deal.id AS deal,deal.number AS job,deal.stage,deal.version AS jobVersion FROM proposal JOIN member ON member.id=proposal.member JOIN deal ON deal.id=proposal.deal ';
async function mine(env,who){
  const rows=(await sql(env.DB,columns+'WHERE proposal.member=? ORDER BY proposal.id DESC LIMIT 20',who.id).all()).results;
  return json({proposals:await opened(env,rows)});
}

const reading={
  whoami:async(env,who)=>json({name:who.name,level:who.level,contacts:Boolean(who.contacts),expires:who.expires}),
  overview:(env,who)=>overview(env,who),inquiries:(env,who,body)=>listInquiries(env,body),inquiry,
  deals:listDeals,deal,customers:(env,who,body)=>listCustomers(env,body),customer:(env,who,body)=>customerView(env,body),
  quote:(env,who,body)=>quoteView(env,body),report,people:env=>people(env),prices:env=>prices(env)
};
const writing={
  'inquiry-take':takeInquiry,
  // Consent for enquiries sent under the earlier notice is confirmed by a person, in the console.
  convert:(env,who,body)=>convert(env,who,{reference:body.reference}),
  'deal-new':createDeal,'deal-edit':editDeal,'deal-follow':followUp,'quote-draft':draftQuote,propose,proposals:(env,who)=>mine(env,who)
};
export async function agentRequest(req,env,action){
  // A browser always names its origin. Keys belong in the command line tool, never in a page.
  if(req.headers.has('origin')){fail(403,'origin');}
  const who=await agentFrom(req,env),body=await readJSON(req,131_072);
  const work=Object.hasOwn(writing,action);
  if(!work&&!Object.hasOwn(reading,action)){fail(404,'missing');}
  if(work&&who.level!=='work'){fail(403,'read_only');}
  if(work&&!who.contacts){refuseHidden(body);}
  const reply=await shown(who,await (work?writing:reading)[action](env,who,body));
  await sql(env.DB,'UPDATE agent SET used=? WHERE member=?',now(),who.id).run();
  return reply;
}

/** What a person has to know beyond the step itself: whether it can still run, and whether it may be a repeat. */
async function circumstances(env,{action,step,deal,stage,jobVersion}){
  if(action==='deal-move'){return {outdated:step.from!==stage};}
  if(action==='quote-move'){
    const quote=await sql(env.DB,'SELECT number,total,currency,state,version FROM quote WHERE id=?',step.id).first();
    return {quote,outdated:quote?.version!==step.version||(step.jobVersion??jobVersion)!==jobVersion};
  }
  const [agreement,balance]=await env.DB.batch(ledgerQueries(env,deal)),agreed=agreement.results[0],held=balance.results[0];
  const booked=await sql(env.DB,'SELECT 1 FROM payment WHERE deal=? AND kind=? AND amount=? AND currency=? AND paid_on=? AND voided IS NULL',deal,step.kind,step.cents,step.currency,step.date).first();
  return {outdated:step.kind==='in'?agreed?.id!==step.quoteId:held?.currency!==step.currency,booked:Boolean(booked)};
}
/** Shown to every signed-in person. The description is built from the step itself, not from the assistant's words. */
export async function openProposals(env){
  const rows=(await sql(env.DB,columns+"WHERE proposal.state='open' ORDER BY proposal.id LIMIT 50").all()).results,list=await opened(env,rows);
  return json({proposals:await Promise.all(list.map(async item=>({...item,...await circumstances(env,item)})))});
}
const steps={'quote-move':moveQuote,'deal-move':moveDeal,'payment-add':addPayment};
export async function decideProposal(env,who,body){
  const id=whole(body.id);
  if(typeof body.agree!=='boolean'){fail(400,'invalid_fields');}
  const row=await sql(env.DB,"SELECT id,action,details,(SELECT version FROM deal WHERE id=proposal.deal) AS jobVersion FROM proposal WHERE id=? AND state='open'",id).first();
  if(!row){fail(409,'proposal_closed');}
  // The step runs with the rights of the person who agrees, under the same rules as in the console.
  if(body.agree){
    const {step}=await openSealed(env,'proposal:'+id,row.details);
    if((step.jobVersion??row.jobVersion)!==row.jobVersion){fail(409,'stale');}
    await steps[row.action](env,who,{...step,confirm:body.confirm===true});
  }
  await env.DB.batch([
    sql(env.DB,"UPDATE proposal SET state=?,decided=?,decider=? WHERE id=? AND state='open'",body.agree?'done':'declined',now(),who.id,id),
    audit(env,who,body.agree?'proposal_agreed':'proposal_declined',id)
  ]);
  return json({ok:true});
}
