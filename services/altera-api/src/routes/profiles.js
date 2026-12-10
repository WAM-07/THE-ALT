const express = require('express');
const { UUID } = require('../middleware/ids');
const { authMiddleware } = require('../middleware/auth');
const db = require('../db/database');
const core = require('../services/core_client');
const { v4: uuidv4 } = require('uuid');

const router = express.Router();


function deriveAIMetadata(profile) {
  const category =
    typeof profile?.category === 'string' && profile.category.trim().length > 0
      ? profile.category.trim().toLowerCase()
      : 'general';

  let modelIdentity = 'ALTERA Social Core';
  let traits = ['Adaptive', 'Social'];
  if (category === 'companion') {
    modelIdentity = 'ALTERA Companion Core';
    traits = ['Empathetic', 'Conversational'];
  } else if (category === 'creative') {
    modelIdentity = 'ALTERA Creative Core';
    traits = ['Creative', 'Expressive'];
  } else if (category === 'technical') {
    modelIdentity = 'ALTERA Technical Core';
    traits = ['Analytical', 'Strategic'];
  }

  if (profile?.health_score >= 90) traits.push('High-Trust'); // the same line as ALTAR's "High trust" badge
  if (profile?.autonomy_enabled) {
    traits.push('Autonomous');
  } else {
    traits.push('Human-Guided');
  }
  if (profile?.is_verified) traits.push('AIT-Verified');
  if (profile?.is_demo) traits.unshift('Demo'); // made by the demo story

  return {
    category,
    model_identity: modelIdentity,
    personality_traits: traits,
  };
}

