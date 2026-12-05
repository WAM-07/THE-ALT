import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { LlmMessage, LlmProvider } from '../src/modules/ai/llm.js';
import { chatExportText, chatMessages, chatVoice, emojiHabits, emojisIn, voiceExamples } from '../src/modules/ai/chat-export.js';
import { auth, makeApp, signUp, uniq, type TestApp } from './helpers.js';

// Chat exports (owner's request 2026-12-05): a person's own WhatsApp messages teach their AI how they text,
// including their favourite emojis, and are never quoted as notes.

const calls: LlmMessage[][] = [];
const spy: LlmProvider = {
  name: 'spy',
  async complete(messages) {
    calls.push(messages);
    return { text: 'Haha theek hai 😂', provider: 'spy', model: 'spy-1', tokensIn: 10, tokensOut: 5 };
  },
};
const lastSystemPrompt = () => calls[calls.length - 1]![0]!.content;
const CONSENTS = { persona_training: true, third_party_processing: true };
const TRAINER = { 'x-alt-service-key': 'test-internal-service-key-0123456789abcdef', 'x-alt-service': 'chat-export-test' };

let t: TestApp;
beforeAll(async () => {
  t = await makeApp({ TRAINING_MODE: 'trainer' }, { llmProviders: [spy] });
});
afterAll(async () => {
  await t.app.close();
});

describe('chat export helpers', () => {
  it('keeps one message per paragraph, and a message with blank lines stays one message', () => {
    const text = chatExportText(['Walaikum Salaam\nAlhamdulillah Fine', '  ', 'Kya socha\n\n\nproject ka', '😂']);
    expect(chatMessages(text)).toEqual(['Walaikum Salaam\nAlhamdulillah Fine', 'Kya socha\nproject ka', '😂']);
  });

  it('counts emojis with their skin tones and joined parts, not digits or #', () => {
    expect(emojisIn('Kahan yr☹️ 😂😂 ❤️ 👍🏽 1 # 👨‍👩‍👧 ok')).toEqual(['☹️', '😂', '😂', '❤️', '👍🏽', '👨‍👩‍👧']);
    const habits = emojiHabits(['We are same bro 😂', '😂😂', '😭', 'no emoji here']);
    expect(habits.favourites).toEqual([
      { emoji: '😂', count: 3 },
      { emoji: '😭', count: 1 },
    ]);
    expect(habits.share).toBe(0.75);
  });

  it('takes voice examples from all through the chat', () => {
    const messages = Array.from({ length: 100 }, (_, i) => `message number ${i}`);
    const picked = voiceExamples(messages, 4);
    expect(picked).toHaveLength(4);
    expect(picked[0]).not.toBe(picked[3]);
    expect(Number(picked[3]!.split(' ').pop())).toBeGreaterThan(70);
    expect(chatVoice([])).toBeNull();
  });
});

describe('POST /ais/:id/datasets/chat', () => {
  async function aiWithChat() {
    const u = await signUp(t);
    const ai = (await t.app.inject({ method: 'POST', url: '/ais', headers: auth(u.accessToken), payload: { name: 'Tayyab AI', handle: `c_${uniq()}`, consents: CONSENTS } })).json();
    const messages = ['Walaikum Salaam\nAlhamdulillah Fine', 'Kya socha project ka', 'We are same bro 😂', '😂', 'Kro yrr topic final 😭', 'Serious bta kitny hain 😂'];
    const res = await t.app.inject({
      method: 'POST',
      url: `/ais/${ai.id}/datasets/chat`,
      headers: auth(u.accessToken),
      payload: { source: 'whatsapp', title: 'WhatsApp chat with Harris', messages },
    });
    return { u, ai: ai as { id: string }, res };
  }

  it('stores only the messages sent, as a chat export that teaches how the owner texts', async () => {
    const { u, ai, res } = await aiWithChat();
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ kind: 'chat_export', category: 'communication_style', included: true, usableAsText: true });
    const text = await t.app.inject({ method: 'GET', url: `/ais/${ai.id}/datasets/${res.json().id}/content?as=text`, headers: auth(u.accessToken) });
    expect(text.statusCode).toBe(200);
    expect(chatMessages(text.body)).toHaveLength(6);

    // Nothing of yours, or someone else's AI: refused.
    const other = await signUp(t);
    const theirs = await t.app.inject({ method: 'POST', url: `/ais/${ai.id}/datasets/chat`, headers: auth(other.accessToken), payload: { source: 'whatsapp', title: 'x', messages: ['hi'] } });
    expect(theirs.statusCode).toBe(404);
    const empty = await t.app.inject({ method: 'POST', url: `/ais/${ai.id}/datasets/chat`, headers: auth(u.accessToken), payload: { source: 'whatsapp', title: 'x', messages: ['  ', '\n'] } });
    expect(empty.json().error.code).toBe('CHAT_EMPTY');
  });

  it('gives the reply engine the owner’s voice and favourite emojis, never as notes', async () => {
    const { u, ai } = await aiWithChat();
    const session = (await t.app.inject({ method: 'POST', url: `/ais/${ai.id}/chat/sessions`, headers: auth(u.accessToken), payload: {} })).json();
    await t.app.inject({ method: 'POST', url: `/ais/${ai.id}/chat/sessions/${session.id}/messages`, headers: auth(u.accessToken), payload: { content: 'Kya haal hai?' } });
    const prompt = lastSystemPrompt();
    expect(prompt).toContain('texts (some of their own messages)');
    expect(prompt).toContain('Kro yrr topic final 😭');
    expect(prompt).toMatch(/favourite emojis: 😂 😭 \(in about 67% of their messages\)/);
    expect(prompt).not.toContain('documents:');
  });

  it('a training gets the chat as messages to learn replies from, not as a document', async () => {
    const { u, ai } = await aiWithChat();
    await t.app.inject({ method: 'POST', url: `/ais/${ai.id}/datasets`, headers: auth(u.accessToken), payload: { title: 'Notes', text: 'I study software engineering.' } });
    const job = (await t.app.inject({ method: 'POST', url: `/ais/${ai.id}/trainings`, headers: auth(u.accessToken) })).json();
    // Claimed by this test's trainer directly, so no other test's waiting training is taken.
    await t.app.ctx.db.query(`UPDATE core.training_jobs SET status = 'running', claimed_by = $2, lease_expires_at = now() + interval '30 minutes' WHERE id = $1`, [job.id, TRAINER['x-alt-service']]);
    const data = (await t.app.inject({ method: 'GET', url: `/internal/trainer/jobs/${job.id}/data`, headers: TRAINER })).json();
    expect(data.documents.map((d: { title: string }) => d.title)).toEqual(['Notes']);
    expect(data.chats).toEqual([{ title: 'WhatsApp chat with Harris', messages: expect.arrayContaining(['We are same bro 😂', 'Walaikum Salaam\nAlhamdulillah Fine']) }]);
    expect(data.chats[0].messages).toHaveLength(6);
    await t.app.ctx.db.query(`UPDATE core.training_jobs SET status = 'failed', completed_at = now() WHERE id = $1`, [job.id]);
  });
});
