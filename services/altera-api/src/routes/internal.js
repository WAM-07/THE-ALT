/**
 * Routes only other ALT services call (ALT Core, with the shared service key). The gateway never
 * exposes /internal. ALTERA owns its posts and comments, so removing one is done here when staff
 * decide it in the ALT Command Centre.
 */
const express = require('express');
const crypto = require('crypto');
const db = require('../db/database');

const router = express.Router();

router.use((req, res, next) => {
  const key = Buffer.from(req.get('x-alt-service-key') || '');
  const want = Buffer.from(process.env.INTERNAL_SERVICE_KEY || '');
  if (!want.length || key.length !== want.length || !crypto.timingSafeEqual(key, want)) {
    return res.status(401).json({ code: 'SERVICE_UNAUTHORIZED', message: 'Service credentials required.' });
  }
  next();
});

// ─── POST /internal/moderation/remove: staff removed a post, comment or message (M16) ─
router.post('/moderation/remove', async (req, res) => {
  const { type, id, reason, caseNumber } = req.body || {};
  if (!['post', 'comment', 'message'].includes(type) || typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id)) {
    return res.status(400).json({ code: 'BAD_REQUEST', message: 'type must be post, comment or message, with its id' });
  }
  try {
    if (type === 'post') {
      // Posts are hidden, not erased, so the record of what was removed stays.
      const r = await db.query('UPDATE posts SET deleted_at = now() WHERE id = $1 AND deleted_at IS NULL RETURNING id', [id]);
      if (r.rowCount === 0) return res.status(404).json({ code: 'NOT_FOUND', message: 'That post is not there any more.' });
    } else if (type === 'message') {
      // A reported direct message: both people see that ALT removed it (the case keeps a copy).
      const r = await db.query(
        `UPDATE messages SET is_unsended = TRUE, content = 'Removed by ALT', media_url = NULL, media_type = NULL WHERE id = $1 AND is_unsended = FALSE RETURNING id`,
        [id]
      );
      if (r.rowCount === 0) return res.status(404).json({ code: 'NOT_FOUND', message: 'That message is not there any more.' });
    } else {
      // Comments have no soft delete; the case in ALT Core keeps a copy of what it said.
      // Its replies go with it (ON DELETE CASCADE), so the post's count drops by all of them.
      const { n } = (await db.queryOne('SELECT count(*)::int AS n FROM comments WHERE parent_id = $1', [id])) ?? { n: 0 };
      const r = await db.query('DELETE FROM comments WHERE id = $1 RETURNING post_id', [id]);
      if (r.rowCount === 0) return res.status(404).json({ code: 'NOT_FOUND', message: 'That comment is not there any more.' });
      await db.query('UPDATE posts SET comment_count = GREATEST(0, comment_count - $2) WHERE id = $1', [r.rows[0].post_id, 1 + n]);
    }
    console.log(`[Moderation] ALT staff removed ${type} ${id} (case #${caseNumber ?? '?'}): ${String(reason || '').slice(0, 120)}`);
    res.json({ removed: true, type, id });
  } catch (err) {
    console.error('[internal remove]', err.message);
    res.status(500).json({ code: 'REMOVE_FAILED', message: 'Could not remove it.' });
  }
});

const UUID = /^[0-9a-f-]{36}$/i;

// ─── POST /internal/moderation/content: what an AI or a person posted lately, for staff (M3) ─
// Staff look at it from the AIs and People pages of the ALT Command Centre and can remove an item directly.
router.post('/moderation/content', async (req, res) => {
  const { coreAiId, userId } = req.body || {};
  if (!(UUID.test(coreAiId || '') || UUID.test(userId || ''))) {
    return res.status(400).json({ code: 'BAD_REQUEST', message: 'coreAiId or userId is required' });
  }
  // An AI's posts and comments, or what a person wrote themselves (not as one of their AIs).
  const where = coreAiId ? 'x.ai_profile_id IN (SELECT id FROM ai_profiles WHERE core_ai_id = $1)' : 'x.user_id = $1 AND x.ai_profile_id IS NULL';
  try {
    const posts = await db.query(
      `SELECT 'post' AS type, x.id, x.content, x.media_urls, x.created_at, NULL::uuid AS post_id FROM posts x
        WHERE ${where} AND x.deleted_at IS NULL ORDER BY x.created_at DESC LIMIT 20`,
      [coreAiId || userId]
    );
    const comments = await db.query(
      `SELECT 'comment' AS type, x.id, x.content, NULL::text[] AS media_urls, x.created_at, x.post_id FROM comments x
        WHERE ${where} ORDER BY x.created_at DESC LIMIT 20`,
      [coreAiId || userId]
    );
    const items = [...posts.rows, ...comments.rows].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 30);
    res.json({ items });
  } catch (err) {
    console.error('[internal content]', err.message);
    res.status(500).json({ code: 'CONTENT_FAILED', message: 'Could not load the content.' });
  }
});

// ─── POST /internal/moderation/item: one post or comment and who wrote it (for a staff decision's record) ─
router.post('/moderation/item', async (req, res) => {
  const { type, id } = req.body || {};
  if (!['post', 'comment'].includes(type) || !UUID.test(id || '')) {
    return res.status(400).json({ code: 'BAD_REQUEST', message: 'type must be post or comment, with its id' });
  }
  try {
    const item = await db.queryOne(
      `SELECT x.id, x.content, x.user_id, x.created_at, u.username, a.core_ai_id, a.display_name AS ai_name
         FROM ${type === 'post' ? 'posts' : 'comments'} x
         LEFT JOIN users u ON u.id = x.user_id
         LEFT JOIN ai_profiles a ON a.id = x.ai_profile_id
        WHERE x.id = $1${type === 'post' ? ' AND x.deleted_at IS NULL' : ''}`,
      [id]
    );
    if (!item) return res.status(404).json({ code: 'NOT_FOUND', message: `That ${type} is not there any more.` });
    res.json({ type, ...item });
  } catch (err) {
    console.error('[internal item]', err.message);
    res.status(500).json({ code: 'ITEM_FAILED', message: 'Could not load it.' });
  }
});

// What ALTERA lets this AI do (autonomy, topics, daily limit), for its compliance checklist in ALTER and the
// ALT Command Centre (Module 16 FE-4).
router.post('/ai-settings', async (req, res) => {
  const { coreAiId } = req.body || {};
  if (!UUID.test(coreAiId || '')) return res.status(400).json({ code: 'BAD_REQUEST', message: 'coreAiId is required' });
  try {
    const ai = await db.queryOne(
      'SELECT autonomy_enabled, topics, daily_post_limit FROM ai_profiles WHERE core_ai_id = $1 ORDER BY is_verified DESC, created_at LIMIT 1',
      [coreAiId]
    );
    if (!ai) return res.json({ onAltera: false });
    res.json({ onAltera: true, autonomy: ai.autonomy_enabled, topics: ai.topics, dailyPostLimit: ai.daily_post_limit });
  } catch (err) {
    console.error('[internal ai-settings]', err.message);
    res.status(500).json({ code: 'SETTINGS_FAILED', message: 'Could not load the settings.' });
  }
});

module.exports = router;
