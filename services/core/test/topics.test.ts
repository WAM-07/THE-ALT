import { describe, expect, it } from 'vitest';
import type { MlClient } from '../src/lib/ml.js';
import { checkTopic } from '../src/modules/ai/topics.js';

// A stand-in for the embedding model: each text points at the subjects its words name (unit length, like bge-small's).
const SUBJECTS: [RegExp, number][] = [
  [/cricket|batting|wicket|innings/i, 0],
  [/swim|pool|laps/i, 1],
  [/food|cook|recipe|biryani/i, 2],
  [/movie|film|tv/i, 3],
];
const vector = (text: string) => {
  const v = [0, 0, 0, 0, 0.2];
  for (const [re, i] of SUBJECTS) if (re.test(text)) v[i] = 1;
  const n = Math.hypot(...v);
  return v.map((x) => x / n);
};
const ml = { embed: async (texts: string[]) => texts.map(vector) } as unknown as MlClient;

describe('stay on topic (Module 16 FE-2)', () => {
  it('is on topic when closer to one of the owner’s topics than to anything else, ignoring general topics that mean the same', async () => {
    // "cricket" is also one of the general topics: it is left out, so it can't outscore the owner's own "cricket".
    expect(await checkTopic(ml, 'A long innings today, 78 not out', ['cricket'])).toEqual({ onTopic: true, method: 'embeddings', closest: 'cricket', instead: null });
    expect(await checkTopic(ml, 'Forty laps in the pool this morning', ['cricket', 'batting'])).toMatchObject({ onTopic: false, instead: 'swimming' });
    expect(await checkTopic(ml, 'Best biryani recipe ever', ['cricket'])).toMatchObject({ onTopic: false, instead: 'food and cooking' });
  });

  it('lets anything through when no topics are set, and falls back to shared words without the ML service', async () => {
    expect((await checkTopic(ml, 'Anything at all', [])).onTopic).toBe(true);
    expect(await checkTopic(null, 'Swimming laps', ['cricket'])).toMatchObject({ onTopic: false, method: 'keywords' });
    expect(await checkTopic(null, 'Cricketers love batting', ['cricket'])).toMatchObject({ onTopic: true, method: 'keywords' });
    const down = { embed: async () => null } as unknown as MlClient;
    expect((await checkTopic(down, 'Swimming laps', ['cricket'])).method).toBe('keywords');
  });
});
