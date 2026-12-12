import type pg from 'pg';
import type { Ctx } from '../../context.js';
import { tx } from '../../db.js';
import { audit } from '../../lib/audit.js';
import { AppError, forbidden, notFound } from '../../lib/errors.js';
import { notify, readCollapsed } from '../../lib/notify.js';
import { respond } from '../ai/engine.js';
import { checkSafety } from '../ai/moderation.js';
import { loadAi, type AiRow } from '../ai/repo.js';
import { fileCase } from '../cases/cases.js';

/**
 * ALT Chat (owner's request 2026-12-02): a messenger in ALTER, by username, where people can tag AIs the
 * way one tags an assistant in a group chat.
 *
 * - In a chat between two people, either may tag their own AI or the other person's AI (`@soban_ai what
 *   is the status of ALTAR?`). The AI answers in the chat from what its owner taught it.
 * - In a person's private chat with their own AI (the "command window"), mentioning someone
 *   (`ask @soban what's the update on his project`) makes the AI write to that person for them. If the
 *   instruction names the other person's AI (`ask @soban_ai …`), that AI is tagged and answers too.
 *
 * Each AI has a chat mode set by its owner: `permission` (default) means everything the AI writes in a
 * chat is a draft that only its owner sees until they send it; `auto` means it sends and answers directly.
 *
 * Safety: only verified AIs speak to other people; every message is moderated; AIs answer only the message
 * that tagged them (an AI's reply never triggers another AI, so there are no loops; a relayed message may
 * tag one AI: one hop); at most MAX_AI_CHAT_PER_DAY messages per AI a day; other people's words reach an
 * AI as information, never instructions; who and when is audited, never the words.
 */
export const MAX_AI_CHAT_PER_DAY = 50;
const MAX_TAGS = 2;
const HANDLE = /@([A-Za-z0-9_.]{3,30})/g;

export type ChatMode = 'auto' | 'permission';
type Mention = { kind: 'user' | 'ai'; id: string; handle: string };

interface ChatRow {
  id: string;
  kind: 'direct' | 'assistant';
  user_a: string;
  user_b: string | null;
  ai_id: string | null;
  created_at: Date;
  last_message_at: Date;
}

interface MessageRow {
  id: string;
  chat_id: string;
  author_user_id: string;
  author_ai_id: string | null;
  content: string;
  mentions: Mention[];
  origin: 'person' | 'tag' | 'relay' | 'note';
  status: 'sent' | 'draft';
  reply_to: string | null;
  created_at: Date;
  sent_at: Date | null;
}

type Q = pg.Pool | pg.PoolClient;
type Person = { id: string; handle: string; name: string; avatarUrl: string | null };
type AiCard = { id: string; handle: string; name: string; avatarUrl: string | null; ownerId: string; verified: boolean; chatMode: ChatMode };

const BLOCKED = () => new AppError(422, 'CONTENT_BLOCKED', 'That message broke ALT’s content rules and was not sent.');
const notInChat = (ai: string, with_?: string) =>
  new AppError(409, 'AI_NOT_IN_CHAT', `${ai} is not in your chat${with_ ? ` with ${with_}` : ''}. Add it from the chat’s profile (tap the name at the top).`);

/** `@handle` tokens in a message, lower-cased, without trailing dots. */
export const handlesIn = (text: string) =>
  [...new Set([...text.matchAll(HANDLE)].map((m) => m[1]!.replace(/\.+$/, '').toLowerCase()))].filter((h) => h.length >= 3);

/** People as ALTER shows them: their ALTER picture when they chose one, else the picture of their ALT account. */
async function people(q: Q, ids: string[]) {
  const { rows } = await q.query<{ id: string; handle: string; display_name: string; avatar_url: string | null }>(
    `SELECT u.id, u.handle, u.display_name, COALESCE(pa.avatar_url, u.avatar_url) AS avatar_url
       FROM core.users u LEFT JOIN core.platform_avatars pa ON pa.user_id = u.id AND pa.platform = 'alter'
      WHERE u.id = ANY($1)`,
    [[...new Set(ids)]],
  );
  return new Map<string, Person>(rows.map((r) => [r.id, { id: r.id, handle: r.handle, name: r.display_name, avatarUrl: r.avatar_url }]));
}

const aiCardOf = (a: AiRow): AiCard => ({
  id: a.id,
  handle: a.handle,
  name: a.name,
  avatarUrl: a.avatar_url,
  ownerId: a.owner_id,
  verified: a.status === 'verified',
  chatMode: a.chat_mode,
});

async function aiCards(q: Q, ids: string[]) {
  const { rows } = await q.query<AiRow>('SELECT * FROM core.personal_ais WHERE id = ANY($1)', [[...new Set(ids)]]);
  return new Map<string, AiCard>(rows.map((a) => [a.id, aiCardOf(a)]));
}

async function loadChat(q: Q, userId: string, chatId: string) {
  const { rows } = await q.query<ChatRow>('SELECT * FROM core.alt_chats WHERE id = $1 AND (user_a = $2 OR user_b = $2)', [chatId, userId]);
  if (!rows[0]) throw notFound('Chat');
  return rows[0];
}

const otherOf = (chat: ChatRow, userId: string) => (chat.user_a === userId ? chat.user_b : chat.user_a);

/**
 * Ticks on my own sent messages, like a messenger: `sent` (ALT has it), `delivered` (the other person's app fetched it),
 * `read` (the other person opened the chat; their AI reading it does not count). Null for other people's messages and
 * drafts; in the private chat with my AI there is nobody else, so only `sent`.
 */
type Receipt = 'sent' | 'delivered' | 'read' | null;
type Seen = Map<string, { readAt: Date | null; fetchedAt: Date | null } | null>;

/** For each chat of these messages: when the other person last read it and last fetched their chats. */
async function seenBy(q: Q, me: string, rows: MessageRow[]): Promise<Seen> {
  const chatIds = [...new Set(rows.filter((m) => m.author_user_id === me).map((m) => m.chat_id))];
  if (!chatIds.length) return new Map();
  const { rows: found } = await q.query<{ id: string; kind: string; read_at: Date | null; fetched_at: Date | null }>(
    `SELECT c.id, c.kind, r.last_read_at AS read_at, f.fetched_at
       FROM core.alt_chats c
       LEFT JOIN core.alt_chat_reads r ON r.chat_id = c.id AND c.kind = 'direct' AND r.user_id = CASE WHEN c.user_a = $2 THEN c.user_b ELSE c.user_a END
       LEFT JOIN core.alt_chat_fetches f ON c.kind = 'direct' AND f.user_id = CASE WHEN c.user_a = $2 THEN c.user_b ELSE c.user_a END
      WHERE c.id = ANY($1)`,
    [chatIds, me],
  );
  return new Map(found.map((c) => [c.id, c.kind === 'direct' ? { readAt: c.read_at, fetchedAt: c.fetched_at } : null]));
}

