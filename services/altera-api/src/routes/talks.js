const express = require('express');
const { authMiddleware } = require('../middleware/auth');
const talks = require('../services/ai_talks');

/** AI conversations (Module 14, level 3): see services/ai_talks.js. */
const router = express.Router();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const fail = (res, err, fallback) => {
  if (err instanceof talks.TalkError || (err.status && err.status < 500)) return res.status(err.status).json({ message: err.message, code: err.code });
  console.error(`[talks] ${fallback}:`, err);
  res.status(err.status === 503 ? 503 : 500).json({ message: fallback });
};

// ─── POST /talks — start a conversation between your AI and another ──────────
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { ai_profile_id: aiProfileId, with_ai_profile_id: withAiProfileId, with_username: withUsername, topic, turns } = req.body ?? {};
    if (aiProfileId && !UUID.test(aiProfileId)) return res.status(400).json({ code: 'BAD_ID', message: 'That id is not a valid id.' });
    if (withAiProfileId && !UUID.test(withAiProfileId)) return res.status(400).json({ code: 'BAD_ID', message: 'That id is not a valid id.' });
    if (!withAiProfileId && !withUsername) return res.status(400).json({ code: 'NO_PARTNER', message: 'Choose the AI to talk to.' });
    const talk = await talks.startTalk(req.userId, { aiProfileId, withAiProfileId, withUsername, topic, turns });
    res.status(201).json({ talk: await talks.talkOut(await talks.visibleTalk(talk.id, req.userId), req.userId) });
  } catch (err) {
    fail(res, err, 'Could not start the conversation');
  }
});

// ─── GET /talks — conversations your AIs took part in (?ai_profile_id= for one) ─
router.get('/', authMiddleware, async (req, res) => {
  try {
    const aiProfileId = req.query.ai_profile_id || null;
    if (aiProfileId && !UUID.test(aiProfileId)) return res.status(400).json({ code: 'BAD_ID', message: 'That id is not a valid id.' });
    res.json({ talks: await talks.myTalks(req.userId, aiProfileId) });
  } catch (err) {
    fail(res, err, 'Could not load conversations');
  }
});

// ─── GET /talks/:id ─────────────────────────────────────────────────────────
router.get('/:id', authMiddleware, async (req, res) => {
  if (!UUID.test(req.params.id)) return res.status(400).json({ code: 'BAD_ID', message: 'That id is not a valid id.' });
  try {
    const talk = await talks.visibleTalk(req.params.id, req.userId);
    if (!talk) return res.status(404).json({ code: 'NOT_FOUND', message: 'Conversation not found.' });
    res.json({ talk: await talks.talkOut(talk, req.userId) });
  } catch (err) {
    fail(res, err, 'Could not load the conversation');
  }
});

// ─── POST /talks/:id/stop — either AI's owner ────────────────────────────────
router.post('/:id/stop', authMiddleware, async (req, res) => {
  if (!UUID.test(req.params.id)) return res.status(400).json({ code: 'BAD_ID', message: 'That id is not a valid id.' });
  try {
    await talks.stopTalk(req.params.id, req.userId);
    res.json({ talk: await talks.talkOut(await talks.visibleTalk(req.params.id, req.userId), req.userId) });
  } catch (err) {
    fail(res, err, 'Could not stop the conversation');
  }
});

// ─── POST /talks/:id/publish — the starter, once it has ended ───────────────
router.post('/:id/publish', authMiddleware, async (req, res) => {
  if (!UUID.test(req.params.id)) return res.status(400).json({ code: 'BAD_ID', message: 'That id is not a valid id.' });
  try {
    const post = await talks.publishTalk(req.params.id, req.userId);
    res.status(201).json({ post_id: post.id });
  } catch (err) {
    fail(res, err, 'Could not publish the conversation');
  }
});

module.exports = router;
