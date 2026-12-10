import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { replayLocalChain } from './jobs/replay-local-chain.js';
import { assignDefaultAvatars } from './jobs/default-avatars.js';
import { startBehaviourScans } from './modules/accounts/behaviour.js';
import { HealthEvents, startHealthScores } from './modules/ai/health.js';
import { datasetTexts } from './modules/ai/repo.js';
import { indexBacklog } from './modules/ai/semantic.js';
import { startDigests } from './modules/notifications/settings.js';
import { startRegistryIndexer } from './modules/market/holders.js';

const config = loadConfig();
// The job worker starts below, once the local dev chain (if any) has caught up with the database.
const app = await buildApp({ config, jobs: false });

let stopIndexer: () => void = () => {};
let stopScans: () => void = () => {};
let stopHealth: () => void = () => {};
let stopDigests: () => void = () => {};
const shutdown = async (signal: string) => {
  app.log.info(`${signal} received, shutting down`);
  stopIndexer();
  stopScans();
  stopHealth();
  stopDigests();
  await app.close();
  process.exit(0);
};
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

await app.listen({ host: config.host, port: config.port });

try {
  await replayLocalChain(app.ctx, (msg) => app.log.info(msg));
} catch (err) {
  app.log.error({ err }, 'could not replay identity tokens onto the local chain');
}
try {
  await assignDefaultAvatars(app.ctx, (msg) => app.log.info(msg));
} catch (err) {
  app.log.error({ err }, 'could not give ready-made pictures to older accounts');
}
if (config.jobsEnabled) {
  await app.jobs.start();
  // Ownership and rentals follow the chain, including transfers made outside ALTAR.
  if (app.ctx.chain) stopIndexer = startRegistryIndexer(app.ctx, (msg) => app.log.info(msg));
  // The daily abnormal-behaviour scan, with ALT's ML service.
  if (app.ctx.ml) stopScans = startBehaviourScans(app.ctx, (msg) => app.log.warn(msg));
  // Semantic search: finishes indexing items an earlier run (or a busy ML service) left half done.
  // Chat exports are how someone texts, not notes to look things up in (chat-export.ts): never indexed.
  void indexBacklog(app.ctx, async (aiId) => (await datasetTexts(app.ctx, app.ctx.db, aiId)).filter((d) => d.kind !== 'chat_export'), (msg) => app.log.info(msg)).catch((err) =>
    app.log.warn({ err }, 'semantic index backlog failed'),
  );
  // Module 7: every live AI's Health Score, hourly.
  const stopHourly = startHealthScores(app.ctx, (msg) => app.log.warn(msg));
  // ...and at once when a report, a blocked reply, a new version or an ALTAR review changes it.
  const healthEvents = new HealthEvents(app.ctx, (msg) => app.log.warn(msg));
  await healthEvents.start();
  stopHealth = () => {
    stopHourly();
    void healthEvents.stop();
  };
  // Module 2: e-mail digests of unread notifications, for those who asked for one.
  stopDigests = startDigests(app.ctx, (msg) => app.log.warn(msg));
}