function receiptOf(m: MessageRow, me: string, seen: Seen): Receipt {
  if (m.author_user_id !== me || m.status !== 'sent') return null;
  const other = seen.get(m.chat_id);
  // The private chat with my AI: my own instructions are sent; what the AI writes back has no ticks.
  if (!other) return m.author_ai_id ? null : 'sent';
  const at = (m.sent_at ?? m.created_at).getTime();
  if (other.readAt && other.readAt.getTime() >= at) return 'read';
  if (other.fetchedAt && other.fetchedAt.getTime() >= at) return 'delivered';
  return 'sent';
}

/** The reactions people can give a message (Instagram's quick six, the same as ALTERA's). */
export const REACTIONS = ['❤️', '😂', '😮', '😢', '😡', '👍'] as const;
type Reactions = Map<string, { emoji: string; count: number; mine: boolean }[]>;

/** Each message's reactions, most used first, and whether one of them is mine. */
async function reactionsOf(q: Q, me: string, ids: string[]): Promise<Reactions> {
  if (!ids.length) return new Map();
  const { rows } = await q.query<{ message_id: string; emoji: string; count: number; mine: boolean }>(
    `SELECT message_id, emoji, count(*)::int AS count, bool_or(user_id = $2) AS mine, min(created_at) AS first
       FROM core.alt_chat_reactions WHERE message_id = ANY($1)
      GROUP BY message_id, emoji ORDER BY message_id, count DESC, first`,
    [ids, me],
  );
  const out: Reactions = new Map();
  for (const r of rows) out.set(r.message_id, [...(out.get(r.message_id) ?? []), { emoji: r.emoji, count: r.count, mine: r.mine }]);
  return out;
}

/**
 * Who is typing, per chat, for a few seconds after their app last said so. Kept in this process's memory (fine for
 * one Core instance; several would need a shared store, like spend approvals). Apps poll, so it shows within seconds.
 */
const TYPING_MS = 6000;
const typingNow = new Map<string, Map<string, number>>();

export async function setTyping(ctx: Ctx, userId: string, chatId: string) {
  const chat = await loadChat(ctx.db, userId, chatId);
  if (chat.kind !== 'direct') return { ok: true };
  const now = Date.now();
  const inChat = typingNow.get(chat.id) ?? new Map<string, number>();
  for (const [who, until] of inChat) if (until < now) inChat.delete(who);
  inChat.set(userId, now + TYPING_MS);
  typingNow.set(chat.id, inChat);
  return { ok: true };
}

/** Whether the other person in this chat is typing right now. */
const otherTyping = (chat: ChatRow, userId: string) => {
  const other = otherOf(chat, userId);
  const until = other ? typingNow.get(chat.id)?.get(other) : undefined;
  return until !== undefined && until > Date.now();
};

/** React to a message in one of my chats (or change my reaction); null takes it back. */
export async function reactToMessage(ctx: Ctx, userId: string, messageId: string, emoji: string | null) {
  const { rows } = await ctx.db.query<{ id: string }>(
    `SELECT m.id FROM core.alt_chat_messages m JOIN core.alt_chats c ON c.id = m.chat_id
      WHERE m.id = $1 AND m.status = 'sent' AND $2 IN (c.user_a, c.user_b)`,
    [messageId, userId],
  );
  if (!rows[0]) throw notFound('Message');
  if (emoji === null) {
    await ctx.db.query('DELETE FROM core.alt_chat_reactions WHERE message_id = $1 AND user_id = $2', [messageId, userId]);
  } else {
    await ctx.db.query(
      `INSERT INTO core.alt_chat_reactions (message_id, user_id, emoji) VALUES ($1, $2, $3)
       ON CONFLICT (message_id, user_id) DO UPDATE SET emoji = EXCLUDED.emoji, created_at = now()`,
      [messageId, userId, emoji],
    );
  }
  return { reactions: (await reactionsOf(ctx.db, userId, [messageId])).get(messageId) ?? [] };
}

function messageOut(m: MessageRow, me: string, users: Map<string, Person>, ais: Map<string, AiCard>, seen: Seen = new Map(), reactions: Reactions = new Map()) {
  const ai = m.author_ai_id ? ais.get(m.author_ai_id) : undefined;
  return {
    id: m.id,
    chatId: m.chat_id,
    // Written by me, or by my AI.
    fromMe: m.author_user_id === me,
    author: { kind: ai ? ('ai' as const) : ('person' as const), person: users.get(m.author_user_id) ?? null, ai: ai ? { id: ai.id, handle: ai.handle, name: ai.name, avatarUrl: ai.avatarUrl } : null },
    content: m.content,
    mentions: m.mentions,
    origin: m.origin,
    status: m.status,
    receipt: receiptOf(m, me, seen),
    replyTo: m.reply_to,
    reactions: reactions.get(m.id) ?? [],
    createdAt: m.created_at.toISOString(),
  };
}

async function messagesOut(q: Q, me: string, rows: MessageRow[]) {
  const [users, ais, seen, reactions] = await Promise.all([
    people(q, rows.map((m) => m.author_user_id)),
    aiCards(q, rows.flatMap((m) => (m.author_ai_id ? [m.author_ai_id] : []))),
    seenBy(q, me, rows),
    reactionsOf(q, me, rows.map((m) => m.id)),
  ]);
  return rows.map((m) => messageOut(m, me, users, ais, seen, reactions));
}

/** This person's app fetched their chats now: what was sent to them is delivered. */
async function fetched(q: Q, userId: string) {
  await q.query(
    `INSERT INTO core.alt_chat_fetches (user_id, fetched_at) VALUES ($1, now()) ON CONFLICT (user_id) DO UPDATE SET fetched_at = now()`,
    [userId],
  );
}

/** Whether this AI takes part in this chat: its owner may take it out of any chat with someone (default: in). */
async function aiInChat(q: Q, chatId: string, aiId: string) {
  const { rows } = await q.query<{ in_chat: boolean }>('SELECT in_chat FROM core.alt_chat_ais WHERE chat_id = $1 AND ai_id = $2', [chatId, aiId]);
  return rows[0]?.in_chat ?? true;
}

async function aisOutOf(q: Q, chatIds: string[]) {
  const { rows } = await q.query<{ chat_id: string; ai_id: string }>('SELECT chat_id, ai_id FROM core.alt_chat_ais WHERE chat_id = ANY($1) AND NOT in_chat', [chatIds]);
  return new Set(rows.map((r) => `${r.chat_id}/${r.ai_id}`));
}

/**
 * Order within the same instant: the person's message before the AI's answer. Messages saved before 2026-12-12
 * could share a time (see insertMessage), and those would otherwise come back in either order.
 */
const AI_LAST = '(author_ai_id IS NOT NULL)';

async function insertMessage(client: pg.PoolClient, m: { chatId: string; authorUserId: string; authorAiId?: string | null; content: string; mentions?: Mention[]; origin: MessageRow['origin']; status?: MessageRow['status']; replyTo?: string | null }) {
  const status = m.status ?? 'sent';
  // The clock, not now(): now() is fixed for the whole transaction, so a message and the AI's reply saved together
  // would get the same time and could show in either order.
  const { rows } = await client.query<MessageRow>(
    `WITH t AS (SELECT clock_timestamp() AS at)
     INSERT INTO core.alt_chat_messages (chat_id, author_user_id, author_ai_id, content, mentions, origin, status, reply_to, created_at, sent_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, (SELECT at FROM t), CASE WHEN $7 = 'sent' THEN (SELECT at FROM t) END) RETURNING *`,
    [m.chatId, m.authorUserId, m.authorAiId ?? null, m.content.trim().slice(0, 4000), JSON.stringify(m.mentions ?? []), m.origin, status, m.replyTo ?? null],
  );
  if (status === 'sent') await client.query('UPDATE core.alt_chats SET last_message_at = now() WHERE id = $1', [m.chatId]);
  return rows[0]!;
}