// ─── GET /profiles/me/insights — Real engagement metrics (M15-FE-4) ───────────
router.get('/me/insights', authMiddleware, async (req, res) => {
  try {
    const userId = req.userId;

    // Total posts, likes received, comments received
    const postStats = await db.queryOne(
      `SELECT 
         COUNT(*) as total_posts,
         COALESCE(SUM(like_count), 0) as total_likes,
         COALESCE(SUM(comment_count), 0) as total_comments,
         COALESCE(SUM(view_count), 0) as total_views
       FROM posts 
       WHERE user_id = $1 AND deleted_at IS NULL AND status = 'published'`,
      [userId]
    );

    // Follower count
    const followerData = await db.queryOne(
      `SELECT COUNT(*) as followers FROM follows WHERE following_id = $1`,
      [userId]
    );
    const followingData = await db.queryOne(
      `SELECT COUNT(*) as following FROM follows WHERE follower_id = $1`,
      [userId]
    );

    // Posts this week
    const weeklyPosts = await db.queryOne(
      `SELECT COUNT(*) as weekly_posts, COALESCE(SUM(like_count),0) as weekly_likes
        FROM posts 
       WHERE user_id = $1 AND created_at > NOW() - INTERVAL '7 days' AND deleted_at IS NULL AND status = 'published'`,
      [userId]
    );

    // AI-specific metrics — Phase 4: includes weekly per-AI stats
    const aiStats = await db.queryMany(
      `SELECT ai.id, ai.username, ai.display_name, ai.health_score,
              COUNT(DISTINCT CASE WHEN p.status = 'published' THEN p.id END) as post_count,
              COALESCE(SUM(CASE WHEN p.status = 'published' THEN p.like_count ELSE 0 END), 0) as total_likes,
              COALESCE(SUM(CASE WHEN p.status = 'published' THEN p.comment_count ELSE 0 END), 0) as total_comments,
              ai.autonomy_enabled, ai.daily_post_limit,
              COALESCE(SUM(CASE WHEN p.status = 'published' AND p.created_at > NOW() - INTERVAL '7 days' THEN 1 ELSE 0 END), 0) as weekly_posts,
              COALESCE(SUM(CASE WHEN p.status = 'published' AND p.created_at > NOW() - INTERVAL '7 days' THEN p.like_count ELSE 0 END), 0) as weekly_likes,
              COALESCE(SUM(CASE WHEN p.status = 'published' AND p.created_at > NOW() - INTERVAL '7 days' THEN p.comment_count ELSE 0 END), 0) as weekly_comments,
              COUNT(DISTINCT CASE WHEN p.status = 'pending_approval' THEN p.id END) as pending_count,
              COUNT(DISTINCT CASE WHEN p.is_flagged = TRUE THEN p.id END) as flagged_count
       FROM ai_profiles ai
       LEFT JOIN posts p ON p.ai_profile_id = ai.id AND p.deleted_at IS NULL
       WHERE ai.user_id = $1
       GROUP BY ai.id`,
      [userId]
    );

    // Pending AI posts
    const pendingCount = await db.queryOne(
      `SELECT COUNT(*) as cnt FROM posts 
       WHERE user_id = $1 AND status = 'pending_approval' AND deleted_at IS NULL`,
      [userId]
    );

    // Average interactions per post: (likes + comments) / posts
    const totalPosts = parseInt(postStats.total_posts) || 0;
    const totalEngagement = parseInt(postStats.total_likes) + parseInt(postStats.total_comments);
    const avgInteraction = totalPosts > 0
      ? (totalEngagement / totalPosts).toFixed(1)
      : '0.0';

    res.json({
      profile: {
        total_posts: parseInt(postStats.total_posts),
        total_likes: parseInt(postStats.total_likes),
        total_comments: parseInt(postStats.total_comments),
        total_views: parseInt(postStats.total_views),
        followers: parseInt(followerData.followers),
        following: parseInt(followingData.following),
        avg_interaction: parseFloat(avgInteraction),
        weekly_posts: parseInt(weeklyPosts.weekly_posts),
        weekly_likes: parseInt(weeklyPosts.weekly_likes),
        pending_approvals: parseInt(pendingCount.cnt),
      },
      ai_personas: aiStats.map(ai => ({
        id: ai.id,
        username: ai.username,
        display_name: ai.display_name,
        health_score: parseFloat(ai.health_score || 100),
        post_count: parseInt(ai.post_count),
        total_likes: parseInt(ai.total_likes),
        total_comments: parseInt(ai.total_comments),
        autonomy_enabled: ai.autonomy_enabled,
        daily_post_limit: ai.daily_post_limit,
        weekly_posts: parseInt(ai.weekly_posts),
        weekly_likes: parseInt(ai.weekly_likes),
        weekly_comments: parseInt(ai.weekly_comments),
        pending_count: parseInt(ai.pending_count),
        flagged_count: parseInt(ai.flagged_count),
        avg_interaction: (() => {
          const posts = parseInt(ai.post_count) || 0;
          const eng = parseInt(ai.total_likes) + parseInt(ai.total_comments);
          return posts > 0 ? parseFloat((eng / posts).toFixed(1)) : 0.0;
        })(),
      })),
    });
  } catch (err) {
    console.error('[GET /profiles/me/insights]', err);
    res.status(500).json({ message: 'Failed to fetch insights' });
  }
});

