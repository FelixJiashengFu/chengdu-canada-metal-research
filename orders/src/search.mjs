// Search over sealed text. Names are cut into one- and two-character pieces, and only keyed
// digests of the pieces are stored. A match is confirmed after opening the record.
import {always,sql,tag} from './common.mjs';
const LIMIT=500;
export const plain=value=>String(value).normalize('NFKC').toLowerCase().replaceAll(/[^\p{L}\p{N}]+/gu,'');
/** Phone numbers are compared by their digits, without the country code of China or North America.
    A leading 1 only counts as a country code after + or 00, or when it stands apart as in 1-416-555-0101,
    because Chinese mobiles also start with 1. */
const american=/^\s*(?:(?:\+|00).*|1[ .-]+\(?[2-9]\d{2}\)?[ .-]+\d{3}[ .-]+\d{4}\s*)$/;
export const phoneDigits=value=>value.replaceAll(/\D/g,'').replace(american.test(value)?/^(?:00)?(?:86(?=1\d{10}$)|1(?=\d{10}$))/:/^86(?=1\d{10}$)/,'');
/** Many people use their phone number as their WeChat ID, so both count as the same contact. */
export const isPhone=({method,value})=>method==='phone'||(method==='wechat'&&/^\+?\d[\d-]{6,}$/.test(value));
function pieces(value){
  const letters=Array.from(plain(value)),found=new Set();
  letters.forEach((letter,i)=>{
    if(/\p{Script=Han}/u.test(letter)){found.add(letter);}
    if(i+1<letters.length){found.add(letter+letters[i+1]);}
  });
  return found;
}
// A contact is indexed whole and by its ends. Smaller pieces of a phone number would give the number away.
const ends=contact=>{
  const phone=isPhone(contact),v=phone?phoneDigits(contact.value):plain(contact.value);
  return ['@'+v,'@'+v.slice(-4),...(phone?[]:['@'+v.slice(0,4)])];
};
const typedNumber=query=>/^[+\d\s().-]+$/.test(query)?phoneDigits(query):null;
const digest=async(env,kind,piece)=>(await tag(env,'needle:'+kind,piece)).slice(0,20);
/** Statements that replace the index of one record. Run them in the same batch as the record. */
export async function index(env,kind,target,texts,contacts=[],[when,...args]=always){
  const all=[...new Set([...contacts.flatMap(ends),...texts.flatMap(value=>[...pieces(value||'')])])].slice(0,LIMIT);
  const tags=await Promise.all(all.map(piece=>digest(env,kind,piece)));
  return [
    sql(env.DB,'DELETE FROM needle WHERE kind=? AND target=? AND '+when,kind,target,...args),
    sql(env.DB,'INSERT OR IGNORE INTO needle(tag,kind,target) SELECT value,?,? FROM json_each(?) WHERE '+when,kind,target,JSON.stringify(tags),...args)
  ];
}
/** A condition for records whose text or contacts may contain the words. Null when there is nothing to look for. */
export async function lookup(env,kind,column,query){
  const words=plain(query),letters=Array.from(words),parts=[],args=[];
  let wanted=[...pieces(query)].filter(piece=>Array.from(piece).length===2);
  if(!wanted.length&&letters.length===1&&/\p{Script=Han}/u.test(letters[0])){wanted=letters;}
  if(wanted.length){
    const tags=await Promise.all(wanted.slice(0,8).map(piece=>digest(env,kind,piece)));
    parts.push(column+' IN (SELECT target FROM needle WHERE kind=? AND tag IN ('+tags.map(()=>'?').join(',')+') GROUP BY target HAVING COUNT(*)=?)');
    args.push(kind,...tags,tags.length);
  }
  if(letters.length>=4){
    parts.push(column+' IN (SELECT target FROM needle WHERE kind=? AND tag=?)');
    args.push(kind,await digest(env,kind,'@'+(typedNumber(query)??words)));
  }
  return parts.length?['('+parts.join(' OR ')+')',...args]:null;
}
export function agrees(query,texts,contacts=[]){
  const words=plain(query),number=typedNumber(query);
  return texts.some(value=>plain(value||'').includes(words))||
    // Only the parts that are indexed. Matching any part would let someone work out a hidden number digit by digit.
    contacts.some(contact=>ends(contact).includes('@'+(number??words)));
}