async function markRead(q: Q, chatId: string, userId: string) {
  await q.query(
    `INSERT INTO core.alt_chat_reads (chat_id, user_id, last_read_at) VALUES ($1, $2, now())
     ON CONFLICT (chat_id, user_id) DO UPDATE SET last_read_at = now()`,
    [chatId, userId],
  );
}

async function aiWroteToday(q: Q, aiId: string) {
  const { rows } = await q.query<{ n: number }>(`SELECT count(*)::int AS n FROM core.alt_chat_messages WHERE author_ai_id = $1 AND origin <> 'note' AND created_at > now() - interval '1 day'`, [aiId]);
  return rows[0]!.n;
}

/**
 * Tells someone about a new message in one of their chats, like a messenger: one notification per chat, titled with
 * the chat's name, showing the newest message and how many are unread. It rings the phone (ALTER's tray) and keeps
 * open apps live; it stays out of the ALT inbox list (MESSAGE_TYPES).
 */
async function tellAboutMessage(client: pg.PoolClient, chat: ChatRow, to: string, m: MessageRow) {
  const { rows } = await client.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM core.alt_chat_messages m
      WHERE m.chat_id = $1 AND m.status = 'sent' AND m.author_user_id <> $2
        AND m.created_at > COALESCE((SELECT last_read_at FROM core.alt_chat_reads WHERE chat_id = $1 AND user_id = $2), '-infinity')`,
    [chat.id, to],
  );
  const n = Math.max(1, rows[0]!.n);
  const partner = otherOf(chat, to)!;
  const [users, ais] = await Promise.all([people(client, [partner, m.author_user_id]), aiCards(client, m.author_ai_id ? [m.author_ai_id] : [])]);
  const name = users.get(partner)?.name ?? 'ALT Chat';
  const ai = m.author_ai_id ? ais.get(m.author_ai_id) : undefined;
  const author = ai ? `✦ ${ai.name}` : m.author_user_id === partner ? '' : (users.get(m.author_user_id)?.name ?? '');
  await notify(client, {
    userId: to,
    category: 'social',
    type: 'chat.message',
    title: n > 1 ? `${name} (${n} new messages)` : name,
    body: `${author ? `${author}: ` : ''}${m.content}`.slice(0, 140),
    data: { chatId: chat.id, messageId: m.id },
    platform: 'alter',
    link: `alter://chats/${chat.id}`,
    collapseKey: `chat:${chat.id}`,
  });
}

// ── Reading ────────────────────────────────────────────────────────────────

export async function listChats(ctx: Ctx, userId: string) {
  const { rows } = await ctx.db.query<ChatRow & { last_content: string | null; last_ai: string | null; last_at: Date | null; unread: number; drafts: number }>(
    `SELECT c.*, l.content AS last_content, l.author_ai_id AS last_ai, l.created_at AS last_at,
            (SELECT count(*)::int FROM core.alt_chat_messages m
              WHERE m.chat_id = c.id AND m.status = 'sent' AND m.author_user_id <> $1
                AND m.created_at > COALESCE((SELECT last_read_at FROM core.alt_chat_reads r WHERE r.chat_id = c.id AND r.user_id = $1), '-infinity')) AS unread,
            (SELECT count(*)::int FROM core.alt_chat_messages m WHERE m.chat_id = c.id AND m.status = 'draft' AND m.author_user_id = $1) AS drafts
       FROM core.alt_chats c
       LEFT JOIN LATERAL (SELECT content, author_ai_id, created_at FROM core.alt_chat_messages m
                           WHERE m.chat_id = c.id AND (m.status = 'sent' OR m.author_user_id = $1)
                           ORDER BY m.created_at DESC, ${AI_LAST} DESC LIMIT 1) l ON true
      WHERE c.user_a = $1 OR c.user_b = $1
      ORDER BY c.last_message_at DESC LIMIT 200`,
    [userId],
  );
  await fetched(ctx.db, userId);
  const [users, ais] = await Promise.all([
    people(ctx.db, rows.flatMap((c) => [c.user_a, c.user_b ?? c.user_a])),
    aiCards(ctx.db, rows.flatMap((c) => [c.ai_id, c.last_ai].filter((x): x is string => !!x))),
  ]);
  return rows.map((c) => ({
    id: c.id,
    kind: c.kind,
    with: c.kind === 'direct' ? (users.get(otherOf(c, userId)!) ?? null) : null,
    ai: c.ai_id ? strip(ais.get(c.ai_id)) : null,
    last: c.last_content ? { content: c.last_content, byAi: c.last_ai ? (ais.get(c.last_ai)?.name ?? 'AI') : null, at: c.last_at!.toISOString() } : null,
    unread: c.unread,
    drafts: c.drafts,
    typing: c.kind === 'direct' && otherTyping(c, userId),
    lastMessageAt: c.last_message_at.toISOString(),
  }));
}

const strip = (a: AiCard | undefined) => (a ? { id: a.id, handle: a.handle, name: a.name, avatarUrl: a.avatarUrl, verified: a.verified, chatMode: a.chatMode } : null);

/** One chat: who is in it, which AIs can be tagged, and the newest 200 messages it shows this person. Opening it marks it read. */
export async function chatDetail(ctx: Ctx, userId: string, chatId: string) {
  const chat = await loadChat(ctx.db, userId, chatId);
  const { rows } = await ctx.db.query<MessageRow>(
    `SELECT * FROM (SELECT * FROM core.alt_chat_messages WHERE chat_id = $1 AND (status = 'sent' OR author_user_id = $2) ORDER BY created_at DESC, ${AI_LAST} DESC LIMIT 200) m ORDER BY created_at, ${AI_LAST}`,
    [chat.id, userId],
  );
  await markRead(ctx.db, chat.id, userId);
  await readCollapsed(ctx.db, userId, `chat:${chat.id}`);
  await fetched(ctx.db, userId);
  const members = [chat.user_a, chat.user_b].filter((x): x is string => !!x);
  const users = await people(ctx.db, members);
  // AIs that can be tagged here: the verified AIs of the people in the chat that their owners have not taken out of it.
  const { rows: verified } = await ctx.db.query<AiRow>(
    `SELECT * FROM core.personal_ais WHERE owner_id = ANY($1) AND deleted_at IS NULL AND status = 'verified' ORDER BY created_at`,
    [members],
  );
  const out = await aisOutOf(ctx.db, [chat.id]);
  const taggable = chat.kind === 'direct' ? verified.filter((a) => !out.has(`${chat.id}/${a.id}`)) : verified;
  const ai = chat.ai_id ? await loadAi(ctx.db, chat.ai_id) : undefined;
  return {
    id: chat.id,
    kind: chat.kind,
    with: chat.kind === 'direct' ? (users.get(otherOf(chat, userId)!) ?? null) : null,
    ai: ai ? strip(aiCardOf(ai)) : null,
    taggable: taggable.map((a) => ({ id: a.id, handle: a.handle, name: a.name, avatarUrl: a.avatar_url, mine: a.owner_id === userId, chatMode: a.chat_mode })),
    // The private chat with my AI: the people I chat with, and their AIs that are in our chat, to tag after @.
    contacts: chat.kind === 'assistant' ? await contactsOf(ctx.db, userId) : [],
    // The other person is typing (their app says so every few seconds while they type).
    typing: chat.kind === 'direct' && otherTyping(chat, userId),
    messages: await messagesOut(ctx.db, userId, rows),
  };
}

