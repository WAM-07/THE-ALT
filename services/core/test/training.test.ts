import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { respond } from '../src/modules/ai/engine.js';
import { loadAi } from '../src/modules/ai/repo.js';
import { auth, makeApp, signUp, trainAi, uniq, type TestApp } from './helpers.js';

// Training (Module 9, "the engine and the car"): the simulated stand-in, the trainer socket and the
// inference socket for trained adapters.

const SERVICE = { 'x-alt-service-key': 'test-internal-service-key-0123456789abcdef', 'x-alt-service': 'alt-trainer-1' };
const OTHER_TRAINER = { ...SERVICE, 'x-alt-service': 'alt-trainer-2' };

let sim: TestApp;
let real: TestApp;
let adapterServer: Server;
const adapterCalls: Record<string, unknown>[] = [];
const adapterKeys: unknown[] = [];
const INFERENCE_TRAINER_KEY = 'pc-trainer-key-0123456789abcdef0123456';

beforeAll(async () => {
  // A stand-in for ALT's adapter inference server.
  adapterServer = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      adapterCalls.push(JSON.parse(body));
      adapterKeys.push(req.headers['x-alt-service-key']);
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ text: 'Answered by the trained adapter.', tokensIn: 10, tokensOut: 5 }));
    });
  });
  await new Promise<void>((r) => adapterServer.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${(adapterServer.address() as AddressInfo).port}`;
  sim = await makeApp();
  real = await makeApp({ TRAINING_MODE: 'trainer', ADAPTER_INFERENCE_URL: url, TRAINER_KEY: INFERENCE_TRAINER_KEY });
});
afterAll(async () => {
  await Promise.all([sim.app.close(), real.app.close(), new Promise((r) => adapterServer.close(r))]);
});

async function newAi(t: TestApp, token: string, consents: Record<string, boolean> = { persona_training: true }) {
  const ai = (await t.app.inject({ method: 'POST', url: '/ais', headers: auth(token), payload: { name: 'Tutor', handle: `t_${uniq()}`, consents } })).json();
  await t.app.inject({ method: 'POST', url: `/ais/${ai.id}/datasets`, headers: auth(token), payload: { title: 'Lecture notes', text: 'Graphs: BFS visits level by level.' } });
  return ai as { id: string };
}

describe('simulated training (TRAINING_MODE=simulated, the labelled stand-in)', () => {
  it('runs labelled checkpoints and produces a trained version that says it was simulated', async () => {
    const u = await signUp(sim);
    const ai = await newAi(sim, u.accessToken);
    const start = await sim.app.inject({ method: 'POST', url: `/ais/${ai.id}/trainings`, headers: auth(u.accessToken) });
    expect(start.statusCode).toBe(202);
    expect(start.json()).toMatchObject({ status: 'queued', mode: 'simulated', simulated: true });
    // One training at a time.
    expect((await sim.app.inject({ method: 'POST', url: `/ais/${ai.id}/trainings`, headers: auth(u.accessToken) })).json().error.code).toBe('TRAINING_IN_PROGRESS');

    await sim.app.jobs.drain();
    const [done] = (await sim.app.inject({ method: 'GET', url: `/ais/${ai.id}/trainings`, headers: auth(u.accessToken) })).json();
    expect(done).toMatchObject({ status: 'completed', progress: 100, simulated: true });
    expect(done.checkpoints.map((c: { stage: string }) => c.stage)).toEqual([
      'preparing your data',
      'training (simulated)',
      'evaluating (simulated)',
      'saving the adapter (simulated)',
    ]);
    const [version] = (await sim.app.inject({ method: 'GET', url: `/ais/${ai.id}/versions`, headers: auth(u.accessToken) })).json();
    expect(version).toMatchObject({ id: done.versionId, engine: 'adapter', training: 'simulated', simulated: true });
    const inbox = (await sim.app.inject({ method: 'GET', url: '/notifications', headers: auth(u.accessToken) })).json();
    expect(JSON.stringify(inbox)).toContain('finished simulated training');
    const { rows } = await sim.app.ctx.db.query(`SELECT action FROM core.audit_log WHERE entity_id = $1 ORDER BY id`, [ai.id]);
    expect(rows.map((r) => r.action)).toEqual(expect.arrayContaining(['ai.training_started', 'ai.training_completed']));
  });

  it('the owner can cancel a training before it finishes; nothing changes', async () => {
    const [u, other] = [await signUp(sim), await signUp(sim)];
    const ai = await newAi(sim, u.accessToken);
    const start = (await sim.app.inject({ method: 'POST', url: `/ais/${ai.id}/trainings`, headers: auth(u.accessToken) })).json();
    const cancel = (token: string) => sim.app.inject({ method: 'POST', url: `/ais/${ai.id}/trainings/${start.id}/cancel`, headers: auth(token) });
    expect((await cancel(other.accessToken)).statusCode).toBe(404);
    const res = await cancel(u.accessToken);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: 'failed', error: 'You cancelled this training. Nothing changed.', staysOn: null });
    await sim.app.jobs.drain(); // the simulated run sees it was cancelled and makes no version
    expect((await sim.app.inject({ method: 'GET', url: `/ais/${ai.id}/versions`, headers: auth(u.accessToken) })).json()).toEqual([]);
    expect((await sim.app.inject({ method: 'GET', url: `/ais/${ai.id}`, headers: auth(u.accessToken) })).json().status).toBe('draft');
    expect((await cancel(u.accessToken)).json().error.code).toBe('TRAINING_FINISHED');
    const { rows } = await sim.app.ctx.db.query(`SELECT action FROM core.audit_log WHERE entity_id = $1 ORDER BY id`, [ai.id]);
    expect(rows.map((r) => r.action)).toContain('ai.training_cancelled');
    // A new training can start straight away, and a trained AI keeps its version when the next one is cancelled.
    const first = await trainAi(sim, ai.id, u.accessToken);
    const again = (await sim.app.inject({ method: 'POST', url: `/ais/${ai.id}/trainings`, headers: auth(u.accessToken) })).json();
    const stopped = (await sim.app.inject({ method: 'POST', url: `/ais/${ai.id}/trainings/${again.id}/cancel`, headers: auth(u.accessToken) })).json();
    expect(stopped.staysOn).toBe(1);
    await sim.app.jobs.drain();
    const versions = (await sim.app.inject({ method: 'GET', url: `/ais/${ai.id}/versions`, headers: auth(u.accessToken) })).json();
    expect(versions.map((v: { id: string }) => v.id)).toEqual([first.versionId]);
  });

  it('needs consent to train on the owner’s data, and only the owner can start it', async () => {
    const [owner, other] = [await signUp(sim), await signUp(sim)];
    const ai = await newAi(sim, owner.accessToken, { persona_training: false });
    expect((await sim.app.inject({ method: 'POST', url: `/ais/${ai.id}/trainings`, headers: auth(owner.accessToken) })).json().error.code).toBe('CONSENT_REQUIRED');
    expect((await sim.app.inject({ method: 'POST', url: `/ais/${ai.id}/trainings`, headers: auth(other.accessToken) })).statusCode).toBe(404);
  });

  it('a trained version can never be edited into something else', async () => {
    const u = await signUp(sim);
    const ai = await newAi(sim, u.accessToken);
    const training = await trainAi(sim, ai.id, u.accessToken);
    await expect(sim.app.ctx.db.query(`UPDATE core.ai_versions SET engine = 'base' WHERE id = $1`, [training.versionId])).rejects.toThrow(/immutable/);
  });
});

describe('the trainer socket (TRAINING_MODE=trainer)', () => {
  it('a trainer claims the job, gets the consented data, reports checkpoints and returns the adapter', async () => {
    const u = await signUp(real);
    const ai = await newAi(real, u.accessToken);
    // The owner talks to it in ALTER: their own messages are writing samples.
    const session = (await real.app.inject({ method: 'POST', url: `/ais/${ai.id}/chat/sessions`, headers: auth(u.accessToken), payload: {} })).json();
    await real.app.inject({ method: 'POST', url: `/ais/${ai.id}/chat/sessions/${session.id}/messages`, headers: auth(u.accessToken), payload: { content: 'Honestly I think BFS is the easiest graph search to explain.' } });
    const start = (await real.app.inject({ method: 'POST', url: `/ais/${ai.id}/trainings`, headers: auth(u.accessToken) })).json();
    expect(start).toMatchObject({ status: 'queued', mode: 'cloud', simulated: false, stage: 'waiting for a trainer' });
    await real.app.jobs.drain(); // nothing simulated runs
    expect((await real.app.ctx.db.query('SELECT status FROM core.training_jobs WHERE id = $1', [start.id])).rows[0].status).toBe('queued');

    // Only ALT services.
    expect((await real.app.inject({ method: 'POST', url: '/internal/trainer/claim' })).statusCode).toBe(401);
    // Claim until we get this test's job (others may be waiting).
    let claimed: { id: string; dataUrl: string } | null = null;
    for (let i = 0; i < 20 && claimed?.id !== start.id; i++) {
      const res = await real.app.inject({ method: 'POST', url: '/internal/trainer/claim', headers: SERVICE });
      if (res.statusCode === 204) break;
      claimed = res.json();
    }
    expect(claimed?.id).toBe(start.id);

    // Another trainer can't touch it.
    expect((await real.app.inject({ method: 'GET', url: claimed!.dataUrl, headers: OTHER_TRAINER })).json().error.code).toBe('NOT_YOUR_TRAINING');
    const data = (await real.app.inject({ method: 'GET', url: claimed!.dataUrl, headers: SERVICE })).json();
    expect(data).toMatchObject({ aiId: ai.id, ai: { name: 'Tutor' }, documents: [{ title: 'Lecture notes', text: 'Graphs: BFS visits level by level.' }] });
    // The owner's own writing, which teaches the adapter their style.
    expect(data.samples).toContain('Honestly I think BFS is the easiest graph search to explain.');

    const cp = await real.app.inject({ method: 'POST', url: `/internal/trainer/jobs/${start.id}/checkpoints`, headers: SERVICE, payload: { stage: 'epoch 1', progress: 40, step: 120, loss: 1.82 } });
    expect(cp.statusCode).toBe(200);
    const progress = (await real.app.inject({ method: 'GET', url: `/ais/${ai.id}/trainings`, headers: auth(u.accessToken) })).json()[0];
    expect(progress).toMatchObject({ status: 'running', stage: 'epoch 1', progress: 40, checkpoints: [{ stage: 'epoch 1', loss: 1.82 }] });

    // The trainer must state it deleted the data.
    // The trainer hands the adapter to Core, then reports it with the fingerprint Core computed.
    const lenBuf = Buffer.alloc(8);
    const header = Buffer.from('{"__metadata__":{"format":"pt"}}');
    lenBuf.writeBigUInt64LE(BigInt(header.length));
    const bytes = Buffer.concat([lenBuf, header, Buffer.alloc(4, 7)]);
    const put = (h: Record<string, string>, body: Buffer) =>
      real.app.inject({ method: 'POST', url: `/internal/trainer/jobs/${start.id}/adapter`, headers: { ...h, 'content-type': 'application/octet-stream' }, payload: body });
    expect((await put(OTHER_TRAINER, bytes)).json().error.code).toBe('NOT_YOUR_TRAINING');
    expect((await put(SERVICE, Buffer.from('not an adapter'))).json().error.code).toBe('ADAPTER_FORMAT');
    const stored = (await put(SERVICE, bytes)).json();
    const { createHash } = await import('node:crypto');
    expect(stored).toEqual({ adapterSha256: createHash('sha256').update(bytes).digest('hex'), adapterUri: `alt://adapters/${createHash('sha256').update(bytes).digest('hex')}.safetensors`, sizeBytes: bytes.length });
    const adapter = { adapterSha256: stored.adapterSha256, adapterUri: stored.adapterUri, baseModel: 'Qwen/Qwen2.5-3B-Instruct', scores: { readiness: 87.5, loss: 0.9 } };
    expect((await real.app.inject({ method: 'POST', url: `/internal/trainer/jobs/${start.id}/complete`, headers: SERVICE, payload: adapter })).statusCode).toBe(400);
    const done = await real.app.inject({ method: 'POST', url: `/internal/trainer/jobs/${start.id}/complete`, headers: SERVICE, payload: { ...adapter, dataDeleted: true } });
    expect(done.statusCode).toBe(200);

    const [version] = (await real.app.inject({ method: 'GET', url: `/ais/${ai.id}/versions`, headers: auth(u.accessToken) })).json();
    expect(version).toMatchObject({ id: done.json().versionId, engine: 'adapter', training: 'cloud', simulated: false, readiness: 87.5 });
    const manifest = (await real.app.inject({ method: 'GET', url: `/ipfs/${version.manifestCid}` })).json();
    expect(manifest.engine).toEqual({ type: 'adapter', training: 'cloud', adapterSha256: stored.adapterSha256 });
    expect(manifest.baseModel).toBe('Qwen/Qwen2.5-3B-Instruct');
    expect(JSON.stringify(manifest)).not.toContain('BFS visits'); // hashes only
    const job = (await real.app.ctx.db.query('SELECT status, data_deleted_at FROM core.training_jobs WHERE id = $1', [start.id])).rows[0];
    expect(job.status).toBe('completed');
    expect(job.data_deleted_at).toBeInstanceOf(Date);
    // A finished job is no longer the trainer's to change.
    expect((await real.app.inject({ method: 'GET', url: claimed!.dataUrl, headers: SERVICE })).statusCode).toBe(403);

    // The inference socket: once verified, the trained version answers through its adapter.
    await real.app.ctx.db.query(`UPDATE core.personal_ais SET status = 'verified', current_version_id = $2 WHERE id = $1`, [ai.id, version.id]);
    const live = (await loadAi(real.app.ctx.db, ai.id))!;
    const reply = await respond(real.app.ctx, { ai: live, version: 'current', channel: 'alter_chat', messages: [{ role: 'user', content: 'What is BFS?' }] });
    expect(reply).toMatchObject({ text: 'Answered by the trained adapter.', provider: 'alt-adapter' });
    expect(adapterCalls.at(-1)).toMatchObject({ adapterUri: adapter.adapterUri, adapterSha256: adapter.adapterSha256 });
    // The training PC that serves it holds only the trainer key, so Core calls it with that, not its service key.
    expect(adapterKeys.at(-1)).toBe(INFERENCE_TRAINER_KEY);
  });

  it('a silent trainer loses its claim; withdrawn consent stops the training', async () => {
    const u = await signUp(real);
    const ai = await newAi(real, u.accessToken);
    const start = (await real.app.inject({ method: 'POST', url: `/ais/${ai.id}/trainings`, headers: auth(u.accessToken) })).json();
    await real.app.ctx.db.query(`UPDATE core.training_jobs SET status = 'running', claimed_by = 'gone', lease_expires_at = now() - interval '1 minute' WHERE id = $1`, [start.id]);
    let claimed: { id: string } | null = null;
    for (let i = 0; i < 20 && claimed?.id !== start.id; i++) {
      const res = await real.app.inject({ method: 'POST', url: '/internal/trainer/claim', headers: SERVICE });
      if (res.statusCode === 204) break;
      claimed = res.json();
    }
    expect(claimed?.id).toBe(start.id);

    await real.app.inject({ method: 'PUT', url: `/ais/${ai.id}/consents/persona_training`, headers: auth(u.accessToken), payload: { granted: false } });
    expect((await real.app.inject({ method: 'GET', url: `/internal/trainer/jobs/${start.id}/data`, headers: SERVICE })).json().error.code).toBe('CONSENT_WITHDRAWN');
    const [failed] = (await real.app.inject({ method: 'GET', url: `/ais/${ai.id}/trainings`, headers: auth(u.accessToken) })).json();
    expect(failed).toMatchObject({ status: 'failed', error: 'The owner withdrew consent to train on their data.' });
  });
});

