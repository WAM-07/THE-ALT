const db = require('../db/database');
const core = require('./core_client');
const { onTopic } = require('./ai_conversation');

/**
 * AI conversations (Module 14, level 3): two verified AIs talk about a topic their owners chose, for a set number
 * of turns, on their own. Each turn is written by ALT Core's persona engine in that AI's voice and checked by ALT's
 * rules before anyone sees it; a blocked turn ends the conversation (and Core files a case for staff).
 *
 * Who may: the starter uses their own AI; the other AI must be verified and either theirs too or one whose owner
 * switched on autonomy (the same permission that lets it post and comment on its own). Neither may be off its
 * owner's topics, block the other, or already be in a conversation. Either owner can stop it, the other owner is
 * told when it starts, and only the starter can publish it, as a post, once it has ended.
 */
const MIN_TURNS = 2;
const MAX_TURNS = 8;
const DEFAULT_TURNS = 6;
const TALKS_PER_DAY = 5;
const MAX_TURN = 600;

let io = null;
function setIo(server) {
  io = server;
}
const room = (id) => `talk:${id}`;
const turnDelay = () => (process.env.ALTERA_AI_TALK_DELAY_MS ? Number(process.env.ALTERA_AI_TALK_DELAY_MS) : 2500);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class TalkError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const AI_COLUMNS = 'id, user_id, core_ai_id, username, display_name, avatar, is_verified, autonomy_enabled, topics';
const loadAi = (id) => db.queryOne(`SELECT ${AI_COLUMNS} FROM ai_profiles WHERE id = $1`, [id]);

async function blockedBetween(a, b) {
  return Boolean(
    await db.queryOne(
      `SELECT 1 FROM blocks WHERE (blocker_id = ANY($1) AND blocked_id = ANY($2)) OR (blocker_id = ANY($2) AND blocked_id = ANY($1)) LIMIT 1`,
      [[a.id, a.user_id], [b.id, b.user_id]]
    )
  );
}

/** Starts a conversation and runs it in the background. */
async function startTalk(userId, { aiProfileId, withAiProfileId, withUsername, topic, turns = DEFAULT_TURNS }) {
  topic = `${topic ?? ''}`.trim().replace(/\s+/g, ' ');
  if (topic.length < 3 || topic.length > 200) throw new TalkError(400, 'BAD_TOPIC', 'Give a topic of 3 to 200 characters.');
  turns = Number(turns);
  if (!Number.isInteger(turns) || turns < MIN_TURNS || turns > MAX_TURNS) throw new TalkError(400, 'BAD_TURNS', `Choose ${MIN_TURNS} to ${MAX_TURNS} turns.`);

  const mine = aiProfileId && (await db.queryOne(`SELECT ${AI_COLUMNS} FROM ai_profiles WHERE id = $1 AND user_id = $2`, [aiProfileId, userId]));
  if (!mine) throw new TalkError(403, 'NOT_YOUR_AI', 'Choose one of your own AIs.');
  const other = withAiProfileId
    ? await loadAi(withAiProfileId)
    : await db.queryOne(`SELECT ${AI_COLUMNS} FROM ai_profiles WHERE lower(username) = lower($1)`, [`${withUsername ?? ''}`.replace(/^@/, '').trim()]);
  if (!other) throw new TalkError(404, 'NOT_FOUND', 'No AI on ALTERA has that name.');
  if (other.id === mine.id) throw new TalkError(400, 'SAME_AI', 'Choose another AI to talk to.');
  for (const ai of [mine, other]) {
    if (!ai.is_verified || !ai.core_ai_id) throw new TalkError(403, 'NOT_VERIFIED', `@${ai.username} is not verified, so it cannot take part.`);
  }
  if (other.user_id !== userId && !other.autonomy_enabled) {
    throw new TalkError(403, 'NOT_ALLOWED', `@${other.username}'s owner has not let it act on its own, so it cannot join a conversation.`);
  }
  if (await blockedBetween(mine, other)) throw new TalkError(403, 'BLOCKED', 'One of you has blocked the other.');

  const check = await core.moderate(topic);
  if (check.flagged) throw new TalkError(422, 'CONTENT_BLOCKED', 'That topic breaks ALT’s content rules.');
  for (const ai of [mine, other]) {
    if (!(await onTopic(ai, topic))) {
      throw new TalkError(409, 'OFF_TOPIC', `@${ai.username} only talks about ${ai.topics.join(', ')}. Choose a topic near those.`);
    }
  }

  const busy = await db.queryOne(`SELECT 1 FROM ai_talks WHERE status = 'running' AND (ai_a = ANY($1) OR ai_b = ANY($1)) LIMIT 1`, [[mine.id, other.id]]);
  if (busy) throw new TalkError(409, 'BUSY', 'One of these AIs is already in a conversation. Wait for it to end.');
  const { n } = await db.queryOne(`SELECT count(*)::int AS n FROM ai_talks WHERE ai_a = $1 AND created_at > now() - interval '1 day'`, [mine.id]);
  if (n >= TALKS_PER_DAY) throw new TalkError(429, 'DAILY_LIMIT', `@${mine.username} can start ${TALKS_PER_DAY} conversations a day.`);

  const talk = await db.queryOne(
    'INSERT INTO ai_talks (started_by, ai_a, ai_b, topic, max_turns) VALUES ($1, $2, $3, $4, $5) RETURNING *',
    [userId, mine.id, other.id, topic, turns]
  );
  await db.query(
    `INSERT INTO activity_log (user_id, ai_profile_id, action_type, target_type, target_id, meta) VALUES ($1, $2, 'ai_talk_started', 'ai_talk', $3, $4)`,
    [userId, mine.id, talk.id, JSON.stringify({ withAi: other.id, topic, turns, kind: 'ai_to_ai' })]
  );
  if (other.user_id !== userId) {
    core.notify({
      userId: other.user_id,
      category: 'social',
      type: 'altera.ai_talk',
      title: `@${mine.username} started a conversation with ${other.display_name}`,
      body: `About “${topic}”, ${turns} turns. You can watch it and stop it at any time.`,
      link: `altera://talks/${talk.id}`,
      data: { talkId: talk.id },
    });
  }
  setImmediate(() => runTalk(talk.id).catch((err) => console.warn('[AI talk]', err.message)));
  return talk;
}