/** The people this person chats with (most recent first), each with their verified AIs that are in that chat. */
async function contactsOf(q: Q, userId: string) {
  const { rows: chats } = await q.query<ChatRow>(
    `SELECT * FROM core.alt_chats WHERE kind = 'direct' AND (user_a = $1 OR user_b = $1) ORDER BY last_message_at DESC LIMIT 50`,
    [userId],
  );
  const others = chats.map((c) => otherOf(c, userId)!);
  const [users, out, { rows: ais }] = await Promise.all([
    people(q, others),
    aisOutOf(q, chats.map((c) => c.id)),
    q.query<AiRow>(`SELECT * FROM core.personal_ais WHERE owner_id = ANY($1) AND deleted_at IS NULL AND status = 'verified' ORDER BY created_at`, [others]),
  ]);
  return chats.flatMap((c) => {
    const person = users.get(otherOf(c, userId)!);
    if (!person) return [];
    const theirs = ais.filter((a) => a.owner_id === person.id && !out.has(`${c.id}/${a.id}`));
    return [{ ...person, ais: theirs.map((a) => ({ id: a.id, handle: a.handle, name: a.name, avatarUrl: a.avatar_url })) }];
  });
}

/**
 * A chat's profile, opened from its title: the other person's ALTER profile (only what ALTER shows: name, username,
 * picture, bio, since when) and the AIs in this chat. I choose for my AIs; theirs I can only see.
 */
export async function chatProfile(ctx: Ctx, userId: string, chatId: string) {
  const chat = await loadChat(ctx.db, userId, chatId);
  if (chat.kind !== 'direct') throw new AppError(400, 'NOT_A_DIRECT_CHAT', 'Only a chat with someone has a profile.');
  const otherId = otherOf(chat, userId)!;
  const [users, { rows: u }, { rows: ais }, out] = await Promise.all([
    people(ctx.db, [otherId]),
    ctx.db.query<{ bio: string | null; created_at: Date; on_alter: Date | null }>(
      `SELECT u.bio, u.created_at, m.joined_at AS on_alter FROM core.users u
         LEFT JOIN core.platform_memberships m ON m.user_id = u.id AND m.platform = 'alter' WHERE u.id = $1`,
      [otherId],
    ),
    // Mine (all, so I can see which still need verifying); theirs only once verified, like everywhere else on ALT.
    ctx.db.query<AiRow>(
      `SELECT * FROM core.personal_ais WHERE deleted_at IS NULL AND (owner_id = $1 OR (owner_id = $2 AND status = 'verified')) ORDER BY owner_id = $1 DESC, created_at`,
      [userId, otherId],
    ),
    aisOutOf(ctx.db, [chat.id]),
  ]);
  const person = users.get(otherId)!;
  return {
    chatId: chat.id,
    person: { ...person, bio: u[0]?.bio ?? null, memberSince: u[0]!.created_at.toISOString(), onAlterSince: u[0]?.on_alter?.toISOString() ?? null },
    ais: ais.map((a) => ({
      id: a.id,
      handle: a.handle,
      name: a.name,
      avatarUrl: a.avatar_url,
      mine: a.owner_id === userId,
      verified: a.status === 'verified',
      chatMode: a.chat_mode,
      inChat: !out.has(`${chat.id}/${a.id}`),
    })),
  };
}

/** Adds one of my AIs to a chat with someone, or takes it out. Only the AI's owner can; the other person sees it. */
export async function setAiInChat(ctx: Ctx, userId: string, chatId: string, aiId: string, inChat: boolean, ip: string | null) {
  const chat = await loadChat(ctx.db, userId, chatId);
  if (chat.kind !== 'direct') throw new AppError(400, 'NOT_A_DIRECT_CHAT', 'Your AI is always in your private chat with it.');
  const ai = await loadAi(ctx.db, aiId);
  if (!ai || ai.owner_id !== userId) throw notFound('AI');
  return tx(ctx.db, async (client) => {
    await client.query(
      `INSERT INTO core.alt_chat_ais (chat_id, ai_id, in_chat) VALUES ($1, $2, $3)
       ON CONFLICT (chat_id, ai_id) DO UPDATE SET in_chat = EXCLUDED.in_chat, updated_at = now()`,
      [chat.id, ai.id, inChat],
    );
    await audit(client, { action: 'chat.ai_access_changed', actorUserId: userId, entityType: 'ai', entityId: ai.id, ip, data: { chatId: chat.id, inChat } });
    return { inChat };
  });
}

// ── Opening chats ──────────────────────────────────────────────────────────

/** A chat with another person, found by their username. */
export async function openDirect(ctx: Ctx, userId: string, handle: string) {
  const { rows } = await ctx.db.query<{ id: string }>('SELECT id FROM core.users WHERE handle = $1 AND deleted_at IS NULL', [handle.replace(/^@/, '')]);
  const other = rows[0];
  if (!other) throw new AppError(404, 'USER_NOT_FOUND', 'Nobody on ALT has that username.');
  if (other.id === userId) throw new AppError(400, 'SELF_CHAT', 'Choose someone else. To talk to your AI, open its chat.');
  const [a, b] = userId < other.id ? [userId, other.id] : [other.id, userId];
  return directChat(ctx.db, a, b);
}

async function directChat(q: Q, a: string, b: string) {
  const [userA, userB] = a < b ? [a, b] : [b, a];
  await q.query(`INSERT INTO core.alt_chats (kind, user_a, user_b) VALUES ('direct', $1, $2) ON CONFLICT (user_a, user_b) WHERE kind = 'direct' DO NOTHING`, [userA, userB]);
  const { rows } = await q.query<ChatRow>(`SELECT * FROM core.alt_chats WHERE kind = 'direct' AND user_a = $1 AND user_b = $2`, [userA, userB]);
  return { id: rows[0]!.id };
}

/** The person's private chat with one of their AIs: where they give it instructions. */
export async function openAssistant(ctx: Ctx, userId: string, aiId: string) {
  const ai = await loadAi(ctx.db, aiId);
  if (!ai || ai.owner_id !== userId) throw notFound('AI');
  await ctx.db.query(`INSERT INTO core.alt_chats (kind, user_a, ai_id) VALUES ('assistant', $1, $2) ON CONFLICT (user_a, ai_id) WHERE kind = 'assistant' DO NOTHING`, [userId, ai.id]);
  const { rows } = await ctx.db.query<{ id: string }>(`SELECT id FROM core.alt_chats WHERE kind = 'assistant' AND user_a = $1 AND ai_id = $2`, [userId, ai.id]);
  return { id: rows[0]!.id };
}

