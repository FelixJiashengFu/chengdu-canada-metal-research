import {always,audit,claim,contactFormats,fail,json,now,openSealed,repeated,requestKey,seal,sql,tag,text,whole} from './common.mjs';
import {ownerOnly} from './identity.mjs';
import {agrees,index,isPhone,lookup,phoneDigits} from './search.mjs';

const label=id=>'customer:'+id;
const normal=contact=>isPhone(contact)?'phone:'+phoneDigits(contact.value):contact.method+':'+contact.value.toLowerCase();
export const sameContact=(list,contact)=>list.some(c=>normal(c)===normal(contact));
export const contactTag=(env,contact)=>tag(env,'contact',normal(contact));
/** How the sender of a website enquiry can be reached. A quick enquiry can hold an email address and a phone number. */
export const senderContacts=d=>[{method:d.method,value:d.contact},...(d.phone?[{method:'phone',value:d.phone}]:[])];

const most=20;
export function contactList(raw){
  if(!Array.isArray(raw)||raw.length>most){fail(400,'contact');}
  return raw.map(entry=>{
    const method=text(entry?.method,8,true),value=text(entry?.value,160,true);
    if(!Object.hasOwn(contactFormats,method)||!contactFormats[method](value)){fail(400,'contact');}
    return {method,value};
  });
}
export function customerFields(data){
  if(!data||typeof data!=='object'){fail(400,'invalid_fields');}
  return {name:text(data.name,60,true),company:text(data.company??'',100),contacts:contactList(data.contacts),
    address:text(data.address??'',200),notes:text(data.notes??'',1000,false,true),language:data.language==='en'?'en':'zh'};
}
const texts=d=>[d.name,d.company];
export const customerMatches=(query,d)=>agrees(query,texts(d),d.contacts);

