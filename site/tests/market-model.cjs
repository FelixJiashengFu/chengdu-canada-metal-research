// No browser or network required. Use source data as an independent check against
// both production payloads and against all combinations used by the JS model.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHash } = require('node:crypto');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../..');
const dir = process.argv[2];
const read = name => fs.readFileSync(name, 'utf8').replace(/^\uFEFF/, '');
const archive = JSON.parse(
  read(path.join(root, 'research/lisheng-eastern-canada-20261227/data/research.json'))
);
function payload(file) {
  const html = read(path.join(dir, file));
  const data = JSON.parse(html.match(/id="market-data">([^<]+)<\/script>/)[1]);
  assert.match(data.monthly.url, /^\/assets\/market-monthly\.js\?v=[0-9a-f]{12}$/);
  assert.equal(Object.keys(data.invest).length, 2);
  assert.equal(Object.keys(data.trade).length, 2);
  const body = read(path.join(dir, data.monthly.url.split('?')[0]));
  const digest = createHash('sha256').update(body).digest();
  assert.equal('sha256-' + digest.toString('base64'), data.monthly.integrity);
  assert(data.monthly.url.endsWith(digest.toString('hex').slice(0, 12)));
  const full = JSON.parse(body.match(/^window\.marketMonthly=(\{.*\});\n$/)[1]);
  assert.deepEqual(Object.keys(full), ['invest', 'trade']);
  for (const kind of Object.keys(full)) {
    for (const [key, numbers] of Object.entries(full[kind])) {
      assert(!Object.hasOwn(data[kind], key));
      const [item, basis] = key.split('-');
      const investment = kind === 'invest';
      assert(Object.hasOwn(investment ? data.structures : data.products, item));
      assert((investment ? ['real', 'nominal'] : ['world', 'CN']).includes(basis));
      assert.deepEqual(Object.keys(numbers).sort(), [...data.provinces, 'CA'].sort());
      for (const cells of Object.values(numbers)) {
        assert.equal(cells.length, data.months.length);
        assert(cells.every(value => value === null || Number.isSafeInteger(value)));
      }
      data[kind][key] = numbers;
    }
  }
  assert(!/(?:ON|QC|PE|NS|NB|NL)-\d{3}\b/.test(html));
  assert(!html.includes('S0384'));
  for (const { co } of archive.rows) if (co.length > 5) assert(!html.includes(co), co);
  return data;
}
const data = payload('research.html');
assert.deepEqual(data, payload('en/research.html'));
const offline = read(path.join(root, 'index.html')).match(
  /<script id="market-data" type="application\/json">([^<]+)<\/script>/
);
assert(offline, 'Missing checkout data. Regenerate the checkout edition.');
const reassembled = { ...data };
delete reassembled.monthly;
assert.deepEqual(
  reassembled,
  JSON.parse(offline[1]),
  'Every monthly observation must match the offline edition'
);
assert.equal(data.months.length, 46);
const { tags, buckets } = data.match;
const { provinces } = data;
assert.deepEqual(tags, Object.keys(archive.tags));
assert.equal(
  buckets.reduce((n, row) => n + row[4], 0),
  400
);
assert.equal(new Set(archive.rows.map(r => r.group)).size, 357);
for (const [p, sector, a, b, n] of buckets) {
  assert(provinces.includes(p));
  assert(Object.hasOwn(archive.areas, sector));
  assert([a, b, n].every(x => Number.isSafeInteger(x) && x >= 0));
  assert(n > 0 && b < 1024 && (a & b) === a);
}
const context = vm.createContext({
  marketKit: {
    data,
    t: (zh, en) => en,
    word: pair => pair[1],
    en: () => true,
    name: p => p,
    valid: (o, k) => Object.hasOwn(o, k)
  }
});
const load = name => read(path.join(__dirname, '../markets', name + '.js'));
const [model, pack] = vm.runInContext(
  load('series') + '\n' + load('pack') + '\n;[marketSeries,marketPack]',
  context
);
const view = o => model.read(model.validate(o));
const ref = view({});
assert.equal(ref.active.value, 45669027340);
assert.equal(ref.active.base, 44841515956);
assert.equal(view({ basis: 'real' }).active.value, 41179749623);
assert.equal(view({ basis: 'real' }).active.base, 41973927095);
assert.equal(view({ mode: 'trade' }).active.value, 107966451);
assert.equal(view({ mode: 'trade', basis: 'CN' }).active.value, 20076431);
assert.equal(view({ mode: 'trade', basis: 'CN' }).active.base, 15942480);
assert.equal(view({ mode: 'trade', area: 'PE' }).active.value, null);
assert.equal(view({ mode: 'locations' }).active.value, 274);
assert.equal(view({ mode: 'locations', item: '238150' }).active.value, 812);
assert.equal(view({ mode: 'locations', area: 'NL' }).active.value, null);
assert.equal(model.ratio(null, 10), null);
assert.equal(model.change(0, 10), -100);
assert.equal(model.change(3, 0), null);
assert.equal(model.sum([null, null]), null);
assert.equal(model.sum([null, 0]), 0);
assert.equal(
  model.validate({ mode: '__proto__', item: 'constructor', basis: 'hasOwnProperty', area: 'x' }).item,
  'nonres'
);
let periodsChecked = 0;
for (let i = 12; i < 46; i++)
  for (let j = i; j < Math.min(46, i + 12); j++) {
    const v = view({ period: 'custom', from: data.months[i], to: data.months[j] });
    assert.equal(v.current.length, j - i + 1);
    assert.equal(v.current[0], data.months[i]);
    assert.equal(v.previous.at(-1), data.months[j - 12]);
    for (const p of [...provinces, 'CA']) {
      const raw = data.invest['nonres-nominal'][p];
      assert.equal(
        v.byPlace[p].value,
        raw.slice(i, j + 1).reduce((x, y) => x + y, 0)
      );
      assert.equal(
        v.byPlace[p].base,
        raw.slice(i - 12, j - 11).reduce((x, y) => x + y, 0)
      );
    }
    periodsChecked++;
  }