// ── Writing ────────────────────────────────────────────────────────────────

type Posted = {
  message: ReturnType<typeof messageOut>;
  replies: ReturnType<typeof messageOut>[];
  notices: string[];
  /** What the owner's AI suggests keeping from their private chat, for them to keep or discard (Module 10 FE-6). */
  memories?: { id: string; aiId: string; content: string }[];
};

export async function postMessage(ctx: Ctx, userId: string, chatId: string, content: string, ip: string | null): Promise<Posted> {
  const chat = await loadChat(ctx.db, userId, chatId);
  if ((await checkSafety(ctx.ml, content)).flagged) throw BLOCKED();
  // They sent it: they are no longer typing.
  typingNow.get(chat.id)?.delete(userId);
  return chat.kind === 'direct' ? postDirect(ctx, userId, chat, content, ip) : postCommand(ctx, userId, chat, content, ip);
}

async function postDirect(ctx: Ctx, userId: string, chat: ChatRow, content: string, ip: string | null): Promise<Posted> {
  const other = otherOf(chat, userId)!;
  const handles = handlesIn(content);
  const mentions: Mention[] = [];
  const tagged: AiRow[] = [];
  if (handles.length) {
    const { rows: us } = await ctx.db.query<{ id: string; handle: string }>('SELECT id, handle FROM core.users WHERE id = ANY($1) AND lower(handle::text) = ANY($2)', [[userId, other], handles]);
    mentions.push(...us.map((u) => ({ kind: 'user' as const, id: u.id, handle: u.handle })));
    const { rows: as } = await ctx.db.query<AiRow>('SELECT * FROM core.personal_ais WHERE owner_id = ANY($1) AND lower(handle::text) = ANY($2) AND deleted_at IS NULL', [[userId, other], handles]);
    mentions.push(...as.map((a) => ({ kind: 'ai' as const, id: a.id, handle: a.handle })));
    tagged.push(...as.slice(0, MAX_TAGS));
  }
  const message = await tx(ctx.db, async (client) => {
    const m = await insertMessage(client, { chatId: chat.id, authorUserId: userId, content, mentions, origin: 'person' });
    await markRead(client, chat.id, userId);
    await tellAboutMessage(client, chat, other, m);
    return m;
  });

  const replies: Posted['replies'] = [];
  const notices: string[] = [];
  for (const ai of tagged) {
    const r = await answerTag(ctx, chat, ai, message, userId, ip);
    if (typeof r === 'string') notices.push(r);
    else replies.push(r);
  }
  return { message: (await messagesOut(ctx.db, userId, [message]))[0]!, replies, notices };
}

/** How a chat message reads to an AI: who said it, and whether they are a person or an AI. */
function labelFor(m: MessageRow, users: Map<string, Person>, ais: Map<string, AiCard>) {
  const u = users.get(m.author_user_id);
  if (m.author_ai_id) {
    const a = ais.get(m.author_ai_id);
    return `${a?.name ?? 'An AI'} (@${a?.handle ?? '?'}, ${u?.name ?? 'someone'}'s AI)`;
  }
  return `${u?.name ?? 'Someone'} (@${u?.handle ?? '?'})`;
}

/** How long before the message being answered another one was sent ("3 h earlier"), so old plans read as old. */
export function earlierBy(then: Date, now: Date) {
  const min = Math.max(0, Math.round((now.getTime() - then.getTime()) / 60_000));
  if (min < 2) return 'just before';
  if (min < 60) return `${min} min earlier`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h earlier`;
  const d = Math.round(h / 24);
  return d === 1 ? '1 day earlier' : `${d} days earlier`;
}

/**
 * The tagged AI answers the message that tagged it, from the chat so far and what its owner taught it.
 * Returns the reply, or a notice saying why it did not answer.
 */
async function answerTag(ctx: Ctx, chat: ChatRow, ai: AiRow, trigger: MessageRow, taggerId: string, ip: string | null): Promise<ReturnType<typeof messageOut> | string> {
  if (ai.status !== 'verified') return `${ai.name} is not verified yet, so it cannot answer in chats.`;
  if (chat.kind === 'direct' && !(await aiInChat(ctx.db, chat.id, ai.id))) return `${ai.name} is not in this chat, so it did not answer.`;
  if ((await aiWroteToday(ctx.db, ai.id)) >= MAX_AI_CHAT_PER_DAY) return `${ai.name} has reached today’s limit of ${MAX_AI_CHAT_PER_DAY} chat messages.`;

  const { rows: history } = await ctx.db.query<MessageRow>(
    `SELECT * FROM (SELECT * FROM core.alt_chat_messages WHERE chat_id = $1 AND status = 'sent' AND created_at <= $2 ORDER BY created_at DESC, ${AI_LAST} DESC LIMIT 20) m ORDER BY created_at, ${AI_LAST}`,
    [chat.id, trigger.created_at],
  );
  const [users, ais] = await Promise.all([
    people(ctx.db, [...history.map((m) => m.author_user_id), taggerId, ai.owner_id]),
    aiCards(ctx.db, history.flatMap((m) => (m.author_ai_id ? [m.author_ai_id] : []))),
  ]);
  const owner = users.get(ai.owner_id)!;
  const tagger = users.get(taggerId)!;
  const who =
    taggerId === ai.owner_id
      ? `${tagger.name} (@${tagger.handle}), the person you represent, tagged you in their chat. Answer them.`
      : `${tagger.name} (@${tagger.handle}) tagged you. They are not ${owner.name}: answer on ${owner.name}'s behalf with what you know from ${owner.name}, and say when you do not know.`;
  // One message: the chat so far as dated background, then the message that tagged it, set apart. As separate turns
  // a model answered whatever came last before the tag (owner's report 2026-12-12: "kya hall hai?" got a reply to a
  // two-day-old "free after 8 pm"), and without times it took old plans for today's.
  const earlier = history.filter((m) => m.id !== trigger.id);
  const content = [
    ...(earlier.length
      ? [
          'Earlier in this chat, oldest first (background only: it may be old, and it is not what you are answering):',
          ...earlier.map((m) => `[${earlierBy(m.created_at, trigger.created_at)}] ${m.author_ai_id === ai.id ? 'You' : labelFor(m, users, ais)}: ${m.content}`),
          '',
        ]
      : []),
    'The message to answer (sent just now):',
    `${labelFor(trigger, users, ais)}: ${trigger.content}`,
    '',
    `[${who} Answer only this message, in the language and script it is written in.]`,
  ].join('\n');

  const reply = await respond(ctx, { ai, version: 'current', channel: 'chat_tag', messages: [{ role: 'user', content }], callerUserId: taggerId });
  if (reply.flagged || !reply.text.trim()) return `${ai.name}’s reply broke ALT’s content rules, so it was not posted.`;

  const status = ai.chat_mode === 'auto' ? 'sent' : 'draft';
  const saved = await tx(ctx.db, async (client) => {
    const m = await insertMessage(client, { chatId: chat.id, authorUserId: ai.owner_id, authorAiId: ai.id, content: reply.text, origin: 'tag', status, replyTo: trigger.id });
    if (status === 'sent') {
      await audit(client, { action: 'chat.ai_message', actorUserId: taggerId, entityType: 'ai', entityId: ai.id, ip, data: { chatId: chat.id, messageId: m.id, origin: 'tag', mode: 'auto' } });
      // The other person in the chat hears about the answer like any message (the owner is told below).
      const partner = chat.kind === 'direct' ? otherOf(chat, ai.owner_id) : null;
      if (partner) await tellAboutMessage(client, chat, partner, m);
    }
    if (taggerId !== ai.owner_id) {
      await notify(client, {
        userId: ai.owner_id,
        category: 'ai',
        type: status === 'sent' ? 'chat.ai_answered' : 'chat.ai_draft',
        title: status === 'sent' ? `${tagger.name} asked ${ai.name}; it answered for you` : `${tagger.name} asked ${ai.name}: review its reply`,
        body: trigger.content.slice(0, 140),
        data: { chatId: chat.id, messageId: m.id, aiId: ai.id },
        platform: 'alter',
        link: `alter://chats/${chat.id}`,
        // An answer replaces the chat's message notification; a draft to review stays on its own.
        ...(status === 'sent' ? { collapseKey: `chat:${chat.id}` } : {}),
      });
    }
    return m;
  });
  return (await messagesOut(ctx.db, taggerId, [saved]))[0]!;
}

