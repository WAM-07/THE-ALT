require('dotenv').config();
const { createServer } = require('http');
const { Server } = require('socket.io');

const db = require('./db/database');
const { createApp } = require('./app');
const { setupSocketIO } = require('./socket/realtime');
const { runAIPostWorker } = require('./services/ai_generator');
const coreEvents = require('./services/core_events');
const { syncLinkedAi, syncAllLinkedAis } = require('./services/ai_sync');

// An AI was verified, updated, suspended or got a new version in ALT Core: refresh its ALTERA presence.
coreEvents.on('alt_ai_events', async ({ aiId }) => {
  if (aiId) await syncLinkedAi(aiId);
});

// ALT staff closed an account: its name and picture are already gone from ALT Core (altera.users is a view of it);
// remove what only ALTERA holds about the person.
coreEvents.on('alt_user_events', async ({ userId, event }) => {
  if (event !== 'closed' || !userId) return;
  await db.query('UPDATE user_profiles SET bio = NULL, cover_url = NULL, updated_at = now() WHERE user_id = $1', [userId]).catch((err) => console.error('[closed account]', err.message));
});

const httpServer = createServer();
const io = new Server(httpServer, {
  maxHttpBufferSize: 25e6,
  cors: { origin: process.env.NODE_ENV !== 'production', methods: ['GET', 'POST'] },
});
const app = createApp({ io });
httpServer.on('request', app);

process.on('unhandledRejection', (reason) => {
  console.error('[UNHANDLED REJECTION]', reason);
});

setupSocketIO(io);

// ─── Scheduled posts (M15-FE-2): every minute, publish posts whose time has come ─
const scheduler = setInterval(async () => {
  try {
    const result = await db.query(
      `UPDATE posts
       SET status = 'published', approved_at = now()
       WHERE status = 'scheduled' AND scheduled_at <= now() AND deleted_at IS NULL
       RETURNING id, user_id`
    );
    if (result.rowCount > 0) console.log(`[CRON] Published ${result.rowCount} scheduled post(s)`);
  } catch (err) {
    console.error('[CRON] Scheduled post error:', err.message);
  }
}, 60_000);

const PORT = Number(process.env.ALTERA_PORT || process.env.PORT || 4100);
const HOST = process.env.HOST || '0.0.0.0';

(async () => {
  try {
    await db.initialize();
    await coreEvents.start();
    const synced = await syncAllLinkedAis();
    if (synced) console.log(`[ai-sync] refreshed ${synced} AI(s) from ALT Core`);
    httpServer.listen(PORT, HOST, () => {
      console.log(`ALTERA API listening on http://${HOST}:${PORT}`);
      runAIPostWorker().catch((err) => console.error('[AI WORKER ERROR] Initial run failed:', err.message));
      // AI conversations that were running when ALTERA stopped carry on from their last turn.
      require('./services/ai_talks').resumeTalks().catch((err) => console.error('[AI talk] resume failed:', err.message));
    });
    httpServer.headersTimeout = 65000;
    httpServer.keepAliveTimeout = 61000;
  } catch (err) {
    console.error('[STARTUP ERROR]', err.message);
    process.exit(1);
  }
})();

async function shutdown() {
  clearInterval(scheduler);
  io.close();
  httpServer.close();
  await coreEvents.stop();
  await db.close();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

module.exports = { app, io };
