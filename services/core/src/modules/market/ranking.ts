import type { Ctx } from '../../context.js';
import type { AiRow } from '../ai/repo.js';

/**
 * Module 7 FE-4 and Modules 11–12: how ALTAR ranks and badges verified AIs. The rules are published as they are written
 * here (GET /public/ais?page=… returns them, and ALTAR's rules page shows them), so anyone can check a badge.
 * Signals: ALTAR's sales, rentals and subscriptions (from the chain) and page views (altar.ai_market), chats with the
 * AI on ALTAR (core.interaction_log), its rating, its Health Score and when its identity token was minted.
 */
export const BADGE_RULES = [
  { id: 'trending', label: 'Trending', rule: 'Sold, rented or subscribed to at least 2 times in the last 7 days.' },
  { id: 'hot', label: 'Hot', rule: 'At least 10 points in the last 48 hours: 1 per person viewing its page (once an hour), 3 per chat with it on ALTAR.' },
  { id: 'top_rated', label: 'Top rated', rule: 'Rated 4.5 stars or more by at least 3 people who bought, rented or subscribed to it.' },
  { id: 'high_trust', label: 'High trust', rule: 'Health Score 90 or more.' },
  { id: 'new', label: 'New', rule: 'Its identity token was minted in the last 14 days.' },
] as const;
export type BadgeId = (typeof BADGE_RULES)[number]['id'];

export const SORTS = {
  newest: { label: 'Newest', rule: 'Most recently minted first.' },
  trending: { label: 'Trending', rule: 'Most sales, rentals and subscriptions in the last 7 days, then most views.' },
  hot: { label: 'Hot', rule: 'Most views and chats in the last 48 hours (a chat counts 3 views).' },
  top_rated: { label: 'Top rated', rule: 'Highest average rating, then most reviews; AIs without reviews last.' },
  healthiest: { label: 'Healthiest', rule: 'Highest Health Score first.' },
  name: { label: 'A–Z', rule: 'By name.' },
} as const;
export type Sort = keyof typeof SORTS;

const ORDER: Record<Sort, string> = {
  newest: 'minted_at DESC NULLS LAST, a.created_at DESC',
  trending: 'trades_7d DESC, views_48h DESC, minted_at DESC NULLS LAST',
  hot: '(views_48h + 3 * chats_48h) DESC, trades_7d DESC, minted_at DESC NULLS LAST',
  top_rated: 'avg_rating DESC NULLS LAST, reviews DESC, a.health_score DESC',
  healthiest: 'a.health_score DESC, minted_at DESC NULLS LAST',
  name: 'lower(a.name), a.handle',
};

export interface MarketRow extends AiRow {
  listed: boolean;
  trades_7d: number;
  views_48h: number;
  chats_48h: number;
  avg_rating: string | null;
  reviews: number;
  minted_at: Date | null;
  total: string;
}

export function badgesOf(r: Pick<MarketRow, 'trades_7d' | 'views_48h' | 'chats_48h' | 'avg_rating' | 'reviews' | 'health_score' | 'minted_at'>, now = Date.now()): BadgeId[] {
  const out: BadgeId[] = [];
  if (r.trades_7d >= 2) out.push('trending');
  if (r.views_48h + 3 * r.chats_48h >= 10) out.push('hot');
  if (r.reviews >= 3 && Number(r.avg_rating) >= 4.5) out.push('top_rated');
  if (Number(r.health_score) >= 90) out.push('high_trust');
  if (r.minted_at && now - r.minted_at.getTime() < 14 * 86_400_000) out.push('new');
  return out;
}

export interface MarketQuery {
  page: number;
  limit: number;
  sort: Sort;
  show: 'listed' | 'all';
  q?: string | undefined;
  /** AIs found by meaning (ALT's search model) for `q`, besides those whose name or description match. */
  meaningIds?: string[];
  category?: string | undefined;
  creator?: string | undefined;
  owner?: string | undefined;
}

