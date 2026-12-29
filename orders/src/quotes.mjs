import {claim,day,fail,json,now,openOr,openSealed,repeated,requestKey,seal,sql,text,today,whole} from './common.mjs';
import {openCustomer} from './customers.mjs';
import {addEvent,addressee,findDeal,lineFields,net,stillKnown,syncInquiry} from './deals.mjs';
import {ownerOnly} from './identity.mjs';
import {currencies,decimal,quoteTotals} from './money.mjs';

const label=id=>'quote:'+id;
const optional=(value,places)=>{
  const plain=text(value??'',20);
  if(plain&&decimal(plain,places)===null){fail(400,'amount');}
  return plain;
};
function quoteFields(data){
  if(!data||typeof data!=='object'||!Array.isArray(data.rows)||data.rows.length<1||data.rows.length>100){fail(400,'items');}
  if(!['none','added','included'].includes(data.tax)||!['zh','en','both'].includes(data.language)){fail(400,'invalid_fields');}
  const fields={
    rows:data.rows.map(row=>{
      const price=text(row?.price??'',20,true);
      if(decimal(price,4)===null){fail(400,'amount');}
      return {...lineFields(row,true),price};
    }),
    discount:optional(data.discount,2),freight:optional(data.freight,2),tax:data.tax,
    rate:data.tax==='none'?'':optional(data.rate,2),language:data.language,
    leadTime:text(data.leadTime??'',200),payment:text(data.payment??'',400,false,true),
    terms:text(data.terms??'',2000,false,true)
  };
  const totals=quoteTotals(fields);
  if(!totals){fail(400,'amount');}
  return {fields,total:totals.total};
}
async function findQuote(env,id){
  const row=await sql(env.DB,'SELECT quote.*,deal.number AS job,deal.stage,deal.inquiry,deal.customer,deal.details AS project,deal.version AS project_version FROM quote JOIN deal ON deal.id=quote.deal WHERE quote.id=?',whole(id)).first();
  if(!row){fail(404,'missing');}
  return row;
}
export async function quoteView(env,body){
  const {details,inquiry:_inquiry,project:_project,project_version:_version,request_key:_key,...row}=await findQuote(env,body.id);
  return json({quote:{...row,details:await openOr(env,label(row.id),details,{erased:true})}});
}
async function updateDraft(env,{id,version},{fields,total,currency,until}){
  const saved=await sql(env.DB,
    "UPDATE quote SET details=?,total=?,currency=?,valid_until=?,updated=?,version=version+1 WHERE id=? AND version=? AND state='draft' RETURNING version",
    await seal(env,label(id),fields),total,currency,until,now(),id,version).first();
  if(saved){return json({ok:true,id,version:saved.version,total});}
  // The first answer may have been lost on the way. The same content again is not a conflict.
  const row=await sql(env.DB,'SELECT state,version,total,currency,valid_until,details FROM quote WHERE id=?',id).first();
  if(!row){fail(404,'missing');}
  if(row.state!=='draft'){fail(409,'quote_fixed');}
  const same=row.total===total&&row.currency===currency&&row.valid_until===until&&JSON.stringify(await openSealed(env,label(id),row.details))===JSON.stringify(fields);
  if(!same){fail(409,'stale');}
  return json({ok:true,id,version:row.version,total});
}
/** Only a draft can be edited. Anything already sent to a customer is changed by a new revision. */
export async function saveQuote(env,who,body){
  const {fields,total}=quoteFields(body.details),until=day(body.validUntil,true),{currency}=body,content={fields,total,currency,until};
  if(!currencies.includes(currency)){fail(400,'invalid_fields');}
  if(body.id!==undefined){return updateDraft(env,{id:whole(body.id),version:whole(body.version)},content);}
  const key=requestKey(body.requestId),deal=stillKnown(await findDeal(env,body.number));
  // A repeated first save updates the draft that the lost request already created.
  const existing=()=>sql(env.DB,'SELECT id,1 AS version FROM quote WHERE request_key=? AND deal=?',key,deal.id).first();
  const before=await existing();
  if(before){return updateDraft(env,before,content);}
  if(deal.stage==='lost'||deal.stage==='done'){fail(409,'deal_closed');}
  const [id,revision]=await claim(env,'quote','quote:'+deal.id),number=deal.number.replace('YW','BJ')+'-'+revision;
  const open=["EXISTS(SELECT 1 FROM deal WHERE id=? AND stage NOT IN ('done','lost'))",deal.id];
  try{
    const saved=(await env.DB.batch([
      await addEvent(env,deal.id,who,'quote',{number,to:'draft',total,currency},open),
      sql(env.DB,'INSERT INTO quote(id,deal,number,request_key,revision,currency,total,valid_until,details,member,created,updated) SELECT ?,?,?,?,?,?,?,?,?,?,?,? WHERE '+open[0]+' RETURNING id',
        id,deal.id,number,key,revision,currency,total,until,await seal(env,label(id),fields),who.id,now(),now(),deal.id)
    ])).at(-1).results[0];
    if(!saved){fail(409,'deal_closed');}
  }catch(error){
    const other=repeated(error)&&await existing();
    if(other){return updateDraft(env,other,content);}
    throw error;
  }
  return json({ok:true,id,number,version:1,total},201);
}
// Money held in a currency other than the one of a quotation. It has to be returned or crossed out first.
const otherMoney="EXISTS(SELECT 1 FROM payment WHERE payment.deal=quote.deal AND voided IS NULL AND payment.currency<>quote.currency GROUP BY payment.currency HAVING "+net+"<>0)";
const moves={sent:['draft'],accepted:['sent'],declined:['sent'],void:['draft','sent','accepted']};
export async function moveQuote(env,who,body){
  const row=await findQuote(env,body.id),to=String(body.state||''),version=whole(body.version);
  if(!Object.hasOwn(moves,to)){fail(400,'invalid_status');}
  const undo=to==='void'&&row.state==='accepted',live=to==='sent'||to==='accepted';
  // A lost response is not a conflicting edit. Only acknowledge the exact next
  // version in the requested state. A voided or superseded result stays stale.
  const replay=latest=>live&&latest.state===to&&latest.version===version+1?
    json({ok:true,stage:latest.stage,repeated:true}):fail(409,'stale');
  if(undo){ownerOnly(who);}
  const typed=text(body.reason??'',300,undo,true),reason=row.project==='-'?'':typed;
  if(!moves[to].includes(row.state)||version!==row.version){return replay(row);}
  if(to==='sent'&&row.total<=0){fail(400,'amount');}
  if(to==='sent'&&row.valid_until<today()){fail(409,'quote_expired');}
  if(to==='accepted'&&row.valid_until<today()&&body.confirm!==true){fail(409,'quote_expired');}
  if(live&&['lost','done'].includes(row.stage)){fail(409,'deal_closed');}
  if(to==='accepted'&&(await sql(env.DB,'SELECT '+otherMoney+' AS held FROM quote WHERE id=?',row.id).first()).held){fail(409,'other_currency');}
  let {details}=row;
  const ready=['EXISTS(SELECT 1 FROM quote WHERE id=? AND state=? AND version=?'+(live?" AND NOT EXISTS(SELECT 1 FROM deal WHERE id=quote.deal AND stage IN ('done','lost'))":'')+(to==='accepted'?' AND NOT '+otherMoney:'')+')',row.id,row.state,version];
  const stage=to==='accepted'?'preparing':undo?'quoted':to==='sent'&&row.stage==='following'?'quoted':null;
  if(to==='sent'){
    // From here on the page shows the customer and project as they were when it was sent.
    const [fields,project,customer]=await Promise.all([openSealed(env,label(row.id),details),openSealed(env,'deal:'+row.deal,row.project),openCustomer(env,row.customer)]);
    if((body.dealVersion!==undefined&&body.dealVersion!==row.project_version)||
      (body.customerVersion!==undefined&&body.customerVersion!==customer.version)){fail(409,'stale');}
    // Check the exact inputs used for the address block. The batch itself may
    // move following to quoted, but must never rewind a different agreed job.
    ready[0]+=' AND EXISTS(SELECT 1 FROM deal d JOIN customer c ON c.id=d.customer WHERE d.id=? AND d.version=? AND c.version=? AND d.stage IN (?,?))';
    ready.push(row.deal,row.project_version,customer.version,row.stage,stage||row.stage);
    details=await seal(env,label(row.id),{...fields,to:addressee(customer.details,project)});
  }
  const steps=[await addEvent(env,row.deal,who,'quote',{number:row.number,to,total:row.total,currency:row.currency,reason},ready)];
  if(stage){
    steps.push(sql(env.DB,'UPDATE deal SET stage=?,updated=?,closed=NULL WHERE id=? AND '+ready[0],stage,now(),row.deal,...ready.slice(1)),syncInquiry(env,row.inquiry,stage,ready));
  }
  if(undo){steps.push(sql(env.DB,"INSERT INTO audit(at,member,action,target) SELECT ?,?,'agreed_quote_voided',? WHERE "+ready[0],now(),who.id,row.number,...ready.slice(1)));}
  steps.push(sql(env.DB,"UPDATE quote SET state=?,details=?,updated=?,sent=CASE WHEN ?='sent' THEN ? ELSE sent END,decided=CASE WHEN ?='sent' THEN decided ELSE ? END,version=version+1 WHERE id=? AND "+ready[0]+' RETURNING id',
    to,details,now(),to,now(),to,now(),row.id,...ready.slice(1)));
  let done;
  try{done=await env.DB.batch(steps);}
  catch(error){
    // The unique index on accepted quotes settles two people agreeing two prices at once.
    if(repeated(error)){fail(409,'already_accepted');}
    throw error;
  }
  if(!done.at(-1).results.length){return replay(await findQuote(env,row.id));}
  return json({ok:true,stage:stage||row.stage});
}