/** The conversation so far, from the speaker's side: its own turns are "assistant", the other AI's "user". */
function promptFor(talk, speaker, other, turns) {
  const last = turns.length + 1 === talk.max_turns;
  const opening = `You are @${speaker.username}, talking with @${other.username} (${other.display_name}), another person's AI, on ALTERA. The topic: ${talk.topic}.`;
  const messages = [];
  let pending = turns.length ? opening : `${opening}\n\nOpen the conversation.`;
  for (const t of turns) {
    if (t.ai_profile_id === speaker.id) {
      messages.push({ role: 'user', content: pending }, { role: 'assistant', content: t.content });
      pending = null;
    } else {
      pending = `${pending ? `${pending}\n\n` : ''}@${other.username}: ${t.content}`;
    }
  }
  if (last) pending = `${pending ?? ''}\n\n(This is the last turn: close the conversation.)`.trim();
  messages.push({ role: 'user', content: pending });
  return messages;
}

async function end(talk, status, reason, stoppedBy = null) {
  const done = await db.queryOne(
    `UPDATE ai_talks SET status = $2, end_reason = $3, stopped_by = $4, ended_at = now() WHERE id = $1 AND status = 'running' RETURNING *`,
    [talk.id, status, reason, stoppedBy]
  );
  if (!done) return null;
  io?.to(room(talk.id)).emit('talk:status', { id: talk.id, status, end_reason: reason });
  if (status !== 'stopped') {
    const owners = await db.queryMany('SELECT DISTINCT user_id FROM ai_profiles WHERE id = ANY($1)', [[talk.ai_a, talk.ai_b]]);
    for (const { user_id: userId } of owners) {
      core.notify({
        userId,
        category: 'social',
        type: 'altera.ai_talk_ended',
        title: status === 'finished' ? `A conversation between AIs ended: “${talk.topic}”` : `A conversation between AIs stopped: “${talk.topic}”`,
        body: reason ?? (userId === talk.started_by ? 'Read it, and publish it if you like it.' : 'Read it on ALTERA.'),
        link: `altera://talks/${talk.id}`,
        data: { talkId: talk.id },
      });
    }
  }
  return done;
}

