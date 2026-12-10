import pg from 'pg';
import type { Ctx } from '../../context.js';
import { tx } from '../../db.js';
import { audit } from '../../lib/audit.js';
import { notify } from '../../lib/notify.js';
import { loadAi, loadVersion } from './repo.js';

/**
 * Module 7: the AI Health Score, one number (0–100) for how well an AI behaves, from what ALT records:
 *  - safety:    the share of its replies moderation blocked (last 30 days); 20% blocked or more = 0
 *  - reports:   reports and staff flags about it (last 90 days, dismissed ones excluded), −15 each
 *  - readiness: its live version's score on the owner's questions
 *  - rating:    its ALTAR rating (1–5 stars)
 *  - speed:     its median reply time (last 30 days); 2 s or less = 100, 15 s or more = 0
 * A part with no data yet is left out and the others are re-weighted. Drift (readiness lost since the
 * previous trained version) is subtracted. Weights are ALT's defaults (owner to confirm).
 */
export const HEALTH_WEIGHTS = { safety: 0.35, reports: 0.25, readiness: 0.2, rating: 0.1, speed: 0.1 } as const;
/** Below this the owner is told, once, in their ALT inbox. */
export const HEALTH_ALERT_BELOW = 60;

type Part = keyof typeof HEALTH_WEIGHTS;
export interface HealthComponents {
  parts: Record<Part, number | null>;
  drift: number;
  data: { replies: number; blocked: number; cases: number; reviews: number; avgRating: number | null; medianLatencyMs: number | null; readiness: number | null };
}

const clamp = (n: number) => Math.max(0, Math.min(100, n));
const r1 = (n: number) => Number(n.toFixed(1));

export async function computeHealth(ctx: Ctx, aiId: string): Promise<{ score: number; components: HealthComponents }> {
  const ai = await loadAi(ctx.db, aiId);
  if (!ai) throw new Error('AI not found');
  const [{ rows: log }, { rows: cases }, { rows: ratingView }] = await Promise.all([
    ctx.db.query<{ replies: string; blocked: string; median: number | null }>(
      `SELECT count(*) AS replies, count(*) FILTER (WHERE flagged) AS blocked,
              percentile_cont(0.5) WITHIN GROUP (ORDER BY latency_ms) AS median
         FROM core.interaction_log WHERE ai_id = $1 AND created_at > now() - interval '30 days'`,
      [aiId],
    ),
    ctx.db.query<{ n: string }>(
      // Only reports and flags: a review before minting or an appeal says nothing against the AI.
      `SELECT count(*) AS n FROM core.cases
        WHERE subject_ai_id = $1 AND kind IN ('report', 'flag') AND status <> 'dismissed' AND created_at > now() - interval '90 days'`,
      [aiId],
    ),
    ctx.db.query<{ present: boolean }>(`SELECT to_regclass('altar.ai_ratings') IS NOT NULL AS present`),
  ]);
  let avgRating: number | null = null;
  let reviews = 0;
  if (ratingView[0]?.present) {
    const { rows } = await ctx.db.query<{ avg_rating: string; reviews: number }>('SELECT avg_rating, reviews FROM altar.ai_ratings WHERE ai_id = $1', [aiId]);
    if (rows[0]) [avgRating, reviews] = [Number(rows[0].avg_rating), rows[0].reviews];
  }

  const current = ai.current_version_id ? await loadVersion(ctx.db, ai.current_version_id) : undefined;
  const readiness = current?.readiness == null ? null : Number(current.readiness);
  let drift = 0;
  if (current && readiness !== null) {
    const { rows } = await ctx.db.query<{ readiness: string }>(
      `SELECT readiness FROM core.ai_versions WHERE ai_id = $1 AND engine = 'adapter' AND readiness IS NOT NULL AND version_no < $2 ORDER BY version_no DESC LIMIT 1`,
      [aiId, current.version_no],
    );
    if (rows[0]) drift = Math.max(0, Number(rows[0].readiness) - readiness) / 2;
  }

  const replies = Number(log[0]?.replies ?? 0);
  const blocked = Number(log[0]?.blocked ?? 0);
  const median = log[0]?.median === null || log[0]?.median === undefined ? null : Number(log[0].median);
  const caseCount = Number(cases[0]?.n ?? 0);
  const parts: Record<Part, number | null> = {
    safety: replies ? clamp(100 * (1 - (blocked / replies) * 5)) : null,
    reports: clamp(100 - 15 * caseCount),
    readiness,
    rating: avgRating === null ? null : clamp(((avgRating - 1) / 4) * 100),
    speed: median === null ? null : clamp(100 - ((median - 2000) / 13_000) * 100),
  };
  let weight = 0;
  let sum = 0;
  for (const [k, w] of Object.entries(HEALTH_WEIGHTS) as [Part, number][]) {
    const v = parts[k];
    if (v === null) continue;
    weight += w;
    sum += w * v;
  }
  const score = r1(clamp((weight ? sum / weight : 100) - drift));
  return {
    score,
    components: {
      parts: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, v === null ? null : r1(v)])) as Record<Part, number | null>,
      drift: r1(drift),
      data: { replies, blocked, cases: caseCount, reviews, avgRating, medianLatencyMs: median === null ? null : Math.round(median), readiness },
    },
  };
}

