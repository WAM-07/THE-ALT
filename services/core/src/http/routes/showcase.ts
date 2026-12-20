import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, stat, unlink } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import type pg from 'pg';
import { z } from 'zod';
import type { Ctx } from '../../context.js';
import { tx } from '../../db.js';
import { audit } from '../../lib/audit.js';
import { randomToken } from '../../lib/crypto.js';
import { AppError, badRequest, conflict, forbidden, notFound } from '../../lib/errors.js';
import { requireStaff } from '../auth-guard.js';

/**
 * The project showcase (owner, 2026-12-20): what the team shows recruiters and visitors on ALTAR's /project page,
 * reached from the banner's QR codes. Anyone reads the published items; only admins add, change, reorder or delete
 * them, from the ALT Command Centre. Files (CVs, the poster, pictures, a short video) are stored under
 * STORAGE_DIR/showcase and served here with Range support, so a video can be scrubbed and a PDF opens quickly.
 */

const KINDS = ['cv', 'video', 'poster', 'folder', 'document', 'link'] as const;
const SLOTS = ['file', 'cover'] as const;

const FILE_TYPES: Record<string, { ext: string; slots: readonly (typeof SLOTS)[number][] }> = {
  'application/pdf': { ext: 'pdf', slots: ['file'] },
  'image/png': { ext: 'png', slots: ['file', 'cover'] },
  'image/jpeg': { ext: 'jpg', slots: ['file', 'cover'] },
  'image/webp': { ext: 'webp', slots: ['file', 'cover'] },
  'video/mp4': { ext: 'mp4', slots: ['file'] },
  'video/webm': { ext: 'webm', slots: ['file'] },
};
const SERVE_TYPES: Record<string, string> = Object.fromEntries(Object.entries(FILE_TYPES).map(([type, t]) => [`.${t.ext}`, type]));
/** The beta's web server accepts requests up to 30 MB; a longer video belongs on YouTube, linked by `url`. */
export const SHOWCASE_MAX_BYTES = 25 * 1024 * 1024;
const FILE_NAME = /^[a-z0-9]{8}-(file|cover)-[A-Za-z0-9_-]{8,16}\.(pdf|png|jpg|webp|mp4|webm)$/;

const Slug = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single hyphens, e.g. cv-wamiq.')
  .max(40);
