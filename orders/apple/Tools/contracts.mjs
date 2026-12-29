// Run from orders after npm run build. Pipe stdout to the native ContractCheck tool.
// The existing test harness isolates D1, mail and all network providers. No live data is used.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { example, ownerCode, setup, ticket } from '../../tests/harness.mjs';
import { today } from '../../src/common.mjs';

const box = await setup();
const { api, as } = box;
const samples = {};
const date = today();
const tomorrow = today(Math.floor(Date.now() / 1000) + 86_400);
const newID = () => randomUUID();
const excluded = new Set(['activate', 'invite', 'login', 'passkeys', 'rotate']);

async function capture(label, action, params = {}, expected = 200) {
  // Never forward login, activation, invitation or device responses.
  assert(!excluded.has(action));
  assert(!Object.hasOwn(samples, label));
  const { code, ...body } = await api(action, params);
  assert.equal(code, expected, label + ' / ' + action + ' / ' + (body.error ?? 'unexpected status'));
  samples[label] = { action, status: code, body };
  return body;
}

async function attendance() {
  const invited = await api('invite', { name: '演示外勤', attendanceOnly: true });
  assert.equal(invited.code, 200);
  await as('clock', async () => {
    const reply = await api('activate', { ticket: invited.ticket, code: randomBytes(20).toString('hex') });
    assert.equal(reply.code, 200);
    await capture('clockAccount', 'status');
    await capture('clockMembers', 'members');
    await capture('clockBefore', 'attendance');
  });
  await capture('team', 'members');
  const { site } = await capture('site', 'attendance-site-save', {
    name: '模拟地点', latitude: 10.25, longitude: 140.25, radius: 200
  }, 201);
  await as('clock', async () => {
    const entry = {
      kind: 'in', siteId: site.id, requestId: newID(),
      location: { latitude: 10.2501, longitude: 140.25, accuracy: 8 }
    };
    await capture('staffLocation', 'attendance-status');
    await capture('tooFar', 'attendance-punch', { ...entry, requestId: newID(), location: { ...entry.location, latitude: 10.5 } }, 400);
    const { row } = await capture('clockIn', 'attendance-punch', entry, 201);
    await capture('clockRetry', 'attendance-punch', entry);
    await capture('clockOut', 'attendance-punch', { ...entry, kind: 'out', shiftId: row.id, requestId: newID() });
  });
  await capture('history', 'attendance', { member: invited.id, from: date, to: tomorrow });
}

