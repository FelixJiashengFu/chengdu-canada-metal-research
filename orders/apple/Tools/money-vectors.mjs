// Reproduce the same sample on every machine. Only the Worker's money functions supply expected values.
import { money, quoteTotals } from '../../src/money.mjs';
let seed = 12052026;
function pick(limit) {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed % limit;
}
function fixed(amount, places) {
  const unit = 10 ** places;
  return Math.floor(amount / unit) + '.' + String(amount % unit).padStart(places, '0');
}
function sample(form, currency) {
  const expected = quoteTotals(form);
  const formatted = expected === null ? null : money(expected.total, currency);
  return { form, expected, currency, formatted };
}
const results = [];
for (const tax of ['none', 'added', 'included']) {
  for (let i = 0; i < 500; i++) {
    const rows = Array.from({length: i === 0 ? 100 : 1 + pick(5)}, () => ({
      quantity: fixed(1 + pick(250000000), 6), price: fixed(pick(10000000), 4)
    }));
    const subtotal = quoteTotals({rows}).subtotal;
    const discount = fixed(pick(subtotal + 1), 2);
    const freight = fixed(pick(50000), 2);
    const rate = fixed(pick(10001), 2);
    results.push(sample({rows,tax,discount,freight,rate}, ['CAD','CNY','USD'][i % 3]));
  }
}
for (const [q,p,d,f,t,r] of [
  ['1','0.005','','','none',''], ['6011.64','999.9999','','','added','13'],
  ['999999999999.999999','1','','','included','100'],
  ['999999999999.999999','999999999999.9999','','','none',''],
  ['1','1','1.01','','none',''], ['1','1','1.01','0.01','added','13'],
  ['0.000001','0.0001','','','added','5.75'],
  ['999999999999','2','999999999999','','none','']
]) {
  results.push(sample({rows:[{quantity:q,price:p}],discount:d,freight:f,tax:t,rate:r}, 'CNY'));
}
process.stdout.write(JSON.stringify(results));
