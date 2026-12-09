import type pg from 'pg';
import type { Ctx } from '../../context.js';
import { tx } from '../../db.js';
import { audit, canonical } from '../../lib/audit.js';
import { sha256 } from '../../lib/crypto.js';
import { AppError, forbidden } from '../../lib/errors.js';
import { notify } from '../../lib/notify.js';
import { countEvalItems, requestEvaluation } from './evaluation.js';
import { currentSnapshot, writeVersion, type VersionSnapshot } from './lifecycle.js';
import { parsePersona } from './persona.js';
import { chatMessages } from './chat-export.js';
import { approvedMemories, assertMutable, consentState, datasetTexts, latestVersion, loadAi, requireConsent, type AiRow } from './repo.js';
import { writingSamples } from './style.js';

/**
 * Training (Module 9; owner's plan "the engine and the car", 2026-10-16). Training is the only way into
 * the ecosystem: only a trained version can be verified. A training freezes the consented data when it
 * starts, then either
 *  - runs ALT's SIMULATED training (TRAINING_MODE=simulated: development, tests, the demo): a short run of
 *    labelled checkpoints that trains no weights, said so in the version's manifest and in the apps; or
 *  - waits for a real trainer, which claims it through the trainer socket below (/internal/trainer),
 *    fetches the consented data, reports checkpoints, returns the adapter and deletes the data.
 */

export interface TrainingRow {
  id: string;
  ai_id: string;
  initiated_by: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  progress: number;
  stage: string | null;
  mode: 'base' | 'cloud' | 'local' | 'simulated';
  persona_config: Record<string, unknown> | null;
  dataset_ids: string[];
  memory_ids: string[];
  base_model: string | null;
  checkpoints: Checkpoint[];
  claimed_by: string | null;
  lease_expires_at: Date | null;
  version_id: string | null;
  error_code: string | null;
  error_message: string | null;
  adapter_sha256: string | null;
  scores: Record<string, unknown> | null;
  data_deleted_at: Date | null;
  queue_order: number;
  paused_at: Date | null;
  paused_by: string | null;
  claims: number;
  est_examples: number | null;
  created_at: Date;
  started_at: Date | null;
  completed_at: Date | null;
}

export interface Checkpoint {
  stage: string;
  progress: number;
  step?: number;
  loss?: number;
  at: string;
}

/** How long a trainer may stay silent before its claim lapses and another trainer may take the job. */
const LEASE_MINUTES = 30;

/** Where a waiting training stands: its place among the waiting ones, how many are training now, the trainers online,
 * whether ALT staff paused it, and when it should start (seconds, an estimate; null when unknown). */
export interface QueueInfo {
  position: number | null;
  training: number;
  trainersOnline: number;
  paused: boolean;
  startsInSeconds: number | null;
}

/** A trainer that keeps stopping on one training (it took it back this many times) gives it up. */
const MAX_CLAIMS = 6;

/**
 * What the owner is told when a training did not finish. The trainer's own error (paths on its PC, Python
 * exceptions) is for ALT staff, in the ALT Command Centre.
 */
function ownerError(j: TrainingRow) {
  if (j.status !== 'failed') return null;
  switch (j.error_code) {
    case 'CANCELLED_BY_ALT':
    case 'CANCELLED_BY_OWNER':
    case 'CONSENT_WITHDRAWN':
    case 'TRAINER_RESTARTS':
      return j.error_message;
    default:
      return 'ALT’s trainer ran into a problem. Nothing changed; you can start the training again.';
  }
}

export function trainingOut(j: TrainingRow, queue: QueueInfo | null = null) {
  return {
    id: j.id,
    status: j.status,
    mode: j.mode,
    simulated: j.mode === 'simulated',
    stage: j.stage,
    progress: j.progress,
    checkpoints: j.checkpoints,
    versionId: j.version_id,
    error: ownerError(j),
    paused: Boolean(j.paused_at),
    dataDeleted: Boolean(j.data_deleted_at),
    queue,
    createdAt: j.created_at.toISOString(),
    completedAt: j.completed_at?.toISOString() ?? null,
  };
}

async function loadTraining(q: pg.Pool | pg.PoolClient, id: string) {
  const { rows } = await q.query<TrainingRow>('SELECT * FROM core.training_jobs WHERE id = $1', [id]);
  return rows[0];
}

const snapshotOf = (j: TrainingRow): VersionSnapshot => ({ persona: parsePersona(j.persona_config), datasetIds: j.dataset_ids, memoryIds: j.memory_ids });

