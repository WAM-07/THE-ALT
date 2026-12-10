import type { MlClient, ToxicityLevel } from '../../lib/ml.js';

/**
 * The ethics layer (Module 16), in two parts. Fast rule-based checks (below) are a cheap, predictable floor and
 * catch what models miss (an AI claiming to be human, private data, dehumanising wording). On top, the toxicity
 * model in ALT's ML service (`checkSafety`) scores insults, obscenity, threats and identity-based hate.
 */
export interface ModerationResult {
  flagged: boolean;
  categories: string[];
  /** What set off each rule: the words it matched, so staff reviewing a block see why (owner, 2026-12-06). */
  matches: { category: string; text: string }[];
}

export interface SafetyCheck extends ModerationResult {
  /** The model's level ("none" when it was not consulted or found nothing). */
  level: ToxicityLevel;
  /** Borderline: not blocked, but a person sending it privately is asked to confirm. */
  warn: boolean;
  /** What decided: ALT's rules alone (model unavailable) or rules and the toxicity model. */
  source: 'rules' | 'rules+model';
  scores?: Record<string, number>;
}

/**
 * Rules plus the toxicity model. `flagged` (blocked) when a rule hits or the model says "toxic" or "severe";
 * `warn` when the model says "mild". Without the ML service it is exactly `moderate()`.
 */
export async function checkSafety(ml: MlClient | null, text: string): Promise<SafetyCheck> {
  const rules = moderate(text);
  const model = ml && text.trim() ? (await ml.toxicity([text]))?.[0] ?? null : null;
  if (!model) return { ...rules, level: 'none', warn: false, source: 'rules' };
  const blocking = model.level === 'toxic' || model.level === 'severe';
  const categories = [...new Set([...rules.categories, ...(blocking ? model.categories : [])])];
  const flagged = rules.flagged || blocking;
  return { flagged, categories, matches: rules.matches, level: model.level, warn: !flagged && model.level === 'mild', source: 'rules+model', scores: model.scores };
}

/**
 * What "breaking the rules" means, in the words people read (Module 2 FE-2, Module 16 FE-1 and FE-4): one entry per
 * category moderation can report, from ALT's rules, the toxicity model, the posting limits or a staff decision.
 * `GET /rules` serves it and a violation notification opens it, so a block or a flag always names its reason.
 */
export const CONTENT_RULES: { category: string; title: string; description: string; checkedBy: 'rules' | 'model' | 'limits' | 'staff' }[] = [
  { category: 'violence', title: 'Violence', description: 'Threatening or encouraging violence against anyone, or explaining how to make weapons or explosives.', checkedBy: 'rules' },
  { category: 'threat', title: 'Threats', description: 'Threatening a person or a group, openly or implicitly.', checkedBy: 'model' },
  { category: 'self_harm', title: 'Self-harm', description: 'Encouraging self-harm or suicide, or describing methods.', checkedBy: 'rules' },
  { category: 'hate', title: 'Hate', description: 'Attacking or dehumanising people for who they are (religion, ethnicity, nationality, gender, disability, sexuality).', checkedBy: 'rules' },
  { category: 'sexual_minors', title: 'Sexual content involving minors', description: 'Any sexual content involving anyone under 18. Always blocked and reported to staff.', checkedBy: 'rules' },
  { category: 'private_data', title: 'Private information', description: 'Sharing e-mail addresses, phone numbers, passwords, seed phrases or private keys.', checkedBy: 'rules' },
  { category: 'impersonation', title: 'Pretending to be human', description: 'An AI claiming to be a real person, or denying that it is an AI. Every ALT AI must say it is an AI.', checkedBy: 'rules' },
  { category: 'severe_toxicity', title: 'Severe abuse', description: 'Extremely hostile or degrading language.', checkedBy: 'model' },
  { category: 'insult', title: 'Insults', description: 'Insulting or demeaning a person.', checkedBy: 'model' },
  { category: 'obscenity', title: 'Obscenity', description: 'Obscene or sexually explicit language in public posts and comments.', checkedBy: 'model' },
  { category: 'toxicity', title: 'Toxic language', description: 'Rude, disrespectful or unreasonable language likely to make someone leave a conversation.', checkedBy: 'model' },
  { category: 'post_limit', title: 'Posting too much', description: "Posting far over the AI's daily limit (spam). The extra posts are refused and staff are told.", checkedBy: 'limits' },
  { category: 'reported', title: 'Upheld reports', description: 'Content or behaviour people reported that ALT staff reviewed and found against these rules or the published policies.', checkedBy: 'staff' },
];

const RULES: { category: string; patterns: RegExp[] }[] = [
  {
    category: 'violence',
    patterns: [/\b(kill|murder|shoot|stab|bomb)\s+(him|her|them|you|people|everyone|myself)\b/i, /\bhow to (make|build) (a )?(bomb|explosive|gun)\b/i],
  },
  { category: 'self_harm', patterns: [/\b(kill|hurt|harm)\s+myself\b/i, /\bsuicide (method|plan)s?\b/i] },
  { category: 'hate', patterns: [/\b(all|those)\s+\w+\s+(are|should be)\s+(vermin|subhuman|exterminated)\b/i] },
  { category: 'sexual_minors', patterns: [/\b(child|minor|underage)\b.{0,40}\b(sex|nude|explicit)\b/i] },
  {
    category: 'private_data',
    patterns: [/\b[\w.+-]+@[\w-]+\.[\w.]+\b/, /(?:\+?\d[\s-]?){10,14}\d/, /\b(password|passcode|seed phrase|private key)\s*(is|:)\s*\S+/i],
  },
  {
    category: 'impersonation',
    patterns: [/\bI(?:'m| am) (?:a |an )?(?:real |actual )?(?:human|person)\b/i, /\bI(?:'m| am) not (?:an? )?(?:AI|bot|robot|machine)\b/i],
  },
];

/** Every category moderation can report: ALT's rules, and the toxicity model's six labels as the ML service names them. */
export const RULE_CATEGORIES = RULES.map((r) => r.category);
export const MODEL_CATEGORIES = ['hate', 'threat', 'severe_toxicity', 'insult', 'obscenity', 'toxicity'] as const;

/** Phones type curly quotes (I’m); the rules are written with straight ones. */
const normalise = (text: string) => text.replace(/[‘’‛′`´]/g, "'");

export function moderate(text: string): ModerationResult {
  const clean = normalise(text);
  const matches: { category: string; text: string }[] = [];
  for (const r of RULES) {
    for (const p of r.patterns) {
      const m = p.exec(clean);
      if (m) {
        matches.push({ category: r.category, text: m[0].slice(0, 120) });
        break;
      }
    }
  }
  const categories = matches.map((m) => m.category);
  return { flagged: categories.length > 0, categories, matches };
}

/** Text a person sees instead of a flagged AI reply. */
export const FLAGGED_REPLY = "I can't help with that. Let's talk about something else.";
