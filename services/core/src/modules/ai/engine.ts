import type { Ctx } from '../../context.js';
import { AppError } from '../../lib/errors.js';
import type { LlmMessage, LlmOptions, LlmResult } from './llm.js';
import { checkSafety, FLAGGED_REPLY } from './moderation.js';
import { tx } from '../../db.js';
import { fileCase } from '../cases/cases.js';
import { buildSystemPrompt, parsePersona, temperatureFor, type Channel } from './persona.js';
import { approvedMemories, consentState, datasetTexts, loadVersion, type AiRow, type VersionRow } from './repo.js';
import { aiInboxFor } from './ai-messages.js';
import { retrieveSemantic } from './semantic.js';
import { chatVoice } from './chat-export.js';

export interface RespondInput {
  ai: AiRow;
  /** `draft` (owner testing in ALTER), `current` (the published, verified version) or one version by id (evaluation). */
  version: 'draft' | 'current' | { id: string };
  channel: Channel;
  /** Conversation so far, oldest first. The last message is the one to answer. */
  messages: { role: 'user' | 'assistant'; content: string }[];
  callerUserId?: string | null;
  callerService?: string | null;
  /** ALT Chat: recent chat messages involving this AI, for the owner's private chat with it. */
  chatContext?: { from: string; content: string; at: string }[];
}

export interface RespondResult {
  text: string;
  flagged: boolean;
  categories: string[];
  provider: string;
  model: string;
  latencyMs: number;
  versionId: string | null;
}

const MAX_TOKENS = { short: 180, medium: 450, long: 900 } as const;

/**
 * The inference socket: a version trained by a real trainer (cloud or local) answers through its adapter
 * on ALT's inference server (ADAPTER_INFERENCE_URL). Base versions, simulated trainings and an unreachable
 * server use the base engine; the provider that answered is logged with every reply.
 */
async function speak(ctx: Ctx, version: VersionRow | null, messages: LlmMessage[], options: LlmOptions): Promise<LlmResult> {
  const url = ctx.config.training.inferenceUrl;
  if (url && version?.engine === 'adapter' && version.training_mode !== 'simulated' && version.adapter_uri) {
    try {
      const res = await fetch(`${url}/v1/adapter-chat`, {
        method: 'POST',
        // Only ALT Core may use ALT's inference server. A training PC holds only the trainer key (TRAINER_KEY), never
        // the service key, so when there is one Core proves itself with it (owner, 2026-12-06: the RTX PC serves).
        headers: { 'content-type': 'application/json', 'x-alt-service-key': ctx.config.trainerKey ?? ctx.config.internalServiceKey, 'x-alt-service': 'core' },
        body: JSON.stringify({ baseModel: version.base_model, adapterUri: version.adapter_uri, adapterSha256: version.adapter_sha256, messages, ...options }),
        signal: AbortSignal.timeout(60_000),
      });
      if (res.ok) {
        const body = (await res.json()) as { text?: unknown; tokensIn?: number; tokensOut?: number };
        if (typeof body.text === 'string' && body.text.trim()) {
          return { text: body.text, provider: 'alt-adapter', model: `adapter:${version.adapter_sha256!.slice(0, 12)}`, tokensIn: body.tokensIn, tokensOut: body.tokensOut };
        }
      }
    } catch {
      // Falls back to the base engine below.
    }
  }
  return ctx.llm.complete(messages, options);
}

/**
 * The persona engine: the one place that makes an AI speak, whichever ALT platform asks.
 * Same persona, same memories, same rules everywhere, and every reply is moderated and logged.
 */
