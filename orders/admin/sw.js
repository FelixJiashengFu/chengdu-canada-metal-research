// No Cache Storage, background jobs or API interception. Only an unsuccessful
// top-level launch can return this static page, independent of the account.
const style = 'body{margin:0;background:#f4f7fb;color:#17324f;display:grid;place-items:center;min-height:100vh;min-height:100dvh;font:16px/1.65 system-ui,sans-serif}main{max-width:24rem;margin:1rem;padding:1.5rem;background:white;border-top:4px solid #0b4a94;border-radius:10px}header{display:flex;align-items:center;gap:.6rem;color:#0b4a94;font-weight:700}h1{font-size:1.5rem;margin:1rem 0 .5rem}p{margin:.5rem 0 1.2rem;color:#52647a}button{width:100%;min-height:48px;border:0;border-radius:5px;background:#0b4a94;color:white;font:inherit;font-weight:650}button:focus-visible{outline:3px solid #c2480f;outline-offset:3px}';
const offline = `<!doctype html><html lang="zh-Hans">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#062a57"><title>暂时无法连接 · 立圣业务系统</title><style>${style}</style></head>
<body><main><header><svg viewBox="0 0 60 54" width="40" height="36" aria-hidden="true">
<path fill="#c2480f" d="M2 40 19 4h11L14 38h18l-5 11H2z"/>
<path fill="#062a57" d="M34 4h24l-5.1 11H37.3l-2.9 6h15.8l-13 28H31l4.8-10.6 3.2-7H19.6l4.8-10.3Z"/></svg>立圣业务系统</header>
<h1>暂时无法连接</h1><p>请检查网络后重试。打卡和业务操作不会自动补交。如果上次提交没有收到回执，请先核对记录。</p>
<form method="get" action="/admin/"><button type="submit">重新连接</button></form></main></body></html>`;
const headers = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'private, no-store',
  'content-security-policy': "default-src 'none'; style-src 'sha256-btPL8iFOR8xMaBef32dOOs6CHOW2Dq635+rZTgyK3rc='; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'permissions-policy': 'microphone=(), camera=(), geolocation=()',
  'referrer-policy': 'no-referrer',
  'x-robots-tag': 'noindex, nofollow, noarchive',
  'x-content-type-options': 'nosniff'
};
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || request.mode !== 'navigate' || request.destination !== 'document') {return;}
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname !== '/admin/') {return;}
  event.respondWith(fetch(request).catch(() => new Response(offline, { status: 503, headers })));
});