/** One page of verified AIs with their market signals, ranked server-side. */
export async function marketPage(ctx: Ctx, m: MarketQuery) {
  const { rows: present } = await ctx.db.query<{ ok: boolean }>(`SELECT to_regclass('altar.ai_market') IS NOT NULL AS ok`);
  // Without ALTAR (its schema not installed), every AI simply has no market signals.
  const market = present[0]?.ok
    ? 'altar.ai_market'
    : '(SELECT NULL::uuid AS ai_id, false AS listed, 0 AS trades_7d, 0 AS views_48h, NULL::numeric AS avg_rating, 0 AS reviews WHERE false)';
  const q = m.q?.trim() ? `%${m.q.trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null;
  const { rows } = await ctx.db.query<MarketRow>(
    `SELECT * FROM (
       SELECT a.*, COALESCE(mk.listed, false) AS listed, COALESCE(mk.trades_7d, 0) AS trades_7d, COALESCE(mk.views_48h, 0) AS views_48h,
              mk.avg_rating, COALESCE(mk.reviews, 0) AS reviews, t.minted_at,
              (SELECT count(*)::int FROM core.interaction_log l
                WHERE l.ai_id = a.id AND l.channel IN ('altar_trial', 'altar_rental') AND l.created_at > now() - interval '48 hours') AS chats_48h
         FROM core.personal_ais a
         LEFT JOIN ${market} mk ON mk.ai_id = a.id
         LEFT JOIN core.ai_identity_tokens t ON t.ai_id = a.id
         LEFT JOIN core.users cr ON cr.id = a.creator_id
         LEFT JOIN core.users ow ON ow.id = a.owner_id
        WHERE a.status = 'verified' AND a.deleted_at IS NULL
          AND ($1::text IS NULL OR a.name ILIKE $1 OR a.handle ILIKE $1 OR a.description ILIKE $1 OR cr.display_name ILIKE $1 OR a.id = ANY($2::uuid[]))
          AND ($3::text IS NULL OR a.category = $3)
          AND ($4::text IS NULL OR cr.handle = $4)
          AND ($8::text IS NULL OR ow.handle = $8)
     ) a
     WHERE ($5 = 'all' OR a.listed)
     ORDER BY ${ORDER[m.sort]}
     LIMIT $6 OFFSET $7`,
    [q, m.meaningIds ?? [], m.category ?? null, m.creator ?? null, m.show, m.limit + 1, (m.page - 1) * m.limit, m.owner ?? null],
  );
  const { rows: counts } = await ctx.db.query<{ total: string; listed: string }>(
    `SELECT count(*) AS total, count(*) FILTER (WHERE COALESCE(mk.listed, false)) AS listed
       FROM core.personal_ais a LEFT JOIN ${market} mk ON mk.ai_id = a.id
       LEFT JOIN core.users cr ON cr.id = a.creator_id LEFT JOIN core.users ow ON ow.id = a.owner_id
      WHERE a.status = 'verified' AND a.deleted_at IS NULL
        AND ($1::text IS NULL OR a.name ILIKE $1 OR a.handle ILIKE $1 OR a.description ILIKE $1 OR cr.display_name ILIKE $1 OR a.id = ANY($2::uuid[]))
        AND ($3::text IS NULL OR a.category = $3)
        AND ($4::text IS NULL OR cr.handle = $4)
        AND ($5::text IS NULL OR ow.handle = $5)`,
    [q, m.meaningIds ?? [], m.category ?? null, m.creator ?? null, m.owner ?? null],
  );
  const total = Number(m.show === 'all' ? counts[0]?.total : counts[0]?.listed) || 0;
  return {
    rows: rows.slice(0, m.limit),
    more: rows.length > m.limit,
    total,
    // How many more there are when unlisted AIs are shown too, so the page can offer "Show unlisted".
    unlisted: Number(counts[0]?.total ?? 0) - Number(counts[0]?.listed ?? 0),
  };
}

/** Categories that have at least one verified AI. */
export async function marketCategories(ctx: Ctx) {
  const { rows } = await ctx.db.query<{ category: string; n: string }>(
    `SELECT category, count(*) AS n FROM core.personal_ais WHERE status = 'verified' AND deleted_at IS NULL GROUP BY category ORDER BY count(*) DESC, category`,
  );
  return rows.map((r) => ({ category: r.category, count: Number(r.n) }));
}

/** Creators of verified AIs, most AIs first (then most sales), a page at a time. */
export async function creatorsPage(ctx: Ctx, page: number, limit: number) {
  const { rows: present } = await ctx.db.query<{ ok: boolean }>(`SELECT to_regclass('altar.ai_market') IS NOT NULL AS ok`);
  const market = present[0]?.ok ? 'LEFT JOIN altar.ai_market mk ON mk.ai_id = a.id' : 'LEFT JOIN (SELECT NULL::uuid AS ai_id, 0 AS trades_7d WHERE false) mk ON mk.ai_id = a.id';
  const { rows } = await ctx.db.query<{ id: string; handle: string; display_name: string; avatar_url: string | null; ais: string; trades: string; total: string }>(
    `SELECT u.id, u.handle, u.display_name, u.avatar_url, count(a.id) AS ais, COALESCE(sum(mk.trades_7d), 0) AS trades, count(*) OVER () AS total
       FROM core.personal_ais a JOIN core.users u ON u.id = a.creator_id ${market}
      WHERE a.status = 'verified' AND a.deleted_at IS NULL AND u.deleted_at IS NULL
      GROUP BY u.id
      ORDER BY count(a.id) DESC, COALESCE(sum(mk.trades_7d), 0) DESC, lower(u.display_name)
      LIMIT $1 OFFSET $2`,
    [limit, (page - 1) * limit],
  );
  const total = Number(rows[0]?.total ?? 0);
  return {
    items: rows.map((r) => ({ id: r.id, handle: r.handle, displayName: r.display_name, avatarUrl: r.avatar_url, ais: Number(r.ais), tradesLast7Days: Number(r.trades) })),
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
    total,
  };
}