let views = 0;
for (const [mode, definition] of Object.entries(model.modes)) {
  for (const item of Object.keys(definition.list))
    for (const basis of Object.keys(definition.options)) {
      for (const period of mode === 'locations' ? ['ytd'] : Object.keys(model.periods)) {
        const v = view({ mode, basis, item, period });
        const check = model.exportRows(v);
        assert.equal(check.length, 1 + 8 * (1 + v.current.length));
        for (const row of check) {
          assert.equal(row.length, check[0].length);
          assert(row.every(x => typeof x !== 'number' || Number.isFinite(x)));
        }
        for (const p of provinces) assert((v.byPlace[p].value || 0) <= (v.byPlace.CA.value || 0));
        assert.equal(v.active.value, model.sum(v.rows.map(r => r.value)));
        if (mode === 'trade') for (const d of v.rows) assert(d.share === null || d.share <= 100);
        views++;
      }
    }
}
// Compute all/any matches from raw per-product fields, independently of the
// compiler's bucket encoding. Each comparison includes the full provincial split.
let filters = 0;
for (const sector of ['', ...Object.keys(archive.areas)]) {
  const rows = archive.rows.filter(r => !sector || r.sector === sector);
  const candidates = buckets.filter(b => !sector || b[1] === sector);
  for (let k = 1; k < 1 << tags.length; k++) {
    const products = tags.filter((_, i) => k & (1 << i));
    for (const level of [1, 2])
      for (const op of ['every', 'some']) {
        const expected = [0, 0, 0, 0, 0, 0],
          got = expected.slice();
        for (const row of rows)
          if (products[op](tag => row.matrix[tag] >= level)) expected[provinces.indexOf(row.p)]++;
        for (const row of candidates) {
          const match = row[level === 2 ? 2 : 3] & k;
          if (op === 'every' ? match === k : !!match) got[provinces.indexOf(row[0])] += row[4];
        }
        assert.deepEqual(got, expected);
        filters++;
      }
  }
}
// Independently enumerate possible unions in layers, starting with a single profile.
let plans = 0;
for (const area of ['E', ...provinces])
  for (const sector of ['', ...Object.keys(archive.areas)]) {
    const raw = archive.rows.filter(r => (area === 'E' || r.p === area) && (!sector || r.sector === sector));
    const masks = new Set(raw.map(r => tags.reduce((m, t, i) => (r.matrix[t] === 2 ? m | (1 << i) : m), 0)));
    const union = [...masks].reduce((x, y) => x | y, 0);
    let layer = new Set([0]),
      depth = 0;
    const minima = new Map([[0, 0]]);
    while (layer.size) {
      const next = new Set();
      depth++;
      for (const a of layer)
        for (const b of masks)
          if (!minima.has(a | b)) {
            minima.set(a | b, depth);
            next.add(a | b);
          }
      layer = next;
    }
    for (const mask of [1, 2, 3, 6, 8, 129, 145, 254, 255, 512, 768, 1023]) {
      const prod = tags.filter((_, i) => mask & (1 << i));
      const result = pack.plan(prod, area, sector);
      const wanted = mask & union;
      assert.equal(
        result.blocks.length,
        Math.min(...[...minima].filter(([m]) => (m & wanted) === wanted).map(([, d]) => d))
      );
      assert.equal(prod.filter(t => !raw.some(r => r.matrix[t] === 2)).join(), result.missing.join());
      for (const part of result.blocks)
        assert.equal(part.count, raw.filter(r => part.items.every(t => r.matrix[t] === 2)).length);
      plans++;
    }
  }
assert.equal(pack.plan(tags.slice(1, 8), 'E', '').blocks.length, 4);
assert.equal(pack.plan(tags.slice(1, 8), 'ON', '').blocks.length, 5);
console.log(
  'PASS',
  views,
  'series views,',
  periodsChecked,
  'date ranges,',
  filters,
  'product filters,',
  plans,
  'minimum profile plans'
);