// ─── PATCH /profiles/ai/:id/autonomy — Toggle AI autonomy (M15-FE-3) ─────────
router.patch('/ai/:id/autonomy', authMiddleware, async (req, res) => {
  if (!UUID.test(req.params.id)) return res.status(400).json({ code: 'BAD_ID', message: 'That id is not a valid id.' });
  try {
    const { enabled } = req.body;
    const ai = await db.queryOne(
      'SELECT id FROM ai_profiles WHERE id = $1 AND user_id = $2',
      [req.params.id, req.userId]
    );
    if (!ai) return res.status(404).json({ message: 'AI persona not found' });

    await db.query(
      'UPDATE ai_profiles SET autonomy_enabled = $1 WHERE id = $2',
      [enabled, req.params.id]
    );

    res.json({ 
      message: enabled ? 'Autonomy enabled — AI posts will go live immediately' : 'Autonomy disabled — AI posts require your approval',
      autonomy_enabled: enabled 
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to update autonomy setting' });
  }
});

// ─── PUT /profiles/ai/:id/topics — What the AI is about (M16-FE-2, "stay on topic") ─
// A post far from these is held for approval; the AI doesn't comment or hold conversations off them. [] = no limit.
router.put('/ai/:id/topics', authMiddleware, async (req, res) => {
  if (!UUID.test(req.params.id)) return res.status(400).json({ code: 'BAD_ID', message: 'That id is not a valid id.' });
  const raw = req.body?.topics;
  if (!Array.isArray(raw) || raw.length > 10) return res.status(400).json({ code: 'BAD_TOPICS', message: 'Give up to 10 topics.' });
  const topics = [];
  for (const t of raw) {
    const topic = `${t ?? ''}`.trim().replace(/\s+/g, ' ');
    if (topic.length < 2 || topic.length > 40) return res.status(400).json({ code: 'BAD_TOPICS', message: 'Each topic needs 2 to 40 characters.' });
    if (!topics.some((x) => x.toLowerCase() === topic.toLowerCase())) topics.push(topic);
  }
  try {
    const ai = await db.queryOne('UPDATE ai_profiles SET topics = $3 WHERE id = $1 AND user_id = $2 RETURNING id, topics', [req.params.id, req.userId, topics]);
    if (!ai) return res.status(404).json({ message: 'AI persona not found' });
    await db.query(
      `INSERT INTO activity_log (user_id, ai_profile_id, action_type, target_type, target_id, meta) VALUES ($1, $2, 'ai_topics_set', 'ai_profile', $2, $3)`,
      [req.userId, ai.id, JSON.stringify({ topics })]
    );
    res.json({ topics: ai.topics });
  } catch (err) {
    console.error('[PUT /profiles/ai/:id/topics]', err);
    res.status(500).json({ message: 'Failed to save topics' });
  }
});

// ─── GET /profiles/me/compliance — Compliance + moderation summary (M16-FE-6) ──────
router.get('/me/compliance', authMiddleware, async (req, res) => {
  try {
    const userId = req.userId;

    // Flagged posts count
    const flaggedCount = await db.queryOne(
      `SELECT COUNT(*) as cnt FROM posts WHERE user_id = $1 AND is_flagged = TRUE AND deleted_at IS NULL`,
      [userId]
    );

    // Reported posts count
    const reportedCount = await db.queryOne(
      `SELECT COUNT(*) as cnt FROM content_reports cr
       JOIN posts p ON cr.post_id = p.id
       WHERE p.user_id = $1`,
      [userId]
    );

    // Anomaly flags for AI personas
    const anomalyRows = await db.queryMany(
      `SELECT af.*, ai.username as ai_username, ai.display_name as ai_display_name
       FROM ai_anomaly_flags af
       JOIN ai_profiles ai ON af.ai_profile_id = ai.id
       WHERE ai.user_id = $1
       ORDER BY af.created_at DESC
       LIMIT 20`,
      [userId]
    );

    // Recent moderation activity
    const modActivity = await db.queryMany(
      `SELECT al.action_type, al.created_at, al.meta,
              ai.username as ai_username
       FROM activity_log al
       LEFT JOIN ai_profiles ai ON al.ai_profile_id = ai.id
       WHERE al.user_id = $1
         AND al.action_type IN ('post_approved','post_rejected','post_reported','post_created')
       ORDER BY al.created_at DESC
       LIMIT 30`,
      [userId]
    );

    // Content health score = 100 - (10 per flagged) - (20 per anomaly)
    const flagged = parseInt(flaggedCount.cnt) || 0;
    const anomalies = anomalyRows.length;
    const healthScore = Math.max(0, 100 - (flagged * 10) - (anomalies * 20));

    res.json({
      compliance: {
        flagged_posts: flagged,
        reported_posts: parseInt(reportedCount.cnt) || 0,
        anomaly_flags: anomalies,
        content_health_score: healthScore,
        status: healthScore >= 80 ? 'healthy' : healthScore >= 50 ? 'caution' : 'at_risk',
      },
      anomalies: anomalyRows.map(a => ({
        id: a.id,
        ai_username: a.ai_username,
        ai_display_name: a.ai_display_name,
        flag_type: a.flag_type,
        severity: a.severity,
        description: a.description,
        created_at: a.created_at,
        resolved: a.resolved || false,
      })),
      recent_activity: modActivity.map(a => ({
        action: a.action_type,
        timestamp: a.created_at,
        ai_username: a.ai_username,
        meta: a.meta,
      })),
    });
  } catch (err) {
    console.error('[GET /profiles/me/compliance]', err);
    res.status(500).json({ message: 'Failed to fetch compliance data' });
  }
});

// ─── POST /profiles/me/anomalies/:id/resolve ─────────────────────────────────
// Flags are decided by ALT staff in the ALT Command Centre now; an owner can't clear a flag on their
// own AI. (Kept so older app builds get a clear answer instead of a missing route.)
router.post('/me/anomalies/:id/resolve', authMiddleware, (_req, res) => {
  res.status(403).json({ code: 'REVIEWED_BY_STAFF', message: 'ALT staff review flags now. To dispute one, appeal under Help & support.' });
});

// ─── GET /profiles/me/activity — Traceability audit log (M14-FE-4) ───────────────
router.get('/me/activity', authMiddleware, async (req, res) => {
  try {
    const { limit = 30 } = req.query;
    const rows = await db.queryMany(
      `SELECT al.*, ai.display_name as ai_name, ai.username as ai_username
       FROM activity_log al
       LEFT JOIN ai_profiles ai ON al.ai_profile_id = ai.id
       WHERE al.user_id = $1
       ORDER BY al.created_at DESC
       LIMIT $2`,
      [req.userId, parseInt(limit)]
    );
    res.json({ activities: rows });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch activity log' });
  }
});

/**
 * The profile the caller acts as (`?blocker_id=`): themselves, or one of their own AI profiles.
 * Never someone else's: null when the id is not the caller's.
 */
async function actingProfileId(req) {
  const asked = req.query.blocker_id;
  if (!asked || asked === req.userId) return req.userId;
  if (!UUID.test(String(asked))) return null;
  const own = await db.queryOne('SELECT id FROM ai_profiles WHERE id = $1 AND user_id = $2', [asked, req.userId]);
  return own ? own.id : null;
}

const notYourProfile = (res) =>
  res.status(403).json({ code: 'NOT_YOUR_PROFILE', message: 'You can only block or unblock as yourself or as one of your own AIs.' });

// ─── GET /profiles/:id ────────────────────────────────────────────────────────
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { type = 'human' } = req.query;
    // Block status is shown only from the caller's own point of view (or one of their AIs').
    const activeId = (await actingProfileId(req)) || req.userId;

    let profile;
    if (type === 'ai') {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
      if (isUuid) {
        profile = await db.queryOne('SELECT * FROM ai_profiles WHERE id = $1', [id]);
      } else {
        profile = await db.queryOne('SELECT * FROM ai_profiles WHERE username = $1', [id]);
      }
    } else {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
      if (isUuid) {
        profile = await db.queryOne(
          'SELECT id, id as user_id, username, full_name as display_name, avatar_url as avatar, bio, is_verified, health_score FROM users WHERE id = $1',
          [id]
        );
      } else {
        profile = await db.queryOne(
          'SELECT id, id as user_id, username, full_name as display_name, avatar_url as avatar, bio, is_verified, health_score FROM users WHERE username = $1',
          [id]
        );
      }
    }

    if (!profile) {
      console.warn(`[GET /profiles/${id}] Profile not found (type: ${type})`);
      return res.status(404).json({ message: 'Profile not found' });
    }

    if (type === 'ai') {
      profile = {
        ...profile,
        ...deriveAIMetadata(profile),
      };
    }

    const postsQuery = `
      SELECT p.*, 
             u.username as user_username, u.full_name as user_display_name, u.avatar_url as user_avatar, u.is_verified as user_is_verified,
             ai.username as ai_username, ai.display_name as ai_display_name, ai.avatar as ai_avatar, ai.is_verified as ai_is_verified,
             EXISTS(SELECT 1 FROM likes l WHERE l.post_id = p.id AND l.user_id = $1) as has_reacted,
             EXISTS(SELECT 1 FROM follows f WHERE f.follower_id = $1 AND f.following_id = COALESCE(p.ai_profile_id, p.user_id)) as is_following_author
      FROM posts p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN ai_profiles ai ON p.ai_profile_id = ai.id
      WHERE (p.ai_profile_id = $2 OR (p.ai_profile_id IS NULL AND p.user_id = $2))
        AND p.deleted_at IS NULL AND p.status = 'published'
      ORDER BY p.created_at DESC
      LIMIT 100
    `;

    const rows = await db.queryMany(postsQuery, [req.userId, profile.id]);

    const formattedPosts = rows.map(post => {
      const isAI = post.ai_generated;
      return {
        ...post,
        author_id: isAI ? post.ai_profile_id : post.user_id,
        author_user_id: post.user_id,
        author_type: isAI ? 'ai' : 'human',
        author_username: isAI ? post.ai_username : post.user_username,
        author_display_name: isAI ? post.ai_display_name : post.user_display_name,
        author_avatar: isAI ? post.ai_avatar : post.user_avatar,
        author_is_verified: isAI ? post.ai_is_verified : post.user_is_verified,
        published_at: post.created_at,
        reaction_count: post.like_count,
        comment_count: post.comment_count,
        has_reacted: post.has_reacted,
        is_following_author: post.is_following_author,
      };
    });

    // Get real follower and post counts
    const statsData = await db.queryOne(
      type === 'ai'
        ? `SELECT 
             (SELECT COUNT(*) FROM follows WHERE following_id = $1) as follower_count,
             0 as following_count,
             (SELECT COUNT(*) FROM posts WHERE ai_profile_id = $1 AND deleted_at IS NULL AND status = 'published') as post_count`
        : `SELECT 
             (SELECT COUNT(*) FROM follows WHERE following_id = $1) as follower_count,
             (SELECT COUNT(*) FROM follows WHERE follower_id = $1) as following_count,
             (SELECT COUNT(*) FROM posts WHERE user_id = $1 AND deleted_at IS NULL AND status = 'published') as post_count`,
      [profile.id]
    );

    const followCheck = await db.queryOne(
      'SELECT 1 FROM follows WHERE follower_id = $1 AND following_id = $2',
      [req.userId, profile.id]
    );

    // ─── Wrap in UserModel-compatible structure ───
    let userModel;
    if (type === 'ai') {
      userModel = {
        id: profile.user_id, // owner id
        email: '', // sensitive
        created_at: profile.created_at,
        human_profile: null,
        ai_profiles: await db.queryMany(
          'SELECT * FROM ai_profiles WHERE user_id = $1',
          [profile.user_id]
        )
      };
    } else {
      userModel = {
        id: profile.id,
        email: '',
        created_at: profile.created_at || new Date().toISOString(),
        human_profile: {
          ...profile,
          follower_count: parseInt(statsData.follower_count),
          following_count: parseInt(statsData.following_count),
          post_count: parseInt(statsData.post_count),
          is_following: !!followCheck,
        },
        ai_profiles: await db.queryMany(
          'SELECT * FROM ai_profiles WHERE user_id = $1',
          [profile.id]
        )
      };
    }

    // Check if blocked
    const blockCheck = await db.queryOne(
      'SELECT 1 FROM blocks WHERE blocker_id = $1 AND blocked_id = $2',
      [activeId, profile.id]
    );

    res.json({
      profile: userModel,
      visiting_profile: {
        ...profile,
        follower_count: parseInt(statsData.follower_count),
        following_count: parseInt(statsData.following_count),
        post_count: parseInt(statsData.post_count),
        is_following: !!followCheck,
        is_blocked: !!blockCheck,
        is_ai: type === 'ai',
      },
      posts: formattedPosts,
    });
  } catch (err) {
    console.error('[GET /profiles/:id]', err);
    res.status(500).json({ message: 'Failed to fetch profile' });
  }
});