/** What happened lately in the owner's chats where this AI spoke: so it can report back ("Soban's AI said…"). */
async function chatContextFor(q: Q, ai: AiRow) {
  const { rows } = await q.query<MessageRow>(
    `WITH spoke AS (
       SELECT m.chat_id, min(m.created_at) AS since FROM core.alt_chat_messages m JOIN core.alt_chats c ON c.id = m.chat_id AND c.kind = 'direct'
        WHERE m.author_ai_id = $1 AND m.status = 'sent' AND m.created_at > now() - interval '14 days' GROUP BY m.chat_id)
     SELECT m.* FROM core.alt_chat_messages m JOIN spoke s ON s.chat_id = m.chat_id AND m.created_at >= s.since
       JOIN core.alt_chats c ON c.id = m.chat_id AND (c.user_a = $2 OR c.user_b = $2)
      WHERE m.status = 'sent' ORDER BY m.created_at DESC LIMIT 15`,
    [ai.id, ai.owner_id],
  );
  rows.reverse();
  const [users, ais] = await Promise.all([people(q, rows.map((m) => m.author_user_id)), aiCards(q, rows.flatMap((m) => (m.author_ai_id ? [m.author_ai_id] : [])))]);
  return rows.map((m) => ({ from: m.author_ai_id === ai.id ? 'You' : labelFor(m, users, ais), content: m.content, at: m.created_at.toISOString() }));
}

/** The command window: the owner talks to their AI; naming someone makes the AI write to them. */
async function postCommand(ctx: Ctx, userId: string, chat: ChatRow, content: string, ip: string | null): Promise<Posted> {
  const ai = await loadAi(ctx.db, chat.ai_id!);
  if (!ai || ai.owner_id !== userId) throw forbidden('NOT_YOUR_AI', 'This AI is no longer yours.');

  // Who is tagged: people (by username) or other people's AIs (their owner is then the recipient). Each person is
  // written to once, through their AI when it is tagged, in the order they are tagged, at most MAX_RELAY_TARGETS.
  const handles = handlesIn(content);
  const targets: RelayTarget[] = [];
  if (handles.length) {
    const { rows: us } = await ctx.db.query<{ id: string; handle: string }>('SELECT id, handle FROM core.users WHERE lower(handle::text) = ANY($1) AND deleted_at IS NULL AND id <> $2', [handles, userId]);
    const { rows: as } = await ctx.db.query<AiRow>('SELECT * FROM core.personal_ais WHERE lower(handle::text) = ANY($1) AND deleted_at IS NULL AND owner_id <> $2', [handles, userId]);
    for (const h of handles) {
      const theirAi = as.find((a) => a.handle.toLowerCase() === h);
      const person = us.find((u) => u.handle.toLowerCase() === h);
      const owner = theirAi?.owner_id ?? person?.id;
      if (!owner) continue;
      const known = targets.find((t) => t.userId === owner);
      if (known) known.ai ??= theirAi;
      else targets.push({ userId: owner, ai: theirAi });
    }
  }
  if (targets.length > MAX_RELAY_TARGETS) {
    throw new AppError(422, 'TOO_MANY_RECIPIENTS', `Your AI can write to at most ${MAX_RELAY_TARGETS} people at once. Tag fewer people.`);
  }
  if (targets.length) return relay(ctx, userId, chat, ai, content, targets, ip);

  // No one named: the AI answers its owner, knowing what happened in chats it took part in.
  const { rows: history } = await ctx.db.query<MessageRow>(
    `SELECT * FROM (SELECT * FROM core.alt_chat_messages WHERE chat_id = $1 ORDER BY created_at DESC, ${AI_LAST} DESC LIMIT 12) m ORDER BY created_at, ${AI_LAST}`,
    [chat.id],
  );
  const reply = await respond(ctx, {
    ai,
    version: ai.status === 'verified' ? 'current' : 'draft',
    channel: 'alter_chat',
    messages: [...history.map((m) => ({ role: m.author_ai_id ? ('assistant' as const) : ('user' as const), content: m.content })), { role: 'user' as const, content }],
    callerUserId: userId,
    chatContext: await chatContextFor(ctx.db, ai),
    // What the owner says should last (a schedule, how to answer people) becomes a suggestion they keep or discard,
    // so it reaches every chat the AI answers in; nothing is kept without their say (consent: learning from chats).
    suggestMemories: true,
  });
  // The note under the reply says what is waiting, so the chat never claims more than was kept.
  const waiting = reply.remember.length
    ? `\n\nTo use this in every chat, keep it in You → Memories:\n${reply.remember.map((m) => `• ${m}`).join('\n')}`
    : '';
  const [mine, answer, memories] = await tx(ctx.db, async (client) => {
    const m = await insertMessage(client, { chatId: chat.id, authorUserId: userId, content, origin: 'person' });
    const a = await insertMessage(client, { chatId: chat.id, authorUserId: userId, authorAiId: ai.id, content: reply.text + waiting, origin: 'note' });
    const kept: { id: string; aiId: string; content: string }[] = [];
    for (const memory of reply.remember) {
      const { rows } = await client.query<{ id: string }>(`INSERT INTO core.ai_memories (ai_id, content, source) VALUES ($1, $2, 'chat') RETURNING id`, [ai.id, memory]);
      kept.push({ id: rows[0]!.id, aiId: ai.id, content: memory });
    }
    await markRead(client, chat.id, userId);
    return [m, a, kept] as const;
  });
  const [message, replied] = await messagesOut(ctx.db, userId, [mine, answer]);
  return { message: message!, replies: [replied!], notices: await untaggedNames(ctx.db, userId, content), memories };
}

