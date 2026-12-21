// Renders an HTML page (sized in CSS px, 96 to the inch) to PDF and PNG with Edge or Chrome. Set BROWSER to its path if it is elsewhere.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const FONTS = 'https://fonts.googleapis.com/css2?family=Figtree:wght@400..800&display=block';
const page = (html, w, h) => `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="${FONTS}"><style>@page{size:${w / 96}in ${h / 96}in;margin:0}html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden}</style>${html}`;

/** jobs: { html, w, h, pdf?, png?, scale?, inspect? }. `inspect` is JavaScript run in the page; its result is returned. */
export async function render(jobs) {
  const exe = [process.env.BROWSER, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && existsSync(p));
  if (!exe) throw new Error('No Edge or Chrome found. Set BROWSER to its path.');
  const dir = mkdtempSync(path.join(tmpdir(), 'alt-poster-'));
  const proc = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const exited = new Promise((r) => proc.once('exit', r));
  let ws;
  try {
    const endpoint = await new Promise((resolve, reject) => {
      let log = '';
      proc.stderr.on('data', (d) => { log += d; const m = log.match(/DevTools listening on (ws:\S+)/); if (m) resolve(m[1]); });
      exited.then(() => reject(new Error('The browser closed early.\n' + log)));
    });
    ws = new WebSocket(endpoint);
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    let id = 0;
    const waiting = new Map(), loads = new Map();
    ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id) { const [ok, no] = waiting.get(d.id); waiting.delete(d.id); d.error ? no(new Error(d.error.message)) : ok(d.result); }
      else if (d.method === 'Page.loadEventFired') loads.get(d.sessionId)?.();
    };
    const send = (method, params = {}, sessionId) => new Promise((ok, no) => { waiting.set(++id, [ok, no]); ws.send(JSON.stringify({ id, method, params, sessionId })); });
    return await Promise.all(jobs.map(async (j, i) => {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
      const { sessionId: s } = await send('Target.attachToTarget', { targetId, flatten: true });
      const file = path.join(dir, `job${i}.html`);
      writeFileSync(file, page(j.html, j.w, j.h));
      await send('Page.enable', {}, s);
      const px = 1;
      await send('Emulation.setDeviceMetricsOverride', { width: j.w * px, height: j.h * px, deviceScaleFactor: (j.scale ?? 1) / px, mobile: false }, s);
      const loaded = new Promise((r) => loads.set(s, r));
      await send('Page.navigate', { url: pathToFileURL(file).href }, s);
      await loaded;
      const run = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, s); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
      // The banner must never print in a fallback font.
      const fonts = await run(`Promise.all(['500 30px Figtree','700 30px Figtree','800 30px Figtree'].map(f=>document.fonts.load(f))).then(r=>document.fonts.ready.then(()=>r.every(x=>x.length>0)))`);
      if (!fonts) throw new Error('The web fonts did not load; check the internet connection.');
      const result = j.inspect ? await run(j.inspect) : undefined;
      if (j.png) writeFileSync(j.png, Buffer.from((await send('Page.captureScreenshot', { format: 'png' }, s)).data, 'base64'));
      if (j.pdf) writeFileSync(j.pdf, Buffer.from((await send('Page.printToPDF', { printBackground: true, preferCSSPageSize: true, marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0 }, s)).data, 'base64'));
      return result;
    }));
  } finally {
    ws?.close();
    proc.kill();
    await exited;
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); } catch { /* a temp folder; Windows may still hold it */ }
  }
}