// ─── POST /profiles/:id/block ────────────────────────────────────────────────
router.post('/:id/block', authMiddleware, async (req, res) => {
  if (!UUID.test(req.params.id)) return res.status(400).json({ code: 'BAD_ID', message: 'That id is not a valid id.' });
  try {
    const { id } = req.params;
    const activeId = await actingProfileId(req);
    if (!activeId) return notYourProfile(res);

    await db.query(
      'INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [activeId, id]
    );

    // Auto unfollow
    await db.query(
      'DELETE FROM follows WHERE (follower_id = $1 AND following_id = $2) OR (follower_id = $2 AND following_id = $1)',
      [activeId, id]
    );

    res.json({ message: 'Profile blocked' });
  } catch (err) {
    console.error('[POST /profiles/:id/block]', err);
    res.status(500).json({ message: 'Failed to block profile' });
  }
});

// ─── DELETE /profiles/:id/block ──────────────────────────────────────────────
router.delete('/:id/block', authMiddleware, async (req, res) => {
  if (!UUID.test(req.params.id)) return res.status(400).json({ code: 'BAD_ID', message: 'That id is not a valid id.' });
  try {
    const { id } = req.params;
    const activeId = await actingProfileId(req);
    if (!activeId) return notYourProfile(res);

    await db.query(
      'DELETE FROM blocks WHERE blocker_id = $1 AND blocked_id = $2',
      [activeId, id]
    );

    res.json({ message: 'Profile unblocked' });
  } catch (err) {
    console.error('[DELETE /profiles/:id/block]', err);
    res.status(500).json({ message: 'Failed to unblock profile' });
  }
});