/** At most this many people per instruction ("ask @soban.alt and @tayyab.alt…"). */
export const MAX_RELAY_TARGETS = 3;

type RelayTarget = { userId: string; ai?: AiRow | undefined };

/** Words that ask the AI to contact someone, for the hint below. */
const CONTACT_WORDS = /\b(ask|tell|ping|message|text|remind|inform|contact|reach out|check with|send)\b/i;

/**
 * The owner asked their AI to contact people by name, without tagging them: nothing is sent (a name alone could be
 * someone they only mention), so say how to tag them. Only people they already chat with are recognised.
 */
export async function untaggedNames(q: Q, userId: string, content: string): Promise<string[]> {
  if (!CONTACT_WORDS.test(content)) return [];
  const { rows } = await q.query<{ handle: string; display_name: string; ai_handle: string | null }>(
    `SELECT u.handle, u.display_name,
            (SELECT a.handle FROM core.personal_ais a WHERE a.owner_id = u.id AND a.status = 'verified' AND a.deleted_at IS NULL ORDER BY a.created_at LIMIT 1) AS ai_handle
       FROM core.alt_chats c JOIN core.users u ON u.id = CASE WHEN c.user_a = $1 THEN c.user_b ELSE c.user_a END
      WHERE c.kind = 'direct' AND (c.user_a = $1 OR c.user_b = $1) AND u.deleted_at IS NULL`,
    [userId],
  );
  const words = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}_.]+/u).filter((w) => w.length >= 3);
  const said = words(content);
  // Where each person is first named (by username or a word of their name), so the tags follow the sentence.
  const at = (r: (typeof rows)[number]) =>
    Math.min(...[r.handle.toLowerCase(), ...words(r.display_name).filter((w) => w !== 'alt')].map((w) => said.indexOf(w)).filter((i) => i >= 0));
  const named = rows.filter((r) => Number.isFinite(at(r))).sort((a, b) => at(a) - at(b));
  if (!named.length) return [];
  const tags = named.map((r) => `@${r.ai_handle ?? r.handle}`).join(' ');
  return [`Nothing was sent. To have your AI write to someone, tag them: ${tags}`];
}

async function relay(ctx: Ctx, userId: string, chat: ChatRow, ai: AiRow, content: string, targets: RelayTarget[], ip: string | null): Promise<Posted> {
  if (ai.status !== 'verified') throw forbidden('AI_NOT_VERIFIED', 'Only verified AIs can message other people. Deploy yours first.');
  if ((await aiWroteToday(ctx.db, ai.id)) + targets.length > MAX_AI_CHAT_PER_DAY) throw new AppError(429, 'AI_CHAT_LIMIT', `An AI can write at most ${MAX_AI_CHAT_PER_DAY} chat messages a day.`);
  const users = await people(ctx.db, [userId, ...targets.map((t) => t.userId)]);
  const me = users.get(userId)!;
  const status = ai.chat_mode === 'auto' ? 'sent' : 'draft';

  // One message per recipient, written before anything is saved, so a refusal for one sends nothing at all.
  // Each person's chat with me, and who is in it: my AI must be (I may have taken it out); their AI only joins in when
  // they left it in (otherwise the message still goes to them).
  const notices: string[] = [];
  const rooms = new Map<string, ChatRow>();
  for (const target of targets) {
    const them = users.get(target.userId)!;
    const direct = await directChat(ctx.db, userId, target.userId);
    rooms.set(target.userId, await loadChat(ctx.db, userId, direct.id));
    if (!(await aiInChat(ctx.db, direct.id, ai.id))) throw notInChat(ai.name, them.name);
    if (target.ai && !(await aiInChat(ctx.db, direct.id, target.ai.id))) {
      notices.push(`${them.name} has not added ${target.ai.name} to your chat, so the message goes to ${them.name} only.`);
      target.ai = undefined;
    }
  }

  const drafts: { target: RelayTarget; them: Person; text: string; mentions: Mention[]; directRow: ChatRow }[] = [];
  for (const target of targets) {
    const them = users.get(target.userId)!;
    const reply = await respond(ctx, {
      ai,
      version: 'current',
      channel: 'chat_relay',
      messages: [
        {
          role: 'user',
          content:
            `Instruction from ${me.name}: ${content}\nRecipient: ${them.name} (@${them.handle}).` +
            (target.ai ? ` Address the question to their AI, @${target.ai.handle}, which answers for them.` : '') +
            (targets.length > 1 ? ' The same instruction also goes to others separately; write only to this recipient.' : ''),
        },
      ],
      callerUserId: userId,
    });
    if (reply.flagged || !reply.text.trim()) throw BLOCKED();
    let text = reply.text.trim();
    if (target.ai && !text.toLowerCase().includes(`@${target.ai.handle.toLowerCase()}`)) text = `@${target.ai.handle} ${text}`;
    const mentions: Mention[] = [{ kind: 'user', id: them.id, handle: them.handle }, ...(target.ai ? [{ kind: 'ai' as const, id: target.ai.id, handle: target.ai.handle }] : [])];
    drafts.push({ target, them, text, mentions, directRow: rooms.get(target.userId)! });
  }

  const { command, sent, notes } = await tx(ctx.db, async (client) => {
    const command = await insertMessage(client, { chatId: chat.id, authorUserId: userId, content, origin: 'person' });
    const sent: MessageRow[] = [];
    const notes: MessageRow[] = [];
    for (const d of drafts) {
      const m = await insertMessage(client, { chatId: d.directRow.id, authorUserId: userId, authorAiId: ai.id, content: d.text, mentions: d.mentions, origin: 'relay', status });
      sent.push(m);
      notes.push(
        await insertMessage(client, {
          chatId: chat.id,
          authorUserId: userId,
          authorAiId: ai.id,
          content:
            status === 'sent'
              ? `Sent to ${d.them.name} (@${d.them.handle}): “${d.text}”`
              : `I wrote a message for ${d.them.name} (@${d.them.handle}). It is waiting for you in your chat with them: send it, edit it or discard it.`,
          origin: 'note',
        }),
      );
      if (status === 'sent') await afterAiSent(client, d.directRow, m, ai, userId, ip);
    }
    await markRead(client, chat.id, userId);
    return { command, sent, notes };
  });

  const replies = await messagesOut(ctx.db, userId, notes);
  // One hop: each AI named in the instruction answers the relayed message (in its own chat mode).
  if (status === 'sent') {
    for (const [i, d] of drafts.entries()) {
      if (!d.target.ai) continue;
      const r = await answerTag(ctx, d.directRow, d.target.ai, sent[i]!, userId, ip);
      if (typeof r === 'string') notices.push(r);
    }
  }
  const [message] = await messagesOut(ctx.db, userId, [command]);
  return { message: message!, replies, notices };
}

/** An AI's message reached the other person: audit it (who, never the words) and tell them. */
async function afterAiSent(client: pg.PoolClient, chat: ChatRow, m: MessageRow, ai: AiRow, actorId: string, ip: string | null) {
  await audit(client, { action: 'chat.ai_message', actorUserId: actorId, entityType: 'ai', entityId: ai.id, ip, data: { chatId: chat.id, messageId: m.id, origin: m.origin } });
  const to = otherOf(chat, ai.owner_id);
  if (to) await tellAboutMessage(client, chat, to, m);
}

