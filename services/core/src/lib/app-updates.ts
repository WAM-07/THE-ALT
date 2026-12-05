import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';

/** The Android apps that update themselves from ALT (not the app stores: the team installs them by hand). */
export const UPDATABLE_APPS = ['alter', 'altera'] as const;
export type UpdatableApp = (typeof UPDATABLE_APPS)[number];

const ReleaseFile = z.object({
  build: z.number().int().positive(),
  version: z.string().min(1).max(40),
  notes: z.string().max(2000).optional(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  publishedAt: z.string(),
});

export type Release = z.infer<typeof ReleaseFile> & { app: UpdatableApp; size: number };

/** Where a published app lives: `<dir>/<app>/release.json` and `<dir>/<app>/<app>.apk`. */
export const apkPath = (dir: string, app: UpdatableApp) => path.resolve(dir, app, `${app}.apk`);

/**
 * The newest published build of an app, or null when none is published (or the files are incomplete).
 * The publish script writes the APK first and release.json last, so a half-copied APK is never offered.
 */
export async function latestRelease(dir: string, app: UpdatableApp): Promise<Release | null> {
  try {
    const raw = JSON.parse(await readFile(path.resolve(dir, app, 'release.json'), 'utf8'));
    const release = ReleaseFile.parse(raw);
    const { size } = await stat(apkPath(dir, app));
    return { app, ...release, size };
  } catch {
    return null;
  }
}
