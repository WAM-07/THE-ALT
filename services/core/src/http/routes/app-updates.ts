import { createReadStream } from 'node:fs';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Ctx } from '../../context.js';
import { apkPath, latestRelease, type Release, UPDATABLE_APPS } from '../../lib/app-updates.js';
import { AppError, notFound } from '../../lib/errors.js';
import { requireUser } from '../auth-guard.js';

const Params = z.object({ app: z.enum(UPDATABLE_APPS) });

/**
 * Sends a build's APK, or the part of it a `Range: bytes=N-` (or `N-M`) header asks for, so a paused download
 * picks up where it stopped instead of starting again.
 */
function sendApk(ctx: Ctx, req: FastifyRequest, reply: FastifyReply, release: Release) {
  const file = apkPath(ctx.config.appUpdatesDir, release.app);
  reply
    .header('accept-ranges', 'bytes')
    .header('content-disposition', `attachment; filename="${release.app.toUpperCase()}-${release.build}.apk"`)
    .header('cache-control', 'no-store')
    .type('application/vnd.android.package-archive');
  const range = /^bytes=(\d+)-(\d*)$/.exec(String(req.headers.range ?? '').trim());
  if (!range) return reply.header('content-length', String(release.size)).send(createReadStream(file));
  const start = Number(range[1]);
  const end = range[2] ? Math.min(Number(range[2]), release.size - 1) : release.size - 1;
  if (start >= release.size || start > end) {
    reply.header('content-range', `bytes */${release.size}`);
    throw new AppError(416, 'RANGE_NOT_SATISFIABLE', 'That part of the file does not exist.');
  }
  return reply
    .code(206)
    .header('content-range', `bytes ${start}-${end}/${release.size}`)
    .header('content-length', String(end - start + 1))
    .send(createReadStream(file, { start, end }));
}

/** What a download page shows: the newest build without anything only the updater needs. */
const pageView = (r: Release) => ({ app: r.app, build: r.build, version: r.version, size: r.size, publishedAt: r.publishedAt, sha256: r.sha256 });

/**
 * The in-app updater (owner, 2026-12-05): ALTER and ALTERA ask for the newest build and download it from here, so a
 * new version reaches the team without sending APKs around. Android installs it only if it is signed with the same
 * key as the installed app, and the app checks the SHA-256 before handing it to Android. The download resumes
 * (Range), so it can be paused.
 *
 * The download pages (owner, 2026-12-12: ALTAR's "Open ALTER" and "Open ALTERA" lead to a page with a QR code that
 * downloads the app) need a link a phone can open without signing in: `/apps/:app/latest` and `/apps/:app/download`
 * are public. The APKs hold no secrets (the source is public; every key stays on the server).
 */
export async function appUpdateRoutes(app: FastifyInstance, ctx: Ctx) {
  const r = app.withTypeProvider<ZodTypeProvider>();
  const authed = requireUser(ctx);

  r.get(
    '/apps/:app/release',
    { preHandler: authed, schema: { tags: ['account'], summary: 'The newest published build of an ALT Android app (null if none)', params: Params } },
    async (req) => ({ release: await latestRelease(ctx.config.appUpdatesDir, req.params.app) }),
  );

  r.get(
    '/apps/:app/release/apk',
    { preHandler: authed, schema: { tags: ['account'], summary: 'Download the newest published build (APK; resumable with Range)', params: Params } },
    async (req, reply) => {
      const release = await latestRelease(ctx.config.appUpdatesDir, req.params.app);
      if (!release) throw notFound('Release');
      return sendApk(ctx, req, reply, release);
    },
  );

  r.get(
    '/apps/:app/latest',
    { config: { rateLimit: { max: 60, timeWindow: '1 minute' } }, schema: { tags: ['account'], summary: 'For download pages: the newest build of an ALT Android app (null if none)', params: Params } },
    async (req) => {
      const release = await latestRelease(ctx.config.appUpdatesDir, req.params.app);
      return { release: release ? pageView(release) : null };
    },
  );

  r.get(
    '/apps/:app/download',
    { config: { rateLimit: { max: 20, timeWindow: '1 minute' } }, schema: { tags: ['account'], summary: 'Download the newest build from a download page or its QR code (APK)', params: Params } },
    async (req, reply) => {
      const release = await latestRelease(ctx.config.appUpdatesDir, req.params.app);
      if (!release) throw notFound('Release');
      return sendApk(ctx, req, reply, release);
    },
  );
}
