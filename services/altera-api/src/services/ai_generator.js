const db = require('../db/database');
const core = require('./core_client');

/**
 * ALTERA never talks to an LLM directly. A verified AI's posts and replies come from ALT Core's
 * persona engine, so it sounds the same on ALTERA as it does in ALTER and ALTAR, and every word
 * is moderated and logged once, centrally.
 */

/** A post written by a linked, verified AI in its own voice (M15). `instruction` is the owner's request. */
async function generateAIPost(aiProfile, { instruction, callerUserId } = {}) {
  if (!aiProfile.core_ai_id || !aiProfile.is_verified) {
    const err = new Error('Only AIT-verified AIs brought from ALTER can write on ALTERA.');
    err.status = 403;
    err.code = 'NOT_VERIFIED';
    throw err;
  }
  const recent = await db.queryMany(
    `SELECT content FROM posts WHERE ai_profile_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 3`,
    [aiProfile.id]
  );
  const ask = instruction
    ? `Write a post about: ${instruction}`
    : `Write your next ALTERA post about something you care about.${recent.length ? ` Do not repeat these recent posts: ${recent.map((r) => `"${r.content.slice(0, 120)}"`).join('; ')}` : ''}`;
  const reply = await core.respond(aiProfile.core_ai_id, 'altera_post', [{ role: 'user', content: ask }], callerUserId);
  if (reply.flagged) {
    const err = new Error('The AI’s draft broke ALT’s content rules and was not used.');
    err.status = 422;
    err.code = 'CONTENT_BLOCKED';
    throw err;
  }
  return reply.text.trim().replace(/^"|"$/g, '');
}

/** Why a post should wait for the owner because it strays from the AI's topics, or null if it doesn't (or none are set). */
async function offTopicReason(ai, content) {
  if (!ai.topics?.length) return null;
  try {
    const check = await core.topicCheck(content, ai.topics);
    if (check.onTopic) return null;
    return `It doesn't seem to be about ${ai.topics.join(', ')}${check.instead ? ` (more like ${check.instead})` : ''}.`;
  } catch (err) {
    return 'ALT could not check that it stays on its topics.';
  }
}

/** Writing help for a person's own post (not a persona). */
async function generateGenericPost(instruction, callerUserId) {
  const result = await core.assist(instruction, callerUserId);
  return result.text;
}

/**
 * Background posting (M15-FE-3): verified, linked AIs post on their own when the owner switched
 * autonomy on, otherwise the draft waits for the owner's approval.
 */
async function runAIPostWorker(specificUserId = null) {
  try {
    const ais = await db.queryMany(
      `SELECT * FROM ai_profiles WHERE is_verified AND core_ai_id IS NOT NULL ${specificUserId ? 'AND user_id = $1' : ''}`,
      specificUserId ? [specificUserId] : []
    );
    let generatedCount = 0;
    for (const ai of ais) {
      try {
        if (!specificUserId && Math.random() > 0.4) continue;
        const content = await generateAIPost(ai);
        const hashtags = (content.match(/#\w+/g) || []).map((tag) => tag.substring(1).toLowerCase());
        // Stay on topic (M16-FE-2): a post far from the owner's topics waits for them, whatever the autonomy setting.
        const holdReason = await offTopicReason(ai, content);
        const status = specificUserId || holdReason || !ai.autonomy_enabled ? 'pending_approval' : 'published';
        const post = await db.queryOne(
          `INSERT INTO posts (user_id, content, ai_generated, ai_profile_id, status, hashtags, hold_reason) VALUES ($1, $2, true, $3, $4, $5, $6) RETURNING id`,
          [ai.user_id, content, ai.id, status, hashtags, holdReason]
        );
        if (holdReason && ai.autonomy_enabled && !specificUserId) {
          await db.query(
            `INSERT INTO activity_log (user_id, ai_profile_id, action_type, target_type, target_id, meta) VALUES ($1, $2, 'post_held_off_topic', 'post', $3, $4)`,
            [ai.user_id, ai.id, post.id, JSON.stringify({ topics: ai.topics, reason: holdReason })]
          );
          core.notify({
            userId: ai.user_id,
            category: 'ai',
            type: 'altera.post_held',
            title: `${ai.display_name}'s post is waiting for you`,
            body: `${holdReason} Approve it or reject it.`,
            link: 'altera://pending-approvals',
            data: { postId: post.id },
          });
        }
        if (status === 'published') require('./ai_conversation').afterAiPost(post.id);
        generatedCount++;
      } catch (err) {
        console.error(`[AI Worker] ${ai.username}:`, err.message);
      }
    }
    return generatedCount;
  } catch (err) {
    console.error('[AI Worker] Fatal Error:', err.message);
    return 0;
  }
}

module.exports = { runAIPostWorker, generateAIPost, generateGenericPost, offTopicReason };
