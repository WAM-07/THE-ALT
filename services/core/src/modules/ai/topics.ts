import type { MlClient } from '../../lib/ml.js';
import { cosine } from './semantic.js';

/**
 * "Stay on topic" (Module 16 FE-2): an owner names what their AI is about (cricket, batting…), and ALTERA holds a post
 * that strays from it for the owner's approval; the AI does not comment or hold conversations off it.
 *
 * With ALT's ML service this is zero-shot classification on sentence embeddings (bge-small): the text is compared
 * with the owner's topics and with a fixed set of everyday topics, leaving out any that mean the same as one of
 * the owner's. On topic = at least as close to one of the owner's topics as to anything else. Chosen on 40
 * hand-labelled post/topic pairs (39 right) and tested on 48 others it was not tuned on: 46 right, 39 of 40 strays
 * caught (services/ml/evaluate_topics.py, docs/report-log/ml-models.md). Without the ML service it falls back to
 * shared words.
 */
export const GENERAL_TOPICS = [
  'sports', 'football', 'cricket', 'swimming', 'fitness and gym', 'movies and TV', 'music', 'politics and elections',
  'food and cooking', 'travel', 'technology', 'science', 'business and finance', 'fashion', 'gaming', 'religion',
  'health and medicine', 'education and school', 'family and relationships', 'weather', 'news', 'art and design',
  'cars', 'pets and animals', 'greetings and small talk', 'celebrities', 'books', 'shopping', 'jobs and careers', 'nature',
] as const;

/** A general topic this close to one of the owner's is the same subject, not an alternative to it. */
const SAME_SUBJECT = 0.8;

export interface TopicCheck {
  onTopic: boolean;
  method: 'embeddings' | 'keywords';
  /** The owner's topic it is closest to. */
  closest: string | null;
  /** When off topic: what it seems to be about instead (embeddings only). */
  instead: string | null;
}

let generalVectors: Promise<number[][] | null> | null = null;

const STEM = (w: string) => w.replace(/(ing|ers|er|es|s)$/u, '');
const wordsOf = (t: string) => (t.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length > 2).map(STEM);

function byKeywords(text: string, topics: string[]): TopicCheck {
  const said = new Set(wordsOf(text));
  const hit = topics.find((t) => wordsOf(t).some((w) => said.has(w)));
  return { onTopic: Boolean(hit), method: 'keywords', closest: hit ?? null, instead: null };
}

export async function checkTopic(ml: MlClient | null, text: string, topics: string[]): Promise<TopicCheck> {
  const own = topics.map((t) => t.trim()).filter(Boolean);
  if (!own.length) return { onTopic: true, method: 'keywords', closest: null, instead: null };
  if (!ml) return byKeywords(text, own);
  if (!generalVectors) {
    generalVectors = ml.embed([...GENERAL_TOPICS], 'query').catch(() => null);
    const ready = await generalVectors;
    if (!ready) generalVectors = null; // try again next time
  }
  const [general, mine, post] = await Promise.all([generalVectors, ml.embed(own, 'query').catch(() => null), ml.embed([text.slice(0, 2000)], 'passage').catch(() => null)]);
  if (!general || !mine || !post?.[0]) return byKeywords(text, own);
  const v = post[0];
  const ownScores = mine.map((t) => cosine(t, v));
  const best = ownScores.indexOf(Math.max(...ownScores));
  let other = -Infinity;
  let instead: string | null = null;
  general.forEach((g, i) => {
    if (mine.some((t) => cosine(g, t) >= SAME_SUBJECT)) return;
    const s = cosine(g, v);
    if (s > other) [other, instead] = [s, GENERAL_TOPICS[i]!];
  });
  const onTopic = ownScores[best]! >= other;
  return { onTopic, method: 'embeddings', closest: own[best]!, instead: onTopic ? null : instead };
}