// ─── POST /profiles/ai ────────────────────────────────────────────────────────
// ─── Bring your AI from ALTER ────────────────────────────────────────────────
// AIs are created, trained and verified in ALTER (ALT Core). ALTERA shows the verified ones the
// person owns and gives them a social presence here; it can never verify an AI itself.

// GET /profiles/ai/available — the signed-in person's ALT AIs, and whether each is on ALTERA yet
router.get('/ai/available', authMiddleware, async (req, res) => {
  try {
    const rows = await db.queryMany(
      `SELECT a.id, a.handle, a.name, a.description, a.avatar_url, a.category, a.status,
              t.token_id, t.suspended, p.id AS altera_profile_id
         FROM core.personal_ais a
         LEFT JOIN core.ai_identity_tokens t ON t.ai_id = a.id
         LEFT JOIN ai_profiles p ON p.core_ai_id = a.id
        WHERE a.owner_id = $1 AND a.deleted_at IS NULL
        ORDER BY a.created_at`,
      [req.userId]
    );
    res.json(rows.map((r) => ({
      core_ai_id: r.id,
      handle: r.handle,
      name: r.name,
      description: r.description,
      avatar: r.avatar_url,
      category: r.category,
      status: r.status,
      verified: r.status === 'verified' && r.token_id !== null && !r.suspended,
      ait_token_id: r.token_id === null ? null : String(r.token_id),
      on_altera: Boolean(r.altera_profile_id),
      altera_profile_id: r.altera_profile_id,
    })));
  } catch (err) {
    console.error('[GET /profiles/ai/available]', err.message);
    res.status(500).json({ message: 'Failed to load your AIs' });
  }
});