describe('the waiting queue and a trainer PC (owner, 2026-12-05)', () => {
  const TRAINER_KEY = 'trainer-only-key-0123456789abcdef0123';
  const PC = { 'x-alt-service-key': TRAINER_KEY, 'x-alt-service': 'rtx3070-pc' };
  let q: TestApp;
  beforeAll(async () => {
    q = await makeApp({ TRAINING_MODE: 'trainer', TRAINER_KEY });
    // Only this block's trainings wait (earlier tests leave some behind).
    await q.app.ctx.db.query(`UPDATE core.training_jobs SET status = 'failed' WHERE status IN ('queued', 'running')`);
  });
  afterAll(async () => {
    await q.app.close();
  });
  const trainings = async (aiId: string, token: string) => (await q.app.inject({ method: 'GET', url: `/ais/${aiId}/trainings`, headers: auth(token) })).json();

  it('the trainer key opens the trainer socket and nothing else', async () => {
    expect((await q.app.inject({ method: 'POST', url: '/internal/trainer/claim', headers: PC })).statusCode).toBe(204);
    // A well-formed request to another internal route is still refused.
    const lookup = await q.app.inject({ method: 'POST', url: '/internal/users/lookup', headers: PC, payload: { ids: [crypto.randomUUID()] } });
    expect(lookup.statusCode).toBe(401);
    expect((await q.app.inject({ method: 'POST', url: '/internal/trainer/claim', headers: { ...PC, 'x-alt-service-key': 'wrong-key-0123456789abcdef0123456789' } })).statusCode).toBe(401);
  });

  it('waiting trainings get their place in the queue; the owner hears when their turn comes', async () => {
    const [a, b] = [await signUp(q), await signUp(q)];
    const [aiA, aiB] = [await newAi(q, a.accessToken), await newAi(q, b.accessToken)];
    const first = (await q.app.inject({ method: 'POST', url: `/ais/${aiA.id}/trainings`, headers: auth(a.accessToken) })).json();
    const second = (await q.app.inject({ method: 'POST', url: `/ais/${aiB.id}/trainings`, headers: auth(b.accessToken) })).json();
    expect(first.queue).toMatchObject({ position: 1, training: 0 });
    expect(second.queue).toMatchObject({ position: 2, training: 0 });

    const claimed = (await q.app.inject({ method: 'POST', url: '/internal/trainer/claim', headers: PC })).json();
    expect(claimed.id).toBe(first.id);
    const [mine] = await trainings(aiA.id, a.accessToken);
    expect(mine).toMatchObject({ status: 'running', queue: null });
    const [theirs] = await trainings(aiB.id, b.accessToken);
    expect(theirs.queue).toMatchObject({ position: 1, training: 1 });
    expect(theirs.queue.trainersOnline).toBeGreaterThanOrEqual(1);
    const inbox = (await q.app.inject({ method: 'GET', url: '/notifications', headers: auth(a.accessToken) })).json();
    expect(inbox.items.map((n: { type: string }) => n.type)).toContain('ai.training_started');
  });

  it('a trainer that was restarted takes its own unfinished training back at once', async () => {
    // The previous test left the first training running on this PC: after a restart it comes back first,
    // even though its claim has not lapsed, and carries on ("resuming").
    const again = (await q.app.inject({ method: 'POST', url: '/internal/trainer/claim', headers: PC })).json();
    const { rows } = await q.app.ctx.db.query(`SELECT status, stage, claimed_by FROM core.training_jobs WHERE id = $1`, [again.id]);
    expect(rows[0]).toEqual({ status: 'running', stage: 'resuming', claimed_by: 'rtx3070-pc' });
    // Another trainer cannot take it while the claim holds; it gets the next one in the queue.
    const other = await q.app.inject({ method: 'POST', url: '/internal/trainer/claim', headers: { ...PC, 'x-alt-service': 'second-pc' } });
    expect(other.json().id).not.toBe(again.id);
    // Resuming does not tell the owner twice.
    const { rows: notes } = await q.app.ctx.db.query(`SELECT count(*)::int AS n FROM core.notifications WHERE type = 'ai.training_started' AND data->>'trainingJobId' = $1`, [again.id]);
    expect(notes[0].n).toBe(1);
  });
});

