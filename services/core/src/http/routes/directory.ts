import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { ALL_ROLES, type Ctx } from '../../context.js';
import { tx } from '../../db.js';
import { audit, verifyAuditChain } from '../../lib/audit.js';
import { badRequest, conflict, forbidden, notFound } from '../../lib/errors.js';
import { revokeAllSessions } from '../../modules/accounts/sessions.js';
import { createUser, findUserByHandle, findUserById, handleTaken, parseRoles, publicProfile, uniqueHandle, type UserRow } from '../../modules/accounts/users.js';
import { BEHAVIOUR_FEATURES, MIN_TRAINING_DAYS, scanBehaviour } from '../../modules/accounts/behaviour.js';
import { aiTimeline, searchAis } from '../../modules/ai/forensics.js';
import { requireAnyRole, requireRole, requireService } from '../auth-guard.js';
import { Email, Handle } from '../schemas.js';

const MEDIA_TYPES: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };

/** Public profile lookups, internal service lookups, admin tools, uploaded media and dev helpers. */
export async function directoryRoutes(app: FastifyInstance, ctx: Ctx) {
  const r = app.withTypeProvider<ZodTypeProvider>();

  r.get(
    '/users/:handle',
    { schema: { tags: ['directory'], summary: 'Public profile of an ALT user', params: z.object({ handle: z.string().min(1).max(40) }) } },
    async (req) => {
      const user = await findUserByHandle(ctx.db, req.params.handle);
      if (!user) throw notFound('User');
      return publicProfile(ctx.db, user);
    },
  );

  r.get(
    '/handles/:handle/available',
    { schema: { tags: ['directory'], summary: 'Is this handle free?', params: z.object({ handle: Handle }) } },
    async (req) => ({ handle: req.params.handle, available: !(await handleTaken(ctx.db, req.params.handle)) }),
  );

  r.get('/media/*', { schema: { hide: true } }, async (req, reply) => {
    const rel = (req.params as Record<string, string>)['*'] ?? '';
    const root = path.resolve(ctx.config.storageDir);
    const file = path.resolve(root, rel);
    const type = MEDIA_TYPES[path.extname(file).toLowerCase()];
    if (!file.startsWith(root + path.sep) || !type) throw notFound('File');
    try {
      const info = await stat(file);
      if (!info.isFile()) throw new Error('not a file');
    } catch {
      throw notFound('File');
    }
    reply.header('cache-control', 'public, max-age=86400').type(type);
    return reply.send(createReadStream(file));
  });

  // ---------------------------------------------------------------- internal (service to service)

  r.post(
    '/internal/users/lookup',
    {
      preHandler: requireService(ctx),
      schema: {
        tags: ['internal'],
        summary: 'Bulk profile lookup for other ALT services',
        body: z.object({ ids: z.array(z.uuid()).max(200).optional(), handles: z.array(z.string()).max(200).optional() }),
      },
    },
    async (req) => {
      const { rows } = await ctx.db.query<UserRow>(
        `SELECT * FROM core.users WHERE deleted_at IS NULL AND (id = ANY($1::uuid[]) OR handle = ANY($2::citext[]))`,
        [req.body.ids ?? [], req.body.handles ?? []],
      );
      for (const row of rows) row.roles = parseRoles(row.roles);
      return Promise.all(rows.map((u) => publicProfile(ctx.db, u)));
    },
  );

  // ---------------------------------------------------------------- admin

  const admin = requireRole(ctx, 'admin');
  // Auditors read the audit log too (the ALT Command Centre's audit page); only admins change anything.
  const auditReader = requireAnyRole(ctx, ['admin', 'auditor']);
  const behaviourReader = requireAnyRole(ctx, ['admin', 'moderator', 'auditor']);

  // Demo AIs (owner, 2026-10-29): the demo story labels the AIs it creates.
  r.put(
    '/admin/ais/:id/demo',
    { preHandler: admin, schema: { tags: ['admin'], summary: 'Label an AI as made by the demo story (or not)', params: z.object({ id: z.uuid() }), body: z.object({ demo: z.boolean() }) } },
    async (req) => {
      return tx(ctx.db, async (client) => {
        const { rowCount } = await client.query('UPDATE core.personal_ais SET is_demo = $2 WHERE id = $1 AND deleted_at IS NULL', [req.params.id, req.body.demo]);
        if (!rowCount) throw notFound('AI');
        await audit(client, { action: 'ai.demo_label', actorUserId: req.auth!.userId, entityType: 'ai', entityId: req.params.id, ip: req.ip, data: { demo: req.body.demo } });
        await client.query(`SELECT pg_notify('alt_ai_events', $1)`, [JSON.stringify({ aiId: req.params.id, event: 'demo' })]);
        return { id: req.params.id, demo: req.body.demo };
      });
    },
  );

  // Module 5 forensics: AIs (least healthy first), and how one behaved over time.
  r.get(
    '/admin/ais',
    { preHandler: behaviourReader, schema: { tags: ['admin'], summary: 'Find AIs by handle or name, least healthy first', querystring: z.object({ q: z.string().trim().max(60).default('') }) } },
    async (req) => searchAis(ctx, req.query.q),
  );

  r.get(
    '/admin/ais/:id/timeline',
    {
      preHandler: behaviourReader,
      schema: { tags: ['admin'], summary: 'An AI over time: replies and blocks per day, health, versions, cases and audit entries', params: z.object({ id: z.uuid() }), querystring: z.object({ days: z.coerce.number().int().min(1).max(90).default(30) }) },
    },
    async (req) => {
      const timeline = await aiTimeline(ctx, req.params.id, req.query.days);
      if (!timeline) throw notFound('AI');
      return timeline;
    },
  );

  // Abnormal-behaviour scans (Module 16 FE-3): what ALT's behaviour model saw, newest first.
  r.get(
    '/admin/behaviour',
    { preHandler: behaviourReader, schema: { tags: ['admin'], summary: 'Abnormal-behaviour scans (behaviour model) and the accounts they found unusual' } },
    async () => {
      const { rows } = await ctx.db.query(`SELECT * FROM core.behaviour_scans ORDER BY ran_at DESC LIMIT 10`);
      const ids = [...new Set(rows.flatMap((s) => (s.results as { userId: string }[]).map((x) => x.userId)))];
      const { rows: people } = ids.length
        ? await ctx.db.query<{ id: string; handle: string; display_name: string }>('SELECT id, handle, display_name FROM core.users WHERE id = ANY($1::uuid[])', [ids])
        : { rows: [] };
      const who = new Map(people.map((p) => [p.id, { handle: p.handle, displayName: p.display_name }]));
      return {
        features: BEHAVIOUR_FEATURES,
        minTrainingDays: MIN_TRAINING_DAYS,
        scans: rows.map((s) => ({
          id: String(s.id),
          ranAt: s.ran_at,
          status: s.status,
          model: s.model,
          trainedRows: s.trained_rows,
          scored: s.scored,
          flagged: s.flagged,
          thresholds: s.thresholds,
          results: (s.results as { userId: string }[]).map((x) => ({ ...x, user: who.get(x.userId) ?? null })),
        })),
      };
    },
  );

  r.post(
    '/admin/behaviour/scan',
    { preHandler: admin, schema: { tags: ['admin'], summary: 'Run the abnormal-behaviour scan now' } },
    async (req) => {
      const scan = await scanBehaviour(ctx);
      await tx(ctx.db, (client) => audit(client, { action: 'admin.behaviour_scan', actorUserId: req.auth!.userId, entityType: 'behaviour_scan', entityId: String(scan.id), ip: req.ip, data: { status: scan.status } }));
      return { id: String(scan.id), status: scan.status, trainedRows: scan.trained ?? 0, scored: scan.scored ?? 0, flagged: scan.flagged ?? 0 };
    },
  );

  r.get(
    '/admin/users',
    {
      preHandler: admin,
      schema: {
        tags: ['admin'],
        summary: 'Search accounts',
        querystring: z.object({ q: z.string().max(100).optional(), limit: z.coerce.number().int().min(1).max(100).default(25) }),
      },
    },
    async (req) => {
      const q = req.query.q ? `%${req.query.q}%` : null;
      const { rows } = await ctx.db.query(
        `SELECT id, handle, email, display_name, roles, locked_until, lock_reason IS NOT NULL AS suspended_by_staff, two_fa_enabled, created_at, deleted_at FROM core.users
          WHERE ($1::text IS NULL OR handle ILIKE $1 OR email ILIKE $1 OR display_name ILIKE $1)
          ORDER BY created_at DESC LIMIT $2`,
        [q, req.query.limit],
      );
      return rows.map((u) => ({ ...u, roles: parseRoles(u.roles) }));
    },
  );

  // Module 3: an admin creates an account (a new member of staff, or someone ALT signs up for). No password is handed
  // over: the person sets their own with "Forgot password?" in the ALT Account window, which also proves the email is theirs.
  r.post(
    '/admin/users',
    {
      preHandler: admin,
      schema: {
        tags: ['admin'],
        summary: 'Create an account; the email it sends tells the person how to set their own password',
        body: z.object({
          email: Email,
          displayName: z.string().trim().min(1).max(60),
          handle: Handle.optional(),
          roles: z.array(z.enum(ALL_ROLES)).min(1).default(['participant']),
        }),
      },
    },
    async (req, reply) => {
      const b = req.body;
      const roles = [...new Set(b.roles)];
      const user = await tx(ctx.db, async (client) => {
        const handle = b.handle ?? (await uniqueHandle(client, b.displayName));
        const created = await createUser(ctx, client, { handle, displayName: b.displayName, email: b.email, emailVerified: false, passwordHash: null, roles });
        await audit(client, { action: 'admin.user_created', actorUserId: req.auth!.userId, entityType: 'user', entityId: created.id, ip: req.ip, data: { handle, roles } });
        return created;
      });
      await ctx.mailer.send({
        to: b.email,
        subject: 'Your ALT account is ready',
        text: `Hello ${b.displayName},\n\nALT staff made an ALT account for you: @${user.handle}. The same account works in ALTER, ALTERA and ALTAR.\n\nTo start, set your own password: open ${ctx.config.publicUrl}/core/account/ , choose "Forgot password?" and enter this email address. We will send you a code.\n\nIf you did not expect this, ignore this email.\n\nALT`,
      });
      return reply.status(201).send({ id: user.id, handle: user.handle, email: b.email, displayName: user.display_name, roles: parseRoles(user.roles) });
    },
  );

  // Module 3: closing an account. Signs it out, removes the personal details (name, email, picture, bio, password,
  // 2FA, push devices) and keeps what the records need: the audit log, cases and the blockchain's history.
  r.post(
    '/admin/users/:id/close',
    {
      preHandler: admin,
      schema: {
        tags: ['admin'],
        summary: 'Close an account: sign it out everywhere and remove its personal details; records stay',
        params: z.object({ id: z.uuid() }),
        body: z.object({ reason: z.string().trim().min(3).max(1000) }),
      },
    },
    async (req) => {
      const me = req.auth!.userId;
      if (req.params.id === me) throw forbidden('NOT_YOURSELF', 'Another admin must close your account.');
      const handle = `closed_${req.params.id.replace(/-/g, '').slice(0, 10)}`;
      const sessions = await tx(ctx.db, async (client) => {
        const user = await findUserById(client, req.params.id, true);
        if (!user) throw notFound('User');
        if (user.roles.includes('admin')) throw forbidden('ADMIN_ACCOUNT', 'Take away the admin role first.');
        // An AI with an identity token lives on-chain and keeps acting until suspended there: do that first, so
        // nothing speaks for an account that is gone.
        const { rows: active } = await client.query<{ name: string }>(
          `SELECT a.name FROM core.personal_ais a JOIN core.ai_identity_tokens t ON t.ai_id = a.id WHERE a.owner_id = $1 AND NOT t.suspended ORDER BY a.name`,
          [user.id],
        );
        if (active.length) throw conflict('ACTIVE_AIS', `Suspend their AIs on-chain first: ${active.map((a) => a.name).join(', ')}.`);
        // Told before the address is removed.
        if (user.email) {
          await ctx.mailer.send({ to: user.email, subject: 'Your ALT account was closed', text: `Hello ${user.display_name},\n\nALT closed your account.\n\nReason: ${req.body.reason}\n\nYour details were removed.\n\nALT` });
        }
        const ended = await revokeAllSessions(client, user.id, 'account_closed');
        await client.query(
          `UPDATE core.users SET handle = $2, email = NULL, email_verified_at = NULL, display_name = 'Closed account', bio = NULL, avatar_url = NULL,
                  password_hash = NULL, two_fa_enabled = false, two_fa_secret_enc = NULL, two_fa_pending_secret_enc = NULL,
                  roles = '{participant}'::core.user_role[], locked_until = '2100-01-01T00:00:00Z', lock_reason = $3, deleted_at = now()
            WHERE id = $1`,
          [user.id, handle, req.body.reason],
        );
        await client.query('DELETE FROM core.platform_avatars WHERE user_id = $1', [user.id]);
        await client.query('DELETE FROM core.push_devices WHERE user_id = $1', [user.id]);
        await audit(client, { action: 'admin.user_closed', actorUserId: me, entityType: 'user', entityId: user.id, ip: req.ip, data: { reason: req.body.reason, formerHandle: user.handle, sessionsEnded: ended } });
        // ALTERA and ALTAR remove what they hold about the person (e.g. an ALTERA bio).
        await client.query(`SELECT pg_notify('alt_user_events', $1)`, [JSON.stringify({ userId: user.id, event: 'closed' })]);
        return ended;
      });
      return { id: req.params.id, handle, closed: true, sessionsEnded: sessions };
    },
  );

  r.put(
    '/admin/users/:id/roles',
    {
      preHandler: admin,
      schema: {
        tags: ['admin'],
        summary: 'Set a user’s roles',
        params: z.object({ id: z.uuid() }),
        body: z.object({ roles: z.array(z.enum(ALL_ROLES)).min(1) }),
      },
    },
    async (req) => {
      const roles = [...new Set(req.body.roles)];
      await tx(ctx.db, async (client) => {
        const user = await findUserById(client, req.params.id, true);
        if (!user) throw notFound('User');
        await client.query('UPDATE core.users SET roles = $2::core.user_role[] WHERE id = $1', [user.id, roles]);
        await audit(client, { action: 'admin.roles_changed', actorUserId: req.auth!.userId, entityType: 'user', entityId: user.id, ip: req.ip, data: { from: user.roles, to: roles } });
      });
      return { id: req.params.id, roles };
    },
  );

  r.post(
    '/admin/users/:id/unlock',
    { preHandler: admin, schema: { tags: ['admin'], summary: 'Clear a lockout after failed sign-ins (a suspension by staff is lifted with Unlock, which tells the person)', params: z.object({ id: z.uuid() }) } },
    async (req) => {
      await tx(ctx.db, async (client) => {
        const { rows } = await client.query<{ lock_reason: string | null; locked_until: Date | null }>('SELECT lock_reason, locked_until FROM core.users WHERE id = $1 FOR UPDATE', [req.params.id]);
        if (!rows[0]) throw notFound('User');
        if (rows[0].lock_reason && rows[0].locked_until && rows[0].locked_until > new Date()) {
          throw conflict('SUSPENDED_BY_STAFF', 'ALT staff suspended this account. Lift it with Unlock, so it is recorded as a decision and the person is told.');
        }
        await client.query('UPDATE core.users SET locked_until = NULL, lock_reason = NULL, failed_login_count = 0 WHERE id = $1', [req.params.id]);
        await audit(client, { action: 'admin.user_unlocked', actorUserId: req.auth!.userId, entityType: 'user', entityId: req.params.id, ip: req.ip });
      });
      return { ok: true };
    },
  );

  r.get(
    '/admin/audit',
    {
      preHandler: auditReader,
      schema: {
        tags: ['admin'],
        summary: 'Audit log entries, newest first (before = an entry id, to page back)',
        querystring: z.object({
          userId: z.uuid().optional(),
          action: z.string().max(80).optional(),
          entityId: z.string().max(200).optional(),
          before: z.coerce.number().int().positive().optional(),
          limit: z.coerce.number().int().min(1).max(200).default(50),
        }),
      },
    },
    async (req) => {
      const q = req.query;
      const { rows } = await ctx.db.query(
        `SELECT a.id, a.occurred_at, a.actor_user_id, u.handle AS actor_handle, a.actor_service, a.action, a.entity_type, a.entity_id, a.ip, a.data, a.hash
           FROM core.audit_log a LEFT JOIN core.users u ON u.id = a.actor_user_id
          WHERE ($1::uuid IS NULL OR a.actor_user_id = $1) AND ($2::text IS NULL OR a.action LIKE $2 || '%')
            AND ($3::text IS NULL OR a.entity_id = $3) AND ($4::bigint IS NULL OR a.id < $4)
          ORDER BY a.id DESC LIMIT $5`,
        [q.userId ?? null, q.action ?? null, q.entityId ?? null, q.before ?? null, q.limit],
      );
      return rows;
    },
  );

  r.get('/admin/audit/verify', { preHandler: auditReader, schema: { tags: ['admin'], summary: 'Re-check the audit log hash chain' } }, async () =>
    verifyAuditChain(ctx.db),
  );

  // ---------------------------------------------------------------- development helpers

  if (!ctx.config.isProd) {
    r.get('/dev/mail', { schema: { tags: ['dev'], summary: 'Development only: emails the server would have sent (OTP codes)' } }, async () =>
      ctx.mailer.outbox(),
    );
  }
}
