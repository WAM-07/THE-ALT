import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Ctx } from '../../context.js';
import { chatDetail, chatProfile, discardChatDraft, findPeople, listChats, openAssistant, openDirect, postMessage, reactToMessage, REACTIONS, reportChatMessage, sendChatDraft, setAiInChat, setChatMode, setTyping } from '../../modules/chat/chats.js';
import { requireUser } from '../auth-guard.js';

/** ALT Chat (owner's request 2026-12-02): a messenger in ALTER by username, where people can tag AIs. */
export async function chatRoutes(app: FastifyInstance, ctx: Ctx) {
  const r = app.withTypeProvider<ZodTypeProvider>();
  const authed = requireUser(ctx);
  const tags = ['chat'];
  const ChatId = z.object({ id: z.uuid() });

  r.get('/chats', { preHandler: authed, schema: { tags, summary: 'Your chats, newest first, with unread counts and your AIs’ waiting drafts' } }, async (req) => listChats(ctx, req.auth!.userId));

  r.get('/chats/people', { preHandler: authed, schema: { tags, summary: 'Find someone to chat with, by username or name', querystring: z.object({ q: z.string().trim().max(40) }) } }, async (req) =>
    findPeople(ctx, req.auth!.userId, req.query.q),
  );

  r.post(
    '/chats',
    {
      preHandler: authed,
      schema: {
        tags,
        summary: 'Open a chat with someone (by username), or your private chat with one of your AIs',
        body: z.object({ handle: z.string().trim().min(2).max(40).optional(), aiId: z.uuid().optional() }).refine((b) => Boolean(b.handle) !== Boolean(b.aiId), { message: 'Give either handle or aiId.' }),
      },
    },
    async (req) => (req.body.aiId ? openAssistant(ctx, req.auth!.userId, req.body.aiId) : openDirect(ctx, req.auth!.userId, req.body.handle!)),
  );

  r.get('/chats/:id', { preHandler: authed, schema: { tags, summary: 'One chat: members, AIs you can tag, messages (marks it read)', params: ChatId } }, async (req) =>
    chatDetail(ctx, req.auth!.userId, req.params.id),
  );

  r.get('/chats/:id/profile', { preHandler: authed, schema: { tags, summary: 'The other person’s ALTER profile and the AIs in this chat', params: ChatId } }, async (req) =>
    chatProfile(ctx, req.auth!.userId, req.params.id),
  );

  r.put(
    '/chats/:id/ais/:aiId',
    {
      preHandler: authed,
      schema: {
        tags,
        summary: 'Add one of your AIs to this chat, or take it out (only you can, for your own AIs)',
        params: z.object({ id: z.uuid(), aiId: z.uuid() }),
        body: z.object({ inChat: z.boolean() }),
      },
    },
    async (req) => setAiInChat(ctx, req.auth!.userId, req.params.id, req.params.aiId, req.body.inChat, req.ip),
  );

  r.post(
    '/chats/:id/messages',
    {
      preHandler: authed,
      config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
      schema: { tags, summary: 'Send a message; tagged AIs answer (or draft an answer for their owner)', params: ChatId, body: z.object({ content: z.string().trim().min(1).max(4000) }) },
    },
    async (req, reply) => reply.status(201).send(await postMessage(ctx, req.auth!.userId, req.params.id, req.body.content, req.ip)),
  );

  r.post(
    '/chats/messages/:messageId/send',
    { preHandler: authed, schema: { tags, summary: 'Send your AI’s draft, as written or edited', params: z.object({ messageId: z.uuid() }), body: z.object({ content: z.string().trim().min(1).max(4000).optional() }) } },
    async (req) => sendChatDraft(ctx, req.auth!.userId, req.params.messageId, req.body.content, req.ip),
  );

  r.delete('/chats/messages/:messageId', { preHandler: authed, schema: { tags, summary: 'Discard your AI’s draft', params: z.object({ messageId: z.uuid() }) } }, async (req, reply) => {
    await discardChatDraft(ctx, req.auth!.userId, req.params.messageId);
    return reply.status(204).send();
  });

  r.post(
    '/chats/messages/:messageId/report',
    {
      preHandler: authed,
      config: { rateLimit: { max: 10, timeWindow: '1 hour' } },
      schema: {
        tags,
        summary: 'Report a message someone (or their AI) sent you: ALT staff review it in the Command Centre',
        params: z.object({ messageId: z.uuid() }),
        body: z.object({ reason: z.string().trim().min(2).max(100), details: z.string().trim().max(2000).optional() }),
      },
    },
    async (req) => reportChatMessage(ctx, req.auth!.userId, req.params.messageId, req.body.reason, req.body.details, req.ip),
  );

  r.put(
    '/chats/messages/:messageId/reaction',
    {
      preHandler: authed,
      config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
      schema: {
        tags,
        summary: 'React to a message in one of your chats (one reaction each; a new one replaces it)',
        params: z.object({ messageId: z.uuid() }),
        body: z.object({ emoji: z.enum(REACTIONS) }),
      },
    },
    async (req) => reactToMessage(ctx, req.auth!.userId, req.params.messageId, req.body.emoji),
  );

  r.delete(
    '/chats/messages/:messageId/reaction',
    { preHandler: authed, config: { rateLimit: { max: 60, timeWindow: '1 minute' } }, schema: { tags, summary: 'Take back your reaction', params: z.object({ messageId: z.uuid() }) } },
    async (req) => reactToMessage(ctx, req.auth!.userId, req.params.messageId, null),
  );

  r.post(
    '/chats/:id/typing',
    { preHandler: authed, config: { rateLimit: { max: 40, timeWindow: '1 minute' } }, schema: { tags, summary: 'Say you are typing in this chat (shows for a few seconds)', params: ChatId } },
    async (req) => setTyping(ctx, req.auth!.userId, req.params.id),
  );

  r.put(
    '/ais/:id/chat-mode',
    { preHandler: authed, schema: { tags, summary: 'Auto (your AI sends and answers directly) or permission (you approve everything it writes)', params: ChatId, body: z.object({ mode: z.enum(['auto', 'permission']) }) } },
    async (req) => setChatMode(ctx, req.auth!.userId, req.params.id, req.body.mode, req.ip),
  );
}
