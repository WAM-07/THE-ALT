import { EventEmitter } from 'node:events';
import pg from 'pg';
import type { Queryable } from '../db.js';

export const NOTIFICATIONS_CHANNEL = 'alt_notifications';

export type NotificationCategory = 'ai' | 'security' | 'moderation' | 'social' | 'transaction' | 'system';

export interface NewNotification {
  userId: string;
  category: NotificationCategory;
  type: string;
  title: string;
  body?: string | null;
  data?: Record<string, unknown>;
  platform?: 'core' | 'alter' | 'altera' | 'altar' | 'admin';
  /**
   * Where tapping it takes the person: `<app>://<path>` with app = alter, altera or altar (that app's screen;
   * ALTAR's paths are also its website's), or alt (ALT account screens every app has: `alt://support/case/<n>`,
   * `alt://support/appeal/<n>`, `alt://account/security`, `alt://rules`). A bare `/path` is an ALTAR path.
   * Left out, a link is chosen from the notification itself (see [defaultLink]), so every notification opens something.
   */
  link?: string | null;
  /**
   * Replaces this person's earlier unread notification with the same key, so a chat has one entry that always shows
   * its newest message (like a messenger), and the phone's tray shows one notification per chat.
   */
  collapseKey?: string;
}

/**
 * Message notifications: they make the phone ring and keep open apps' chat lists live, but they stay out of the ALT
 * inbox list and its unread count (the chat list already shows them; owner, 2026-12-05).
 */
export const MESSAGE_TYPES = ['chat.message', 'altera.message'];

/**
 * Adds a notification to a person's ALT inbox (Module 2). Call it inside the transaction that
 * caused it: the NOTIFY that pushes it to open apps is only delivered if that transaction commits.
 */
const LINK = /^(alt|alter|altera|altar):\/\/[\w\-./?=&%#~]*$/;

/** `<app>://<path>` as given; a bare `/path` (ALTAR's website and app paths) becomes `altar://path`; anything else is dropped. */
export function normaliseLink(link: string | null | undefined): string | null {
  if (!link) return null;
  const l = link.startsWith('/') ? `altar://${link.slice(1)}` : link;
  return LINK.test(l) ? l : null;
}

/**
 * A link for a notification that names none, from what it is about: a staff decision or case opens it in Help &
 * support (with an appeal, when the decision can be appealed), a security notice opens the account's security
 * settings, a moderation notice the rules. Module 2: every notification takes the person somewhere useful.
 */
export function defaultLink(n: Pick<NewNotification, 'category' | 'data'>): string | null {
  const caseNumber = Number(n.data?.caseNumber);
  if (Number.isInteger(caseNumber) && caseNumber > 0) {
    return n.data?.appealable === true ? `alt://support/appeal/${caseNumber}` : `alt://support/case/${caseNumber}`;
  }
  if (n.category === 'security') return 'alt://account/security';
  if (n.category === 'moderation') return 'alt://rules';
  return null;
}

/** Categories a person can never mute: they are about their account's safety or ALT itself. */
export const ALWAYS_ON: NotificationCategory[] = ['security', 'system'];

export async function notify(q: Queryable, n: NewNotification) {
  // Module 2: a category the person muted stays out of their inbox (never security or system notices).
  if (!ALWAYS_ON.includes(n.category)) {
    const { rows: muted } = await q.query('SELECT 1 FROM core.notification_settings WHERE user_id = $1 AND $2 = ANY(muted)', [n.userId, n.category]);
    if (muted.length) return null;
  }
  if (n.collapseKey) {
    await q.query(`DELETE FROM core.notifications WHERE user_id = $1 AND read_at IS NULL AND data->>'collapseKey' = $2`, [n.userId, n.collapseKey]);
  }
  const data = n.collapseKey ? { ...(n.data ?? {}), collapseKey: n.collapseKey } : (n.data ?? {});
  const link = normaliseLink(n.link) ?? defaultLink(n);
  const { rows } = await q.query<{ id: string }>(
    `INSERT INTO core.notifications (user_id, category, type, title, body, data, platform, link)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
    [n.userId, n.category, n.type, n.title.slice(0, 140), n.body?.slice(0, 1000) ?? null, data, n.platform ?? 'core', link],
  );
  await q.query('SELECT pg_notify($1, $2)', [NOTIFICATIONS_CHANNEL, JSON.stringify({ id: rows[0]!.id, userId: n.userId })]);
  return rows[0]!.id;
}

/** Marks a person's notifications with this key read (e.g. they opened the chat they were about). */
export async function readCollapsed(q: Queryable, userId: string, collapseKey: string) {
  await q.query(`UPDATE core.notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL AND data->>'collapseKey' = $2`, [userId, collapseKey]);
}

/**
 * Fans committed notifications out to people's open streams (Server-Sent Events). One database
 * connection per Core instance; each stream subscribes to its own user id.
 */
export class NotificationHub extends EventEmitter {
  private client: pg.Client | null = null;
  private stopped = false;

  constructor(private readonly databaseUrl: string) {
    super();
    this.setMaxListeners(0);
  }

  async start() {
    if (this.client || this.stopped) return;
    const client = new pg.Client({ connectionString: this.databaseUrl });
    this.client = client;
    client.on('notification', (msg) => {
      try {
        const { id, userId } = JSON.parse(msg.payload ?? '{}') as { id: string; userId: string };
        this.emit(`user:${userId}`, id);
        this.emit('notification', { id, userId });
      } catch {
        // ignore malformed payloads
      }
    });
    client.on('error', () => {
      this.client = null;
      if (!this.stopped) setTimeout(() => void this.start().catch(() => {}), 5000);
    });
    await client.connect();
    await client.query(`LISTEN ${NOTIFICATIONS_CHANNEL}`);
  }

  async stop() {
    this.stopped = true;
    const c = this.client;
    this.client = null;
    await c?.end().catch(() => {});
  }
}
