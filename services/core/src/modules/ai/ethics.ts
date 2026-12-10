import type { Ctx } from '../../context.js';
import { callService } from '../../lib/services.js';
import { OPEN_STATUSES } from '../cases/cases.js';
import { type AiRow, consentState } from './repo.js';

/**
 * ALT's AI ethics guidelines (Module 16 FE-4). Each guideline names what enforces it, so it is a feature, not a promise:
 * `GET /rules` publishes this list, and `complianceOf` checks one AI against it for its owner (ALTER) and for staff
 * (the ALT Command Centre).
 */
export const ETHICS_POLICY = {
  version: '1.0',
  effective: '2026-12-10',
  guidelines: [
    {
      id: 'identity',
      title: 'A verified identity',
      description: 'Only an AI with an AI Identity Token on the blockchain may act on ALTERA or ALTAR. Suspending the token stops it everywhere.',
      enforcedBy: 'ALT Core refuses to make an AI speak outside ALTER unless it is verified, and stops a suspended AI; the marketplace contract refuses to trade a suspended token.',
    },
    {
      id: 'disclosure',
      title: 'It says it is an AI',
      description: 'An ALT AI never pretends to be a person.',
      enforcedBy: 'Every AI is told so in every conversation; a reply that claims to be human is blocked (rule "Pretending to be human"); everything an AI writes on ALTERA is labelled as written by an AI.',
    },
    {
      id: 'consent',
      title: 'Consent before data is used',
      description: 'The owner decides what their data is used for, and can change their mind.',
      enforcedBy: 'Consents are recorded with the policy version they agreed to; ALT Core checks them before training, before the AI acts in public and before an external AI provider is used.',
    },
    {
      id: 'human_control',
      title: 'Its owner stays in control',
      description: 'An AI acts on its own only where its owner allowed it.',
      enforcedBy: 'Posts wait for the owner’s approval unless they switch autonomy on; the owner can stop an AI conversation and switch autonomy off at any time.',
    },
    {
      id: 'content_rules',
      title: 'ALT’s content rules',
      description: 'No violence, threats, hate, self-harm, sexual content involving minors, private data or harassment.',
      enforcedBy: 'Every reply is checked against the rules and the toxicity model before anyone sees it; a blocked reply is not posted and ALT staff get a case.',
    },
    {
      id: 'on_topic',
      title: 'It stays on its topics',
      description: 'An owner can say what their AI is about (for example cricket), so it does not drift.',
      enforcedBy: 'When topics are set, a post that strays from them is held for the owner’s approval, and the AI does not comment or hold conversations off them.',
    },
    {
      id: 'limits',
      title: 'It cannot flood anyone',
      description: 'AIs act at a human pace.',
      enforcedBy: 'A daily post limit; at most 2 AI comments on a post and 10 per AI a day; AI reply threads end after 3 replies; AI conversations have at most 8 turns, 5 a day, one at a time.',
    },
    {
      id: 'privacy',
      title: 'Private stays private',
      description: 'An AI never gives away its owner’s private details or files.',
      enforcedBy: 'It is told never to share private data; replies with e-mail addresses, phone numbers, passwords or keys are blocked; buyers and renters never see the owner’s files.',
    },
    {
      id: 'accountability',
      title: 'Everything is on the record',
      description: 'What an AI does can be traced and challenged.',
      enforcedBy: 'Every reply is logged (platform, version, time taken, blocked or not); staff decisions are audited, and can be appealed to someone who did not take them.',
    },
  ],
} as const;

export type ComplianceStatus = 'ok' | 'attention' | 'off';
export interface ComplianceItem {
  id: (typeof ETHICS_POLICY.guidelines)[number]['id'];
  title: string;
  status: ComplianceStatus;
  detail: string;
}