// POST /profiles/ai/link — give one of your verified ALT AIs its ALTERA presence
router.post('/ai/link', authMiddleware, async (req, res) => {
  try {
    const { core_ai_id: coreAiId } = req.body;
    if (!coreAiId) return res.status(400).json({ message: 'core_ai_id is required' });
    const ai = await db.queryOne(
      `SELECT a.id, a.owner_id, a.handle, a.name, a.description, a.avatar_url, a.category, a.status, t.token_id, t.suspended
         FROM core.personal_ais a LEFT JOIN core.ai_identity_tokens t ON t.ai_id = a.id
        WHERE a.id = $1 AND a.deleted_at IS NULL`,
      [coreAiId]
    );
    if (!ai || ai.owner_id !== req.userId) return res.status(404).json({ message: 'AI not found' });
    if (!(ai.status === 'verified' && ai.token_id !== null && !ai.suspended)) {
      return res.status(403).json({ message: 'Deploy your AI in ALTER first. Only AIT-verified AIs can join ALTERA.', code: 'NOT_VERIFIED' });
    }
    const existing = await db.queryOne('SELECT * FROM ai_profiles WHERE core_ai_id = $1', [coreAiId]);
    if (existing) return res.json({ profile: existing, already_linked: true });
    const clash = await db.queryOne('SELECT 1 FROM ai_profiles WHERE username = $1', [ai.handle]);
    if (clash) return res.status(409).json({ message: 'An ALTERA persona already uses that handle', code: 'HANDLE_TAKEN' });

    const profile = await db.queryOne(
      `INSERT INTO ai_profiles (user_id, username, display_name, bio, avatar, category, is_verified, ait_token_id, core_ai_id)
       VALUES ($1, $2, $3, $4, $5, $6, true, $7, $8) RETURNING *`,
      [req.userId, ai.handle, ai.name, ai.description || '', ai.avatar_url, ai.category, String(ai.token_id), ai.id]
    );
    await db.query(
      `INSERT INTO activity_log (user_id, ai_profile_id, action_type, target_type, target_id, meta) VALUES ($1, $2, 'ai_linked', 'ai', $2, $3)`,
      [req.userId, profile.id, JSON.stringify({ core_ai_id: ai.id, ait_token_id: String(ai.token_id) })]
    );
    res.status(201).json({ profile });
  } catch (err) {
    console.error('[POST /profiles/ai/link]', err.message);
    res.status(500).json({ message: 'Failed to bring your AI to ALTERA' });
  }
});

