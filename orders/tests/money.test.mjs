import test from 'node:test';
import {deepEqual,equal} from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {decimal,lineTotal,money,quoteTotals} from '../src/money.mjs';
import {products} from '../src/products.mjs';

await test('Quantities and prices multiply exactly and round half up to the cent',()=>{
  equal(lineTotal('4.2','128.5'),53_970n);
  equal(lineTotal('0.1','0.2'),2n);
  equal(lineTotal('1','0.005'),1n);
  equal(lineTotal('1','0.0049'),0n);
  equal(lineTotal('3','33.3333'),10_000n);
  equal(lineTotal('6011.64','999.9999'),601_163_940n);
  for(const wrong of ['','-1','1e3','1,000','.5','1.','NaN','1.1234567',null,undefined]){equal(lineTotal(wrong,'1'),null,String(wrong));}
  equal(decimal('123456789012.12',2),12_345_678_901_212n);
  equal(decimal('1234567890123',2),null);
});
await test('Discount, freight and the three tax modes',()=>{
  const rows=[{quantity:'10',price:'100'},{quantity:'1',price:'130'}];
  equal(quoteTotals({rows}).total,113_000);
  deepEqual(quoteTotals({rows,discount:'30',freight:'50',tax:'added',rate:'13'}),
    {lines:[100_000,13_000],subtotal:113_000,discount:3000,freight:5000,tax:14_950,total:129_950});
  const included=quoteTotals({rows,tax:'included',rate:'13'});
  equal(included.total,113_000);equal(included.tax,13_000);
  equal(quoteTotals({rows,discount:'1130.01'}),null);
  equal(quoteTotals({rows,tax:'added',rate:'100.01'}),null);
  equal(quoteTotals({rows:[{quantity:'999999999999',price:'999999999999'}]}),null);
  equal(money(402_185_706,'CNY'),'¥4,021,857.06');
  equal(money(-5,'CAD'),'−CA$0.05');
  equal(money(100_000,'USD'),'US$1,000.00');
});
await test('Product names stay in step with the public catalogue',async()=>{
  const source=await readFile(new URL('../../site/company/products.js',import.meta.url),'utf8');
  const list=JSON.parse(source.split('const productData = ')[1].replace(/;\s*$/,''));
  deepEqual(Object.fromEntries(list.map(p=>[p.id,[...p.label,p.unit]])),products);
});
