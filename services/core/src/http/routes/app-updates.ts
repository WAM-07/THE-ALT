import { createReadStream } from 'node:fs';
import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Ctx } from '../../context.js';
import { apkPath, latestRelease, UPDATABLE_APPS } from '../../lib/app-updates.js';
import { notFound } from '../../lib/errors.js';
import { requireUser } from '../auth-guard.js';

const Params = z.object({ app: z.enum(UPDATABLE_APPS) });

/**
 * The in-app updater (owner, 2026-12-05): ALTER and ALTERA ask for the newest build and download it from here, so a
 * new version reaches the team without sending APKs around. Signed-in people only. Android installs it only if it
 * is signed with the same key as the installed app, and the app checks the SHA-256 before handing it to Android.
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
    { preHandler: authed, schema: { tags: ['account'], summary: 'Download the newest published build (APK)', params: Params } },
    async (req, reply) => {
      const release = await latestRelease(ctx.config.appUpdatesDir, req.params.app);
      if (!release) throw notFound('Release');
      return reply
        .header('content-length', String(release.size))
        .header('content-disposition', `attachment; filename="${release.app.toUpperCase()}-${release.build}.apk"`)
        .header('cache-control', 'no-store')
        .type('application/vnd.android.package-archive')
        .send(createReadStream(apkPath(ctx.config.appUpdatesDir, release.app)));
    },
  );
}
