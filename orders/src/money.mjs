// Shared by the Worker and the browser. Money is whole cents, and every product of
// quantity and price is calculated with integers, so both sides always agree.
export const currencies=['CNY','CAD','USD'];
const LIMIT=100_000_000_000_000n;

/** Read a plain decimal as an integer scaled by 10^places. Returns null when it is not one. */
export function decimal(value,places){
  const match=/^(\d{1,12})(?:\.(\d+))?$/.exec(String(value??'').trim());
  if(!match||(match[2]||'').length>places){return null;}
  return BigInt(match[1]+(match[2]||'').padEnd(places,'0'));
}
const half=(top,bottom)=>(top*2n+bottom)/(bottom*2n);
/** Quantity has up to 6 decimals and unit price up to 4. */
export function lineTotal(quantity,price){
  const q=decimal(quantity,6),p=decimal(price,4);
  return q===null||p===null?null:half(q*p,100_000_000n);
}
export function quoteTotals({rows,discount='',freight='',tax='none',rate=''}){
  const lines=rows.map(row=>lineTotal(row.quantity,row.price));
  const off=discount===''?0n:decimal(discount,2),carriage=freight===''?0n:decimal(freight,2);
  const percent=tax==='none'?0n:decimal(rate,2);
  if(lines.includes(null)||off===null||carriage===null||percent===null||percent>10_000n){return null;}
  const subtotal=lines.reduce((sum,n)=>sum+n,0n);
  const net=subtotal-off+carriage;
  if(net<0n){return null;}
  // "included" prices already contain tax, so the tax is shown without changing the total.
  const taxed=tax==='added'?half(net*percent,10_000n):tax==='included'?net-half(net*10_000n,10_000n+percent):0n;
  const total=tax==='added'?net+taxed:net;
  if(total>LIMIT){return null;}
  return {lines:lines.map(Number),subtotal:Number(subtotal),discount:Number(off),freight:Number(carriage),tax:Number(taxed),total:Number(total)};
}
const signs={CNY:'¥',CAD:'CA$',USD:'US$'};
export function money(cents,currency){
  const value=Math.abs(cents),whole=String(Math.floor(value/100)).replaceAll(/\B(?=(\d{3})+$)/g,',');
  return (cents<0?'−':'')+signs[currency]+whole+'.'+String(value%100).padStart(2,'0');
}