async function sales() {
  // Submit two synthetic forms to the local Worker. Nothing enters the production inbox.
  const inquiry = await api('inquiries', { ...example(), policy: 'rfq-2', delivery: tomorrow });
  assert.equal(inquiry.code, 201);
  const quick = await api('inquiries/quick', {
    requestId: newID(), token: 'local-challenge', consent: true, policy: 'quick-2', website: '',
    name: '示例客户', email: 'quote@example.org', phone: '+1 416 555 0123',
    notes: '示例栏杆', language: 'zh', attachment: {
      type: 'image/png',
      data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
    }
  });
  assert.equal(quick.code, 201);
  const ref = { reference: inquiry.reference };
  await capture('inbox', 'list');
  await capture('catalogueRequest', 'detail', ref);
  await capture('quickRequest', 'detail', { reference: quick.reference });
  await capture('markRead', 'update', { ...ref, state: 'following' });
  const { number } = await capture('converted', 'convert', ref, 201);
  await capture('convertedAgain', 'convert', ref, 409);
  await capture('linkedRequest', 'detail', ref);

  const client = { requestId: newID(), details: {
    name: '示例甲方', company: '本地示例公司', language: 'zh', contacts: [{ method: 'email', value: 'client@example.org' }]
  } };
  const made = await capture('createdClient', 'customer-save', client, 201);
  const repeat = await capture('clientRetry', 'customer-save', client);
  assert(repeat.repeated && repeat.id === made.id);
  await capture('knownClient', 'customer-save', { ...client, requestId: newID() }, 409);
  const newJob = { requestId: newID(), source: 'phone', customer: made.id, assignee: null, due: '',
    details: { title: '示例项目', rows: [{ id: 'R1', unit: 'm', quantity: '', spec: '' }] } };
  await capture('newDeal', 'deal-new', newJob, 201);
  await capture('dealRetry', 'deal-new', newJob);
  await capture('client', 'customer', { id: made.id });
  await capture('clients', 'customers', { q: '示例甲方' });
  await capture('follow', 'deal-follow', { number, requestId: newID(), note: '登记模拟跟进', due: date });
  await capture('settings', 'settings');
  const work = await capture('draftJob', 'deal', { number });
  const draft = await capture('saved', 'quote-save', {
    requestId: newID(), number, currency: 'CNY', validUntil: tomorrow, details: {
      rows: [
        { id: 'R1', name: '', quantity: '4.2', unit: 'm', spec: '拉丝', price: '680' },
        { id: '', name: '现场安装', quantity: '1', unit: 'job', spec: '', price: '3000.1234' },
        { id: 'R1', name: '', quantity: '0.5', unit: 'm', spec: '补差', price: '0.01' }
      ],
      discount: '56.13', freight: '200', tax: 'added', rate: '13', language: 'both',
      leadTime: '确认图纸后排期', payment: '分期收款', terms: '仅供本机验证'
    }
  }, 201);
  assert.equal(draft.total, 678_000);
  await capture('draft', 'quote', { id: draft.id });
  const issuing = { id: draft.id, version: draft.version, state: 'sent',
    dealVersion: work.deal.version, customerVersion: work.customer.version };
  await capture('issue', 'quote-move', issuing);
  await capture('issueRetry', 'quote-move', issuing);
  const sent = await capture('sent', 'quote', { id: draft.id });
  await capture('agreed', 'quote-move', { id: draft.id, version: sent.quote.version, state: 'accepted' });
  await capture('accepted', 'quote', { id: draft.id });
  const payment = { number, kind: 'in', currency: 'CNY', quoteId: draft.id, amount: '100.55',
    date, method: '模拟收款', note: '本机', requestId: newID() };
  await capture('payment', 'payment-add', payment, 201);
  await capture('paymentRetry', 'payment-add', payment);
  await capture('excessPayment', 'payment-add', { ...payment, requestId: newID(), amount: '6780' }, 409);
  const other = await api('payment-add', { ...payment, requestId: newID(), amount: '51.12' });
  assert.equal(other.code, 201);
  assert.equal((await api('payment-add', { ...payment, kind: 'refund', amount: '1.67', requestId: newID() })).code, 201);
  assert.equal((await api('payment-void', { id: other.id, reason: '模拟更正' })).code, 200);
  await capture('stage', 'deal-move', { number, stage: 'making' });
  await capture('bookedJob', 'deal', { number });
  await capture('owed', 'deals', { owing: true });
  await capture('dashboard', 'overview', { preview: true });
  await capture('performance', 'report', { from: date, to: tomorrow });

  // Exercise both cursor types with server-generated identifiers and dates.
  for (let i = 0; i < 21; i++) {
    const added = await api('deal-new', {
      requestId: newID(), source: 'phone', due: date,
      details: { title: '分页样例 ' + i, rows: [] }, newCustomer: { name: '样例 ' + i, contacts: [] }
    });
    assert.equal(added.code, 201);
  }
  const old = await capture('duePage', 'deals', { due: true });
  await capture('nextDue', 'deals', { due: true, before: old.next });
  await capture('regularPage', 'deals', { stage: 'open' });
  await capture('clientPage', 'customers');
  await capture('fullDashboard', 'overview', { preview: true });
}

try {
  assert.equal((await api('activate', { ticket, code: ownerCode })).code, 200);
  await capture('owner', 'status');
  await capture('emptyDashboard', 'overview', { preview: true });
  await attendance();
  await sales();
  const raw = JSON.stringify(samples);
  assert(!/"(?:ticket|secret|token|login_digest|cookie|password|authorization|request_key)":/i.test(raw));
  // This stream is a pipe, not a committed snapshot or account archive.
  if (process.stdout.isTTY) { console.log('Generated ' + Object.keys(samples).length + ' local cases. Pipe stdout to ContractCheck to decode.'); }
  else { process.stdout.write(raw); }
} finally {
  await box.mf.dispose();
}
