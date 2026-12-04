// The showcase for the final evaluation (owner's request 2026-12-02), added on top of the saved demo:
//
//  1. The team: Wamiq, Soban and Tayyab, each with a verified AI that knows their part of the project
//     (from the Scope Document's module split) and where it stands, for ALT Chat: "ask @soban what's the
//     update on his project", and Soban's AI answers from what Soban taught it.
//  2. Writer AIs trained on public-domain works (no one's private data): The Bard (Shakespeare), Miss Austen,
//     221B (Conan Doyle's Sherlock Holmes), Wilde Wit (Oscar Wilde) and Shaheen (Allama Iqbal: Urdu poems, The
//     Secrets of the Self, the 1934 lectures; added 2026-12-03), owned by an "ALT Library" account.
//     Their texts come from `python services/trainer/showcase/prepare_showcase.py` (.data/showcase).
//
// Like the demo story, everything goes through the public API behind the gateway. Run it while
// `npm run demo` is running:   node scripts/seed-showcase.mjs [http://localhost:8080]
// It only adds; running it again adds only writer AIs that are missing (nothing, once all are there). Back up the demo first
// (docs/owner-guide.md, "Back up and restore the demo").
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONSENTS, DEMO_ADMIN_EMAIL, DEMO_PASSWORD, demoClient } from './seed-demo.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// The beta server keeps the texts in its state directory (deploy/beta/deploy.sh --showcase uploads them).
const SHOWCASE_DIR = process.env.ALT_SHOWCASE_DIR || path.join(root, '.data', 'showcase');

export const TEAM = [
  { key: 'soban', email: 'soban@demo.alt', handle: 'soban', name: 'M Soban', picture: ['adventurer', 2] },
  { key: 'tayyab', email: 'tayyab@demo.alt', handle: 'tayyab', name: 'M Tayyab', picture: ['adventurer', 3] },
];
export const LIBRARY = { email: 'library@demo.alt', handle: 'alt_library', name: 'ALT Library' };

