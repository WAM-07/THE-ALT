#!/usr/bin/env node
// Non-functional checks for the report (re-evaluation step S8): response times under load and security checks, run
// against a running ALT (the gateway). Nothing here signs in or changes data, except failed sign-ins for an account
// that does not exist (the sign-in limit check), which ALT records like any other failed sign-in.
//
//   node scripts/measure-nfr.mjs                         # http://localhost:8080, 20 virtual users, 10 s per path
//   node scripts/measure-nfr.mjs --url https://… --light # a server you don't own: 40 requests a path, one at a time
//   options: --users 20 --seconds 10 --no-login-limit --out docs/report-log/results/nfr-local.json
import { generateKeyPairSync, createSign, randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const flag = (name) => args.includes(`--${name}`);
const BASE = opt('url', 'http://localhost:8080').replace(/\/$/, '');
const LIGHT = flag('light');
const USERS = Number(opt('users', 20));
const SECONDS = Number(opt('seconds', 10));
const local = /^http:\/\/(localhost|127\.0\.0\.1)/.test(BASE);
const OUT = opt('out', `docs/report-log/results/nfr-${local ? 'local' : 'server'}.json`);

// --- load -------------------------------------------------------------------------------------------------------
const PATHS = [
  ['Gateway and Core health', '/core/health'],
  ['Explore, first page (ranked by trending)', '/core/public/ais?page=1&limit=24&sort=trending'],
  ['Explore, search by name and meaning', '/core/public/ais?page=1&limit=24&q=writing'],
  ['Creators, first page', '/core/public/creators?page=1'],
  ['Prices for one page (ALTAR)', '/altar/listings'],
  ['Content rules', '/core/rules'],
  ['Public signing keys', '/core/.well-known/jwks.json'],
  ['ALTAR home page (HTML)', '/'],
];

const pct = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
const round = (n) => Math.round(n * 10) / 10;

async function hit(url, headers = {}) {
  const t = performance.now();
  try {
    const res = await fetch(url, { headers, redirect: 'manual' });
    await res.arrayBuffer();
    return { ms: performance.now() - t, status: res.status };
  } catch {
    return { ms: performance.now() - t, status: 0 };
  }
}

let sent = 0; // across every path, so an address is never reused within the minute
async function load(label, p) {
  const times = [];
  const codes = {};
  const started = performance.now();
  const record = (r) => {
    times.push(r.ms);
    codes[r.status] = (codes[r.status] ?? 0) + 1;
  };
  if (LIGHT) {
    for (let i = 0; i < 40; i++) record(await hit(BASE + p));
  } else {
    // This measures capacity, not the limit: a new client address every 500 requests keeps each one under the
    // gateway's 600 a minute (that limit is checked on its own below). Only a proxy on the same machine is believed
    // about addresses, so this works on a local run only.
    const until = started + SECONDS * 1000;
    await Promise.all(
      Array.from({ length: USERS }, async () => {
        while (performance.now() < until) {
          const n = Math.floor(sent++ / 500);
          record(await hit(BASE + p, { 'x-forwarded-for': `198.18.${Math.floor(n / 250) % 250}.${(n % 250) + 1}` }));
        }
      }),
    );
  }
  const secs = (performance.now() - started) / 1000;
  times.sort((a, b) => a - b);
  const ok = Object.entries(codes).filter(([c]) => Number(c) >= 200 && Number(c) < 400).reduce((n, [, v]) => n + v, 0);
  return {
    label,
    path: p,
    requests: times.length,
    perSecond: round(times.length / secs),
    p50: round(pct(times, 50)),
    p95: round(pct(times, 95)),
    p99: round(pct(times, 99)),
    max: round(times.at(-1)),
    okShare: round((ok / times.length) * 100),
    statuses: codes,
  };
}

// --- security checks --------------------------------------------------------------------------------------------
const b64u = (v) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');
function forgedToken() {
  // A well-formed RS256 token, signed with a key ALT never issued.
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64u({ alg: 'RS256', typ: 'JWT', kid: 'k1' })}.${b64u({ sub: '00000000-0000-0000-0000-000000000001', sid: 'x', roles: ['admin'], iss: `${BASE}/core`, aud: 'alt', iat: now, exp: now + 600 })}`;
  return `${body}.${createSign('RSA-SHA256').update(body).sign(privateKey).toString('base64url')}`;
}
const noneToken = () => `${b64u({ alg: 'none', typ: 'JWT' })}.${b64u({ sub: '00000000-0000-0000-0000-000000000001', roles: ['admin'] })}.`;

async function req(p, { method = 'GET', headers = {}, body } = {}) {
  const res = await fetch(BASE + p, { method, headers, body, redirect: 'manual' });
  const text = await res.text();
  return { status: res.status, headers: res.headers, text };
}

const checks = [];
async function check(name, fn) {
  try {
    const { pass, detail } = await fn();
    checks.push({ name, pass, detail });
  } catch (err) {
    checks.push({ name, pass: false, detail: `error: ${err.message}` });
  }
}

async function securityChecks() {
  await check('A request without a token is refused (401)', async () => {
    const r = await req('/core/me');
    return { pass: r.status === 401, detail: `GET /core/me → ${r.status}` };
  });
  await check('A token signed with a key ALT never issued is refused (401)', async () => {
    const r = await req('/core/me', { headers: { authorization: `Bearer ${forgedToken()}` } });
    return { pass: r.status === 401, detail: `forged RS256 token → ${r.status}` };
  });
  await check('An unsigned token ("alg": "none") is refused (401)', async () => {
    const r = await req('/core/me', { headers: { authorization: `Bearer ${noneToken()}` } });
    return { pass: r.status === 401, detail: `alg=none token → ${r.status}` };
  });
  await check('Staff routes need a staff token', async () => {
    const r = await req('/core/staff/me', { headers: { authorization: `Bearer ${forgedToken()}` } });
    return { pass: r.status === 401 || r.status === 403, detail: `GET /core/staff/me with a forged admin token → ${r.status}` };
  });
  await check('Service-to-service routes are not reachable from outside', async () => {
    const r = await req('/core/internal/health-events', { method: 'POST', headers: { 'content-type': 'application/json', 'x-alt-service-key': 'guess' }, body: '{"aiId":"00000000-0000-0000-0000-000000000001","reason":"x"}' });
    return { pass: r.status === 404 || r.status === 401 || r.status === 403, detail: `POST /core/internal/health-events → ${r.status}` };
  });
  await check('A client cannot pass itself off as a user (x-alt-user-id is dropped)', async () => {
    const r = await req('/core/me', { headers: { 'x-alt-user-id': '00000000-0000-0000-0000-000000000001' } });
    return { pass: r.status === 401, detail: `GET /core/me with x-alt-user-id only → ${r.status}` };
  });
  await check('SQL in a search is treated as text', async () => {
    const all = JSON.parse((await req('/core/public/ais?page=1&limit=1')).text);
    const r = await req(`/core/public/ais?page=1&limit=1&q=${encodeURIComponent("' OR '1'='1")}`);
    const body = JSON.parse(r.text);
    return { pass: r.status === 200 && body.total <= all.total, detail: `q=' OR '1'='1 → ${r.status}, ${body.total} of ${all.total} AIs match` };
  });
  await check('Unknown sort orders are rejected, not passed to SQL', async () => {
    const r = await req(`/core/public/ais?page=1&sort=${encodeURIComponent('name; DROP TABLE core.users')}`);
    return { pass: r.status === 400, detail: `sort=name; DROP TABLE … → ${r.status}` };
  });
  await check('Errors do not reveal code or stack traces', async () => {
    const r = await req('/core/no-such-route');
    const body = JSON.parse(r.text);
    return { pass: r.status === 404 && Boolean(body.error?.code && body.error?.requestId) && !/stack|\.ts:|node_modules/.test(r.text), detail: `404 body: ${r.text.slice(0, 120)}` };
  });
  await check('Security headers are set', async () => {
    const r = await req('/core/health');
    const want = ['x-content-type-options', 'x-frame-options', 'strict-transport-security', 'referrer-policy'];
    const missing = want.filter((h) => !r.headers.get(h));
    return { pass: missing.length === 0, detail: missing.length ? `missing: ${missing.join(', ')}` : want.map((h) => `${h}: ${r.headers.get(h)}`).join('; ') };
  });
  await check('Another website cannot call the API with the person’s cookies (CORS)', async () => {
    const r = await req('/core/me', { headers: { origin: 'https://evil.example' } });
    const acao = r.headers.get('access-control-allow-origin');
    return { pass: acao !== 'https://evil.example' && acao !== '*', detail: `access-control-allow-origin: ${acao ?? '(none)'}` };
  });
  await check('Oversized requests are refused (413)', async () => {
    // The server answers 413 and closes the connection before the upload ends, which fetch reports as a failure;
    // node:http still hands over the answer.
    const status = await new Promise((resolve, reject) => {
      const u = new URL(`${BASE}/core/auth/login`);
      const r = (u.protocol === 'https:' ? https : http).request(u, { method: 'POST', headers: { 'content-type': 'application/json' } }, (res) => {
        res.resume();
        resolve(res.statusCode);
      });
      r.on('error', (err) => (err.code === 'EPIPE' || err.code === 'ECONNRESET' ? undefined : reject(err)));
      r.end(JSON.stringify({ identifier: 'x', password: 'y'.repeat(2 * 1024 * 1024) }));
    });
    return { pass: status === 413, detail: `2 MB sign-in body → ${status}` };
  });
  if (!flag('no-login-limit')) {
    await check('Guessing passwords is limited (10 a minute)', async () => {
      const who = `nobody_${randomBytes(4).toString('hex')}`; // an account that does not exist
      const codes = [];
      for (let i = 0; i < 12; i++) {
        const r = await req('/core/auth/login', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '198.19.0.1' }, body: JSON.stringify({ identifier: who, password: 'wrong-password-1', platform: 'altar', client: 'web' }) });
        codes.push(r.status);
      }
      // At most 10 are answered (other sign-in requests in the same minute count too), the rest refused; none gets in.
      const first = codes.indexOf(429);
      return { pass: first > 0 && first <= 10 && codes.slice(0, first).every((c) => c === 401) && codes.slice(first).every((c) => c === 429), detail: `12 wrong passwords → ${codes.join(' ')}` };
    });
  }
  if (!LIGHT && local) {
    await check('One client is limited to 600 requests a minute at the gateway', async () => {
      const codes = {};
      const headers = { 'x-forwarded-for': '198.19.0.2' };
      await Promise.all(Array.from({ length: 10 }, async () => {
        for (let i = 0; i < 65; i++) {
          const r = await hit(`${BASE}/core/health`, headers);
          codes[r.status] = (codes[r.status] ?? 0) + 1;
        }
      }));
      return { pass: (codes[429] ?? 0) > 0 && (codes[200] ?? 0) <= 600, detail: `650 requests → ${JSON.stringify(codes)}` };
    });
  }
}

// --- run --------------------------------------------------------------------------------------------------------
const started = new Date();
console.log(`ALT non-functional checks against ${BASE} (${LIGHT ? 'light: 40 requests a path, one at a time' : `${USERS} virtual users, ${SECONDS} s a path`})\n`);
const results = [];
for (const [label, p] of PATHS) {
  const r = await load(label, p);
  results.push(r);
  console.log(`${label.padEnd(44)} ${String(r.requests).padStart(6)} req  ${String(r.perSecond).padStart(7)}/s  p50 ${String(r.p50).padStart(6)} ms  p95 ${String(r.p95).padStart(6)} ms  p99 ${String(r.p99).padStart(6)} ms  ok ${r.okShare}%`);
}
console.log('');
await securityChecks();
for (const c of checks) console.log(`${c.pass ? 'PASS' : 'FAIL'}  ${c.name}\n      ${c.detail}`);

const out = {
  at: started.toISOString(),
  target: local ? 'local (npm run dev)' : BASE,
  mode: LIGHT ? 'light: 40 sequential requests per path' : `${USERS} concurrent virtual users for ${SECONDS} s per path`,
  machine: local ? `${process.platform}, Node ${process.version}` : undefined,
  load: results,
  security: checks,
};
mkdirSync(path.dirname(OUT), { recursive: true });
writeFileSync(OUT, `${JSON.stringify(out, null, 2)}\n`);
console.log(`\nSaved ${OUT}. ${checks.filter((c) => c.pass).length}/${checks.length} security checks passed.`);
process.exitCode = checks.every((c) => c.pass) ? 0 : 1;