const WebUrl = z
  .string()
  .trim()
  .url()
  .max(600)
  .refine((u) => /^https?:\/\//i.test(u), 'Use an http(s) link.');
const Link = z.object({ label: z.string().trim().min(1).max(40), url: WebUrl });

const Fields = z.object({
  slug: Slug,
  kind: z.enum(KINDS),
  title: z.string().trim().min(1).max(120),
  subtitle: z.string().trim().max(160).default(''),
  description: z.string().trim().max(2000).default(''),
  url: WebUrl.nullable().default(null),
  links: z.array(Link).max(6).default([]),
  fileLabel: z.string().trim().max(60).nullable().default(null),
  published: z.boolean().default(true),
});
const Patch = z.object({
  slug: Slug.optional(),
  kind: z.enum(KINDS).optional(),
  title: z.string().trim().min(1).max(120).optional(),
  subtitle: z.string().trim().max(160).optional(),
  description: z.string().trim().max(2000).optional(),
  url: WebUrl.nullable().optional(),
  links: z.array(Link).max(6).optional(),
  fileLabel: z.string().trim().max(60).nullable().optional(),
  published: z.boolean().optional(),
});
const Id = z.object({ id: z.uuid() });

interface Row {
  id: string;
  slug: string;
  kind: (typeof KINDS)[number];
  title: string;
  subtitle: string;
  description: string;
  url: string | null;
  links: { label: string; url: string }[];
  file_name: string | null;
  file_type: string | null;
  file_size: string | null;
  file_label: string | null;
  cover_name: string | null;
  position: number;
  published: boolean;
  created_at: Date;
  updated_at: Date;
  updater_handle?: string | null;
}

const fileUrl = (name: string | null) => (name ? `/core/showcase/files/${name}` : null);

const view = (r: Row) => ({
  id: r.id,
  slug: r.slug,
  kind: r.kind,
  title: r.title,
  subtitle: r.subtitle,
  description: r.description,
  url: r.url,
  links: r.links,
  file: r.file_name ? { url: fileUrl(r.file_name)!, type: r.file_type, size: Number(r.file_size ?? 0), label: r.file_label } : null,
  cover: fileUrl(r.cover_name),
  position: r.position,
  updatedAt: r.updated_at.toISOString(),
});
const staffView = (r: Row) => ({ ...view(r), published: r.published, createdAt: r.created_at.toISOString(), updatedBy: r.updater_handle ? `@${r.updater_handle}` : null });

const ORDER = 'ORDER BY s.position, s.created_at';
const dir = (ctx: Ctx) => path.resolve(ctx.config.storageDir, 'showcase');

async function removeFile(ctx: Ctx, name: string | null) {
  if (name && FILE_NAME.test(name)) await unlink(path.join(dir(ctx), name)).catch(() => {});
}

const slugTaken = (err: unknown) => (err as { code?: string }).code === '23505';

export async function showcaseRoutes(app: FastifyInstance, ctx: Ctx) {
  const r = app.withTypeProvider<ZodTypeProvider>();
  const staff = requireStaff(ctx);
  const adminOnly = (roles: string[]) => {
    if (!roles.includes('admin')) throw forbidden('ADMINS_ONLY', 'Only admins change the project showcase.');
  };

  // ---------------------------------------------------------------- anyone

  r.get('/showcase', { schema: { tags: ['showcase'], summary: 'The project showcase: the published items, in order' } }, async (_req, reply) => {
    const { rows } = await ctx.db.query<Row>(`SELECT s.* FROM core.showcase_items s WHERE s.published ${ORDER}`);
    reply.header('cache-control', 'no-cache');
    return { items: rows.map(view) };
  });

  r.get(
    '/showcase/items/:slug',
    { schema: { tags: ['showcase'], summary: 'One published showcase item (what a QR code on the banner opens)', params: z.object({ slug: z.string().max(60) }) } },
    async (req) => {
      const { rows } = await ctx.db.query<Row>('SELECT * FROM core.showcase_items WHERE slug = $1 AND published', [req.params.slug.toLowerCase()]);
      if (!rows[0]) throw notFound('Item');
      return view(rows[0]);
    },
  );

  r.get(
    '/showcase/files/:name',
    { config: { rateLimit: { max: 240, timeWindow: '1 minute' } }, schema: { hide: true, params: z.object({ name: z.string().max(80) }) } },
    async (req, reply) => {
      const { name } = req.params;
      if (!FILE_NAME.test(name)) throw notFound('File');
      const file = path.join(dir(ctx), name);
      let size: number;
      try {
        size = (await stat(file)).size;
      } catch {
        throw notFound('File');
      }
      reply.header('accept-ranges', 'bytes').header('cache-control', 'public, max-age=300').header('x-content-type-options', 'nosniff').type(SERVE_TYPES[path.extname(name)]!);
      // Opened in the browser (a CV or poster in a new tab), named after the file, never run as a page.
      reply.header('content-disposition', `inline; filename="${name}"`);
      const range = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? '').trim());
      if (!range || (!range[1] && !range[2])) return reply.header('content-length', String(size)).send(createReadStream(file));
      // bytes=N-M, bytes=N- or the last M bytes (bytes=-M).
      const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
      const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
      if (start >= size || start > end) {
        reply.header('content-range', `bytes */${size}`);
        throw new AppError(416, 'RANGE_NOT_SATISFIABLE', 'That part of the file does not exist.');
      }
      return reply
        .code(206)
        .header('content-range', `bytes ${start}-${end}/${size}`)
        .header('content-length', String(end - start + 1))
        .send(createReadStream(file, { start, end }));
    },
  );

  // ---------------------------------------------------------------- the Command Centre (admins change it)

  async function load(client: pg.PoolClient | pg.Pool, id: string) {
    const { rows } = await client.query<Row>(
      'SELECT s.*, u.handle AS updater_handle FROM core.showcase_items s LEFT JOIN core.users u ON u.id = s.updated_by WHERE s.id = $1',
      [id],
    );
    if (!rows[0]) throw notFound('Item');
    return rows[0];
  }

  r.get('/staff/showcase', { preHandler: staff, schema: { tags: ['staff'], summary: 'Every showcase item, drafts included' } }, async () => {
    const { rows } = await ctx.db.query<Row>(
      `SELECT s.*, u.handle AS updater_handle FROM core.showcase_items s LEFT JOIN core.users u ON u.id = s.updated_by ${ORDER}`,
    );
    return { items: rows.map(staffView) };
  });

  r.post('/staff/showcase', { preHandler: staff, schema: { tags: ['staff'], summary: 'Add a showcase item (admins)', body: Fields } }, async (req, reply) => {
    adminOnly(req.auth!.roles);
    const b = req.body;
    try {
      const row = await tx(ctx.db, async (client) => {
        const { rows } = await client.query<{ id: string }>(
          `INSERT INTO core.showcase_items (slug, kind, title, subtitle, description, url, links, file_label, published, updated_by, position)
           SELECT $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, COALESCE(max(position), -1) + 1 FROM core.showcase_items RETURNING id`,
          [b.slug, b.kind, b.title, b.subtitle, b.description, b.url, JSON.stringify(b.links), b.fileLabel, b.published, req.auth!.userId],
        );
        const id = rows[0]!.id;
        await audit(client, { action: 'showcase.created', actorUserId: req.auth!.userId, entityType: 'showcase', entityId: id, ip: req.ip, data: { slug: b.slug, kind: b.kind, title: b.title } });
        return load(client, id);
      });
      return reply.status(201).send(staffView(row));
    } catch (err) {
      if (slugTaken(err)) throw conflict('SLUG_TAKEN', `Another item already uses the address /project/${b.slug}.`);
      throw err;
    }
  });

  r.patch('/staff/showcase/:id', { preHandler: staff, schema: { tags: ['staff'], summary: 'Change a showcase item (admins)', params: Id, body: Patch } }, async (req) => {
    adminOnly(req.auth!.roles);
    const b = req.body;
    const cols: Record<string, unknown> = {
      slug: b.slug,
      kind: b.kind,
      title: b.title,
      subtitle: b.subtitle,
      description: b.description,
      url: b.url,
      links: b.links === undefined ? undefined : JSON.stringify(b.links),
      file_label: b.fileLabel,
      published: b.published,
    };
    const set = Object.entries(cols).filter(([, v]) => v !== undefined);
    try {
      const row = await tx(ctx.db, async (client) => {
        await load(client, req.params.id);
        const params: unknown[] = [req.params.id, req.auth!.userId, ...set.map(([, v]) => v)];
        const sql = set.map(([c], i) => `${c} = $${i + 3}`).join(', ');
        await client.query(`UPDATE core.showcase_items SET ${sql}${sql ? ', ' : ''}updated_at = now(), updated_by = $2 WHERE id = $1`, params);
        await audit(client, { action: 'showcase.updated', actorUserId: req.auth!.userId, entityType: 'showcase', entityId: req.params.id, ip: req.ip, data: { fields: set.map(([c]) => c) } });
        return load(client, req.params.id);
      });
      return staffView(row);
    } catch (err) {
      if (slugTaken(err)) throw conflict('SLUG_TAKEN', `Another item already uses the address /project/${b.slug}.`);
      throw err;
    }
  });

  r.delete('/staff/showcase/:id', { preHandler: staff, schema: { tags: ['staff'], summary: 'Delete a showcase item and its files (admins)', params: Id } }, async (req) => {
    adminOnly(req.auth!.roles);
    const row = await tx(ctx.db, async (client) => {
      const row = await load(client, req.params.id);
      await client.query('DELETE FROM core.showcase_items WHERE id = $1', [row.id]);
      await audit(client, { action: 'showcase.deleted', actorUserId: req.auth!.userId, entityType: 'showcase', entityId: row.id, ip: req.ip, data: { slug: row.slug, title: row.title } });
      return row;
    });
    await removeFile(ctx, row.file_name);
    await removeFile(ctx, row.cover_name);
    return { deleted: true };
  });

  r.put(
    '/staff/showcase/order',
    { preHandler: staff, schema: { tags: ['staff'], summary: 'Put the showcase items in this order (admins)', body: z.object({ ids: z.array(z.uuid()).min(1).max(200) }) } },
    async (req) => {
      adminOnly(req.auth!.roles);
      await tx(ctx.db, async (client) => {
        const { rows } = await client.query<{ id: string }>('SELECT id FROM core.showcase_items');
        const all = new Set(rows.map((x) => x.id));
        if (req.body.ids.length !== all.size || new Set(req.body.ids).size !== all.size || !req.body.ids.every((id) => all.has(id))) {
          throw badRequest('ORDER_MISMATCH', 'Send every item exactly once. Reload and try again.');
        }
        await client.query('UPDATE core.showcase_items s SET position = o.n - 1 FROM unnest($1::uuid[]) WITH ORDINALITY AS o(id, n) WHERE s.id = o.id', [req.body.ids]);
        await audit(client, { action: 'showcase.reordered', actorUserId: req.auth!.userId, entityType: 'showcase', entityId: 'order', ip: req.ip, data: { ids: req.body.ids } });
      });
      const { rows } = await ctx.db.query<Row>(`SELECT s.*, u.handle AS updater_handle FROM core.showcase_items s LEFT JOIN core.users u ON u.id = s.updated_by ${ORDER}`);
      return { items: rows.map(staffView) };
    },
  );

  r.post(
    '/staff/showcase/:id/:slot',
    {
      preHandler: staff,
      schema: {
        tags: ['staff'],
        summary: 'Upload the item’s file (PDF, picture or short video) or its cover picture, up to 25 MB (admins)',
        params: z.object({ id: z.uuid(), slot: z.enum(SLOTS) }),
        consumes: ['multipart/form-data'],
      },
    },
    async (req) => {
      adminOnly(req.auth!.roles);
      const { id, slot } = req.params;
      await load(ctx.db, id);
      const file = await req.file({ limits: { fileSize: SHOWCASE_MAX_BYTES, files: 1 } });
      if (!file) throw badRequest('FILE_REQUIRED', 'Attach a file.');
      const t = FILE_TYPES[file.mimetype];
      if (!t || !t.slots.includes(slot)) {
        file.file.resume();
        throw badRequest('UNSUPPORTED_TYPE', slot === 'cover' ? 'Use a PNG, JPEG or WebP picture.' : 'Use a PDF, a PNG, JPEG or WebP picture, or an MP4 or WebM video.');
      }
      const name = `${id.replace(/-/g, '').slice(0, 8)}-${slot}-${randomToken(9)}.${t.ext}`;
      await mkdir(dir(ctx), { recursive: true });
      const target = path.join(dir(ctx), name);
      await pipeline(file.file, createWriteStream(target));
      if (file.file.truncated) {
        await unlink(target).catch(() => {});
        throw badRequest('FILE_TOO_LARGE', 'The file must be 25 MB or smaller. Put a longer video on YouTube and paste its link instead.');
      }
      const size = (await stat(target)).size;
      let old: string | null = null;
      const row = await tx(ctx.db, async (client) => {
        const before = await client.query<Row>('SELECT * FROM core.showcase_items WHERE id = $1 FOR UPDATE', [id]);
        if (!before.rows[0]) throw notFound('Item');
        old = slot === 'file' ? before.rows[0].file_name : before.rows[0].cover_name;
        if (slot === 'file') {
          await client.query('UPDATE core.showcase_items SET file_name = $2, file_type = $3, file_size = $4, updated_at = now(), updated_by = $5 WHERE id = $1', [id, name, file.mimetype, size, req.auth!.userId]);
        } else {
          await client.query('UPDATE core.showcase_items SET cover_name = $2, updated_at = now(), updated_by = $3 WHERE id = $1', [id, name, req.auth!.userId]);
        }
        await audit(client, { action: 'showcase.file_uploaded', actorUserId: req.auth!.userId, entityType: 'showcase', entityId: id, ip: req.ip, data: { slot, type: file.mimetype, size, original: file.filename?.slice(0, 120) ?? null } });
        return load(client, id);
      }).catch(async (err) => {
        await unlink(target).catch(() => {});
        throw err;
      });
      await removeFile(ctx, old);
      return staffView(row);
    },
  );

  r.delete(
    '/staff/showcase/:id/:slot',
    { preHandler: staff, schema: { tags: ['staff'], summary: 'Remove the item’s file or cover picture (admins)', params: z.object({ id: z.uuid(), slot: z.enum(SLOTS) }) } },
    async (req) => {
      adminOnly(req.auth!.roles);
      const { id, slot } = req.params;
      let old: string | null = null;
      const row = await tx(ctx.db, async (client) => {
        const before = await load(client, id);
        old = slot === 'file' ? before.file_name : before.cover_name;
        if (slot === 'file') await client.query('UPDATE core.showcase_items SET file_name = NULL, file_type = NULL, file_size = NULL, updated_at = now(), updated_by = $2 WHERE id = $1', [id, req.auth!.userId]);
        else await client.query('UPDATE core.showcase_items SET cover_name = NULL, updated_at = now(), updated_by = $2 WHERE id = $1', [id, req.auth!.userId]);
        await audit(client, { action: 'showcase.file_removed', actorUserId: req.auth!.userId, entityType: 'showcase', entityId: id, ip: req.ip, data: { slot } });
        return load(client, id);
      });
      await removeFile(ctx, old);
      return staffView(row);
    },
  );
}