describe('bringing an adapter trained on the owner’s own GPU (E4)', () => {
  const upload = (t: TestApp, aiId: string, token: string, bytes: Buffer, name = 'adapter.safetensors') => {
    const boundary = `b${uniq()}`;
    const body = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="baseModel"\r\n\r\nQwen2.5-3B-Instruct\r\n`),
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: application/octet-stream\r\n\r\n`),
      bytes,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]);
    return t.app.inject({ method: 'POST', url: `/ais/${aiId}/trainings/local`, headers: { ...auth(token), 'content-type': `multipart/form-data; boundary=${boundary}` }, payload: body });
  };
  // A tiny but well-formed safetensors file: 8-byte header length, JSON header, tensor bytes.
  const header = Buffer.from(JSON.stringify({ __metadata__: { format: 'pt' }, 'lora_A.weight': { dtype: 'F32', shape: [2], data_offsets: [0, 8] } }));
  const len = Buffer.alloc(8);
  len.writeBigUInt64LE(BigInt(header.length));
  const safetensors = Buffer.concat([len, header, Buffer.alloc(8, 1)]);

  it('accepts a real adapter file as a version "trained locally", and refuses anything else', async () => {
    const u = await signUp(sim);
    const ai = await newAi(sim, u.accessToken);
    expect((await upload(sim, ai.id, u.accessToken, Buffer.from('not an adapter at all'), 'notes.txt')).json().error.code).toBe('ADAPTER_FORMAT');

    const res = await upload(sim, ai.id, u.accessToken, safetensors);
    expect(res.statusCode).toBe(201);
    const { createHash } = await import('node:crypto');
    expect(res.json().adapterSha256).toBe(createHash('sha256').update(safetensors).digest('hex'));
    const [version] = (await sim.app.inject({ method: 'GET', url: `/ais/${ai.id}/versions`, headers: auth(u.accessToken) })).json();
    expect(version).toMatchObject({ id: res.json().versionId, engine: 'adapter', training: 'local', simulated: false });
    const clearance = (await sim.app.inject({ method: 'GET', url: `/ais/${ai.id}/clearance`, headers: auth(u.accessToken) })).json();
    expect(clearance.checks.find((c: { id: string }) => c.id === 'trained')).toMatchObject({ passed: true, detail: 'trained locally' });

    // ALT's inference server can fetch it (service key only).
    const file = `${res.json().adapterSha256}.safetensors`;
    expect((await sim.app.inject({ method: 'GET', url: `/internal/trainer/adapters/${file}` })).statusCode).toBe(401);
    const got = await sim.app.inject({ method: 'GET', url: `/internal/trainer/adapters/${file}`, headers: SERVICE });
    expect(Buffer.compare(got.rawPayload, safetensors)).toBe(0);
  });
});