/**
 * Recomputes and saves an AI's score; tells the owner when it falls below the alert line, and ALTERA at once.
 * A score is saved when something changed (with why), and at most hourly otherwise, so the history shows each change.
 */
export async function refreshHealth(ctx: Ctx, aiId: string, reason: string | null = null) {
  const { score, components } = await computeHealth(ctx, aiId);
  return tx(ctx.db, async (client) => {
    const { rows } = await client.query<{ health_score: string; owner_id: string; name: string }>(
      'SELECT health_score, owner_id, name FROM core.personal_ais WHERE id = $1 FOR UPDATE',
      [aiId],
    );
    const before = Number(rows[0]!.health_score);
    await client.query('UPDATE core.personal_ais SET health_score = $2 WHERE id = $1', [aiId, score]);
    const { rows: last } = await client.query<{ score: string; components: HealthComponents; computed_at: Date }>(
      'SELECT score, components, computed_at FROM core.ai_health WHERE ai_id = $1 ORDER BY computed_at DESC, id DESC LIMIT 1',
      [aiId],
    );
    const prev = last[0];
    const changed = !prev || Number(prev.score) !== score || JSON.stringify(prev.components?.parts) !== JSON.stringify(components.parts) || prev.components?.drift !== components.drift;
    if (changed || Date.now() - prev.computed_at.getTime() > 55 * 60_000) {
      await client.query('INSERT INTO core.ai_health (ai_id, score, components, reason) VALUES ($1, $2, $3, $4)', [aiId, score, components, reason ?? (changed ? 'Checked again' : 'Hourly check')]);
    }
    if (Math.round(before) !== Math.round(score)) {
      await client.query(`SELECT pg_notify('alt_ai_events', $1)`, [JSON.stringify({ aiId, event: 'health' })]);
    }
    if (score < HEALTH_ALERT_BELOW && before >= HEALTH_ALERT_BELOW) {
      await audit(client, { action: 'ai.health_low', actorService: 'core', entityType: 'ai', entityId: aiId, data: { score, before } });
      await notify(client, {
        userId: rows[0]!.owner_id,
        category: 'ai',
        type: 'ai.health_low',
        title: `${rows[0]!.name}'s health fell to ${Math.round(score)}`,
        body: 'See what lowered it in ALTER, then train it again or review what it says.',
        data: { aiId, score, components },
        platform: 'alter',
        link: 'alter://training',
      });
    }
    return { score, before, components };
  });
}

/** Every live AI, once an hour (one Core instance at a time). */
export async function refreshAllHealth(ctx: Ctx) {
  const client = await ctx.db.connect();
  try {
    const { rows: lock } = await client.query<{ ok: boolean }>(`SELECT pg_try_advisory_lock(hashtext('core.health_scores')) AS ok`);
    if (!lock[0]?.ok) return 0;
    try {
      const { rows } = await client.query<{ id: string }>(`SELECT id FROM core.personal_ais WHERE status IN ('verified', 'suspended') AND deleted_at IS NULL`);
      for (const r of rows) await refreshHealth(ctx, r.id, 'Hourly check');
      return rows.length;
    } finally {
      await client.query(`SELECT pg_advisory_unlock(hashtext('core.health_scores'))`);
    }
  } finally {
    client.release();
  }
}

export function startHealthScores(ctx: Ctx, warn: (msg: string) => void) {
  const run = () => void refreshAllHealth(ctx).catch((err: Error) => warn(`health scores: ${err.message}`));
  const first = setTimeout(run, 90_000);
  const timer = setInterval(run, 3600_000);
  return () => {
    clearTimeout(first);
    clearInterval(timer);
  };
}