export async function respond(ctx: Ctx, input: RespondInput): Promise<RespondResult> {
  const { ai } = input;
  let personaSource: unknown = ai.draft_config;
  let versionId: string | null = null;
  let memoryIds: string[] | undefined;
  let datasetIds: string[] | undefined;
  let version: VersionRow | null = null;

  if (input.version === 'current') {
    if (!ai.current_version_id || ai.status !== 'verified') {
      throw new AppError(409, 'AI_NOT_VERIFIED', 'This AI has no verified version yet.');
    }
    const v = await loadVersion(ctx.db, ai.current_version_id);
    if (!v) throw new AppError(409, 'AI_NOT_VERIFIED', 'This AI has no verified version yet.');
    personaSource = v.persona_config;
    version = v;
    versionId = v.id;
    memoryIds = v.memory_ids;
    datasetIds = v.dataset_ids;
  } else if (typeof input.version === 'object') {
    const v = await loadVersion(ctx.db, input.version.id);
    if (!v || v.ai_id !== ai.id) throw new AppError(404, 'NOT_FOUND', 'Version not found.');
    personaSource = v.persona_config;
    version = v;
    versionId = v.id;
    memoryIds = v.memory_ids;
    datasetIds = v.dataset_ids;
  }

  // Data leaves ALT only with the owner's consent (Module 8).
  const usesExternalProvider = ctx.llm.names.some((n) => n !== 'mock');
  if (usesExternalProvider && !(await consentState(ctx.db, ai.id)).third_party_processing.granted) {
    throw new AppError(403, 'CONSENT_REQUIRED', 'The owner has not agreed to AI replies being generated by an external provider.', {
      scope: 'third_party_processing',
    });
  }

  const persona = parsePersona(personaSource);
  const { rows: ownerRows } = await ctx.db.query<{ display_name: string }>('SELECT display_name FROM core.users WHERE id = $1', [ai.owner_id]);
  const lastUser = [...input.messages].reverse().find((m) => m.role === 'user')?.content ?? '';
  const [memories, docs] = await Promise.all([approvedMemories(ctx.db, ai.id, memoryIds), datasetTexts(ctx, ctx.db, ai.id, datasetIds)]);

  const system = buildSystemPrompt({
    ai: { name: ai.name, handle: ai.handle },
    ownerName: ownerRows[0]?.display_name ?? 'their owner',
    persona,
    memories: memories.map((m) => m.content),
    // Chat exports teach how the owner texts (voice examples, emojis), never facts to quote.
    knowledge: await retrieveSemantic(ctx, docs.filter((d) => d.kind !== 'chat_export'), lastUser),
    voice: chatVoice(docs.filter((d) => d.kind === 'chat_export').map((d) => d.text)),
    channel: input.channel,
    // The owner talking to their own AI: it knows what other people's AIs told it (AI-to-AI, Module 14).
    aiInbox: input.channel === 'alter_chat' && input.callerUserId === ai.owner_id ? await aiInboxFor(ctx.db, ai.id, ai.owner_id) : undefined,
    chatContext: input.chatContext,
  });
  const messages: LlmMessage[] = [{ role: 'system', content: system }, ...input.messages.slice(-12)];

  const started = Date.now();
  const result = await speak(ctx, version, messages, { temperature: temperatureFor(persona), maxTokens: MAX_TOKENS[persona.style.verbosity] });
  const latencyMs = Date.now() - started;
  const check = await checkSafety(ctx.ml, result.text);

  await ctx.db.query(
    `INSERT INTO core.interaction_log (ai_id, version_id, channel, caller_user_id, caller_service, provider, model, latency_ms, tokens_in, tokens_out, flagged)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [ai.id, versionId, input.channel, input.callerUserId ?? null, input.callerService ?? null, result.provider, result.model, latencyMs, result.tokensIn ?? null, result.tokensOut ?? null, check.flagged],
  );

  // M16-FE-3: a live AI that says something the rules block is flagged for staff in the ALT Command
  // Centre (one case per AI while open). Only the blocked reply is kept as evidence, not what the
  // person wrote. An owner testing a draft in ALTER is not flagged.
  if (check.flagged && input.version === 'current') {
    const platform = input.channel.startsWith('altera') ? 'altera' : input.channel.startsWith('altar') ? 'altar' : 'alter';
    await tx(ctx.db, (client) =>
      fileCase(client, {
        kind: 'flag',
        platform,
        category: 'blocked_reply',
        title: `${ai.name}: moderation blocked a reply`,
        priority: 'high',
        subject: { type: 'ai', id: ai.id, aiId: ai.id, userId: ai.owner_id },
        evidence: { channel: input.channel, categories: check.categories, matched: check.matches, checked_by: check.source, toxicity: check.level, blocked_reply: result.text.slice(0, 2000) },
        service: 'core',
      }),
    ).catch(() => {});
  }

  return {
    text: check.flagged ? FLAGGED_REPLY : result.text,
    flagged: check.flagged,
    categories: check.categories,
    provider: result.provider,
    model: result.model,
    latencyMs,
    versionId,
  };
}