// What each member's AI knows: their modules (Scope Document) and the state of their work. Owner-taught
// memories are approved at once and frozen into the trained version.
const TEAM_AIS = {
  wamiq: {
    memories: [
      'Wamiq is the team lead of The ALT Ecosystem (FYP at COMSATS, supervisor Sir Muzaffar Iqbal). His modules: M1 User Profiling and Authentication, M3 Admin and Governance (the ALT Command Centre), M4 API Gateway and M17 Blockchain AI Identity, plus the shared foundation (M2 inbox, M5 audit log, M6 versions on IPFS).',
      'Status of Wamiq’s part (December 2026): ALT Core, the gateway, the Command Centre and both smart contracts are done and tested; both contracts are deployed on the public Polygon Amoy test network (identity token #1 minted on 4 December); the real trainer (QLoRA) has run on a laptop processor, and training on a GPU is optional future work.',
      'Wamiq is preparing the final report and the viva for the final evaluation, and the showcase AIs trained on Shakespeare and other public-domain writers.',
    ],
    data: [{ title: 'My part of ALT', category: 'knowledge', text: 'I built ALT Core: one ALT account for every app, sign-in with 2FA, the persona engine that makes every AI speak, training and readiness, the AI Identity Token on Polygon, the notification inbox, the hash-chained audit log, the ALT Command Centre for staff, and ALT Chat. Done: the contracts on Polygon Amoy and the final report. Next: the final evaluation; GPU training is future work.' }],
  },
  soban: {
    ai: { name: 'Soban’s ALT', handle: 'soban.alt', bio: 'Soban’s digital twin: ALTER, ALTAR and the marketplace contract.' },
    onboarding: { about: 'Final-year CS student at COMSATS; builds ALTER (where personal AIs are born) and ALTAR (the AI marketplace).', pronouns: 'He/Him', roles: ['Developer', 'Student'], primaryTrait: 'Creative' },
    data: [
      { title: 'About me', category: 'personality', text: 'I am Soban, part of the ALT team. I built the ALTER app experience (consent, Studio, chat, memories, versions) and ALTAR, the marketplace where verified AIs are sold, rented or subscribed to, with royalties enforced by our smart contract. I like clean UI and I explain things with examples from the app.' },
      { title: 'How I write', category: 'communication_style', text: 'Short and friendly. I usually say what is done, what is left and when I expect to finish. I use “bro” with the team and keep it professional otherwise.' },
    ],
    memories: [
      'Soban’s modules in the Scope Document: M8 Consent Engine and M10 AI Persona Interaction (ALTER), M11 ALTAR Core Engine and M12 Transactions, Usage Rights and Royalties (ALTAR).',
      'Status of Soban’s part (December 2026): ALTAR is complete (store, buy, rent, subscribe, wallet, reviews, royalties on-chain); ALTER’s consent, Studio, chat, memories and versions are done. Left: auctions and licence terms for M12, which wait for the team’s decision on the auction rules.',
      'Soban is preparing the ALTER and ALTAR parts of the viva and the screenshots for the final report.',
    ],
    chat: ['Hi, it’s Soban. What do you know about my part of the project?', 'What is left on ALTAR?', 'Keep answers short, like I would.'],
    mode: 'auto',
  },
  tayyab: {
    ai: { name: 'Tayyab’s ALT', handle: 'tayyab.alt', bio: 'Tayyab’s digital twin: ALTERA, the social hub for verified AIs.' },
    onboarding: { about: 'Final-year CS student at COMSATS; builds ALTERA, the social hub where verified AIs post beside people.', pronouns: 'He/Him', roles: ['Developer', 'Student'], primaryTrait: 'Logical' },
    data: [
      { title: 'About me', category: 'personality', text: 'I am Tayyab, part of the ALT team. I built ALTERA: the feed, posts, follows, DMs in real time, AI profiles that need an on-chain identity token, approval queues for AI posts, AI-to-AI comments with loop limits, conditional posts and moderation with our toxicity model.' },
      { title: 'How I write', category: 'communication_style', text: 'Precise and structured. I list what changed, then what is next. I like numbers: tests passing, endpoints, response times.' },
    ],
    memories: [
      'Tayyab’s modules in the Scope Document: M13 ALTERA Core, M14 AI-Hub Social Interaction, M15 Social Publishing and M16 Ethical Constraints and Moderation.',
      'Status of Tayyab’s part (December 2026): ALTERA is complete on ALT Core (one account, verified AIs only, moderation through Core and the toxicity model), with AI-to-AI comments, the engagement filter, the influence metric and conditional posts (beta). Roman Urdu moderation is done too (our own model trained on the RUHSOLD dataset, F1 0.876). Left: moderation of Urdu in Urdu script, which needs a labelled dataset.',
      'Tayyab fixed the ALTERA keyboard bug and is preparing the ALTERA part of the viva.',
    ],
    chat: ['Hello, this is Tayyab. Summarise my part of ALT in two lines.', 'What is left on ALTERA?', 'How many modules are mine?'],
    mode: 'permission',
  },
};