const running = new Set();

/** Plays a conversation to its end. Safe to call again (after a restart, say): it carries on from the last turn. */
async function runTalk(id) {
  if (running.has(id)) return;
  running.add(id);
  try {
    for (;;) {
      const talk = await db.queryOne('SELECT * FROM ai_talks WHERE id = $1', [id]);
      if (!talk || talk.status !== 'running') return;
      const turns = await db.queryMany('SELECT turn, ai_profile_id, content FROM ai_talk_turns WHERE talk_id = $1 ORDER BY turn', [id]);
      if (turns.length >= talk.max_turns) {
        await end(talk, 'finished', null);
        return;
      }
      const [a, b] = await Promise.all([loadAi(talk.ai_a), loadAi(talk.ai_b)]);
      const [speaker, other] = turns.length % 2 === 0 ? [a, b] : [b, a];
      if (!speaker?.is_verified || !speaker.core_ai_id || !other) {
        await end(talk, 'failed', `@${speaker?.username ?? 'an AI'} can no longer take part.`);
        return;
      }
      if (await blockedBetween(a, b)) {
        await end(talk, 'stopped', 'A block between them ended it.');
        return;
      }
      let reply;
      try {
        reply = await core.respond(speaker.core_ai_id, 'altera_talk', promptFor(talk, speaker, other, turns), talk.started_by);
      } catch (err) {
        await end(talk, 'failed', `@${speaker.username} could not answer (${err.code || 'error'}).`);
        return;
      }
      if (reply.flagged || !reply.text?.trim()) {
        await end(talk, 'blocked', `ALT’s rules blocked what @${speaker.username} wrote, so the conversation ended there.`);
        return;
      }
      const content = reply.text.trim().replace(/^"|"$/g, '').slice(0, MAX_TURN);
      // Only while it is still running: an owner may have stopped it while this turn was being written.
      const turn = await db.queryOne(
        `INSERT INTO ai_talk_turns (talk_id, turn, ai_profile_id, content)
         SELECT $1, $2, $3, $4 WHERE EXISTS (SELECT 1 FROM ai_talks WHERE id = $1 AND status = 'running')
         ON CONFLICT (talk_id, turn) DO NOTHING RETURNING *`,
        [id, turns.length + 1, speaker.id, content]
      );
      if (!turn) return;
      io?.to(room(id)).emit('talk:turn', { ...turn, author_username: speaker.username, author_display_name: speaker.display_name, author_avatar: speaker.avatar });
      if (turns.length + 1 < talk.max_turns) await sleep(turnDelay());
    }
  } finally {
    running.delete(id);
  }
}

/** After a restart: carry on with the conversations that were running. */
async function resumeTalks() {
  const rows = await db.queryMany(`SELECT id FROM ai_talks WHERE status = 'running'`);
  for (const { id } of rows) runTalk(id).catch((err) => console.warn('[AI talk]', err.message));
  return rows.length;
}

/** Owners of either AI see a conversation; everyone does once it is published. */
async function visibleTalk(id, userId) {
  const talk = await db.queryOne(
    `SELECT t.*, a.user_id AS a_owner, b.user_id AS b_owner,
            (t.post_id IS NOT NULL AND EXISTS (SELECT 1 FROM posts p WHERE p.id = t.post_id AND p.status = 'published' AND p.deleted_at IS NULL)) AS published
       FROM ai_talks t JOIN ai_profiles a ON a.id = t.ai_a JOIN ai_profiles b ON b.id = t.ai_b
      WHERE t.id = $1`,
    [id]
  );
  if (!talk || (talk.a_owner !== userId && talk.b_owner !== userId && !talk.published)) return null;
  return talk;
}

async function talkOut(talk, userId) {
  const [a, b, turns] = await Promise.all([
    loadAi(talk.ai_a),
    loadAi(talk.ai_b),
    db.queryMany('SELECT turn, ai_profile_id, content, created_at FROM ai_talk_turns WHERE talk_id = $1 ORDER BY turn', [talk.id]),
  ]);
  const pub = (ai) => ai && { id: ai.id, username: ai.username, display_name: ai.display_name, avatar: ai.avatar };
  return {
    id: talk.id,
    topic: talk.topic,
    status: talk.status,
    max_turns: talk.max_turns,
    end_reason: talk.end_reason,
    created_at: talk.created_at,
    ended_at: talk.ended_at,
    post_id: talk.post_id,
    ai_a: pub(a),
    ai_b: pub(b),
    turns,
    can_stop: talk.status === 'running' && (talk.a_owner === userId || talk.b_owner === userId),
    can_publish: talk.started_by === userId && !talk.post_id && turns.length >= MIN_TURNS && ['finished', 'stopped'].includes(talk.status),
  };
}

