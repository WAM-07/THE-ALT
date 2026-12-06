import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Ctx, Role } from '../../context.js';
import { forbidden } from '../../lib/errors.js';
import { cancelTraining, moveTraining, pauseTraining, resumeTraining, trainingOut, trainingQueue } from '../../modules/ai/training.js';
import { requireStaff } from '../auth-guard.js';

const Id = z.object({ id: z.uuid() });

/**
 * The training queue in the ALT Command Centre (owner's request, 2026-12-06): every training on ALT's trainers, in
 * the order they take them, with how long each should take. Admins, moderators and auditors see it; admins pause,
 * resume, move and cancel. Signed in to the Command Centre itself (requireStaff).
 */
export async function trainingQueueRoutes(app: FastifyInstance, ctx: Ctx) {
  const r = app.withTypeProvider<ZodTypeProvider>();
  const staff = requireStaff(ctx);
  const only = (roles: Role[]) => async (req: FastifyRequest, reply: FastifyReply) => {
    await staff(req, reply);
    if (!req.auth!.roles.some((x) => roles.includes(x))) throw forbidden();
  };
  const viewer = only(['admin', 'moderator', 'auditor']);
  const admin = only(['admin']);

  r.get('/admin/trainings', { preHandler: viewer, schema: { tags: ['admin'], summary: 'The training queue: running and waiting trainings with expected times, the trainers, and the last finished ones' } }, async () =>
    trainingQueue(ctx),
  );

  r.post('/admin/trainings/:id/pause', { preHandler: admin, schema: { tags: ['admin'], summary: 'Pause a training (a running one stops at its next checkpoint and keeps its saved steps)', params: Id } }, async (req) =>
    trainingOut(await pauseTraining(ctx, req.params.id, req.auth!.userId, req.ip)),
  );

  r.post('/admin/trainings/:id/resume', { preHandler: admin, schema: { tags: ['admin'], summary: 'Let a paused training go again, at its place in the queue', params: Id } }, async (req) =>
    trainingOut(await resumeTraining(ctx, req.params.id, req.auth!.userId, req.ip)),
  );

  r.post(
    '/admin/trainings/:id/move',
    { preHandler: admin, schema: { tags: ['admin'], summary: 'Move a waiting training to the top or bottom, or one place up or down', params: Id, body: z.object({ to: z.enum(['top', 'up', 'down', 'bottom']) }) } },
    async (req) => trainingOut(await moveTraining(ctx, req.params.id, req.body.to, req.auth!.userId, req.ip)),
  );

  r.post(
    '/admin/trainings/:id/cancel',
    { preHandler: admin, schema: { tags: ['admin'], summary: 'Cancel a training; the owner sees the reason', params: Id, body: z.object({ reason: z.string().trim().min(3).max(300) }) } },
    async (req) => trainingOut(await cancelTraining(ctx, req.params.id, req.auth!.userId, req.body.reason, req.ip)),
  );
}