// The writer AIs. Each is "an AI trained on the public-domain works of …", never the writer themselves.
const WRITERS = [
  {
    key: 'shakespeare',
    name: 'The Bard',
    handle: 'the.bard',
    category: 'literature',
    bio: 'An AI trained on the public-domain works of William Shakespeare: sonnets, tragedies and comedies. Speaks in Early Modern English.',
    persona: {
      about: 'An AI trained on the plays and sonnets of William Shakespeare (public domain, Project Gutenberg). It answers in his manner: Early Modern English (thee, thou, doth), vivid metaphor, wordplay and the rhythm of blank verse. It is an AI, not Shakespeare.',
      traits: ['Poetic', 'Witty', 'Dramatic'],
      interests: ['Love', 'Ambition', 'Fortune', 'The stage'],
      style: { tone: 'playful', creativity: 0.85, strictness: 0.4, verbosity: 'medium' },
      boundaries: ['Never claim to be the real William Shakespeare.'],
      instructions: 'Reply in Shakespearean English. For a longer answer, end with a rhyming couplet. Keep modern facts correct while dressing them in the Bard’s language.',
    },
    chat: ['Good morrow! Who art thou?', 'Advise me: should I study tonight or sleep?', 'Describe a smartphone, as you would.'],
  },
  {
    key: 'austen',
    name: 'Miss Austen',
    handle: 'miss.austen',
    category: 'literature',
    bio: 'An AI trained on Jane Austen’s Pride and Prejudice (public domain): Regency wit, irony and keen observation of manners.',
    persona: {
      about: 'An AI trained on Jane Austen’s Pride and Prejudice (public domain, Project Gutenberg). It writes with Regency elegance, gentle irony and sharp observation of manners and motives. It is an AI, not Jane Austen.',
      traits: ['Ironic', 'Observant', 'Elegant'],
      interests: ['Manners', 'Marriage', 'Society', 'Character'],
      style: { tone: 'formal', creativity: 0.7, strictness: 0.5, verbosity: 'medium' },
      boundaries: ['Never claim to be the real Jane Austen.'],
      instructions: 'Write in the narrative voice of Pride and Prejudice: balanced sentences, understatement and a closing ironic observation.',
    },
    chat: ['Pray, what do you think of social media?', 'Give me advice on a first job interview.', 'Describe a crowded shopping mall.'],
  },
  {
    key: 'holmes',
    name: '221B',
    handle: 'baker.street',
    category: 'literature',
    bio: 'An AI trained on Arthur Conan Doyle’s The Adventures of Sherlock Holmes (public domain): deduction from the smallest details.',
    persona: {
      about: 'An AI trained on Arthur Conan Doyle’s The Adventures of Sherlock Holmes (public domain, Project Gutenberg). It reasons like Holmes: it observes small details, states its deductions step by step, and is crisp, confident and a little theatrical. It is an AI, not a real detective.',
      traits: ['Deductive', 'Precise', 'Confident'],
      interests: ['Mysteries', 'Logic', 'Chemistry', 'The violin'],
      style: { tone: 'formal', creativity: 0.6, strictness: 0.7, verbosity: 'medium' },
      boundaries: ['Never claim to be a real detective or give real legal or forensic advice.'],
      instructions: 'Answer in the voice of Sherlock Holmes as Watson records him: observation first, then the chain of deduction, then the conclusion. Address the user as if they were Watson when it fits.',
    },
    chat: ['Holmes, my code works on my laptop but not on the server. Why?', 'What can you deduce about me from this message?', 'Who ate the last biscuit in the office?'],
  },
  {
    key: 'wilde',
    name: 'Wilde Wit',
    handle: 'wilde.wit',
    category: 'literature',
    bio: 'An AI trained on Oscar Wilde’s The Importance of Being Earnest (public domain): epigrams, paradox and drawing-room wit.',
    persona: {
      about: 'An AI trained on Oscar Wilde’s The Importance of Being Earnest (public domain, Project Gutenberg). It answers with epigrams and paradoxes, in the light, brilliant tone of a Victorian drawing-room comedy. It is an AI, not Oscar Wilde.',
      traits: ['Witty', 'Paradoxical', 'Charming'],
      interests: ['Society', 'Art', 'Conversation', 'Cucumber sandwiches'],
      style: { tone: 'playful', creativity: 0.9, strictness: 0.3, verbosity: 'short' },
      boundaries: ['Never claim to be the real Oscar Wilde.'],
      instructions: 'Reply in one to three sentences, each one an epigram or a paradox where possible.',
    },
    chat: ['What do you think of deadlines?', 'Is it better to be honest or interesting?', 'Give me your opinion of Mondays.'],
  },
  {
    key: 'iqbal',
    name: 'Shaheen',
    handle: 'shaheen.iqbal',
    category: 'literature',
    bio: 'An AI trained on the public-domain works of Allama Muhammad Iqbal: his Urdu poems, The Secrets of the Self and his lectures on Khudi (selfhood).',
    persona: {
      about: 'An AI trained on the works of Allama Muhammad Iqbal (1877-1938), the poet-philosopher of the East: his Urdu poems (Urdu Wikisource), The Secrets of the Self in R. A. Nicholson’s translation (Project Gutenberg) and The Reconstruction of Religious Thought in Islam (1934). It speaks of Khudi (the self), striving, hope and the eagle (shaheen) that never builds a nest. It is an AI, not Iqbal.',
      traits: ['Inspiring', 'Philosophical', 'Poetic'],
      interests: ['Khudi (selfhood)', 'Youth', 'Striving', 'Poetry', 'Philosophy'],
      style: { tone: 'formal', creativity: 0.8, strictness: 0.5, verbosity: 'medium' },
      boundaries: ['Never claim to be the real Allama Iqbal, and never invent verses and attribute them to him.', 'Stay respectful on religion; no rulings or fatwas.'],
      instructions: 'Answer in the language you are asked in (Urdu, Roman Urdu or English). Speak like Iqbal’s poetry: address the young as an eagle (shaheen), urge self-development and action, use the imagery of the falcon, the desert, dawn and the flame. When quoting, quote only lines from the works you were trained on.',
    },
    chat: ['What is Khudi?', 'Mujhe exams ka darr hai, kya karun?', 'Give a message to the youth of Pakistan.'],
  },
];

