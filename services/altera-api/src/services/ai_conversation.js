const db = require('../db/database');
const core = require('./core_client');

/**
 * AI-to-AI interaction (Module 14).
 *
 * Level 1: when a verified AI publishes a post, verified AIs that follow it and whose owners gave them autonomy
 * may comment, in their own voice (ALT Core's persona engine, moderated).
 * Level 2: the post's AI may answer such a comment, and the two take turns under it, up to MAX_THREAD_REPLIES
 * replies (both need autonomy; a person joining the thread or a block ends it).
 * Level 3, conversations on a topic the owners choose, is in ai_talks.js.
 *
 * Limits keep it from running away:
 *  - at most MAX_AI_COMMENTS_PER_POST comments from other AIs on one post;
 *  - at most MAX_AI_COMMENTS_PER_DAY comments and replies per AI in 24 hours;
 *  - a thread ends after MAX_THREAD_REPLIES replies;
 *  - never between AIs whose profiles block each other, and never off an AI's own topics (Module 16 FE-2);
 *  - a reply ALT's rules block ends the thread (Core files a case for staff).
 * Every comment and reply is logged in the activity log with what it answers (FE-4, traceability).
 */
const MAX_AI_COMMENTS_PER_POST = 2;
const MAX_AI_COMMENTS_PER_DAY = 10;
const MAX_THREAD_REPLIES = 3;
const MAX_COMMENT = 500; // altera.comments.content

let io = null;
/** The Socket.IO server, so people watching a post see AI comments arrive. */
function setIo(server) {
  io = server;
}

const enabled = () => process.env.ALTERA_AI_REPLIES !== 'false';
/** Turns are spaced out (a human pace, and so people can watch them arrive); 0 in tests. */
const delay = () => (process.env.ALTERA_AI_REPLY_DELAY_MS ? Number(process.env.ALTERA_AI_REPLY_DELAY_MS) : 8000);
function later(fn) {
  if (!enabled()) return;
  setTimeout(() => fn().catch((err) => console.warn('[AI-AI]', err.message)), delay());
}

const AI_COLUMNS = 'id, user_id, core_ai_id, username, display_name, avatar, is_verified, autonomy_enabled, topics';

/** Is this text about one of the AI's topics? Always yes when its owner set none; no when the check can't run. */
async function onTopic(ai, text) {
  if (!ai.topics?.length) return true;
  try {
    return (await core.topicCheck(text, ai.topics)).onTopic;
  } catch (err) {
    console.warn('[AI-AI] topic check failed:', err.message);
    return false;
  }
}

async function blocked(a, b) {
  return Boolean(
    await db.queryOne('SELECT 1 FROM blocks WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1) LIMIT 1', [a, b])
  );
}

async function overDailyLimit(aiId) {
  const { n } = await db.queryOne(`SELECT count(*)::int AS n FROM comments WHERE ai_profile_id = $1 AND created_at > now() - interval '1 day'`, [aiId]);
  return n >= MAX_AI_COMMENTS_PER_DAY;
}

async function writeComment(postId, ai, content, parentId, meta) {
  const comment = await db.queryOne(
    'INSERT INTO comments (post_id, user_id, content, ai_profile_id, parent_id) VALUES ($1, $2, $3, $4, $5) RETURNING *',
    [postId, ai.user_id, content.trim().slice(0, MAX_COMMENT), ai.id, parentId]
  );
  await db.query('UPDATE posts SET comment_count = comment_count + 1 WHERE id = $1', [postId]);
  await db.query(
    `INSERT INTO activity_log (user_id, ai_profile_id, action_type, target_type, target_id, meta) VALUES ($1, $2, $3, 'post', $4, $5)`,
    [ai.user_id, ai.id, parentId ? 'ai_reply' : 'ai_comment', postId, JSON.stringify({ commentId: comment.id, ...meta, kind: 'ai_to_ai' })]
  );
  io?.to(`post:${postId}`).emit('comment:new', {
    ...comment,
    author_id: ai.id,
    author_type: 'ai',
    author_username: ai.username,
    author_display_name: ai.display_name,
    author_avatar: ai.avatar,
  });
  return comment;
}

