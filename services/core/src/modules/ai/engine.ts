import type { Ctx } from '../../context.js';
import { AppError } from '../../lib/errors.js';
import type { LlmMessage, LlmOptions, LlmResult } from './llm.js';
import { checkSafety, FLAGGED_REPLY } from './moderation.js';
import { tx } from '../../db.js';
import { fileCase } from '../cases/cases.js';
import { buildSystemPrompt, parsePersona, REMEMBER_LINE, temperatureFor, type Channel } from './persona.js';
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
  /** The owner's private ALT Chat with their AI: it may suggest memories (REMEMBER lines), with their consent. */
  suggestMemories?: boolean;
}

export interface RespondResult {
  text: string;
  flagged: boolean;
  categories: string[];
  provider: string;
  model: string;
  latencyMs: number;
  versionId: string | null;
  /** What the AI suggested keeping (`suggestMemories`), dated; removed from `text`. */
  remember: string[];
}

const MAX_TOKENS = { short: 180, medium: 450, long: 900 } as const;

/**
 * Where an AI acts for its own owner, among the people they talk to (ALT Chat and AI-to-AI messages): the published
 * version speaks with every memory its owner has approved, the newest included, so what they told it today counts
 * today. ALTERA, ALTAR and anyone who rents or buys the AI get exactly the published version (ROADMAP §4).
 */
const OWNER_CHANNELS: ReadonlySet<Channel> = new Set(['alter_chat', 'chat_tag', 'chat_relay', 'ai_message']);

const safeZone = (tz: string) => {
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: tz });
    return tz;
  } catch {
    return 'UTC';
  }
};

/** Today in the owner's time zone, e.g. "Thursday, 10 December 2026"; an unknown zone falls back to UTC. */
export function todayIn(timeZone: string, now = new Date()): string {
  return new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: safeZone(timeZone) }).format(now);
}

/** The words of a sentence, for comparing memories ("Tayyab’s" and "tayyab's" alike). */
const wordsOf = (s: string) => new Set(s.toLowerCase().replace(/[’']/g, "'").split(/[^\p{L}\p{N}']+/u).filter((w) => w.length > 2));

/** Whether a suggestion only repeats something the AI already keeps or suggested (most of its words are there). */
export function repeats(suggestion: string, known: string[]): boolean {
  const mine = wordsOf(suggestion);
  if (!mine.size) return true;
  return known.some((k) => {
    const theirs = wordsOf(k);
    let shared = 0;
    for (const w of mine) if (theirs.has(w)) shared++;
    return shared / mine.size >= 0.8;
  });
}

/** Takes the REMEMBER lines out of a reply: the text to show, and what to suggest keeping (at most 3). */
export function splitRemember(text: string): { text: string; remember: string[] } {
  const remember = [...text.matchAll(REMEMBER_LINE)].map((m) => m[1]!.trim().replace(/^["“]|["”]$/g, '').slice(0, 280)).filter(Boolean).slice(0, 3);
  return { text: text.replace(REMEMBER_LINE, '').replace(/\n{3,}/g, '\n\n').trim(), remember };
}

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
    // Acting for its owner, the AI knows everything they approved since; elsewhere, only what this version holds.
    memoryIds = OWNER_CHANNELS.has(input.channel) ? undefined : v.memory_ids;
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
  const remember = input.suggestMemories
    ? input.callerUserId === ai.owner_id && (await consentState(ctx.db, ai.id)).interaction_learning.granted
      ? 'on'
      : 'off'
    : undefined;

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
    today: todayIn(ctx.config.timeZone),
    remember,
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

  // What the AI suggests keeping leaves the reply, dated so "today" still means that day later.
  const kept = remember === 'on' && !check.flagged ? splitRemember(result.text) : { text: result.text, remember: [] };
  if (kept.remember.length) {
    // Never suggest again what it already keeps or what is already waiting for the owner.
    const { rows: waiting } = await ctx.db.query<{ content: string }>(`SELECT content FROM core.ai_memories WHERE ai_id = $1 AND status = 'proposed'`, [ai.id]);
    const known = [...memories.map((m) => m.content), ...waiting.map((m) => m.content)];
    kept.remember = kept.remember.filter((m) => !repeats(m, known));
  }
  const told = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: safeZone(ctx.config.timeZone) }).format(new Date());

  return {
    text: check.flagged ? FLAGGED_REPLY : kept.text || 'Noted.',
    remember: kept.remember.map((m) => `${m.replace(/[.\s]+$/, '')} (told on ${told}).`),
    flagged: check.flagged,
    categories: check.categories,
    provider: result.provider,
    model: result.model,
    latencyMs,
    versionId,
  };
}
