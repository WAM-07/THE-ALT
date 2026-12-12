import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { auth, makeApp, signUp, type TestApp } from './helpers.js';

let t: TestApp;
const dir = mkdtempSync(path.join(tmpdir(), 'alt-updates-'));
beforeAll(async () => {
  t = await makeApp({ APP_UPDATES_DIR: dir });
});
afterAll(async () => {
  await t.app.close();
  rmSync(dir, { recursive: true, force: true });
});

function publish(app: string, apk: Buffer | null, build: number) {
  mkdirSync(path.join(dir, app), { recursive: true });
  if (apk) writeFileSync(path.join(dir, app, `${app}.apk`), apk);
  const sha256 = createHash('sha256').update(apk ?? '').digest('hex');
  writeFileSync(path.join(dir, app, 'release.json'), JSON.stringify({ build, version: '1.0.0', notes: 'Chat like a messenger', sha256, publishedAt: '2026-12-05T12:00:00Z' }));
  return sha256;
}

describe('in-app updates', () => {
  it('offers the newest published build to signed-in people and serves its APK', async () => {
    const u = await signUp(t);
    const none = await t.app.inject({ method: 'GET', url: '/apps/alter/release', headers: auth(u.accessToken) });
    expect(none.statusCode).toBe(200);
    expect(none.json().release).toBeNull();
    expect((await t.app.inject({ method: 'GET', url: '/apps/alter/release/apk', headers: auth(u.accessToken) })).statusCode).toBe(404);

    const apk = Buffer.from('PK\u0003\u0004 not really an apk, but bytes are bytes');
    const sha256 = publish('alter', apk, 487000);
    const res = await t.app.inject({ method: 'GET', url: '/apps/alter/release', headers: auth(u.accessToken) });
    expect(res.json().release).toMatchObject({ app: 'alter', build: 487000, version: '1.0.0', notes: 'Chat like a messenger', sha256, size: apk.length });

    const dl = await t.app.inject({ method: 'GET', url: '/apps/alter/release/apk', headers: auth(u.accessToken) });
    expect(dl.statusCode).toBe(200);
    expect(dl.headers['content-type']).toBe('application/vnd.android.package-archive');
    expect(Number(dl.headers['content-length'])).toBe(apk.length);
    expect(dl.rawPayload.equals(apk)).toBe(true);
  });

  it('resumes a paused download from where it stopped (Range)', async () => {
    const u = await signUp(t);
    const apk = Buffer.from('0123456789abcdefghijklmnopqrstuvwxyz');
    publish('alter', apk, 487001);
    const part = await t.app.inject({ method: 'GET', url: '/apps/alter/release/apk', headers: { ...auth(u.accessToken), range: 'bytes=10-' } });
    expect(part.statusCode).toBe(206);
    expect(part.headers['content-range']).toBe(`bytes 10-${apk.length - 1}/${apk.length}`);
    expect(Number(part.headers['content-length'])).toBe(apk.length - 10);
    expect(part.rawPayload.equals(apk.subarray(10))).toBe(true);
    const middle = await t.app.inject({ method: 'GET', url: '/apps/alter/release/apk', headers: { ...auth(u.accessToken), range: 'bytes=2-4' } });
    expect(middle.rawPayload.toString()).toBe('234');
    const past = await t.app.inject({ method: 'GET', url: '/apps/alter/release/apk', headers: { ...auth(u.accessToken), range: `bytes=${apk.length}-` } });
    expect(past.statusCode).toBe(416);
    expect(past.headers['content-range']).toBe(`bytes */${apk.length}`);
  });

  it('download pages: the newest build and its APK for anyone, so a QR code can download it', async () => {
    const apk = Buffer.from('PK\u0003\u0004 the page download');
    const sha256 = publish('altera', apk, 487002);
    const latest = await t.app.inject({ method: 'GET', url: '/apps/altera/latest' });
    expect(latest.statusCode).toBe(200);
    expect(latest.json().release).toEqual({ app: 'altera', build: 487002, version: '1.0.0', size: apk.length, publishedAt: '2026-12-05T12:00:00Z', sha256 });
    const dl = await t.app.inject({ method: 'GET', url: '/apps/altera/download' });
    expect(dl.statusCode).toBe(200);
    expect(dl.headers['content-disposition']).toBe('attachment; filename="ALTERA-487002.apk"');
    expect(dl.rawPayload.equals(apk)).toBe(true);
    expect((await t.app.inject({ method: 'GET', url: '/apps/command/download' })).statusCode).toBe(400);
    rmSync(path.join(dir, 'altera'), { recursive: true, force: true });
    expect((await t.app.inject({ method: 'GET', url: '/apps/altera/latest' })).json().release).toBeNull();
  });

  it('needs an ALT account, knows only the ALT apps, and never offers a release without its APK', async () => {
    publish('alter', Buffer.from('apk'), 2);
    expect((await t.app.inject({ method: 'GET', url: '/apps/alter/release' })).statusCode).toBe(401);
    expect((await t.app.inject({ method: 'GET', url: '/apps/alter/release/apk' })).statusCode).toBe(401);
    const u = await signUp(t);
    expect((await t.app.inject({ method: 'GET', url: '/apps/..%2F..%2Fetc/release', headers: auth(u.accessToken) })).statusCode).toBe(400);
    publish('altera', null, 3); // release.json without the APK (a publish that failed half-way)
    expect((await t.app.inject({ method: 'GET', url: '/apps/altera/release', headers: auth(u.accessToken) })).json().release).toBeNull();
  });
});