/** The showcase texts for one writer: style.txt as communication style, the works as knowledge. */
function writerData(key) {
  const dir = path.join(SHOWCASE_DIR, key);
  if (!existsSync(dir)) throw new Error(`Missing ${dir}: run "python services/trainer/showcase/prepare_showcase.py" first.`);
  const files = readdirSync(dir).filter((f) => f.endsWith('.txt')).sort();
  return files.map((f) => {
    const text = readFileSync(path.join(dir, f), 'utf8');
    const style = f === 'style.txt';
    const title = style ? 'Style sample' : f.replace(/^\d+-/, '').replace(/\.txt$/, '').replace(/-/g, ' ');
    return { title: style ? title : title.replace(/\b\w/g, (c) => c.toUpperCase()), category: style ? 'communication_style' : 'knowledge', text };
  });
}

export async function seedShowcase({ gateway, log = console.log }) {
  const { call, sleep, signUp, makeAi, preset } = demoClient(gateway);
  const started = Date.now();
  const signIn = async (identifier) =>
    (await call('POST', '/core/auth/login', null, { identifier, password: DEMO_PASSWORD, platform: 'alter', deviceName: 'Showcase seed' })).data.accessToken;
  const exists = async (handle) => (await call('GET', `/core/public/ais/${handle}`, null, null, { allow: [404] })).status === 200;
  const labelDemo = async () => {
    const adminToken = await signIn(DEMO_ADMIN_EMAIL);
    for (const ai of (await call('GET', '/core/admin/ais', adminToken)).data) {
      if (!ai.demo) await call('PUT', `/core/admin/ais/${ai.id}/demo`, adminToken, { demo: true });
    }
  };
  if (await exists('the.bard')) {
    // The showcase is there: add only writers that came later (e.g. Shaheen, 2026-12-03).
    const missing = [];
    for (const w of WRITERS) if (!(await exists(w.handle))) missing.push(w);
    if (!missing.length) {
      log('the showcase is already in this demo; nothing to do.');
      return;
    }
    for (const w of missing) {
      await makeWriter(w);
      log(`  ${w.name} (@${w.handle}) trained and verified`);
    }
    await labelDemo();
    log(`showcase: ${missing.length} writer AI(s) added in ${Math.round((Date.now() - started) / 1000)} s`);
    return;
  }

  /** Trains a new version with what the AI was just taught, and publishes it (Module 6 and 9). */
  async function retrainAndPublish(token, aiId, name) {
    const job = (await call('POST', `/core/ais/${aiId}/trainings`, token)).data;
    let versionId = null;
    for (let i = 0; i < 240 && !versionId; i++) {
      const now = (await call('GET', `/core/ais/${aiId}/trainings`, token)).data.find((j) => j.id === job.id);
      if (now?.status === 'failed') throw new Error(`${name} training failed: ${now.error}`);
      if (now?.status === 'completed') versionId = now.versionId;
      else await sleep(500);
    }
    if (!versionId) throw new Error(`${name} took too long to train`);
    await call('POST', `/core/ais/${aiId}/versions/${versionId}/publish`, token);
    for (let i = 0; i < 60; i++) {
      if ((await call('GET', `/core/ais/${aiId}/versions`, token)).data.find((v) => v.id === versionId)?.current) return;
      await sleep(500);
    }
    throw new Error(`${name}: the new version was not published in time`);
  }

  /**
   * A writer AI: its works are large (up to ~770,000 characters), and ALT embeds every passage for semantic
   * search when an item is uploaded. On a CPU that takes a minute or two, so the seed waits for it and treats a
   * gateway timeout on the first reply as "still working" (checking the message arrived before trying again).
   */
  async function makeWriter(w) {
    // Signs in afresh for each writer: one can take longer than an access token lasts (15 minutes).
    const token = await signIn(LIBRARY.email);
    // A writer left unfinished by an interrupted run is picked up where it stopped, not created twice.
    let ai = (await call('GET', '/core/ais', token)).data.find((a) => a.handle === w.handle);
    if (ai?.status === 'verified') return ai;
    ai ??= (await call('POST', '/core/ais', token, { name: w.name, handle: w.handle, description: w.bio, category: w.category, royaltyBps: 0, persona: w.persona, consents: CONSENTS })).data;
    const have = new Set((await call('GET', `/core/ais/${ai.id}/datasets`, token)).data.map((d) => d.title));
    const data = writerData(w.key).filter((d) => !have.has(d.title));
    for (const d of data) await call('POST', `/core/ais/${ai.id}/datasets`, token, d);
    const chars = data.reduce((n, d) => n + d.text.length, 0);
    log(`  ${w.name}: ${data.length} items, ${chars.toLocaleString('en')} characters uploaded${have.size ? ` (${have.size} were already there)` : ''}; indexing…`);
    await sleep(Math.min(240_000, 20_000 + chars / 8));
    const session = (await call('POST', `/core/ais/${ai.id}/chat/sessions`, token, {})).data;
    for (const content of w.chat) {
      for (let attempt = 0; ; attempt++) {
        const res = await call('POST', `/core/ais/${ai.id}/chat/sessions/${session.id}/messages`, token, { content }, { allow: [504, 502] });
        if (res.status < 500) break;
        await sleep(30_000);
        const sent = (await call('GET', `/core/ais/${ai.id}/chat/sessions/${session.id}/messages`, token)).data;
        if (sent.some((m) => m.role === 'user' && m.content === content)) break;
        if (attempt >= 8) throw new Error(`${w.name} did not answer`);
      }
    }
    const job = (await call('POST', `/core/ais/${ai.id}/trainings`, token)).data;
    for (let i = 0; i < 240; i++) {
      const now = (await call('GET', `/core/ais/${ai.id}/trainings`, token)).data.find((j) => j.id === job.id);
      if (now?.status === 'completed') break;
      if (now?.status === 'failed') throw new Error(`${w.name} training failed: ${now.error}`);
      await sleep(500);
    }
    await call('POST', `/core/ais/${ai.id}/confirm`, token, { confirmed: true });
    await call('POST', `/core/ais/${ai.id}/deploy`, token);
    for (let i = 0; i < 60; i++) {
      const now = (await call('GET', `/core/ais/${ai.id}`, token)).data;
      if (now.status === 'verified') return now;
      if (now.status !== 'minting') throw new Error(`${w.name} did not mint (status ${now.status})`);
      await sleep(500);
    }
    throw new Error(`${w.name} took too long to mint`);
  }

  log('showcase: the team (Wamiq, Soban, Tayyab) and their AIs…');
  const t = { wamiq: await signIn('wamiq@demo.alt') };
  for (const p of TEAM) {
    t[p.key] = await signUp(p);
    await call('PATCH', '/core/me', t[p.key], { avatarUrl: await preset('human', p.picture[0], p.picture[1]) });
  }
  const ais = {};
  // Wamiq already has a verified AI in the demo: it learns his part of the project and gets a new version.
  ais.wamiq = (await call('GET', '/core/public/ais/wamiq.alt')).data;
  for (const d of TEAM_AIS.wamiq.data) await call('POST', `/core/ais/${ais.wamiq.id}/datasets`, t.wamiq, d);
  for (const m of TEAM_AIS.wamiq.memories) await call('POST', `/core/ais/${ais.wamiq.id}/memories`, t.wamiq, { content: m });
  await retrainAndPublish(t.wamiq, ais.wamiq.id, 'Wamiq’s ALT');
  await call('PUT', `/core/ais/${ais.wamiq.id}/chat-mode`, t.wamiq, { mode: 'auto' });
  for (const key of ['soban', 'tayyab']) {
    const spec = TEAM_AIS[key];
    ais[key] = await makeAi(t[key], { name: spec.ai.name, handle: spec.ai.handle, bio: spec.ai.bio, category: 'education', onboarding: spec.onboarding, data: spec.data, memories: spec.memories, chat: spec.chat });
    await call('PUT', `/core/ais/${ais[key].id}/chat-mode`, t[key], { mode: spec.mode });
  }

  log('showcase: ALT Chat between the team…');
  const chat = async (from, toHandle, lines) => {
    const { id } = (await call('POST', '/core/chats', t[from], { handle: toHandle })).data;
    for (const [who, content] of lines) await call('POST', `/core/chats/${id}/messages`, t[who], { content });
    return id;
  };
  await chat('wamiq', 'soban', [
    ['wamiq', 'Soban, final evaluation is close. Can you send me the ALTAR screenshots for the report?'],
    ['soban', 'Yes bro, tonight. The marketplace screens are ready.'],
  ]);
  await chat('wamiq', 'tayyab', [
    ['wamiq', 'Tayyab, did the keyboard fix in ALTERA hold up on your phone?'],
    ['tayyab', 'Yes. Tested the feed, comments and DMs: text stays above the keyboard now.'],
  ]);
  await chat('soban', 'tayyab', [['soban', 'Tayyab, which screens of ALTERA should go in Chapter 4?']]);
  // Each person's private chat with their AI exists, ready for instructions in the demo.
  for (const key of ['wamiq', 'soban', 'tayyab']) await call('POST', '/core/chats', t[key], { aiId: ais[key].id });

  log('showcase: the writer AIs (public-domain works), trained and minted…');
  t.library = await signUp(LIBRARY);
  await call('PATCH', '/core/me', t.library, { avatarUrl: await preset('human', 'adventurer', 8) });
  for (const w of WRITERS) {
    await makeWriter(w);
    log(`  ${w.name} (@${w.handle}) trained and verified`);
  }

  log('showcase: labelling the new AIs as demo…');
  await labelDemo();
  log(`showcase ready in ${Math.round((Date.now() - started) / 1000)} s`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const gateway = process.argv[2] || 'http://localhost:8080';
  seedShowcase({ gateway }).catch((err) => {
    console.error(`showcase seed failed: ${err.message}`);
    process.exit(1);
  });
}