/** Starts training the AI on its consented data as it is now. One training per AI at a time. */
export async function startTraining(ctx: Ctx, aiId: string, userId: string, ip: string | null) {
  const ai = await loadAi(ctx.db, aiId);
  if (!ai || ai.owner_id !== userId) throw new AppError(404, 'NOT_FOUND', 'AI not found.');
  assertMutable(ai);
  await requireConsent(ctx.db, ai.id, 'persona_training');
  const snap = await currentSnapshot(ctx.db, ai);
  const mode = ctx.config.training.mode === 'simulated' ? 'simulated' : 'cloud';
  const examples = mode === 'cloud' ? await estimateExamples(ctx, ai, snap) : null;

  try {
    return await tx(ctx.db, async (client) => {
      const { rows } = await client.query<TrainingRow>(
        `INSERT INTO core.training_jobs (ai_id, initiated_by, status, stage, mode, persona_config, dataset_ids, memory_ids, base_model, est_examples)
         VALUES ($1, $2, 'queued', $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
        [ai.id, userId, mode === 'simulated' ? 'starting' : 'waiting for a trainer', mode, snap.persona, snap.datasetIds, snap.memoryIds, ctx.llm.names[0] ?? null, examples],
      );
      const job = rows[0]!;
      if (ai.status === 'draft') await client.query(`UPDATE core.personal_ais SET status = 'training' WHERE id = $1`, [ai.id]);
      if (mode === 'simulated') {
        const { rows: q } = await client.query<{ id: string }>(`INSERT INTO core.jobs (kind, payload) VALUES ('simulate_training', $1) RETURNING id`, [{ trainingJobId: job.id }]);
        await client.query(`SELECT pg_notify('alt_jobs', $1)`, [q[0]!.id]);
      }
      await audit(client, {
        action: 'ai.training_started',
        actorUserId: userId,
        entityType: 'ai',
        entityId: ai.id,
        ip,
        data: { trainingJobId: job.id, mode, datasets: snap.datasetIds.length, memories: snap.memoryIds.length },
      });
      return job;
    });
  } catch (err) {
    if ((err as { code?: string }).code === '23505') throw new AppError(409, 'TRAINING_IN_PROGRESS', 'Your AI is already training.');
    throw err;
  }
}

/** Closes a training with a new trained version (the adapter engine). */
async function finishTraining(ctx: Ctx, job: TrainingRow, adapter: { sha256: string; uri: string | null; readiness: number | null; baseModel?: string | null }) {
  const ai = await loadAi(ctx.db, job.ai_id);
  if (!ai) throw new AppError(404, 'NOT_FOUND', 'AI not found.');
  const mode = job.mode === 'base' ? 'cloud' : job.mode;
  const version = await writeVersion(
    ctx,
    ai,
    snapshotOf(job),
    { type: 'adapter', mode, jobId: job.id, adapterSha256: adapter.sha256, adapterUri: adapter.uri, readiness: adapter.readiness, baseModel: adapter.baseModel ?? null },
    job.id,
    job.initiated_by,
  );
  if ((await countEvalItems(ctx.db, ai.id)) > 0) await requestEvaluation(ctx, ai.id, version.id, job.initiated_by);
  return version;
}

async function failTrainingJob(ctx: Ctx, job: TrainingRow, code: string, message: string, actorService: string | null) {
  await tx(ctx.db, async (client) => {
    await client.query(
      `UPDATE core.training_jobs SET status = 'failed', error_code = $2, error_message = $3, completed_at = now() WHERE id = $1`,
      [job.id, code, message.slice(0, 500)],
    );
    await client.query(`UPDATE core.personal_ais SET status = 'draft' WHERE id = $1 AND status = 'training'`, [job.ai_id]);
    await audit(client, { action: 'ai.training_failed', actorUserId: actorService ? null : job.initiated_by, actorService, entityType: 'ai', entityId: job.ai_id, data: { trainingJobId: job.id, code } });
    const { rows } = await client.query<{ owner_id: string; name: string }>('SELECT owner_id, name FROM core.personal_ais WHERE id = $1', [job.ai_id]);
    if (rows[0]) {
      await notify(client, {
        userId: rows[0].owner_id,
        category: 'ai',
        type: 'ai.training_failed',
        title: `Training ${rows[0].name} did not finish`,
        body: 'Nothing changed. You can start the training again.',
        data: { aiId: job.ai_id, trainingJobId: job.id, code },
        platform: 'alter',
        link: 'alter://training',
      });
    }
  });
}

// ---------------------------------------------------------------- the simulated training (labelled stand-in)

const SIMULATED_STAGES = ['preparing your data', 'training (simulated)', 'evaluating (simulated)', 'saving the adapter (simulated)'];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * SIMULATED training: walks through labelled checkpoints over TRAINING_SIMULATED_SECONDS and trains no
 * weights. Its "adapter" is only a fingerprint of what it would have trained on, and the version's
 * manifest says "Simulated training". Listed under Known mocks in PROGRESS.md.
 */
export async function runSimulatedTraining(ctx: Ctx, trainingJobId: string) {
  const job = await loadTraining(ctx.db, trainingJobId);
  if (!job || job.mode !== 'simulated' || job.status === 'completed' || job.status === 'failed') return { skipped: true };
  await ctx.db.query(`UPDATE core.training_jobs SET status = 'running', started_at = COALESCE(started_at, now()) WHERE id = $1`, [job.id]);
  const pause = (ctx.config.training.simulatedSeconds * 1000) / SIMULATED_STAGES.length;
  for (const [i, stage] of SIMULATED_STAGES.entries()) {
    const progress = Math.round(((i + 1) / (SIMULATED_STAGES.length + 1)) * 100);
    const point: Checkpoint = { stage, progress, step: i + 1, at: new Date().toISOString() };
    const going = await ctx.db.query(`UPDATE core.training_jobs SET stage = $2, progress = $3, checkpoints = checkpoints || $4::jsonb WHERE id = $1 AND status = 'running'`, [
      job.id, stage, progress, JSON.stringify([point]),
    ]);
    if (!going.rowCount) return { cancelled: true }; // the owner cancelled it
    if (pause > 0) await sleep(pause);
  }
  if ((await loadTraining(ctx.db, job.id))?.status !== 'running') return { cancelled: true };
  const fingerprint = sha256(canonical({ simulated: true, trainingJob: job.id, persona: job.persona_config, datasets: job.dataset_ids, memories: job.memory_ids }));
  const version = await finishTraining(ctx, job, { sha256: fingerprint, uri: null, readiness: null });
  return { versionId: version.id };
}

export async function simulatedTrainingFailed(ctx: Ctx, trainingJobId: string, error: Error) {
  const job = await loadTraining(ctx.db, trainingJobId);
  if (job && job.status !== 'completed' && job.status !== 'failed') await failTrainingJob(ctx, job, 'SIMULATION_FAILED', error.message, 'core');
}

// ---------------------------------------------------------------- the trainer socket (/internal/trainer)

/**
 * Trainers seen lately (each asks for work every 15 s and reports progress every 10 s while training), so the
 * apps can say whether one is online. Kept in memory: it is only a presence signal.
 */
const trainersSeen = new Map<string, number>();
const ONLINE_MS = 2 * 60_000;

export function sawTrainer(name: string) {
  trainersSeen.set(name, Date.now());
}

export function trainersOnline(now = Date.now()) {
  let n = 0;
  for (const [name, at] of trainersSeen) {
    if (now - at < ONLINE_MS) n++;
    else trainersSeen.delete(name);
  }
  return n;
}

// ---------------------------------------------------------------- the queue and how long things take

/**
 * How the trainer turns data into steps, with its defaults (services/trainer: dataset.py keeps at most 2,000
 * examples and 1,200 messages per chat; qlora.py learns 8 examples a step for 3 epochs). Tayyab's chat on 5 Dec 2026:
 * about 1,975 examples, 741 steps.
 */
const MAX_EXAMPLES = 2000;
const MAX_CHAT_MESSAGES = 1200;
const EXAMPLES_PER_STEP = 8;
const EPOCHS = 3;
/** Loading the base model and preparing the data, before the first step. */
const LOAD_SECONDS = 90;
/** Seconds a step takes on the RTX 3070 (measured 6 Dec 2026), until finished trainings give a better figure. */
const DEFAULT_SECONDS_PER_STEP = 7.5;

export const estimatedSteps = (examples: number) => Math.ceil(Math.min(examples, MAX_EXAMPLES) / EXAMPLES_PER_STEP) * EPOCHS;

/** About how many examples the trainer will make from this data (dataset.py, roughly). */
async function estimateExamples(ctx: Ctx, ai: AiRow, snap: VersionSnapshot) {
  const [items, samples] = await Promise.all([datasetTexts(ctx, ctx.db, ai.id, snap.datasetIds), writingSamples(ctx, ai)]);
  let n = samples.length + snap.memoryIds.length;
  for (const d of items) n += d.kind === 'chat_export' ? Math.min(MAX_CHAT_MESSAGES, chatMessages(d.text).length) : Math.max(1, Math.ceil(d.text.length / 800));
  return Math.min(n, MAX_EXAMPLES);
}

/** The steps a training reported since its trainer last (re)started it: the latest step, the total, and its pace. */
export function stepsOf(j: Pick<TrainingRow, 'checkpoints'>) {
  const cps = j.checkpoints ?? [];
  let from = 0;
  cps.forEach((c, i) => {
    if (c.stage.startsWith('preparing')) from = i;
  });
  const points = cps.slice(from).filter((c) => typeof c.step === 'number' && /step \d+ of \d+/.test(c.stage));
  const last = points[points.length - 1];
  if (!last) return null;
  const total = Number(/of (\d+)/.exec(last.stage)![1]);
  const first = points[Math.max(0, points.length - 40)]!;
  const steps = last.step! - first.step!;
  const secondsPerStep = steps > 0 ? (Date.parse(last.at) - Date.parse(first.at)) / 1000 / steps : null;
  return { step: last.step!, total, secondsPerStep };
}

/** Seconds per step on ALT's trainers: the median pace of the last finished trainings. */
async function secondsPerStep(q: pg.Pool | pg.PoolClient) {
  const { rows } = await q.query<Pick<TrainingRow, 'checkpoints'>>(
    `SELECT checkpoints FROM core.training_jobs WHERE mode = 'cloud' AND status = 'completed' ORDER BY completed_at DESC LIMIT 5`,
  );
  const paces = rows
    .map((r) => stepsOf(r)?.secondsPerStep)
    .filter((p): p is number => typeof p === 'number' && p > 0)
    .sort((a, b) => a - b);
  return paces.length ? paces[Math.floor(paces.length / 2)]! : DEFAULT_SECONDS_PER_STEP;
}

/** How long a training will take from now (seconds), or null when there is nothing to go on. */
function remainingSeconds(j: TrainingRow, pace: number) {
  const s = stepsOf(j);
  if (j.status === 'running' && s) return Math.round((s.total - s.step) * (s.secondsPerStep ?? pace));
  if (j.est_examples == null) return null;
  return Math.round(estimatedSteps(j.est_examples) * pace + LOAD_SECONDS);
}

/** The cloud trainings in the queue, in the order the trainers take them: running first, then waiting (paused last). */
async function activeTrainings(q: pg.Pool | pg.PoolClient) {
  const { rows } = await q.query<TrainingRow>(
    `SELECT * FROM core.training_jobs WHERE mode = 'cloud' AND data_deleted_at IS NULL AND status IN ('queued', 'running')
      ORDER BY (status = 'running') DESC, (paused_at IS NOT NULL), queue_order, created_at, id`,
  );
  return rows;
}

/** Every active training with its place and expected times (one pass, so the waits add up along the queue). */
async function queueWithTimes(q: pg.Pool | pg.PoolClient) {
  const [jobs, pace] = await Promise.all([activeTrainings(q), secondsPerStep(q)]);
  const trainers = Math.max(1, trainersOnline());
  let ahead = jobs.filter((j) => j.status === 'running').reduce((n, j) => n + (remainingSeconds(j, pace) ?? 0), 0);
  let position = 0;
  const out = jobs.map((j) => {
    const remaining = remainingSeconds(j, pace);
    const waiting = j.status === 'queued' && !j.paused_at;
    const startsIn = waiting ? Math.round(ahead / trainers) : null;
    if (waiting) {
      position++;
      ahead += remaining ?? 0;
    }
    return { job: j, position: waiting ? position : null, remainingSeconds: remaining, startsInSeconds: startsIn };
  });
  return { jobs: out, secondsPerStep: pace, running: jobs.filter((j) => j.status === 'running').length };
}

/** A training's place in the queue and when it should start, or null if it is not waiting for a trainer. */
export async function queueInfo(q: pg.Pool | pg.PoolClient, job: TrainingRow): Promise<QueueInfo | null> {
  if (job.status !== 'queued' || job.mode !== 'cloud') return null;
  const queue = await queueWithTimes(q);
  const mine = queue.jobs.find((x) => x.job.id === job.id);
  return { position: mine?.position ?? null, training: queue.running, trainersOnline: trainersOnline(), paused: Boolean(job.paused_at), startsInSeconds: mine?.startsInSeconds ?? null };
}

/** How long a running training still needs (seconds, an estimate), for the owner. */
export async function trainingEta(q: pg.Pool | pg.PoolClient, job: TrainingRow) {
  if (job.status !== 'running' || job.mode !== 'cloud') return null;
  return remainingSeconds(job, await secondsPerStep(q));
}

/**
 * A trainer asks for work: first its own unfinished training (it was restarted, e.g. the PC was turned off, and
 * carries on from its last saved step), then the oldest waiting one, or one whose trainer went silent.
 */
export async function claimTraining(ctx: Ctx, trainer: string) {
  sawTrainer(trainer);
  return tx(ctx.db, async (client) => {
    const { rows } = await client.query<TrainingRow & { was: string }>(
      `WITH next AS (
         SELECT id, status AS was FROM core.training_jobs
          WHERE mode = 'cloud' AND data_deleted_at IS NULL
            AND ((status = 'queued' AND paused_at IS NULL) OR (status = 'running' AND (lease_expires_at < now() OR claimed_by = $1)))
          ORDER BY (status = 'running' AND claimed_by = $1) DESC, queue_order, created_at
          FOR UPDATE SKIP LOCKED LIMIT 1)
       UPDATE core.training_jobs t
          SET status = 'running', claimed_by = $1, claimed_at = now(), started_at = COALESCE(t.started_at, now()), claims = t.claims + 1,
              lease_expires_at = now() + make_interval(mins => $2),
              stage = CASE WHEN next.was = 'running' THEN 'resuming' ELSE 'claimed by a trainer' END
         FROM next WHERE t.id = next.id
        RETURNING t.*, next.was`,
      [trainer, LEASE_MINUTES],
    );
    const job = rows[0];
    if (!job || job.claims > MAX_CLAIMS) return job ?? null;
    await audit(client, { action: 'training.claimed', actorService: trainer, entityType: 'ai', entityId: job.ai_id, data: { trainingJobId: job.id, resumed: job.was === 'running' } });
    if (job.was === 'queued') {
      // Its turn came: the owner hears that training started (it may have waited in the queue).
      const { rows: ai } = await client.query<{ owner_id: string; name: string }>('SELECT owner_id, name FROM core.personal_ais WHERE id = $1', [job.ai_id]);
      if (ai[0]) {
        await notify(client, {
          userId: ai[0].owner_id,
          category: 'ai',
          type: 'ai.training_started',
          title: `${ai[0].name} is training now`,
          body: 'Its turn in the queue came. You will be told when it is done.',
          data: { aiId: job.ai_id, trainingJobId: job.id },
          platform: 'alter',
          link: 'alter://training',
        });
      }
    }
    return job;
  }).then(async (job) => {
    // Its trainer took it back time after time (it crashed each time): given up, with a word to the owner.
    if (job && job.claims > MAX_CLAIMS) {
      await failTrainingJob(ctx, job, 'TRAINER_RESTARTS', `ALT’s trainer stopped ${job.claims - 1} times on this training. Nothing changed; you can start it again.`, trainer);
      return null;
    }
    return job;
  });
}

/** The training as its trainer holds it; `paused` also accepts one ALT staff paused while it ran (it finishes or stops). */
async function requireClaim(ctx: Ctx, jobId: string, trainer: string, opts: { paused?: boolean } = {}) {
  const job = await loadTraining(ctx.db, jobId);
  if (!job || job.mode !== 'cloud') throw new AppError(404, 'NOT_FOUND', 'Training not found.');
  const pausedHere = opts.paused && job.status === 'queued' && job.paused_at && job.claimed_by === trainer;
  if ((job.status !== 'running' && !pausedHere) || job.claimed_by !== trainer) throw forbidden('NOT_YOUR_TRAINING', 'This training is not claimed by this trainer.');
  return job;
}

/**
 * The consented data of a claimed training, frozen when it started: the full persona, the documents
 * (decrypted) and the approved memories. If the owner has withdrawn consent since, the training fails.
 */
export async function exportTrainingData(ctx: Ctx, jobId: string, trainer: string) {
  const job = await requireClaim(ctx, jobId, trainer);
  if (!(await consentState(ctx.db, job.ai_id)).persona_training.granted) {
    await failTrainingJob(ctx, job, 'CONSENT_WITHDRAWN', 'The owner withdrew consent to train on their data.', trainer);
    throw forbidden('CONSENT_WITHDRAWN', 'The owner withdrew consent to train on their data.');
  }
  const ai = await loadAi(ctx.db, job.ai_id);
  if (!ai) throw new AppError(404, 'NOT_FOUND', 'AI not found.');
  // The owner's own writing (their messages in test chats and "communication style" items) is what
  // teaches the adapter to sound like them; the documents and memories teach it what they know.
  const [items, memories, samples] = await Promise.all([
    datasetTexts(ctx, ctx.db, job.ai_id, job.dataset_ids),
    approvedMemories(ctx.db, job.ai_id, job.memory_ids),
    writingSamples(ctx, ai),
  ]);
  // Chat exports (only the owner's own messages) teach replies in their voice; documents teach what they know.
  const documents = items.filter((d) => d.kind !== 'chat_export');
  const chats = items.filter((d) => d.kind === 'chat_export').map((d) => ({ title: d.title, messages: chatMessages(d.text) }));
  await tx(ctx.db, (client) =>
    audit(client, {
      action: 'training.data_exported',
      actorService: trainer,
      entityType: 'ai',
      entityId: job.ai_id,
      data: { trainingJobId: job.id, documents: documents.length, chats: chats.length, memories: memories.length, samples: samples.length },
    }),
  );
  return {
    trainingJobId: job.id,
    aiId: job.ai_id,
    baseModel: job.base_model,
    persona: parsePersona(job.persona_config),
    ai: { name: ai.name, handle: ai.handle },
    documents: documents.map((d) => ({ title: d.title, text: d.text })),
    chats,
    memories: memories.map((m) => m.content),
    samples,
  };
}

/** Where a trainer's adapter is kept until ALT's inference server fetches it (alt://adapters/<sha256>.<format>). */
export function adapterUri(sha256: string, format: 'safetensors' | 'gguf') {
  return `alt://adapters/${sha256}.${format}`;
}

/** The trainer hands the adapter it trained to Core (it must hold the training's claim). */
export async function requireTrainerClaim(ctx: Ctx, jobId: string, trainer: string) {
  return requireClaim(ctx, jobId, trainer);
}

/**
 * Progress from the trainer (it also renews the claim). The answer tells the trainer to stop when ALT staff paused
 * the training (`stop: 'pause'`: it keeps its saved steps and the training waits in the queue) or cancelled it.
 */
export async function reportCheckpoint(ctx: Ctx, jobId: string, trainer: string, point: Omit<Checkpoint, 'at'>) {
  sawTrainer(trainer);
  const now = await loadTraining(ctx.db, jobId);
  if (now?.mode === 'cloud' && now.claimed_by === trainer) {
    if (now.status === 'queued' && now.paused_at) return { stop: 'pause' as const };
    if (now.status === 'failed' && (now.error_code === 'CANCELLED_BY_ALT' || now.error_code === 'CANCELLED_BY_OWNER')) return { stop: 'cancel' as const };
  }
  const job = await requireClaim(ctx, jobId, trainer);
  const entry: Checkpoint = { ...point, at: new Date().toISOString() };
  await ctx.db.query(
    `UPDATE core.training_jobs SET stage = $2, progress = $3, checkpoints = checkpoints || $4::jsonb, lease_expires_at = now() + make_interval(mins => $5) WHERE id = $1`,
    [job.id, point.stage, point.progress, JSON.stringify([entry]), LEASE_MINUTES],
  );
  return { ...entry, stop: null };
}

/** The trainer returns the adapter (its hash and where it is kept) and states that it deleted the data. */
export async function completeTraining(
  ctx: Ctx,
  jobId: string,
  trainer: string,
  result: { adapterSha256: string; adapterUri: string; baseModel?: string; scores?: Record<string, number>; dataDeleted: true },
) {
  // Finished just as staff paused it: the work is done, so it counts.
  const job = await requireClaim(ctx, jobId, trainer, { paused: true });
  await tx(ctx.db, async (client) => {
    await client.query(`UPDATE core.training_jobs SET status = 'running', paused_at = NULL, adapter_sha256 = $2, adapter_uri = $3, scores = $4, data_deleted_at = now(), claimed_by = $5 WHERE id = $1`, [
      job.id, result.adapterSha256, result.adapterUri, result.scores ?? null, trainer,
    ]);
    await audit(client, { action: 'training.adapter_returned', actorService: trainer, entityType: 'ai', entityId: job.ai_id, data: { trainingJobId: job.id, adapterSha256: result.adapterSha256, dataDeleted: true } });
  });
  const readiness = typeof result.scores?.readiness === 'number' ? result.scores.readiness : null;
  return finishTraining(ctx, job, { sha256: result.adapterSha256, uri: result.adapterUri, readiness, baseModel: result.baseModel ?? null });
}

export async function failTraining(ctx: Ctx, jobId: string, trainer: string, reason: { code: string; message: string }) {
  const job = await requireClaim(ctx, jobId, trainer);
  await failTrainingJob(ctx, job, reason.code, reason.message, trainer);
}

/**
 * The owner cancels their own training (owner's request, 2026-12-09), while it waits in the queue or while it trains.
 * Nothing changes: the AI stays on the version it had (if any). A running one is told to stop at its next checkpoint;
 * its trainer deletes the data and saved steps, and an adapter it still sends back is refused.
 */
export async function cancelOwnTraining(ctx: Ctx, aiId: string, trainingId: string, userId: string, ip: string | null) {
  return tx(ctx.db, async (client) => {
    const ai = await loadAi(client, aiId);
    if (!ai || ai.owner_id !== userId) throw new AppError(404, 'NOT_FOUND', 'AI not found.');
    const { rows } = await client.query<TrainingRow>(`SELECT * FROM core.training_jobs WHERE id = $1 AND ai_id = $2 AND mode <> 'base' FOR UPDATE`, [trainingId, aiId]);
    const job = rows[0];
    if (!job) throw new AppError(404, 'NOT_FOUND', 'Training not found.');
    if (job.status !== 'queued' && job.status !== 'running') throw new AppError(409, 'TRAINING_FINISHED', 'That training has already finished.');
    const { rows: done } = await client.query<TrainingRow>(
      `UPDATE core.training_jobs SET status = 'failed', error_code = 'CANCELLED_BY_OWNER', error_message = 'You cancelled this training. Nothing changed.',
              stage = 'cancelled', paused_at = NULL, completed_at = now() WHERE id = $1 RETURNING *`,
      [job.id],
    );
    await client.query(`UPDATE core.personal_ais SET status = 'draft' WHERE id = $1 AND status = 'training'`, [aiId]);
    await audit(client, {
      action: 'ai.training_cancelled',
      actorUserId: userId,
      entityType: 'ai',
      entityId: aiId,
      ip,
      data: { trainingJobId: job.id, mode: job.mode, wasRunning: job.status === 'running', progress: job.progress },
    });
    const latest = await latestVersion(client, aiId);
    return { training: done[0]!, staysOn: latest ? latest.version_no : null };
  });
}

/** The AI's trainings, newest first. */
export async function listTrainings(q: pg.Pool, aiId: string) {
  const { rows } = await q.query<TrainingRow>(`SELECT * FROM core.training_jobs WHERE ai_id = $1 AND mode <> 'base' ORDER BY created_at DESC LIMIT 20`, [aiId]);
  return rows;
}

// ---------------------------------------------------------------- bring a trained AI (Module 9; owner's plan E4)

/** LoRA adapters for a 3–4B model are tens to a few hundred MB. */
export const MAX_ADAPTER_BYTES = 512 * 1024 * 1024;

/** The file formats a LoRA adapter comes in: safetensors (an 8-byte header length, then JSON) or GGUF. */
export function adapterFormat(head: Buffer): 'safetensors' | 'gguf' | null {
  if (head.length >= 4 && head.subarray(0, 4).toString('latin1') === 'GGUF') return 'gguf';
  if (head.length >= 10) {
    const n = Number(head.readBigUInt64LE(0));
    if (n > 1 && n < 100_000_000 && head[8] === 0x7b /* { */) return 'safetensors';
  }
  return null;
}

/**
 * An adapter the owner trained on their own GPU: stored by ALT under its fingerprint, then it becomes a
 * trained version ("trained locally") that goes through the same checks as one ALT trained: readiness
 * on the owner's questions, safety, the owner's approval.
 */
export async function importLocalAdapter(
  ctx: Ctx,
  aiId: string,
  userId: string,
  adapter: { path: string; sha256: string; format: 'safetensors' | 'gguf'; sizeBytes: number; baseModel: string | null },
  ip: string | null,
) {
  const ai = await loadAi(ctx.db, aiId);
  if (!ai || ai.owner_id !== userId) throw new AppError(404, 'NOT_FOUND', 'AI not found.');
  assertMutable(ai);
  await requireConsent(ctx.db, ai.id, 'persona_training');
  const snap = await currentSnapshot(ctx.db, ai);
  const uri = adapterUri(adapter.sha256, adapter.format);
  const job = await tx(ctx.db, async (client) => {
    const { rows } = await client.query<TrainingRow>(
      `INSERT INTO core.training_jobs (ai_id, initiated_by, status, stage, mode, persona_config, dataset_ids, memory_ids, base_model, started_at, adapter_sha256, adapter_uri, scores)
       VALUES ($1, $2, 'running', 'checking the adapter', 'local', $3, $4, $5, $6, now(), $7, $8, $9) RETURNING *`,
      [ai.id, userId, snap.persona, snap.datasetIds, snap.memoryIds, adapter.baseModel, adapter.sha256, uri, { format: adapter.format, sizeBytes: adapter.sizeBytes }],
    );
    await audit(client, {
      action: 'ai.adapter_imported',
      actorUserId: userId,
      entityType: 'ai',
      entityId: ai.id,
      ip,
      data: { trainingJobId: rows[0]!.id, adapterSha256: adapter.sha256, format: adapter.format, sizeBytes: adapter.sizeBytes, baseModel: adapter.baseModel },
    });
    return rows[0]!;
  });
  return { job, version: await finishTraining(ctx, job, { sha256: adapter.sha256, uri, readiness: null, baseModel: adapter.baseModel }) };
}

// ---------------------------------------------------------------- the queue in the ALT Command Centre (staff)

/**
 * Every training is allowed by default; ALT staff can pause one, move it up or down, or cancel it (owner's request,
 * 2026-12-06), seeing what it trains on and how long it should take. Each action is audited and the owner is told.
 */
export async function trainingQueue(ctx: Ctx) {
  const queue = await queueWithTimes(ctx.db);
  const { rows: recent } = await ctx.db.query<TrainingRow>(
    `SELECT * FROM core.training_jobs WHERE mode = 'cloud' AND status IN ('completed', 'failed') ORDER BY completed_at DESC NULLS LAST LIMIT 15`,
  );
  const ids = [...new Set([...queue.jobs.map((x) => x.job.ai_id), ...recent.map((j) => j.ai_id)])];
  const { rows: ais } = await ctx.db.query<{ id: string; name: string; handle: string; owner: string }>(
    `SELECT a.id, a.name, a.handle, u.handle AS owner FROM core.personal_ais a JOIN core.users u ON u.id = a.owner_id WHERE a.id = ANY($1::uuid[])`,
    [ids],
  );
  const aiOf = new Map(ais.map((a) => [a.id, { id: a.id, name: a.name, handle: a.handle, owner: a.owner }]));
  const row = (j: TrainingRow, extra: { position: number | null; remainingSeconds: number | null; startsInSeconds: number | null }) => {
    const s = stepsOf(j);
    return {
      id: j.id,
      ai: aiOf.get(j.ai_id) ?? null,
      status: j.status,
      paused: Boolean(j.paused_at),
      stage: j.stage,
      progress: j.progress,
      step: s?.step ?? null,
      totalSteps: s?.total ?? (j.est_examples == null ? null : estimatedSteps(j.est_examples)),
      examples: j.est_examples,
      secondsPerStep: s?.secondsPerStep ?? null,
      ...extra,
      trainer: j.claimed_by,
      claims: j.claims,
      error: j.error_code ? { code: j.error_code, message: j.error_message } : null,
      createdAt: j.created_at.toISOString(),
      startedAt: j.started_at?.toISOString() ?? null,
      completedAt: j.completed_at?.toISOString() ?? null,
    };
  };
  const seen = [...trainersSeen.entries()].map(([name, at]) => ({ name, lastSeen: new Date(at).toISOString(), online: Date.now() - at < ONLINE_MS }));
  return {
    trainers: seen,
    secondsPerStep: Math.round(queue.secondsPerStep * 10) / 10,
    queue: queue.jobs.map((x) => row(x.job, x)),
    recent: recent.map((j) => row(j, { position: null, remainingSeconds: null, startsInSeconds: null })),
  };
}

async function activeCloudTraining(client: pg.PoolClient, id: string) {
  const { rows } = await client.query<TrainingRow>(`SELECT * FROM core.training_jobs WHERE id = $1 AND mode = 'cloud' FOR UPDATE`, [id]);
  const job = rows[0];
  if (!job) throw new AppError(404, 'NOT_FOUND', 'Training not found.');
  if (job.status !== 'queued' && job.status !== 'running') throw new AppError(409, 'TRAINING_FINISHED', 'That training has already finished.');
  return job;
}

async function tellOwner(client: pg.PoolClient, job: TrainingRow, type: string, title: (name: string) => string, body: string) {
  const { rows } = await client.query<{ owner_id: string; name: string }>('SELECT owner_id, name FROM core.personal_ais WHERE id = $1', [job.ai_id]);
  if (!rows[0]) return;
  await notify(client, { userId: rows[0].owner_id, category: 'ai', type, title: title(rows[0].name), body, data: { aiId: job.ai_id, trainingJobId: job.id }, platform: 'alter', link: 'alter://training' });
}

/** Pauses a training: a waiting one is skipped; a running one stops at its next checkpoint, keeping its saved steps. */
export async function pauseTraining(ctx: Ctx, id: string, staffId: string, ip: string | null) {
  return tx(ctx.db, async (client) => {
    const job = await activeCloudTraining(client, id);
    if (job.paused_at) return job;
    const { rows } = await client.query<TrainingRow>(
      `UPDATE core.training_jobs SET status = 'queued', paused_at = now(), paused_by = $2, stage = 'paused by ALT' WHERE id = $1 RETURNING *`,
      [id, staffId],
    );
    await audit(client, { action: 'training.paused', actorUserId: staffId, entityType: 'ai', entityId: job.ai_id, ip, data: { trainingJobId: id, wasRunning: job.status === 'running' } });
    await tellOwner(client, job, 'ai.training_paused', (n) => `Training ${n} is paused`, 'ALT paused it for now; it carries on from where it was when it is resumed.');
    return rows[0]!;
  });
}

/** Lets a paused training go again, at its place in the queue (its trainer carries on from its saved steps). */
export async function resumeTraining(ctx: Ctx, id: string, staffId: string, ip: string | null) {
  return tx(ctx.db, async (client) => {
    const job = await activeCloudTraining(client, id);
    if (!job.paused_at) return job;
    const { rows } = await client.query<TrainingRow>(
      `UPDATE core.training_jobs SET paused_at = NULL, paused_by = NULL, stage = 'waiting for a trainer' WHERE id = $1 RETURNING *`,
      [id],
    );
    await audit(client, { action: 'training.resumed', actorUserId: staffId, entityType: 'ai', entityId: job.ai_id, ip, data: { trainingJobId: id } });
    await tellOwner(client, job, 'ai.training_resumed', (n) => `Training ${n} is back in the queue`, 'ALT resumed it. You will be told when it is training.');
    return rows[0]!;
  });
}

/** Cancels a training with a reason the owner sees. A running one stops at its next checkpoint and its data is deleted. */
export async function cancelTraining(ctx: Ctx, id: string, staffId: string, reason: string, ip: string | null) {
  return tx(ctx.db, async (client) => {
    const job = await activeCloudTraining(client, id);
    const message = `ALT cancelled this training: ${reason}`;
    const { rows } = await client.query<TrainingRow>(
      `UPDATE core.training_jobs SET status = 'failed', error_code = 'CANCELLED_BY_ALT', error_message = $2, stage = 'cancelled by ALT', completed_at = now() WHERE id = $1 RETURNING *`,
      [id, message.slice(0, 500)],
    );
    await client.query(`UPDATE core.personal_ais SET status = 'draft' WHERE id = $1 AND status = 'training'`, [job.ai_id]);
    await audit(client, { action: 'training.cancelled', actorUserId: staffId, entityType: 'ai', entityId: job.ai_id, ip, data: { trainingJobId: id, reason, wasRunning: job.status === 'running' } });
    await tellOwner(client, job, 'ai.training_failed', (n) => `ALT cancelled training ${n}`, `${reason} Nothing changed; you can start it again.`);
    return rows[0]!;
  });
}

/** Moves a waiting training: to the top or bottom of the queue, or one place up or down. */
export async function moveTraining(ctx: Ctx, id: string, to: 'top' | 'up' | 'down' | 'bottom', staffId: string, ip: string | null) {
  return tx(ctx.db, async (client) => {
    const job = await activeCloudTraining(client, id);
    if (job.status !== 'queued' || job.paused_at) throw new AppError(409, 'NOT_WAITING', 'Only a waiting training can be moved.');
    // The waiting ones in order, locked so two moves at once cannot interleave.
    const { rows: waiting } = await client.query<{ id: string; queue_order: number }>(
      `SELECT id, queue_order FROM core.training_jobs WHERE mode = 'cloud' AND status = 'queued' AND paused_at IS NULL AND data_deleted_at IS NULL
        ORDER BY queue_order, created_at, id FOR UPDATE`,
    );
    const i = waiting.findIndex((w) => w.id === id);
    const at = (k: number) => waiting[k]!.queue_order;
    let order = job.queue_order;
    if (to === 'top' && i > 0) order = at(0) - 1;
    else if (to === 'bottom' && i < waiting.length - 1) order = at(waiting.length - 1) + 1;
    else if (to === 'up' && i > 0) order = i > 1 ? (at(i - 2) + at(i - 1)) / 2 : at(0) - 1;
    else if (to === 'down' && i < waiting.length - 1) order = i < waiting.length - 2 ? (at(i + 1) + at(i + 2)) / 2 : at(waiting.length - 1) + 1;
    if (order === job.queue_order) return job;
    const { rows } = await client.query<TrainingRow>(`UPDATE core.training_jobs SET queue_order = $2 WHERE id = $1 RETURNING *`, [id, order]);
    await audit(client, { action: 'training.moved', actorUserId: staffId, entityType: 'ai', entityId: job.ai_id, ip, data: { trainingJobId: id, to } });
    return rows[0]!;
  });
}
