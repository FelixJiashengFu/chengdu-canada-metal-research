/* Repeatable local mobile performance check. Use the same Chrome build for comparisons. */
'use strict';

const { createServer } = require('node:http');
const { gzipSync } = require('node:zlib');
const { readFile } = require('node:fs/promises');
const { extname, resolve, sep } = require('node:path');
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const directory = process.argv[2];
const research = process.argv[3] === '--research';
if (!directory) throw Error('Pass the production build directory');
const base = resolve(directory);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.png': 'image/png'
};

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://127.0.0.1');
    const file = resolve(base, '.' + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : ''));
    const type = types[extname(file)];
    if (!file.startsWith(base + sep) || request.method !== 'GET' || !type) throw Error('Unknown request');
    const raw = await readFile(file);
    const gzip = type.startsWith('text/') || type === 'image/svg+xml';
    const body = gzip ? gzipSync(raw) : raw;
    response.writeHead(200, {
      'content-type': type,
      'content-length': body.length,
      'cache-control': 'public,max-age=600',
      ...(gzip ? { 'content-encoding': 'gzip' } : {})
    });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end();
  }
});

async function visit(browser, url) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    reducedMotion: 'reduce'
  });
  try {
    const dev = await page.context().newCDPSession(page);
    await dev.send('Network.enable');
    await dev.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 125,
      downloadThroughput: 220000,
      uploadThroughput: 125000,
      connectionType: 'cellular4g'
    });
    await dev.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.addInitScript(() => {
      const report = { cls: 0, lcp: 0 };
      window.mobileMetrics = report;
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) if (!entry.hadRecentInput) report.cls += entry.value;
      }).observe({ type: 'layout-shift', buffered: true });
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) report.lcp = entry.startTime;
      }).observe({ type: 'largest-contentful-paint', buffered: true });
    });
    await page.goto(url, { waitUntil: 'networkidle' });
    // Observe any final movement after load and initial image decoding.
    await page.waitForTimeout(550);
    return await page.evaluate(() => {
      const resources = [
        ...performance.getEntriesByType('navigation'),
        ...performance.getEntriesByType('resource')
      ];
      return {
        fcp: Math.round(performance.getEntriesByName('first-contentful-paint')[0].startTime),
        lcp: Math.round(window.mobileMetrics.lcp),
        cls: +window.mobileMetrics.cls.toFixed(4),
        bytes: resources.reduce((sum, item) => sum + item.transferSize, 0),
        resources: resources.map(item => new URL(item.name).pathname)
      };
    });
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
    const url = 'http://127.0.0.1:' + server.address().port + (research?'/research.html':'/');
    const runs = [];
    for (let i = 0; i < 3; i++) runs.push(await visit(browser, url));
    const median = key => runs.map(row => row[key]).sort((a, b) => a - b)[1];
    const summary = Object.fromEntries(['fcp', 'lcp', 'cls', 'bytes'].map(key => [key, median(key)]));
    console.log(JSON.stringify({ browser: browser.version(), runs, median: summary }, null, 2));
    assert(
      runs.every(run => run.lcp > 0 && run.fcp > 0),
      'Missing paint measurement'
    );
    assert(summary.bytes < 230000, 'Mobile transfer budget exceeded');
    assert(summary.cls < 0.1, 'Layout shift budget exceeded');
  } finally {
    server.close();
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