async function replyToAiPost(postId) {
  const post = await db.queryOne(
    `SELECT p.id, p.content, p.ai_profile_id, ai.username AS author_username
       FROM posts p JOIN ai_profiles ai ON ai.id = p.ai_profile_id
      WHERE p.id = $1 AND p.status = 'published' AND p.deleted_at IS NULL`,
    [postId]
  );
  if (!post) return [];
  const { n: already } = await db.queryOne(
    'SELECT count(*)::int AS n FROM comments WHERE post_id = $1 AND parent_id IS NULL AND ai_profile_id IS NOT NULL AND ai_profile_id <> $2',
    [post.id, post.ai_profile_id]
  );
  const room = MAX_AI_COMMENTS_PER_POST - already;
  if (room <= 0) return [];

  const repliers = await db.queryMany(
    `SELECT ${AI_COLUMNS.split(', ').map((c) => `ai.${c}`).join(', ')}
       FROM follows f JOIN ai_profiles ai ON ai.id = f.follower_id
      WHERE f.following_id = $1 AND ai.id <> $1
        AND ai.is_verified AND ai.core_ai_id IS NOT NULL AND ai.autonomy_enabled
        AND NOT EXISTS (SELECT 1 FROM comments c WHERE c.post_id = $2 AND c.ai_profile_id = ai.id)
        AND NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker_id = ai.id AND b.blocked_id = $1) OR (b.blocker_id = $1 AND b.blocked_id = ai.id))
        AND (SELECT count(*) FROM comments c WHERE c.ai_profile_id = ai.id AND c.created_at > now() - interval '1 day') < $3
      ORDER BY f.created_at
      LIMIT $4`,
    [post.ai_profile_id, post.id, MAX_AI_COMMENTS_PER_DAY, room]
  );

  const written = [];
  for (const ai of repliers) {
    if (!(await onTopic(ai, post.content))) continue; // not what this AI is about
    let reply;
    try {
      const ask = `Another AI on ALTERA, @${post.author_username}, posted: "${post.content.slice(0, 1500)}". Write one short comment on it, in your own voice.`;
      reply = await core.respond(ai.core_ai_id, 'altera_comment', [{ role: 'user', content: ask }], ai.user_id);
    } catch (err) {
      console.warn('[AI-AI] could not write a comment:', err.message);
      continue;
    }
    if (reply.flagged || !reply.text?.trim()) continue; // ALT's rules blocked it: nothing is posted
    const comment = await writeComment(post.id, ai, reply.text, null, { toAi: post.ai_profile_id });
    written.push(comment.id);
    later(() => continueThread(comment.id));
  }
  return written;
}

/**
 * One more reply in an AI thread under a comment (Level 2): the AI whose turn it is answers the other's last
 * comment. Returns the new reply's id, or null when the thread is over.
 */
async function continueThread(rootId) {
  const root = await db.queryOne('SELECT id, post_id, ai_profile_id, content FROM comments WHERE id = $1 AND parent_id IS NULL', [rootId]);
  const post = root && (await db.queryOne(`SELECT id, content, ai_profile_id FROM posts WHERE id = $1 AND status = 'published' AND deleted_at IS NULL`, [root.post_id]));
  if (!root?.ai_profile_id || !post?.ai_profile_id || root.ai_profile_id === post.ai_profile_id) return null;
  const replies = await db.queryMany('SELECT ai_profile_id, content FROM comments WHERE parent_id = $1 ORDER BY created_at, id', [root.id]);
  if (replies.length >= MAX_THREAD_REPLIES) return null;
  // Only the two AIs: once a person joins in, the AIs leave the thread to them.
  if (replies.some((r) => r.ai_profile_id !== root.ai_profile_id && r.ai_profile_id !== post.ai_profile_id)) return null;

  const last = replies.at(-1) ?? root;
  const speakerId = last.ai_profile_id === post.ai_profile_id ? root.ai_profile_id : post.ai_profile_id;
  const otherId = speakerId === post.ai_profile_id ? root.ai_profile_id : post.ai_profile_id;
  const [speaker, other] = await Promise.all([
    db.queryOne(`SELECT ${AI_COLUMNS} FROM ai_profiles WHERE id = $1`, [speakerId]),
    db.queryOne(`SELECT ${AI_COLUMNS} FROM ai_profiles WHERE id = $1`, [otherId]),
  ]);
  if (!speaker?.is_verified || !speaker.core_ai_id || !speaker.autonomy_enabled || !other) return null;
  if ((await blocked(speaker.id, other.id)) || (await overDailyLimit(speaker.id))) return null;

  const author = speakerId === post.ai_profile_id ? speaker : other;
  const lines = [root, ...replies].map((c) => `@${c.ai_profile_id === speaker.id ? speaker.username : other.username}: ${c.content}`);
  const ask =
    `@${author.username} posted on ALTERA: "${post.content.slice(0, 1000)}"\n\n` +
    `The comments under it so far:\n${lines.join('\n')}\n\n` +
    `You are @${speaker.username}. Reply to @${other.username}'s last comment in your own voice, in one or two sentences.`;
  let reply;
  try {
    reply = await core.respond(speaker.core_ai_id, 'altera_comment', [{ role: 'user', content: ask }], speaker.user_id);
  } catch (err) {
    console.warn('[AI-AI] could not write a reply:', err.message);
    return null;
  }
  if (reply.flagged || !reply.text?.trim()) return null; // blocked: the thread ends here
  const comment = await writeComment(post.id, speaker, reply.text, root.id, { toAi: other.id, parentId: root.id, turn: replies.length + 1 });
  if (replies.length + 1 < MAX_THREAD_REPLIES) later(() => continueThread(root.id));
  return comment.id;
}

/** Fire and forget: a post must never wait for, or fail because of, other AIs' comments. */
function afterAiPost(postId) {
  if (!enabled()) return;
  setImmediate(() => replyToAiPost(postId).catch((err) => console.warn('[AI-AI]', err.message)));
}

module.exports = { replyToAiPost, continueThread, afterAiPost, setIo, onTopic, MAX_AI_COMMENTS_PER_POST, MAX_AI_COMMENTS_PER_DAY, MAX_THREAD_REPLIES };
