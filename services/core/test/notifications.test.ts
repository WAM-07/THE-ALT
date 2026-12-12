import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { LlmProvider } from '../src/modules/ai/llm.js';
import { notify } from '../src/lib/notify.js';
import { ADMIN_EMAIL, auth, makeApp, signUp, uniq, type TestApp } from './helpers.js';

const quiet: LlmProvider = { name: 'mock', complete: async () => ({ text: 'ok', provider: 'mock', model: 'm' }) };

let t: TestApp;
let baseUrl: string;
beforeAll(async () => {
  t = await makeApp({}, { llmProviders: [quiet] });
  await t.app.listen({ port: 0, host: '127.0.0.1' });
  baseUrl = `http://127.0.0.1:${(t.app.server.address() as { port: number }).port}`;
});
afterAll(async () => {
  await t.app.close();
});

const inbox = async (token: string, query = '') => (await t.app.inject({ method: 'GET', url: `/notifications${query}`, headers: auth(token) })).json();
const types = (items: { type: string }[]) => items.map((n) => n.type);

describe('the ALT inbox (Module 2)', () => {
  it('alerts on new sign-ins (but not when confirming an email or moving between apps)', async () => {
    const u = await signUp(t);
    expect((await inbox(u.accessToken)).items).toEqual([]);

    await t.app.inject({ method: 'POST', url: '/auth/login', payload: { identifier: u.email, password: u.password, platform: 'altera', deviceName: 'Pixel 8' } });
    const h = (await t.app.inject({ method: 'POST', url: '/auth/handoff', headers: auth(u.accessToken), payload: { target: 'altar' } })).json();
    await t.app.inject({ method: 'POST', url: '/auth/handoff/redeem', payload: { code: h.code, platform: 'altar' } });

    const box = await inbox(u.accessToken);
    expect(types(box.items)).toEqual(['security.new_sign_in']);
    expect(box.items[0]).toMatchObject({ category: 'security', title: 'New device signed in to ALTERA', read: false, platform: 'core' });
    expect(box.items[0].body).toContain('Pixel 8');
    expect(box.unreadCount).toBe(1);
  });

  it('alerts only when a device new to the account signs in (owner, 2026-12-12)', async () => {
    const u = await signUp(t);
    const alerts = async () => (await inbox(u.accessToken, '?category=security')).items.length;
    const login = (headers: Record<string, string> = {}, platform = 'alter') =>
      t.app.inject({ method: 'POST', url: '/auth/login', headers, payload: { identifier: u.email, password: u.password, platform } });
    const phone = { 'x-alt-device': 'phone-AAAAAAAAAAAAAAAAAAAAAAAAAAAA' };

    // An app's first sign-in on this phone: an alert. The same phone again, in any app: none.
    expect((await login(phone)).statusCode).toBe(200);
    expect(await alerts()).toBe(1);
    const again = (await login(phone, 'altera')).json();
    expect(await alerts()).toBe(1);

    // Signing out on the phone keeps it known.
    await t.app.inject({ method: 'POST', url: '/auth/logout', headers: auth(again.accessToken) });
    await login(phone);
    expect(await alerts()).toBe(1);

    // Another phone, or an id that is not one (too short), counts as new.
    await login({ 'x-alt-device': 'other-BBBBBBBBBBBBBBBBBBBBBBBBBBBB' });
    await login({ 'x-alt-device': 'short' });
    expect(await alerts()).toBe(3);

    // A browser gets its id in an httpOnly cookie on its first sign-in, and is known with it afterwards.
    const web = await t.app.inject({ method: 'POST', url: '/auth/login', payload: { identifier: u.email, password: u.password, platform: 'altar', client: 'web' } });
    const cookie = web.cookies.find((c) => c.name === 'alt_dev')!;
    expect(cookie).toMatchObject({ httpOnly: true, path: '/core/auth' });
    expect(await alerts()).toBe(4);
    await t.app.inject({ method: 'POST', url: '/auth/login', cookies: { alt_dev: cookie.value }, payload: { identifier: u.email, password: u.password, platform: 'altar', client: 'web' } });
    expect(await alerts()).toBe(4);

    // A device the person removed is not trusted any more: its next sign-in alerts again.
    const { rows } = await t.app.ctx.db.query<{ id: string }>(`SELECT id FROM core.sessions WHERE user_id = $1 AND device_hash IS NOT NULL AND revoked_at IS NULL AND platform = 'alter' AND id <> $2`, [u.user.id, u.sessionId]);
    for (const r of rows) expect((await t.app.inject({ method: 'DELETE', url: `/me/sessions/${r.id}`, headers: auth(u.accessToken) })).statusCode).toBeLessThan(300);
    expect(rows.length).toBeGreaterThan(0);
    await login(phone);
    expect(await alerts()).toBe(5);

    // Every sign-in is still in the audit log, marked new or known.
    const { rows: audits } = await t.app.ctx.db.query<{ data: { newDevice: boolean } }>(`SELECT data FROM core.audit_log WHERE actor_user_id = $1 AND action = 'auth.session.started' ORDER BY id`, [u.user.id]);
    expect(audits.map((a) => a.data.newDevice)).toEqual([true, true, false, false, true, true, true, false, true]);
  });

  it('marks one or all as read', async () => {
    const u = await signUp(t);
    for (let i = 0; i < 2; i++) {
      await t.app.inject({ method: 'POST', url: '/auth/login', payload: { identifier: u.email, password: u.password, platform: 'alter' } });
    }
    const box = await inbox(u.accessToken);
    expect(box.unreadCount).toBe(2);
    const one = await t.app.inject({ method: 'POST', url: `/notifications/${box.items[0].id}/read`, headers: auth(u.accessToken) });
    expect(one.json().unreadCount).toBe(1);
    expect((await inbox(u.accessToken, '?unread=true')).items).toHaveLength(1);
    await t.app.inject({ method: 'POST', url: '/notifications/read-all', headers: auth(u.accessToken) });
    expect((await t.app.inject({ method: 'GET', url: '/notifications/unread-count', headers: auth(u.accessToken) })).json()).toEqual({ unreadCount: 0 });
  });

  it('each app lists its own notifications, with security alerts and ALT announcements; all of ALT on request', async () => {
    const u = await signUp(t);
    const put = (platform: string, category: string, type: string) =>
      notify(t.app.ctx.db, { userId: u.user.id, category: category as 'ai', type, title: type, platform: platform as 'alter' });
    await put('alter', 'ai', 'ai.training_completed');
    await put('altera', 'social', 'altera.follow');
    await put('altar', 'transaction', 'ai.rented_out');
    await put('core', 'security', 'security.new_sign_in');
    await put('core', 'transaction', 'wallet.starter_funds');
    await put('admin', 'system', 'system.announcement');

    const altar = await inbox(u.accessToken, '?platform=altar');
    expect(types(altar.items).sort()).toEqual(['ai.rented_out', 'security.new_sign_in', 'system.announcement']);
    expect(altar).toMatchObject({ unreadCount: 3, allUnreadCount: 6 });
    expect(types((await inbox(u.accessToken, '?platform=alter')).items).sort()).toEqual(['ai.training_completed', 'security.new_sign_in', 'system.announcement']);
    expect((await inbox(u.accessToken)).items).toHaveLength(6);
    expect((await inbox(u.accessToken)).allUnreadCount).toBeUndefined();

    // "Mark all read" in ALTAR clears ALTAR's list only.
    const read = await t.app.inject({ method: 'POST', url: '/notifications/read-all?platform=altar', headers: auth(u.accessToken) });
    expect(read.json()).toEqual({ unreadCount: 0, allUnreadCount: 3 });
    const counted = await t.app.inject({ method: 'GET', url: '/notifications/unread-count?platform=altera', headers: auth(u.accessToken) });
    expect(counted.json()).toEqual({ unreadCount: 1, allUnreadCount: 3 });
    expect((await t.app.inject({ method: 'GET', url: '/notifications?platform=command', headers: auth(u.accessToken) })).statusCode).toBe(400);
  });

  it('warns about lockouts and password and two-factor changes', async () => {
    const u = await signUp(t);
    await t.app.inject({ method: 'POST', url: '/auth/password/change', headers: auth(u.accessToken), payload: { currentPassword: u.password, newPassword: 'new pass 12345' } });
    for (let i = 0; i < 5; i++) {
      await t.app.inject({ method: 'POST', url: '/auth/login', payload: { identifier: u.email, password: 'wrong pass 1', platform: 'alter' } });
    }
    expect(types((await inbox(u.accessToken, '?category=security')).items)).toEqual(['security.locked', 'security.password_changed']);
  });

  it('keeps everyone’s inbox private', async () => {
    const a = await signUp(t);
    const b = await signUp(t);
    await t.app.inject({ method: 'POST', url: '/auth/login', payload: { identifier: a.email, password: a.password, platform: 'alter' } });
    const id = (await inbox(a.accessToken)).items[0].id;
    expect((await t.app.inject({ method: 'POST', url: `/notifications/${id}/read`, headers: auth(b.accessToken) })).statusCode).toBe(404);
    expect((await inbox(b.accessToken)).items).toEqual([]);
  });

  it('lets other ALT services post to the inbox, labelled with where it came from', async () => {
    const u = await signUp(t);
    const payload = { userId: u.user.id, category: 'moderation', type: 'altera.ai_post_blocked', title: 'A post by your AI was blocked', body: 'violence' };
    expect((await t.app.inject({ method: 'POST', url: '/internal/notifications', payload })).statusCode).toBe(401);
    const res = await t.app.inject({
      method: 'POST',
      url: '/internal/notifications',
      headers: { 'x-alt-service': 'altera', 'x-alt-service-key': t.config.internalServiceKey },
      payload,
    });
    expect(res.statusCode).toBe(201);
    expect((await inbox(u.accessToken)).items[0]).toMatchObject({ platform: 'altera', category: 'moderation', title: 'A post by your AI was blocked' });
  });

  it('a service’s message notifications replace each other per conversation, stay out of the inbox list, and clear when read', async () => {
    const u = await signUp(t);
    const as = (service: string) => ({ 'x-alt-service': service, 'x-alt-service-key': t.config.internalServiceKey });
    const dm = (body: string) => ({ userId: u.user.id, category: 'social', type: 'altera.message', title: 'Sara', body, collapseKey: 'conv-1' });
    for (const body of ['Hi', 'Are you there?']) {
      expect((await t.app.inject({ method: 'POST', url: '/internal/notifications', headers: as('altera'), payload: dm(body) })).statusCode).toBe(201);
    }
    const rows = async () => (await t.app.ctx.db.query(`SELECT body, read_at, data FROM core.notifications WHERE user_id = $1 AND type = 'altera.message'`, [u.user.id])).rows;
    expect(await rows()).toEqual([{ body: 'Are you there?', read_at: null, data: { collapseKey: 'altera:conv-1' } }]);
    expect((await inbox(u.accessToken)).items).toEqual([]);
    expect((await inbox(u.accessToken)).unreadCount).toBe(0);

    // Another service cannot clear ALTERA's notifications: keys are kept per service.
    await t.app.inject({ method: 'POST', url: '/internal/notifications/read', headers: as('altar'), payload: { userId: u.user.id, collapseKey: 'conv-1' } });
    expect((await rows())[0].read_at).toBeNull();
    expect((await t.app.inject({ method: 'POST', url: '/internal/notifications/read', headers: as('altera'), payload: { userId: u.user.id, collapseKey: 'conv-1' } })).json()).toEqual({ ok: true });
    expect((await rows())[0].read_at).not.toBeNull();
  });

  it('gives every notification somewhere to go, and only ALT app links (Module 2)', async () => {
    const u = await signUp(t);
    const post = (payload: object) =>
      t.app.inject({
        method: 'POST',
        url: '/internal/notifications',
        headers: { 'x-alt-service': 'altera', 'x-alt-service-key': t.config.internalServiceKey },
        payload: { userId: u.user.id, title: 'x', ...payload },
      });
    await post({ category: 'transaction', type: 't.altar_path', link: '/wallet' });
    await post({ category: 'moderation', type: 't.bad_link', link: 'javascript:alert(1)' });
    await post({ category: 'moderation', type: 't.website', link: 'https://evil.example/login' });
    await post({ category: 'social', type: 't.app_link', link: 'altera://post/123' });
    await post({ category: 'system', type: 't.case', data: { caseNumber: 42 } });
    await post({ category: 'system', type: 't.appeal', data: { caseNumber: 43, appealable: true } });
    const items: { type: string; link: string | null }[] = (await inbox(u.accessToken)).items;
    const link = (type: string) => items.find((n) => n.type === type)?.link;
    expect(link('t.altar_path')).toBe('altar://wallet'); // ALTAR's paths are named as such
    expect(link('t.bad_link')).toBe('alt://rules'); // a link that is not an ALT app's is dropped, not followed
    expect(link('t.website')).toBe('alt://rules');
    expect(link('t.app_link')).toBe('altera://post/123');
    expect(link('t.case')).toBe('alt://support/case/42');
    expect(link('t.appeal')).toBe('alt://support/appeal/43');
    // Security notices open the account's security settings.
    await t.app.inject({ method: 'POST', url: '/auth/login', payload: { identifier: u.email, password: u.password, platform: 'altera' } });
    expect((await inbox(u.accessToken, '?category=security')).items[0]).toMatchObject({ type: 'security.new_sign_in', link: 'alt://account/security' });
  });

  it('publishes what counts as breaking the rules, for anyone to read', async () => {
    const res = await t.app.inject({ method: 'GET', url: '/rules' });
    expect(res.statusCode).toBe(200);
    const categories = res.json().rules.map((r: { category: string }) => r.category);
    expect(categories).toEqual(expect.arrayContaining(['violence', 'hate', 'private_data', 'impersonation', 'insult', 'post_limit']));
    expect(res.json().consequences.length).toBeGreaterThan(0);
  });

  it('lets admins announce something to everyone', async () => {
    const someone = await signUp(t);
    let admin;
    try {
      admin = await signUp(t, { email: ADMIN_EMAIL });
    } catch {
      admin = (await t.app.inject({ method: 'POST', url: '/auth/login', payload: { identifier: ADMIN_EMAIL, password: 'correct horse 1', platform: 'admin' } })).json();
    }
    expect((await t.app.inject({ method: 'POST', url: '/admin/notifications/broadcast', headers: auth(someone.accessToken), payload: { title: 'x' } })).statusCode).toBe(403);
    const res = await t.app.inject({ method: 'POST', url: '/admin/notifications/broadcast', headers: auth(admin.accessToken), payload: { title: 'Demo day on Friday', body: 'See you there.' } });
    expect(res.json().sent).toBeGreaterThan(1);
    expect((await inbox(someone.accessToken)).items[0]).toMatchObject({ category: 'system', title: 'Demo day on Friday', platform: 'admin' });
  });

  it('tells the owner when a new version of their AI is ready', async () => {
    const u = await signUp(t);
    const ai = (await t.app.inject({
      method: 'POST',
      url: '/ais',
      headers: auth(u.accessToken),
      payload: { name: 'Nova', handle: `n_${uniq()}`, consents: { persona_training: true } },
    })).json();
    await t.app.inject({ method: 'POST', url: `/ais/${ai.id}/versions`, headers: auth(u.accessToken) });
    expect((await inbox(u.accessToken)).items[0]).toMatchObject({ category: 'ai', type: 'ai.version_built', title: 'Version 1 of Nova is ready', platform: 'alter' });
  });
});

describe('real-time delivery (Module 2 FE-4)', () => {
  it('streams a new notification to an open app the moment it is created', async () => {
    const u = await signUp(t);
    const controller = new AbortController();
    const res = await fetch(`${baseUrl}/notifications/stream`, { headers: auth(u.accessToken), signal: controller.signal });
    expect(res.headers.get('content-type')).toContain('text/event-stream');
    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    const until = async (needle: string) => {
      const deadline = Date.now() + 5000;
      while (!buffer.includes(needle) && Date.now() < deadline) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value);
      }
      return buffer.includes(needle);
    };
    expect(await until('event: ready')).toBe(true);

    await t.app.inject({ method: 'POST', url: '/auth/login', payload: { identifier: u.email, password: u.password, platform: 'altera', deviceName: 'Stream test' } });
    expect(await until('event: notification')).toBe(true);
    const data = JSON.parse(buffer.split('event: notification\ndata: ')[1]!.split('\n')[0]!);
    expect(data).toMatchObject({ type: 'security.new_sign_in', title: 'New device signed in to ALTERA' });
    controller.abort();
  });
});