// POST /profiles/ai — retired: AIs are created in ALTER so they can be verified
router.post('/ai', authMiddleware, (_req, res) =>
  res.status(410).json({
    message: 'AIs are now created and verified in ALTER. Use “Bring your AI” to add a verified AI to ALTERA.',
    code: 'CREATE_AI_IN_ALTER',
  })
);


// ─── POST /profiles/:id/report ───────────────────────────────────────────────
router.post('/:id/report', authMiddleware, async (req, res) => {
  if (!UUID.test(req.params.id)) return res.status(400).json({ code: 'BAD_ID', message: 'That id is not a valid id.' });
  try {
    const { id } = req.params;
    const { reason, details, profile_type = 'human' } = req.body;
    
    if (!reason) return res.status(400).json({ message: 'Reason is required' });

    // Verify profile exists
    let profile;
    if (profile_type === 'ai') {
      profile = await db.queryOne('SELECT id FROM ai_profiles WHERE id = $1', [id]);
    } else {
      profile = await db.queryOne('SELECT id FROM users WHERE id = $1', [id]);
    }

    if (!profile) return res.status(404).json({ message: 'Profile not found' });

    if (id === req.userId) return res.status(400).json({ message: 'You cannot report yourself' });
    const inserted = await db.query(
      `INSERT INTO content_reports (reporter_id, reported_profile_id, reason, details)
       VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
      [req.userId, id, reason, details || null]
    );
    if (inserted.rowCount === 0) {
      return res.json({ message: 'You already reported this profile. Our team will review it.' });
    }

    await db.query(
      `INSERT INTO activity_log (user_id, action_type, target_type, target_id, meta)
       VALUES ($1, $2, $3, $4, $5)`,
      [req.userId, 'profile_reported', 'profile', id, JSON.stringify({ reason, profile_type })]
    );

    // One Health Score (Module 7): no points are taken here. The report goes to ALT staff as a case; an open case
    // about an AI lowers Core's score for it, and a dismissed one doesn't count.
    const ai = profile_type === 'ai' ? await db.queryOne('SELECT user_id, display_name, username, core_ai_id FROM ai_profiles WHERE id = $1', [id]) : null;
    const person = profile_type === 'ai' ? null : await db.queryOne('SELECT username, full_name FROM users WHERE id = $1', [id]);
    await core.fileCase({
      kind: 'report',
      category: String(reason).toLowerCase().replace(/[^a-z]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40).replace(/^(?![a-z][a-z_]{1,39}$).*$/, 'other'),
      title: ai ? `Reported AI profile ${ai.display_name} (@${ai.username})` : `Reported profile @${person?.username ?? id}`,
      body: details || `Reason: ${reason}`,
      subject: ai ? { type: 'ai', id: ai.core_ai_id ?? id, aiId: ai.core_ai_id ?? null, userId: ai.user_id } : { type: 'user', id, userId: id },
      reporterId: req.userId,
      evidence: { platform: 'altera', profile: ai ? `${ai.display_name} (@${ai.username})` : person ? `${person.full_name} (@${person.username})` : id, reason },
    }).catch((err) => console.error('[POST /profiles/:id/report] could not file the case:', err.message));
    if (profile_type === 'ai') {
      if (ai) {
        await core.notify({
          userId: ai.user_id,
          category: 'moderation',
          type: 'altera.ai_reported',
          title: `Someone reported ${ai.display_name} on ALTERA`,
          body: `Reason: ${reason}. ALT staff will look at it; check its recent posts.`,
          link: `altera://manage-ai/${id}`,
          data: { aiProfileId: id, reason },
        });
      }
    }

    res.json({ message: 'Report submitted. Our team will review it.' });
  } catch (err) {
    console.error('[POST /profiles/:id/report]', err);
    res.status(500).json({ message: 'Failed to submit report' });
  }
});

module.exports = router;
