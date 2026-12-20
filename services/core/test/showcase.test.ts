import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { auth, makeApp, signUp, uniq, type TestApp } from './helpers.js';

let t: TestApp;
const bossEmail = `boss_${uniq()}@alt.test`;
let boss: Awaited<ReturnType<typeof signUp>>;

beforeAll(async () => {
  t = await makeApp({ ADMIN_EMAILS: bossEmail });
  boss = await signUp(t, { email: bossEmail, platform: 'admin' });
  await t.app.ctx.db.query('DELETE FROM core.showcase_items');
});
afterAll(async () => {
  await t.app.close();
});

const call = (method: string, url: string, token?: string, payload?: object) =>
  t.app.inject({ method: method as 'GET', url, ...(token ? { headers: auth(token) } : {}), payload });

const upload = (id: string, slot: string, token: string, type: string, bytes: Buffer, filename = 'cv.pdf') => {
  const boundary = '----altshow';
  const payload = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${type}\r\n\r\n`),
    bytes,
    Buffer.from(`\r\n--${boundary}--\r\n`),
  ]);
  return t.app.inject({ method: 'POST', url: `/staff/showcase/${id}/${slot}`, headers: { ...auth(token), 'content-type': `multipart/form-data; boundary=${boundary}` }, payload });
};
const pdf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082', 'hex');

describe('the project showcase', () => {
  it('lets only admins, signed in to the Command Centre, add, change, reorder and delete items; anyone reads the published ones', async () => {
    const cv = { slug: 'cv-wamiq', kind: 'cv', title: 'Wamiq Ejaz', subtitle: 'Full-stack and blockchain', links: [{ label: 'GitHub', url: 'https://github.com/example' }] };

    // Not signed in, a phone session, a moderator: no.
    expect((await call('POST', '/staff/showcase', undefined, cv)).statusCode).toBe(401);
    const person = await signUp(t, { platform: 'altar' });
    expect((await call('POST', '/staff/showcase', person.accessToken, cv)).statusCode).toBe(403);
    const adminOnPhone = (await t.app.inject({ method: 'POST', url: '/auth/login', payload: { identifier: bossEmail, password: boss.password, platform: 'altar' } })).json().accessToken;
    expect((await call('POST', '/staff/showcase', adminOnPhone, cv)).json().error.code).toBe('COMMAND_SESSION_REQUIRED');
    const mod = await signUp(t);
    await call('PUT', `/admin/users/${mod.user.id}/roles`, boss.accessToken, { roles: ['participant', 'moderator'] });
    const modToken = (await t.app.inject({ method: 'POST', url: '/auth/login', payload: { identifier: mod.email, password: mod.password, platform: 'admin' } })).json().accessToken;
    expect((await call('POST', '/staff/showcase', modToken, cv)).json().error.code).toBe('ADMINS_ONLY');

    // The admin adds a CV, the video (a YouTube link) and a draft.
    const a = await call('POST', '/staff/showcase', boss.accessToken, cv);
    expect(a.statusCode).toBe(201);
    expect(a.json()).toMatchObject({ slug: 'cv-wamiq', kind: 'cv', published: true, position: 0, file: null, cover: null, updatedBy: `@${boss.handle}` });
    const video = (await call('POST', '/staff/showcase', boss.accessToken, { slug: 'video', kind: 'video', title: 'Project video', url: 'https://www.youtube.com/watch?v=abc' })).json();
    const draft = (await call('POST', '/staff/showcase', boss.accessToken, { slug: 'poster', kind: 'poster', title: 'Poster', published: false })).json();
    expect(video.position).toBe(1);
    expect((await call('POST', '/staff/showcase', boss.accessToken, { ...cv, title: 'Again' })).json().error.code).toBe('SLUG_TAKEN');
    expect((await call('POST', '/staff/showcase', boss.accessToken, { ...cv, slug: 'Bad slug!' })).statusCode).toBe(400);
    expect((await call('POST', '/staff/showcase', boss.accessToken, { ...cv, slug: 'cv-x', url: 'javascript:alert(1)' })).statusCode).toBe(400);

    // Anyone sees the published ones, in order; a draft stays hidden.
    const pub = (await call('GET', '/showcase')).json().items;
    expect(pub.map((i: { slug: string }) => i.slug)).toEqual(['cv-wamiq', 'video']);
    expect((await call('GET', '/showcase/items/poster')).statusCode).toBe(404);
    expect((await call('GET', '/showcase/items/CV-WAMIQ')).json()).toMatchObject({ title: 'Wamiq Ejaz', links: [{ label: 'GitHub' }] });

    // Upload the CV (PDF) and a photo; the PDF opens in the browser, in parts too.
    expect((await upload(a.json().id, 'file', modToken, 'application/pdf', pdf)).json().error.code).toBe('ADMINS_ONLY');
    expect((await upload(a.json().id, 'cover', boss.accessToken, 'application/pdf', pdf)).json().error.code).toBe('UNSUPPORTED_TYPE');
    expect((await upload(a.json().id, 'file', boss.accessToken, 'text/html', Buffer.from('<script>'), 'x.html')).json().error.code).toBe('UNSUPPORTED_TYPE');
    const withFile = (await upload(a.json().id, 'file', boss.accessToken, 'application/pdf', pdf)).json();
    expect(withFile.file).toMatchObject({ type: 'application/pdf', size: pdf.length });
    const withCover = (await upload(a.json().id, 'cover', boss.accessToken, 'image/png', png, 'me.png')).json();
    expect(withCover.cover).toMatch(/^\/core\/showcase\/files\/.+-cover-.+\.png$/);

    const fileUrl = withCover.file.url.replace('/core', '');
    const got = await call('GET', fileUrl);
    expect(got.statusCode).toBe(200);
    expect(got.headers['content-type']).toBe('application/pdf');
    expect(got.headers['content-disposition']).toMatch(/^inline/);
    expect(got.rawPayload.equals(pdf)).toBe(true);
    const part = await t.app.inject({ method: 'GET', url: fileUrl, headers: { range: 'bytes=0-7' } });
    expect(part.statusCode).toBe(206);
    expect(part.headers['content-range']).toBe(`bytes 0-7/${pdf.length}`);
    expect(part.payload).toBe('%PDF-1.4');
    expect((await t.app.inject({ method: 'GET', url: fileUrl, headers: { range: 'bytes=999-' } })).statusCode).toBe(416);
    expect((await call('GET', '/showcase/files/..%2F..%2Fpackage.json')).statusCode).toBe(404);

    // A new file replaces the old one, which is deleted.
    const replaced = (await upload(a.json().id, 'file', boss.accessToken, 'application/pdf', pdf)).json();
    expect(replaced.file.url).not.toBe(withFile.file.url);
    expect((await call('GET', fileUrl)).statusCode).toBe(404);

    // Edit, publish the draft, reorder.
    const edited = (await call('PATCH', `/staff/showcase/${a.json().id}`, boss.accessToken, { subtitle: 'Lead developer', links: [] })).json();
    expect(edited).toMatchObject({ subtitle: 'Lead developer', links: [], title: 'Wamiq Ejaz' });
    expect((await call('PATCH', `/staff/showcase/${draft.id}`, boss.accessToken, { slug: 'video' })).json().error.code).toBe('SLUG_TAKEN');
    await call('PATCH', `/staff/showcase/${draft.id}`, boss.accessToken, { published: true });
    expect((await call('PUT', '/staff/showcase/order', boss.accessToken, { ids: [draft.id, video.id] })).json().error.code).toBe('ORDER_MISMATCH');
    const order = (await call('PUT', '/staff/showcase/order', boss.accessToken, { ids: [draft.id, video.id, a.json().id] })).json().items;
    expect(order.map((i: { slug: string }) => i.slug)).toEqual(['poster', 'video', 'cv-wamiq']);
    expect((await call('GET', '/staff/showcase', modToken)).json().items).toHaveLength(3);

    // Delete: the item and its files go.
    const coverUrl = replaced.cover.replace('/core', '');
    expect((await call('DELETE', `/staff/showcase/${a.json().id}`, modToken)).statusCode).toBe(403);
    expect((await call('DELETE', `/staff/showcase/${a.json().id}`, boss.accessToken)).json()).toEqual({ deleted: true });
    expect((await call('GET', coverUrl)).statusCode).toBe(404);
    expect((await call('GET', '/showcase')).json().items.map((i: { slug: string }) => i.slug)).toEqual(['poster', 'video']);

    const { rows } = await t.app.ctx.db.query(`SELECT action FROM core.audit_log WHERE action LIKE 'showcase.%' ORDER BY id`);
    expect(rows.map((r) => r.action)).toEqual([
      'showcase.created',
      'showcase.created',
      'showcase.created',
      'showcase.file_uploaded',
      'showcase.file_uploaded',
      'showcase.file_uploaded',
      'showcase.updated',
      'showcase.updated',
      'showcase.reordered',
      'showcase.deleted',
    ]);
  });
});
