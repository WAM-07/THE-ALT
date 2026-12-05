/**
 * Chat exports (Module 8; owner's request 2026-12-05): a person's own messages from an exported chat (WhatsApp
 * for now), kept as one `chat_export` item. ALTER reads the export on the phone and sends only the owner's
 * messages, so the other people in the chat never reach ALT. A message is one paragraph of the stored text (a
 * "burst": the lines someone sent in a row); a message that had blank lines keeps single line breaks.
 *
 * What they are used for: how the person texts (their voice, slang and emojis), never as facts. Training learns
 * replies from them (services/trainer/dataset.py); the reply engine gets a few of them as voice examples and the
 * person's favourite emojis (persona.ts), and never quotes them as notes.
 */

/** Messages a chat export may hold, and the text it may come to. */
export const CHAT_MAX_MESSAGES = 50_000;
export const CHAT_MAX_CHARS = 2_000_000;

/** The stored text: one message per paragraph. */
export function chatExportText(messages: string[]) {
  return messages
    .map((m) => m.replace(/\r\n?/g, '\n').replace(/\n{2,}/g, '\n').trim())
    .filter(Boolean)
    .join('\n\n');
}

/** The messages in a stored chat export. */
export function chatMessages(text: string) {
  return text
    .split(/\n{2,}/)
    .map((m) => m.trim())
    .filter(Boolean);
}

/** One emoji: a pictograph with its variation selector, skin tone or joined parts (👍🏽, ❤️, 👨‍👩‍👧). */
const EMOJI = /\p{Extended_Pictographic}(?:️|\p{Emoji_Modifier}|‍\p{Extended_Pictographic}️?)*/gu;

export function emojisIn(text: string) {
  return text.match(EMOJI) ?? [];
}

/** The emojis a person uses most, and in what share of their messages they use any. */
export function emojiHabits(messages: string[], top = 6) {
  const counts = new Map<string, number>();
  let withEmoji = 0;
  for (const m of messages) {
    const found = emojisIn(m);
    if (found.length) withEmoji++;
    for (const e of found) counts.set(e, (counts.get(e) ?? 0) + 1);
  }
  const favourites = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, top)
    .map(([emoji, count]) => ({ emoji, count }));
  return { favourites, share: messages.length ? withEmoji / messages.length : 0 };
}

/** A few of the person's messages spread across the whole chat, as examples of how they text. */
export function voiceExamples(messages: string[], n = 10) {
  const usable = messages.filter((m) => m.length >= 12 && m.length <= 240 && /\p{L}/u.test(m));
  if (usable.length <= n) return usable;
  const step = usable.length / n;
  return Array.from({ length: n }, (_, i) => usable[Math.floor(i * step + step / 2)]!);
}

/** What the reply engine gets from a person's chat exports: examples of their voice and their favourite emojis. */
export function chatVoice(texts: string[]) {
  const messages = texts.flatMap(chatMessages);
  if (!messages.length) return null;
  const { favourites, share } = emojiHabits(messages);
  return { examples: voiceExamples(messages), emojis: favourites.map((f) => f.emoji), emojiShare: share };
}
