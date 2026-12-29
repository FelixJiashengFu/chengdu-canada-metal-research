import { bindings, defineConfig, triggers } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'lisheng-rfq',
    compatibilityDate: '2026-12-27',
    entrypoint: './src/index.mjs',
    workersDev: true,
    previewUrls: false,
    placement: { mode: 'smart' },
    // The notification provider uses a credential in its URL. Do not record outbound spans.
    observability: {
      enabled: true, redactQueryString: true,
      logs: { enabled: true, invocationLogs: false },
      traces: { enabled: false }
    },
    triggers: [triggers.scheduled({ schedule: '*/5 * * * *' })],
    env: {
      DB: bindings.d1({name:'lisheng-rfq',id:'bbbf59e5-f3c9-4f9c-b750-c39daf949283'}),
      SHOP_ORIGIN: bindings.text('https://www.cdlishengmetal.com'),
      INBOX_ORIGIN: bindings.text('https://lisheng-rfq.molastria.workers.dev'),
      // The full enquiry is emailed to this one address. It has to be verified in the Cloudflare account first.
      MAIL: bindings.sendEmail({destinationAddress:'info@cdlishengmetal.com',allowedSenderAddresses:['rfq@molastria.workers.dev']}),
      MAIL_TO: bindings.text('info@cdlishengmetal.com'),
      MAIL_FROM: bindings.text('rfq@molastria.workers.dev'),
      TURNSTILE_SECRET: bindings.secret(),
      DATA_KEY: bindings.secret(),
      RATE_KEY: bindings.secret(),
      SETUP_HASH: bindings.secret(),
      SETUP_EXPIRES: bindings.secret()
    }
  }
});