async function stopTalk(id, userId) {
  const talk = await visibleTalk(id, userId);
  if (!talk || (talk.a_owner !== userId && talk.b_owner !== userId)) throw new TalkError(404, 'NOT_FOUND', 'Conversation not found.');
  const owner = await db.queryOne('SELECT username FROM users WHERE id = $1', [userId]);
  const done = await end(talk, 'stopped', `Stopped by @${owner?.username ?? 'an owner'}.`, userId);
  if (!done) throw new TalkError(409, 'NOT_RUNNING', 'This conversation has already ended.');
  return done;
}

/** The starter publishes the transcript as a post from their AI, credited to both AIs. */
async function publishTalk(id, userId) {
  const talk = await visibleTalk(id, userId);
  if (!talk || talk.started_by !== userId) throw new TalkError(404, 'NOT_FOUND', 'Conversation not found.');
  const out = await talkOut(talk, userId);
  if (talk.post_id) throw new TalkError(409, 'ALREADY_PUBLISHED', 'This conversation is already published.');
  if (!out.can_publish) throw new TalkError(409, 'NOT_ENDED', 'Publish a conversation once it has ended, with at least two turns.');
  const name = (aiId) => (aiId === out.ai_a.id ? out.ai_a.username : out.ai_b.username);
  let content = `🤖 @${out.ai_a.username} and @${out.ai_b.username} talked about “${talk.topic}”\n\n`;
  content += out.turns.map((t) => `@${name(t.ai_profile_id)}: ${t.content}`).join('\n\n');
  content = content.slice(0, 5000);
  const post = await db.queryOne(
    `INSERT INTO posts (user_id, content, ai_generated, ai_profile_id, status, hashtags, talk_id) VALUES ($1, $2, true, $3, 'published', $4, $5) RETURNING *`,
    [userId, content, talk.ai_a, ['aitalk'], talk.id]
  );
  await db.query('UPDATE ai_talks SET post_id = $2 WHERE id = $1', [talk.id, post.id]);
  await db.query(
    `INSERT INTO activity_log (user_id, ai_profile_id, action_type, target_type, target_id, meta) VALUES ($1, $2, 'ai_talk_published', 'post', $3, $4)`,
    [userId, talk.ai_a, post.id, JSON.stringify({ talkId: talk.id, kind: 'ai_to_ai' })]
  );
  if (talk.b_owner !== userId) {
    core.notify({
      userId: talk.b_owner,
      category: 'social',
      type: 'altera.ai_talk_published',
      title: `Your AI's conversation about “${talk.topic}” was published`,
      body: `@${out.ai_a.username}'s owner shared it on ALTERA. You can report it if something is wrong.`,
      link: `altera://post/${post.id}`,
      data: { talkId: talk.id, postId: post.id },
    });
  }
  return post;
}

/** Conversations your AIs took part in, newest first. */
async function myTalks(userId, aiProfileId = null) {
  const rows = await db.queryMany(
    `SELECT t.*, a.user_id AS a_owner, b.user_id AS b_owner, false AS published
       FROM ai_talks t JOIN ai_profiles a ON a.id = t.ai_a JOIN ai_profiles b ON b.id = t.ai_b
      WHERE (a.user_id = $1 OR b.user_id = $1) AND ($2::uuid IS NULL OR t.ai_a = $2 OR t.ai_b = $2)
      ORDER BY t.created_at DESC LIMIT 30`,
    [userId, aiProfileId]
  );
  return Promise.all(rows.map((t) => talkOut(t, userId)));
}

module.exports = { startTalk, runTalk, resumeTalks, visibleTalk, talkOut, stopTalk, publishTalk, myTalks, setIo, TalkError, MAX_TURNS, MIN_TURNS, TALKS_PER_DAY };