export async function customerFromRow(env,row){
  if(!row){fail(404,'missing');}
  return {...row,details:await openSealed(env,label(row.id),row.details)};
}
const customerQuery=(env,id)=>sql(env.DB,'SELECT id,details,created,updated,version,erased FROM customer WHERE id=?',id);
export async function openCustomer(env,id){
  return customerFromRow(env,await customerQuery(env,id).first());
}
async function linkContacts(env,id,contacts,[when,...args]=always){
  const tags=await Promise.all(contacts.map(c=>contactTag(env,c)));
  return [sql(env.DB,'DELETE FROM contact WHERE customer=? AND '+when,id,...args),
    sql(env.DB,'INSERT OR IGNORE INTO contact(tag,customer) SELECT value,? FROM json_each(?) WHERE '+when,id,JSON.stringify(tags),...args)];
}
/** The customer already using any of these contacts, oldest first. */
export async function recognise(env,contacts){
  if(!contacts.length){return null;}
  const tags=await Promise.all(contacts.map(c=>contactTag(env,c)));
  const row=await sql(env.DB,'SELECT customer FROM contact WHERE tag IN ('+tags.map(()=>'?').join(',')+') ORDER BY customer LIMIT 1',...tags).first();
  return row?.customer??null;
}
/** Statements for a new customer. They run together with the job that needs the customer. */
export async function newCustomer(env,fields){
  const [id]=await claim(env,'customer');
  return {id,steps:[
    sql(env.DB,'INSERT INTO customer(id,details,created,updated) VALUES(?,?,?,?)',id,await seal(env,label(id),fields),now(),now()),
    ...await linkContacts(env,id,fields.contacts),...await index(env,'customer',id,texts(fields),fields.contacts)
  ]};
}
async function changeCustomer(env,id,version,fields){
  const same=['EXISTS(SELECT 1 FROM customer WHERE id=? AND version=? AND erased=0)',id,version];
  return [...await linkContacts(env,id,fields.contacts,same),...await index(env,'customer',id,texts(fields),fields.contacts,same),
    sql(env.DB,'UPDATE customer SET details=?,updated=?,version=version+1 WHERE id=? AND version=? AND erased=0 RETURNING version',
      await seal(env,label(id),fields),now(),id,version)];
}
/** Add a caller to a known customer. New contacts join the record, everything already there stays. */
export async function joinCustomer(env,id,fields){
  const customer=await openCustomer(env,id),d=customer.details;
  if(customer.erased){fail(404,'missing');}
  const known=new Set(d.contacts.map(normal)),added=fields.contacts.filter(c=>!known.has(normal(c)));
  const contacts=[...d.contacts,...added];
  if(contacts.length>most){fail(409,'too_many_contacts');}
  return {id,steps:contacts.length>d.contacts.length?await changeCustomer(env,id,customer.version,{...d,contacts}):[],
    person:fields.name===d.name||!fields.contacts.length?null:{name:fields.name,...(added[0]||fields.contacts[0])}};
}
export async function listCustomers(env,body){
  const query=text(body.q??'',60),clauses=['erased=0'],args=[];
  if(query){
    const match=await lookup(env,'customer','id',query);
    if(!match){return json({customers:[],next:null});}
    clauses.push(match[0]);args.push(...match.slice(1));
  }
  if(body.before){clauses.push('id<?');args.push(whole(body.before));}
  const rows=(await sql(env.DB,'SELECT id,details,created,(SELECT COUNT(*) FROM deal WHERE customer=customer.id) AS deals FROM customer WHERE '+
    clauses.join(' AND ')+' ORDER BY id DESC LIMIT 21',...args).all()).results;
  const list=await Promise.all(rows.slice(0,20).map(async row=>({...row,details:await openSealed(env,label(row.id),row.details)})));
  return json({customers:query?list.filter(row=>customerMatches(query,row.details)):list,next:rows.length>20?rows[19].id:null});
}
export async function customerView(env,body){
  const id=whole(body.id);
  const [profile,deals]=await env.DB.batch([
    customerQuery(env,id),sql(env.DB,'SELECT number,stage,created,due FROM deal WHERE customer=? ORDER BY id DESC LIMIT 100',id)
  ]);
  const customer=await customerFromRow(env,profile.results[0]);
  return json({customer,deals:deals.results});
}
/** Tells the person which customer already has this contact, so they can decide. */
export async function customerExists(env,id){
  const {details}=await openCustomer(env,id);
  return json({error:'customer_exists',id,name:details.name,company:details.company},409);
}
export async function saveCustomer(env,who,body){
  const fields=customerFields(body.details);
  if(body.id===undefined){
    const key=body.requestId===undefined?null:requestKey(body.requestId);
    const prior=async()=>{
      if(!key){return null;}
      const row=await sql(env.DB,'SELECT customer AS id FROM customer_creation WHERE request_key=? AND member=?',key,who.id).first();
      return row?json({ok:true,id:row.id,repeated:true}):null;
    };
    const [match,existing]=await Promise.all([recognise(env,fields.contacts),prior()]);
    if(existing){return existing;}
    if(match&&body.separate!==true){return customerExists(env,match);}
    const {id,steps}=await newCustomer(env,fields);
    if(key){steps.push(sql(env.DB,'INSERT INTO customer_creation(request_key,member,customer) VALUES(?,?,?)',key,who.id,id));}
    try{await env.DB.batch(steps);}
    catch(error){
      const saved=key&&repeated(error)&&await prior();
      if(saved){return saved;}
      throw error;
    }
    return json({ok:true,id},201);
  }
  const id=whole(body.id),saved=(await env.DB.batch(await changeCustomer(env,id,whole(body.version),fields))).at(-1).results[0];
  if(saved){return json({ok:true,id,version:saved.version});}
  // The first answer may have been lost on the way. The same content again is not a conflict.
  const current=await openCustomer(env,id);
  if(current.erased||JSON.stringify(current.details)!==JSON.stringify(fields)){fail(409,'stale');}
  return json({ok:true,id,version:current.version});
}
/** Website enquiries from the same person, apart from those that belong to another customer's job. */
async function ownEnquiries(env,id,contacts){
  const mine=new Set(contacts.map(normal)),tags=await Promise.all(contacts.map(c=>contactTag(env,c)));
  const others='reference NOT IN (SELECT inquiry FROM deal WHERE inquiry IS NOT NULL AND customer<>?)';
  const found=(await sql(env.DB,'SELECT DISTINCT reference FROM rfq_contact WHERE tag IN (SELECT value FROM json_each(?)) AND '+others,JSON.stringify(tags),id).all()).results.map(row=>row.reference);
  // Enquiries received before the digests existed are opened one at a time, because each can hold a file.
  const older=(await sql(env.DB,'SELECT reference FROM rfq WHERE test=0 AND reference NOT IN (SELECT reference FROM rfq_contact) AND '+others,id).all()).results;
  for(const {reference} of older){
    const row=await sql(env.DB,'SELECT details FROM rfq WHERE reference=?',reference).first();
    if(row&&senderContacts(await openSealed(env,'order:'+reference,row.details)).some(c=>mine.has(normal(c)))){found.push(reference);}
  }
  return found;
}
/**
 * Remove a person on request. Jobs without an agreed price or payment disappear. The others keep
 * their number, dates and amounts for the accounts, without the name, contacts, notes or line items.
 */
