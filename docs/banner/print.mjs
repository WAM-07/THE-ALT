#!/usr/bin/env node
// Prints the banner to PDF (vector: text, logos and QR codes stay sharp at any size) with Microsoft Edge or Chrome,
// and writes a small preview picture.
//
//   node docs/banner/make-banner.mjs     (first: writes banner.html and banner-bleed.html)
//   node docs/banner/print.mjs           -> banner.pdf (24 x 36 in), banner-bleed.pdf (25 x 37 in), banner-preview.png
//
// Set BROWSER to the browser's path if it is not in the usual place.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const candidates = [
  process.env.BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);
const browser = candidates.find((p) => existsSync(p));
if (!browser) {
  console.error('No Edge or Chrome found. Set BROWSER to its path.');
  process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const port = 9500 + Math.floor(Math.random() * 300);
const profile = mkdtempSync(path.join(tmpdir(), 'alt-banner-'));
const proc = spawn(browser, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });

async function connect() {
  for (let i = 0; i < 120; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      // not up yet
    }
    await sleep(250);
  }
  throw new Error('The browser did not start.');
}

const ws = new WebSocket(await connect());
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) {
    pending.get(d.id)(d);
    pending.delete(d.id);
  }
};
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const i = ++id;
    pending.set(i, (d) => (d.error ? reject(new Error(d.error.message)) : resolve(d.result)));
    ws.send(JSON.stringify({ id: i, method, params }));
  });

await send('Page.enable');
async function open(file) {
  await send('Page.navigate', { url: pathToFileURL(path.join(here, file)).href });
  // Wait for the web fonts, so the PDF never falls back to another font.
  for (let i = 0; i < 60; i++) {
    const r = await send('Runtime.evaluate', { expression: 'document.readyState === "complete" && document.fonts.status === "loaded"', returnByValue: true });
    if (r.result.value) break;
    await sleep(250);
  }
  await sleep(800);
}

for (const [html, pdf, w, h] of [
  ['banner.html', 'banner.pdf', 24, 36],
  ['banner-bleed.html', 'banner-bleed.pdf', 25, 37],
]) {
  await open(html);
  const r = await send('Page.printToPDF', { paperWidth: w, paperHeight: h, marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0, printBackground: true, preferCSSPageSize: true });
  writeFileSync(path.join(here, pdf), Buffer.from(r.data, 'base64'));
  console.log(`${pdf}  (${w} x ${h} in)`);
}

// A preview: the whole banner at 40 pixels per inch.
await open('banner.html');
await send('Emulation.setDeviceMetricsOverride', { width: 2304, height: 3456, deviceScaleFactor: 40 / 96, mobile: false });
await sleep(500);
const shot = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(path.join(here, 'banner-preview.png'), Buffer.from(shot.data, 'base64'));
console.log('banner-preview.png');

ws.close();
proc.kill();
await sleep(500);
rmSync(profile, { recursive: true, force: true });
process.exit(0);