describe('the training queue in the ALT Command Centre (owner, 2026-12-06)', () => {
  const TRAINER_KEY = 'trainer-only-key-0123456789abcdef0123';
  const PC = { 'x-alt-service-key': TRAINER_KEY, 'x-alt-service': 'queue-pc' };
  const BOSS = `boss_${uniq()}@alt.test`;
  let q: TestApp;
  let boss: string;
  beforeAll(async () => {
    q = await makeApp({ TRAINING_MODE: 'trainer', TRAINER_KEY, ADMIN_EMAILS: BOSS });
    await q.app.ctx.db.query(`UPDATE core.training_jobs SET status = 'failed' WHERE status IN ('queued', 'running')`);
    boss = (await signUp(q, { email: BOSS, platform: 'admin' })).accessToken;
  });
  afterAll(async () => {
    await q.app.close();
  });
  const staff = (method: 'GET' | 'POST', url: string, payload?: object, token = boss) => q.app.inject({ method, url, headers: auth(token), payload });
  const claim = async () => (await q.app.inject({ method: 'POST', url: '/internal/trainer/claim', headers: PC })).json()?.id;
  const checkpoint = (id: string, step = 3) =>
    q.app.inject({ method: 'POST', url: `/internal/trainer/jobs/${id}/checkpoints`, headers: PC, payload: { stage: `training: step ${step} of 30`, progress: 10, step, loss: 1.2 } });
  async function waiting(n: number) {
    const out: { id: string; ai: string; token: string }[] = [];
    for (let i = 0; i < n; i++) {
      const u = await signUp(q);
      const ai = await newAi(q, u.accessToken);
      const job = (await q.app.inject({ method: 'POST', url: `/ais/${ai.id}/trainings`, headers: auth(u.accessToken) })).json();
      out.push({ id: job.id, ai: ai.id, token: u.accessToken });
    }
    return out;
  }
  const order = async () => (await staff('GET', '/admin/trainings')).json().queue.map((x: { id: string }) => x.id);
  // Each test starts with an empty queue.
  beforeEach(async () => {
    await q.app.ctx.db.query(`UPDATE core.training_jobs SET status = 'failed' WHERE status IN ('queued', 'running')`);
  });

  it('staff see every training with its expected time; only admins change the queue, only from the Command Centre', async () => {
    const [a, b, c] = await waiting(3);
    const view = (await staff('GET', '/admin/trainings')).json();
    const mine = view.queue.filter((x: { id: string }) => [a!.id, b!.id, c!.id].includes(x.id));
    expect(mine.map((x: { position: number }) => x.position)).toEqual([1, 2, 3]);
    expect(mine[0]).toMatchObject({ status: 'queued', examples: expect.any(Number), totalSteps: expect.any(Number), ai: { owner: expect.any(String) } });
    expect(mine[1].startsInSeconds).toBeGreaterThan(mine[0].startsInSeconds);
    expect(mine[0].remainingSeconds).toBeGreaterThan(0);

    // Someone without a staff role, and an admin signed in on a phone app, are refused.
    const user = await signUp(q);
    expect((await staff('GET', '/admin/trainings', undefined, user.accessToken)).statusCode).toBe(403);
    const phone = (await q.app.inject({ method: 'POST', url: '/auth/login', payload: { identifier: BOSS, password: 'correct horse 1', platform: 'alter', client: 'app' } })).json().accessToken;
    expect(phone).toEqual(expect.any(String));
    expect((await staff('POST', `/admin/trainings/${c!.id}/move`, { to: 'top' }, phone)).statusCode).toBe(403);

    // Reorder: the last to the top, then the first one place down.
    expect((await staff('POST', `/admin/trainings/${c!.id}/move`, { to: 'top' })).statusCode).toBe(200);
    expect(await order()).toEqual([c!.id, a!.id, b!.id]);
    await staff('POST', `/admin/trainings/${c!.id}/move`, { to: 'down' });
    expect(await order()).toEqual([a!.id, c!.id, b!.id]);
    // The owner sees the new place.
    const [theirs] = (await q.app.inject({ method: 'GET', url: `/ais/${c!.ai}/trainings`, headers: auth(c!.token) })).json();
    expect(theirs.queue.position).toBe(2);

    // A paused training is skipped by the trainers; resumed, it takes its place again.
    await staff('POST', `/admin/trainings/${a!.id}/pause`);
    expect(await claim()).toBe(c!.id);
    await staff('POST', `/admin/trainings/${a!.id}/resume`);
    const { rows: audit } = await q.app.ctx.db.query(`SELECT action FROM core.audit_log WHERE data->>'trainingJobId' = $1 ORDER BY id`, [a!.id]);
    expect(audit.map((r) => r.action)).toEqual(expect.arrayContaining(['training.paused', 'training.resumed']));
    const notes = (await q.app.inject({ method: 'GET', url: '/notifications', headers: auth(a!.token) })).json().items.map((n: { type: string }) => n.type);
    expect(notes).toEqual(expect.arrayContaining(['ai.training_paused', 'ai.training_resumed']));
    // Clean up for the next test.
    for (const j of [a, b, c]) await staff('POST', `/admin/trainings/${j!.id}/cancel`, { reason: 'Test over.' });
  });

  it('a running training paused or cancelled stops at its next checkpoint; the owner is told why', async () => {
    const [a, b] = await waiting(2);
    expect(await claim()).toBe(a!.id);
    expect((await checkpoint(a!.id)).json().stop).toBeNull();

    await staff('POST', `/admin/trainings/${a!.id}/pause`);
    expect((await checkpoint(a!.id, 4)).json()).toEqual({ stop: 'pause' });
    const paused = (await q.app.inject({ method: 'GET', url: `/ais/${a!.ai}/trainings`, headers: auth(a!.token) })).json()[0];
    expect(paused).toMatchObject({ status: 'queued', paused: true, queue: { paused: true, position: null } });
    // The trainer moves on to the next one; resumed, the paused one comes back to it.
    expect(await claim()).toBe(b!.id);
    await staff('POST', `/admin/trainings/${a!.id}/resume`);
    await staff('POST', `/admin/trainings/${b!.id}/cancel`, { reason: 'This training is too large for now.' });
    expect((await checkpoint(b!.id)).json()).toEqual({ stop: 'cancel' });
    const cancelled = (await q.app.inject({ method: 'GET', url: `/ais/${b!.ai}/trainings`, headers: auth(b!.token) })).json()[0];
    expect(cancelled).toMatchObject({ status: 'failed', error: 'ALT cancelled this training: This training is too large for now.' });
    expect(await claim()).toBe(a!.id);

    // A trainer's own error (a path on its PC) is for staff; the owner gets a plain message.
    await q.app.inject({ method: 'POST', url: `/internal/trainer/jobs/${a!.id}/fail`, headers: PC, payload: { code: 'FILENOTFOUNDERROR', message: "[Errno 2] No such file or directory: 'C:\\\\Users\\\\USER\\\\x'" } });
    const failed = (await q.app.inject({ method: 'GET', url: `/ais/${a!.ai}/trainings`, headers: auth(a!.token) })).json()[0];
    expect(failed.error).not.toContain('Errno');
    const recent = (await staff('GET', '/admin/trainings')).json().recent.find((x: { id: string }) => x.id === a!.id);
    expect(recent.error).toMatchObject({ code: 'FILENOTFOUNDERROR', message: expect.stringContaining('Errno 2') });
  });

  it('the owner cancels a training while it waits or while it trains; a late adapter is refused', async () => {
    const [a, b] = await waiting(2);
    const cancel = (j: { id: string; ai: string; token: string }) => q.app.inject({ method: 'POST', url: `/ais/${j.ai}/trainings/${j.id}/cancel`, headers: auth(j.token) });
    // Waiting: it leaves the queue, so the trainer takes the other one.
    expect((await cancel(b!)).json()).toMatchObject({ status: 'failed', staysOn: null });
    expect(await claim()).toBe(a!.id);
    // Training: the trainer is told to stop at its next checkpoint, as when ALT cancels.
    expect((await checkpoint(a!.id)).json().stop).toBeNull();
    expect((await cancel(a!)).statusCode).toBe(200);
    expect((await checkpoint(a!.id, 4)).json()).toEqual({ stop: 'cancel' });
    const sha = 'a'.repeat(64);
    const late = await q.app.inject({
      method: 'POST',
      url: `/internal/trainer/jobs/${a!.id}/complete`,
      headers: PC,
      payload: { adapterSha256: sha, adapterUri: `alt://adapters/${sha}.safetensors`, dataDeleted: true },
    });
    expect(late.statusCode).toBe(403);
    expect((await q.app.inject({ method: 'GET', url: `/ais/${a!.ai}/versions`, headers: auth(a!.token) })).json()).toEqual([]);
    const [job] = (await q.app.inject({ method: 'GET', url: `/ais/${a!.ai}/trainings`, headers: auth(a!.token) })).json();
    expect(job).toMatchObject({ status: 'failed', error: 'You cancelled this training. Nothing changed.' });
  });

  it('a training whose trainer keeps stopping is given up instead of retried forever', async () => {
    const [a] = await waiting(1);
    for (let i = 0; i < 6; i++) expect(await claim()).toBe(a!.id); // the trainer crashed and took it back each time
    expect((await q.app.inject({ method: 'POST', url: '/internal/trainer/claim', headers: PC })).statusCode).toBe(204);
    const [job] = (await q.app.inject({ method: 'GET', url: `/ais/${a!.ai}/trainings`, headers: auth(a!.token) })).json();
    expect(job.status).toBe('failed');
    expect(job.error).toContain('stopped 6 times');
  });
});