export async function eraseCustomer(env,who,body){
  ownerOnly(who);
  const id=whole(body.id);
  if(body.confirm!==true){fail(400,'confirmation_required');}
  const customer=await openCustomer(env,id);
  if(customer.erased){fail(409,'already_erased');}
  const jobs=(await sql(env.DB,'SELECT id,inquiry,details FROM deal WHERE customer=?',id).all()).results;
  const people=await Promise.all(jobs.map(async job=>(await openSealed(env,'deal:'+job.id,job.details)).person));
  const enquiries=[...new Set([...jobs.flatMap(job=>job.inquiry||[]),
    ...await ownEnquiries(env,id,[...customer.details.contacts,...people.filter(p=>p?.value)])])];
  const blank={name:'已删除的客户',company:'',contacts:[],address:'',notes:'',language:'zh'};
  const mine='(SELECT id FROM deal WHERE customer=?)';
  const unused="customer=? AND NOT EXISTS(SELECT 1 FROM payment WHERE deal=deal.id) AND NOT EXISTS(SELECT 1 FROM quote WHERE deal=deal.id AND state='accepted')";
  const done=await env.DB.batch([
    sql(env.DB,'UPDATE customer SET details=?,erased=1,updated=?,version=version+1 WHERE id=?',await seal(env,label(id),blank),now(),id),
    sql(env.DB,'DELETE FROM contact WHERE customer=?',id),
    sql(env.DB,"DELETE FROM needle WHERE (kind='customer' AND target=?) OR (kind='deal' AND target IN "+mine+')',id,id),
    sql(env.DB,'DELETE FROM event WHERE deal IN '+mine,id),
    sql(env.DB,'DELETE FROM proposal WHERE deal IN '+mine,id),
    sql(env.DB,"DELETE FROM quote WHERE state<>'accepted' AND deal IN "+mine,id),
    sql(env.DB,"UPDATE quote SET details='-' WHERE deal IN "+mine,id),
    sql(env.DB,"UPDATE payment SET details='-' WHERE deal IN "+mine,id),
    audit(env,who,'customer_erased',id),
    sql(env.DB,'DELETE FROM rfq_contact WHERE reference IN (SELECT value FROM json_each(?))',JSON.stringify(enquiries)),
    sql(env.DB,'DELETE FROM rfq WHERE reference IN (SELECT value FROM json_each(?)) RETURNING seq',JSON.stringify(enquiries)),
    sql(env.DB,'DELETE FROM deal WHERE '+unused+' RETURNING id',id),
    sql(env.DB,"UPDATE deal SET details='-',inquiry=NULL,due=NULL,updated=?,version=version+1 WHERE customer=? RETURNING id",now(),id)
  ]);
  const [gone,removed,kept]=done.slice(-3).map(step=>step.results.length);
  // Copies in the company mailbox are outside this system. Older ones have no reference here any more,
  // so the owner also gets the contacts to search for, once.
  const contacts=[...new Set([...customer.details.contacts,...people.filter(p=>p?.value)].map(c=>c.value))];
  return json({ok:true,removed,kept,enquiries:gone,references:enquiries,contacts});
}
