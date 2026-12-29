// Child process of RoundTrip.swift. The existing harness supplies a fresh
// Miniflare Worker, D1 database and simulated external services for this run.
import { createInterface } from 'node:readline';
import { setup, ticket } from '../../tests/harness.mjs';

if (process.stdin.isTTY || process.stdout.isTTY) {
  throw new Error('Use the native RoundTrip runner from orders/.');
}

const actions = new Set([
  'login', 'logout', 'status', 'members', 'overview', 'attendance', 'attendance-status',
  'attendance-site-save', 'attendance-punch', 'customers', 'customer', 'customer-save',
  'deal-new', 'deal', 'deal-follow', 'deal-move', 'deals', 'settings', 'quote-save',
  'quote-move', 'quote', 'payment-add', 'report'
]);

async function run() {
  const box = await setup();
  const enrolled = new Set();
  const input = createInterface({ input: process.stdin, terminal: false, crlfDelay: Infinity });
  try {
    for await (const line of input) {
      const { role, action, payload } = JSON.parse(line);
      if (!actions.has(action) || !['owner', 'clock'].includes(role)) {
        throw new Error('Unknown test operation');
      }
      // Swift generated these exact bytes with AppSession.request. Do not
      // patch naming, numbers, dates, UUIDs, nulls or any other fields here.
      const body = JSON.parse(Buffer.from(payload, 'base64').toString('utf8'));
      if (action === 'login' && !enrolled.has(role)) {
        // Bootstrap the local identities only. No invitation leaves this process.
        const invite = role === 'owner' ? ticket :
          (await box.api('invite', { name: '模拟外勤', attendanceOnly: true })).ticket;
        const joined = await box.as(role, () => box.api('activate', { ticket: invite, code: body.code }));
        if (!joined.ok) { throw new Error('Local enrollment failed'); }
        enrolled.add(role);
      }
      const { code: status, ...result } = await box.as(role, () => box.api(action, body));
      const data = Buffer.from(JSON.stringify(result)).toString('base64');
      process.stdout.write(JSON.stringify({ status, data }) + '\n');
    }
  } finally {
    input.close();
    await box.mf.dispose();
  }
}

run().catch(() => {
  // Intentionally omit request and response contents, including enrollment data.
  console.error('The isolated local Worker bridge did not complete.');
  process.exitCode = 1;
});