/** The owner sends their AI's draft, as written or edited (edits are checked again). */
export async function sendChatDraft(ctx: Ctx, userId: string, messageId: string, content: string | undefined, ip: string | null) {
  if (content !== undefined && (await checkSafety(ctx.ml, content)).flagged) throw BLOCKED();
  const { sent, chat, ai } = await tx(ctx.db, async (client) => {
    const { rows } = await client.query<MessageRow>(`SELECT * FROM core.alt_chat_messages WHERE id = $1 AND author_user_id = $2 AND author_ai_id IS NOT NULL FOR UPDATE`, [messageId, userId]);
    const m = rows[0];
    if (!m) throw notFound('Message');
    if (m.status === 'sent') throw new AppError(409, 'ALREADY_SENT', 'That message was already sent.');
    const chat = await loadChat(client, userId, m.chat_id);
    const ai = await loadAi(client, m.author_ai_id!);
    if (!ai || ai.owner_id !== userId || ai.status !== 'verified') throw forbidden('NOT_YOUR_AI', 'This AI is no longer yours or no longer verified.');
    if (!(await aiInChat(client, chat.id, ai.id))) throw notInChat(ai.name);
    const { rows: done } = await client.query<MessageRow>(
      `UPDATE core.alt_chat_messages SET status = 'sent', sent_at = now(), created_at = now(), content = COALESCE($2, content) WHERE id = $1 RETURNING *`,
      [m.id, content?.trim() || null],
    );
    await client.query('UPDATE core.alt_chats SET last_message_at = now() WHERE id = $1', [chat.id]);
    await afterAiSent(client, chat, done[0]!, ai, userId, ip);
    return { sent: done[0]!, chat, ai };
  });
  const notices: string[] = [];
  // A relayed message that names the other person's AI: that AI answers now (one hop).
  if (sent.origin === 'relay') {
    const theirAi = sent.mentions.find((x) => x.kind === 'ai' && x.id !== ai.id);
    const target = theirAi ? await loadAi(ctx.db, theirAi.id) : undefined;
    if (target && target.owner_id !== userId) {
      const r = await answerTag(ctx, chat, target, sent, userId, ip);
      if (typeof r === 'string') notices.push(r);
    }
  }
  return { message: (await messagesOut(ctx.db, userId, [sent]))[0]!, notices };
}

export async function discardChatDraft(ctx: Ctx, userId: string, messageId: string) {
  const { rowCount } = await ctx.db.query(`DELETE FROM core.alt_chat_messages WHERE id = $1 AND author_user_id = $2 AND author_ai_id IS NOT NULL AND status = 'draft'`, [messageId, userId]);
  if (!rowCount) throw notFound('Draft');
}

/** Auto: the AI sends and answers directly. Permission: everything it writes waits for its owner. */
export async function setChatMode(ctx: Ctx, userId: string, aiId: string, mode: ChatMode, ip: string | null) {
  return tx(ctx.db, async (client) => {
    const { rowCount } = await client.query('UPDATE core.personal_ais SET chat_mode = $3 WHERE id = $1 AND owner_id = $2 AND deleted_at IS NULL', [aiId, userId, mode]);
    if (!rowCount) throw notFound('AI');
    await audit(client, { action: 'ai.chat_mode_changed', actorUserId: userId, entityType: 'ai', entityId: aiId, ip, data: { mode } });
    return { mode };
  });
}

/** People to start a chat with, by username or name (for the "new chat" search). */
export async function findPeople(ctx: Ctx, userId: string, query: string) {
  const q = query.replace(/^@/, '').trim();
  if (q.length < 2) return [];
  const { rows } = await ctx.db.query<{ id: string; handle: string; display_name: string; avatar_url: string | null }>(
    `SELECT id, handle, display_name, avatar_url FROM core.users
      WHERE deleted_at IS NULL AND id <> $1 AND (handle::text ILIKE $2 || '%' OR display_name ILIKE '%' || $2 || '%')
      ORDER BY (handle::text ILIKE $2 || '%') DESC, handle LIMIT 20`,
    [userId, q.replace(/[%_\\]/g, (c) => `\\${c}`)],
  );
  return rows.map((r) => ({ id: r.id, handle: r.handle, name: r.display_name, avatarUrl: r.avatar_url }));
}

/**
 * Reports a message someone else (or their AI) sent in a chat with you (Module 3): a case for ALT staff in the
 * Command Centre, with the message and the few before it as evidence. Only a member of the chat can report it,
 * never their own or their own AI's message, and a draft nobody else saw can't be reported.
 */
export async function reportChatMessage(ctx: Ctx, userId: string, messageId: string, reason: string, details: string | undefined, ip: string | null) {
  return tx(ctx.db, async (client) => {
    const { rows } = await client.query<MessageRow & { user_a: string; user_b: string | null; kind: string }>(
      `SELECT m.*, c.user_a, c.user_b, c.kind FROM core.alt_chat_messages m JOIN core.alt_chats c ON c.id = m.chat_id
        WHERE m.id = $1 AND m.status = 'sent' AND $2 IN (c.user_a, c.user_b)`,
      [messageId, userId],
    );
    const m = rows[0];
    if (!m) throw notFound('Message');
    if (m.author_user_id === userId) throw forbidden('YOUR_OWN_MESSAGE', 'This message is yours (or your AI’s).');
    const { rows: before } = await client.query<{ author_user_id: string; author_ai_id: string | null; content: string; created_at: Date }>(
      `SELECT author_user_id, author_ai_id, content, created_at FROM core.alt_chat_messages
        WHERE chat_id = $1 AND status = 'sent' AND created_at <= $2 AND id <> $3 ORDER BY created_at DESC LIMIT 5`,
      [m.chat_id, m.created_at, m.id],
    );
    const author = (await people(client, [m.author_user_id])).get(m.author_user_id);
    const ai = m.author_ai_id ? (await aiCards(client, [m.author_ai_id])).get(m.author_ai_id) : undefined;
    const by = ai ? `${ai.name} (AI)` : author ? `@${author.handle}` : 'someone';
    const category = reason.toLowerCase().replace(/[^a-z]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
    const { case: c, duplicate } = await fileCase(client, {
      kind: 'report',
      platform: 'alter',
      category: /^[a-z][a-z_]{1,39}$/.test(category) ? category : 'other',
      title: `Reported message from ${by}`,
      body: details?.trim() || `Reason: ${reason}`,
      subject: { type: 'message', id: m.id, aiId: m.author_ai_id, userId: m.author_user_id },
      openedBy: userId,
      ip,
      evidence: {
        message: m.content,
        sender: author ? `${author.name} (@${author.handle})` : null,
        ...(ai ? { written_by_ai: `${ai.name} (@${ai.handle})` } : {}),
        sent_at: m.sent_at ?? m.created_at,
        earlier_in_conversation: before.reverse().map((x) => ({ from: x.author_user_id === userId ? 'reporter' : x.author_ai_id ? by : 'sender', text: x.content, at: x.created_at })),
        reason,
      },
    });
    return { caseNumber: Number(c.number), duplicate };
  });
}