/** Money in follows the agreed quotation. Money back only needs money that was received. */
/** Kind, amount in cents and day of a payment, as typed. */
export function paymentFields(body){
  if(body.kind!==undefined&&!['in','refund'].includes(body.kind)){fail(400,'invalid_fields');}
  const kind=body.kind==='refund'?'refund':'in',cents=decimal(text(body.amount??'',20,true),2),date=day(body.date,true);
  if(cents===null||cents<=0n||cents>1_000_000_000_000n){fail(400,'amount');}
  if(date>today()){fail(400,'date');}
  return {kind,amount:Number(cents),date};
}
/** The agreed price and the money held, which decide what may be booked and in which currency. */
export const ledgerQueries=(env,deal)=>[
  sql(env.DB,"SELECT id,currency,total FROM quote WHERE deal=? AND state='accepted'",deal),
  sql(env.DB,'SELECT currency,'+net+' AS amount FROM payment WHERE deal=? AND voided IS NULL GROUP BY currency HAVING '+net+'<>0',deal)
];
export function paymentCurrency([agreement,balance],{kind,amount},{currency:meant,quoteId,confirm}={}){
  const agreed=agreement.results[0],held=balance.results[0],currency=kind==='in'?agreed?.currency:held?.currency;
  if(kind==='in'&&!agreed){fail(409,'needs_agreed_quote');}
  // Whoever names a currency or a quotation means that one, even if another was agreed since.
  if((meant!==undefined&&currency&&currency!==meant)||(kind==='in'&&quoteId!==undefined&&agreed.id!==quoteId)){fail(409,'payment_changed');}
  if(kind==='refund'&&amount>(held?.amount||0)){fail(409,'refund_too_large');}
  if(kind==='in'&&(held?.amount||0)+amount>agreed.total&&confirm!==true){fail(409,'overpaid');}
  return {currency,agreed};
}
export async function addPayment(env,who,body){
  const deal=await findDeal(env,body.number),key=requestKey(body.requestId),{kind,amount,date}=paymentFields(body);
  const details={method:text(body.method??'',60),note:text(body.note??'',300,false,true)};
  const lookup=()=>sql(env.DB,'SELECT id,deal,kind,currency,amount,paid_on,details,voided FROM payment WHERE request_key=?',key);
  const existing=async row=>{
    if(!row){return null;}
    if(row.voided!==null||row.deal!==deal.id||row.kind!==kind||row.amount!==amount||row.paid_on!==date||
      (body.currency!==undefined&&row.currency!==body.currency)){fail(409,'already_recorded');}
    if(row.details!=='-'){
      const saved=await openSealed(env,'payment:'+row.id,row.details);
      if(saved.method!==details.method||saved.note!==details.note){fail(409,'already_recorded');}
    }
    return json({ok:true});
  };
  const [prior,...ledger]=await env.DB.batch([lookup(),...ledgerQueries(env,deal.id)]);
  const before=await existing(prior.results[0]);
  if(before){return before;}
  const {currency,agreed}=paymentCurrency(ledger,{kind,amount},body);
  // The quoted price and the balance can change while this form is open or a
  // second device is writing. Recheck both inside the same batch as the ledger.
  const paid='(SELECT '+net+' FROM payment WHERE deal=? AND currency=? AND voided IS NULL)';
  const allowed=kind==='in'?["EXISTS(SELECT 1 FROM quote WHERE id=? AND deal=? AND state='accepted' AND currency=?)",agreed.id,deal.id,currency]:
    [paid+'>=?',deal.id,currency,amount];
  if(kind==='in'&&body.confirm!==true){
    allowed[0]+=' AND '+paid+'<=?';
    allowed.push(deal.id,currency,agreed.total-amount);
  }
  const [id]=await claim(env,'payment');
  try{
    const saved=(await env.DB.batch([
      await addEvent(env,deal.id,who,'payment',{to:kind,amount,currency,date},allowed),
      sql(env.DB,"INSERT INTO payment(id,deal,request_key,kind,amount,currency,paid_on,details,member,created) SELECT ?,id,?,?,?,?,?,CASE WHEN details='-' THEN '-' ELSE ? END,?,? FROM deal WHERE id=? AND "+allowed[0]+' RETURNING id',
        // Nothing personal is written into jobs whose customer asked for removal.
        id,key,kind,amount,currency,date,deal.details==='-'?'-':await seal(env,'payment:'+id,details),who.id,now(),deal.id,...allowed.slice(1))
    ])).at(-1).results[0];
    if(!saved){
      const other=await existing(await lookup().first());
      if(other){return other;}
      if(kind==='refund'){fail(409,'refund_too_large');}
      const current=await ledgerQueries(env,deal.id)[0].first();
      if(!current){fail(409,'needs_agreed_quote');}
      fail(409,current.id!==agreed.id?'payment_changed':'overpaid');
    }
  }catch(error){
    const other=repeated(error)&&await existing(await lookup().first());
    if(other){return other;}
    throw error;
  }
  return json({ok:true,id},201);
}
/** Mistakes are crossed out, never removed, so the ledger always explains itself. */
export async function voidPayment(env,who,body){
  ownerOnly(who);
  const typed=text(body.reason??'',300,true,true),id=whole(body.id);
  const row=await sql(env.DB,'SELECT payment.id,deal,kind,amount,currency,deal.details AS project FROM payment JOIN deal ON deal.id=payment.deal WHERE payment.id=? AND voided IS NULL',id).first();
  if(!row){fail(409,'stale');}
  const reason=row.project==='-'?'':typed;
  // What is left may not drop below zero, and a job never holds two currencies at once.
  const rest='(SELECT '+net+' FROM payment WHERE deal=? AND currency=? AND voided IS NULL AND id<>?)',place=[row.deal,row.currency,id];
  const allowed=['EXISTS(SELECT 1 FROM payment WHERE id=? AND voided IS NULL) AND '+rest+'>=0 AND ('+rest+"=0 OR (NOT EXISTS(SELECT 1 FROM quote WHERE deal=? AND state='accepted' AND currency<>?) AND NOT EXISTS(SELECT 1 FROM payment WHERE deal=? AND currency<>? AND voided IS NULL GROUP BY currency HAVING "+net+'<>0)))',
    id,...place,...place,row.deal,row.currency,row.deal,row.currency];
  const saved=(await env.DB.batch([
    await addEvent(env,row.deal,who,'payment',{to:'void',amount:row.amount,currency:row.currency,reason},allowed),
    sql(env.DB,"INSERT INTO audit(at,member,action,target) SELECT ?,?,'payment_voided',? WHERE "+allowed[0],now(),who.id,String(id),...allowed.slice(1)),
    sql(env.DB,'UPDATE payment SET voided=? WHERE id=? AND '+allowed[0]+' RETURNING id',now(),id,...allowed.slice(1))
  ])).at(-1).results[0];
  if(!saved){
    // A different device may already have reversed this entry. Ask the client
    // to reload, rather than suggesting a further refund or currency change.
    const current=await sql(env.DB,'SELECT id FROM payment WHERE id=? AND voided IS NULL',id).first();
    if(!current){fail(409,'stale');}
    fail(409,row.kind==='in'?'refund_first':'currency_changed');
  }
  return json({ok:true});
}