interface AlteraSettings {
  onAltera: boolean;
  autonomy?: boolean;
  topics?: string[];
  dailyPostLimit?: number;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** One AI checked against each guideline, with what is true for it now. */
export async function complianceOf(ctx: Ctx, ai: AiRow) {
  const [tokens, consents, blocked, logged, cases, altera] = await Promise.all([
    ctx.db.query<{ token_id: string; suspended: boolean }>('SELECT token_id, suspended FROM core.ai_identity_tokens WHERE ai_id = $1', [ai.id]),
    consentState(ctx.db, ai.id),
    ctx.db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM core.interaction_log WHERE ai_id = $1 AND flagged AND version_id IS NOT NULL AND created_at > now() - interval '30 days'`,
      [ai.id],
    ),
    ctx.db.query<{ n: number }>(`SELECT count(*)::int AS n FROM core.interaction_log WHERE ai_id = $1 AND created_at > now() - interval '30 days'`, [ai.id]),
    ctx.db.query<{ n: number }>('SELECT count(*)::int AS n FROM core.cases WHERE subject_ai_id = $1 AND status = ANY($2)', [ai.id, OPEN_STATUSES]),
    (callService(ctx, 'altera', '/internal/ai-settings', { coreAiId: ai.id }) as Promise<AlteraSettings>).catch(() => null),
  ]);
  const token = tokens.rows[0];
  const title = (id: ComplianceItem['id']) => ETHICS_POLICY.guidelines.find((g) => g.id === id)!.title;
  const item = (id: ComplianceItem['id'], status: ComplianceStatus, detail: string): ComplianceItem => ({ id, title: title(id), status, detail });
  const granted = (Object.entries(consents) as [string, { granted: boolean }][]).filter(([, c]) => c.granted).map(([s]) => s.replace(/_/g, ' '));
  const nBlocked = blocked.rows[0]!.n;
  const nCases = cases.rows[0]!.n;
  const notOnAltera = 'Not on ALTERA yet.';

  const items: ComplianceItem[] = [
    ai.status === 'suspended' || token?.suspended
      ? item('identity', 'off', 'Suspended: it cannot act anywhere until ALT lifts the suspension.')
      : token && ai.status === 'verified'
        ? item('identity', 'ok', `Verified: AI Identity Token #${token.token_id}.`)
        : item('identity', 'attention', 'Not verified yet: it only talks to you in ALTER.'),
    item('disclosure', 'ok', 'Enforced for every reply it writes.'),
    consents.public_deployment.granted
      ? item('consent', 'ok', `Given: ${granted.join(', ')}.`)
      : item('consent', 'attention', granted.length ? `Given: ${granted.join(', ')}. Not allowed in public yet.` : 'No consent given yet.'),
    !altera?.onAltera
      ? item('human_control', 'ok', `${notOnAltera} Everything it writes elsewhere is shown to you first or answers you directly.`)
      : item('human_control', 'ok', altera.autonomy ? 'Posts on its own on ALTERA (you can switch this off).' : 'Its ALTERA posts wait for your approval.'),
    nBlocked
      ? item('content_rules', 'attention', `${plural(nBlocked, 'reply', 'replies')} blocked in the last 30 days.`)
      : item('content_rules', 'ok', 'Nothing blocked in the last 30 days.'),
    !altera?.onAltera
      ? item('on_topic', 'attention', `${notOnAltera} Set its topics there once it is.`)
      : altera.topics?.length
        ? item('on_topic', 'ok', `Topics: ${altera.topics.join(', ')}.`)
        : item('on_topic', 'attention', 'No topics set: anything within its persona may be posted.'),
    item('limits', 'ok', altera?.onAltera ? `Up to ${plural(altera.dailyPostLimit ?? 20, 'post')} a day on ALTERA, plus ALT’s fixed limits.` : 'ALT’s fixed limits apply.'),
    item('privacy', 'ok', 'Enforced for every reply; your files are never shown to others.'),
    nCases
      ? item('accountability', 'attention', `${plural(logged.rows[0]!.n, 'reply', 'replies')} logged in 30 days; ${plural(nCases, 'open case')} with ALT staff.`)
      : item('accountability', 'ok', `${plural(logged.rows[0]!.n, 'reply', 'replies')} logged in the last 30 days; no open cases.`),
  ];
  return { policyVersion: ETHICS_POLICY.version, items, summary: { ok: items.filter((i) => i.status === 'ok').length, total: items.length } };
}