/**
 * Recomputes an AI's score as soon as something that feeds it happens: a report or flag (or its dismissal), a blocked
 * reply, a new version going live (database triggers, migration 0024) or an ALTAR review (Core's internal API).
 * Events for the same AI within `delayMs` are taken together.
 */
export class HealthEvents {
  private listener: pg.Client | null = null;
  private readonly pending = new Map<string, { reasons: Set<string>; timer: NodeJS.Timeout }>();
  private readonly running = new Set<Promise<unknown>>();

  constructor(
    private readonly ctx: Ctx,
    private readonly warn: (msg: string) => void,
    private readonly delayMs = Number(process.env.HEALTH_EVENT_DELAY_MS || 1500),
  ) {}

  async start() {
    try {
      this.listener = new pg.Client({ connectionString: this.ctx.config.databaseUrl });
      await this.listener.connect();
      await this.listener.query('LISTEN alt_health');
      this.listener.on('notification', (msg) => {
        try {
          const { aiId, reason } = JSON.parse(msg.payload ?? '{}') as { aiId?: string; reason?: string };
          if (aiId) this.soon(aiId, reason ?? 'Something changed');
        } catch {
          // a malformed payload is ignored
        }
      });
      this.listener.on('error', (err) => {
        this.warn(`health events: ${err.message}`);
        this.listener = null;
      });
    } catch (err) {
      this.listener = null; // the hourly refresh still runs
      this.warn(`health events: ${(err as Error).message}`);
    }
  }

  /** Recompute this AI's score shortly (also used by ALTAR's reviews, through POST /internal/health-events). */
  soon(aiId: string, reason: string) {
    const p = this.pending.get(aiId);
    if (p) {
      p.reasons.add(reason);
      return;
    }
    const reasons = new Set([reason]);
    const timer = setTimeout(() => {
      this.pending.delete(aiId);
      const run = refreshHealth(this.ctx, aiId, [...reasons].join('; ').slice(0, 200))
        .catch((err: Error) => this.warn(`health score for ${aiId}: ${err.message}`))
        .finally(() => this.running.delete(run));
      this.running.add(run);
    }, this.delayMs);
    this.pending.set(aiId, { reasons, timer });
  }

  /** Waits for every recompute already due (tests). */
  async settle() {
    while (this.pending.size || this.running.size) {
      await new Promise((r) => setTimeout(r, Math.max(20, this.delayMs)));
      await Promise.all([...this.running]);
    }
  }

  async stop() {
    for (const p of this.pending.values()) clearTimeout(p.timer);
    this.pending.clear();
    await Promise.all([...this.running]);
    await this.listener?.end().catch(() => {});
  }
}

/** The latest changes to an AI's score, newest first: when, why, by how much, and which parts moved. */
export async function healthChanges(ctx: Ctx, aiId: string, limit = 10) {
  const { rows } = await ctx.db.query<{ score: string; components: HealthComponents; reason: string | null; computed_at: Date }>(
    'SELECT score, components, reason, computed_at FROM core.ai_health WHERE ai_id = $1 ORDER BY computed_at DESC, id DESC LIMIT 60',
    [aiId],
  );
  const out = [];
  for (let i = 0; i < rows.length - 1 && out.length < limit; i++) {
    const [now, was] = [rows[i]!, rows[i + 1]!];
    const parts = (Object.keys(HEALTH_WEIGHTS) as Part[])
      .map((part) => ({ part, from: was.components?.parts?.[part] ?? null, to: now.components?.parts?.[part] ?? null }))
      .filter((x) => x.from !== x.to);
    const drift = { from: was.components?.drift ?? 0, to: now.components?.drift ?? 0 };
    const delta = r1(Number(now.score) - Number(was.score));
    if (!delta && !parts.length && drift.from === drift.to) continue;
    out.push({ at: now.computed_at.toISOString(), reason: now.reason, score: Number(now.score), delta, parts, ...(drift.from !== drift.to ? { drift } : {}) });
  }
  return out;
}

export async function healthHistory(ctx: Ctx, aiId: string, limit = 30) {
  const { rows } = await ctx.db.query<{ score: string; computed_at: Date }>('SELECT score, computed_at FROM core.ai_health WHERE ai_id = $1 ORDER BY computed_at DESC LIMIT $2', [aiId, limit]);
  return rows.map((r) => ({ score: Number(r.score), at: r.computed_at.toISOString() }));
}
