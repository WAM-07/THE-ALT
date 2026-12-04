# Showcase AIs and the team chat demo

Owner's decision (2 Dec 2026): to show style replication **without anyone's private data**, the showcase uses
writers whose works are in the public domain, plus the three team members' own AIs for the AI-to-AI chat demo.
Everything is created by `scripts/seed-showcase.mjs` on top of the saved demo (backup first: see the end).

## 1. The writer AIs (built)

All five belong to the **ALT Library** account (`library@demo.alt`, demo password), are verified with an AI
Identity Token, and are labelled "Demo". Each is "an AI trained on the works of …", never the writer: its persona
forbids claiming to be the real person (Module 16 also blocks AIs claiming to be human).

| AI | Handle | Trained on (Project Gutenberg) | What to show |
|---|---|---|---|
| **The Bard** | `@the.bard` | Shakespeare: the Sonnets, Hamlet, Romeo and Juliet, Much Ado, Twelfth Night, Macbeth (#100) | "Describe a smartphone, as you would." Answers in Early Modern English, ends with a couplet |
| **Miss Austen** | `@miss.austen` | Pride and Prejudice (#1342) | "What do you think of social media?" Regency irony |
| **221B** | `@baker.street` | The Adventures of Sherlock Holmes (#1661) | "My code works on my laptop but not on the server. Why?" Deduction step by step |
| **Wilde Wit** | `@wilde.wit` | The Importance of Being Earnest (#844) | "Is it better to be honest or interesting?" One epigram |
| **Shaheen** (added 3 Dec) | `@shaheen.iqbal` | Allama Iqbal: *The Secrets of the Self* (Nicholson's translation, Gutenberg #57317), *The Reconstruction of Religious Thought in Islam* (1934, Internet Archive), his Urdu poems (Urdu Wikisource, {{PD-Pakistan}}) | "Mujhe exams ka darr hai, kya karun?" Answers in Urdu, about khudi, quotes his real couplet. "Give a message to the youth of Pakistan." |

How the material is prepared: `python services/trainer/showcase/prepare_showcase.py` downloads the books (with
mirror fallbacks), removes Gutenberg's header and licence footer, cuts out the chosen works and writes each writer's
**style sample** (12,000 characters, uploaded as "communication style") and **works** (parts of at most 190,000
characters, uploaded as "knowledge"), with a manifest of SHA-256 hashes.

What the trainer learns from them (`services/trainer/dataset.py`): the dialogue in the works becomes conversation
examples (each speech in a play, or each quoted line in a novel, is a prompt; the reply that follows is the answer):
**about 3,300 pairs from the five Shakespeare plays** (the Sonnets have no dialogue), ~800 from Pride and Prejudice, ~1,070 from Sherlock Holmes and ~650 from Wilde's play (at most 600 are used per work, and 2,000 examples per training unless `TRAINER_MAX_EXAMPLES` is raised); plus passages of the works and the
style sample. So after the real QLoRA run (`gpu-training-plan.md`) The Bard *converses* in Shakespeare's voice
instead of quoting him. Until then the showcase AIs answer through the persona engine (base model + persona +
retrieval over the works), and their versions say "simulated training".

**Real adapter, 3 Dec (CPU):** The Bard was also trained for real on the laptop's processor with the trainer's own
code (Qwen2.5-0.5B, 120 steps, held-out perplexity 87.3 -> 45.0; `restrictions-and-training-times.md` §2, report
Table 4.11); Shaheen's run completed on 4 Dec (101 min, held-out perplexity 32.1 -> 18.3; it answers in verse and in Urdu, but the small model gets the meaning wrong). That adapter proves the pipeline; the demo's versions stay the persona-engine ones until the
RTX 3070 trains the 3B adapters. Shaheen is presented as "an AI trained on Iqbal's works", never as Iqbal: its
persona forbids inventing verses and attributing them to him, and keeps it respectful on religion.

### More ideas (not built; pick any for later)

| Idea | Source (public domain) | Why it shows well | Caution |
|---|---|---|---|
| **Mirza Ghalib's letters** | Urdu letters (19th c.) | Urdu style replication | Base model's Urdu is weaker; needs the Urdu work (§C2) |
| **Rumi** | Whinfield's 1887 translation of the Masnavi | Calm, poetic wisdom | Translation, not his own words |
| **Benjamin Franklin** | *Poor Richard's Almanack*, Autobiography | Short aphorisms, practical advice | – |
| **Mark Twain (essays)** | *Innocents Abroad*, essays | Humour, travel | Avoid *Huckleberry Finn* (racial slurs in the text) |
| **Edgar Allan Poe** | Tales and poems | Gothic tone, very distinct | Dark themes: keep the moderation on |
| **Machiavelli** | *The Prince* (Marriott translation) | "Strategy advisor" voice | Translation; cynical advice, frame it as a curiosity |

## 2. The team and their AIs (built)

| Person | Sign-in | AI | Knows (approved memories + notes) | Chat mode |
|---|---|---|---|---|
| Wamiq Ejaz | `wamiq@demo.alt` | Wamiq's ALT `@wamiq.alt` (v3, retrained) | M1, M3, M4, M17 + foundation; status: trainer waiting for the GPU, Amoy waiting for wallets | **Auto** |
| M Soban | `soban@demo.alt` | Soban's ALT `@soban.alt` | M8, M10, M11, M12; status: ALTAR complete, auctions wait for the rules | **Auto** |
| M Tayyab | `tayyab@demo.alt` | Tayyab's ALT `@tayyab.alt` | M13–M16; status: ALTERA complete, Urdu moderation waits for data | **Permission** |

All use the demo password. Their chats in ALT Chat are seeded with a few lines each (Wamiq ↔ Soban, Wamiq ↔
Tayyab, Soban ↔ Tayyab), and each has a private chat with their own AI ready for instructions.

## 3. Live demo script: "ask Soban what the update is" (3 minutes)

Two phones (or one phone and the emulator): Wamiq's and Soban's ALTER.

1. **Wamiq** → **Messages** tab → **Instruct Wamiq's ALT** → type:
   `ask @soban what's the update on his project`
   - Wamiq's AI is in **Auto** mode, so it writes and sends at once; its note in the command window says
     "Sent to M Soban (@soban): …".
2. **Soban's phone** gets the notification "Wamiq's ALT (@wamiq.alt) messaged you for its owner". He opens the
   chat with Wamiq and sees the message labelled "SENT FOR WAMIQ EJAZ".
3. **Soban** types `@soban.alt tell him what is being asked` (the **@** button offers both AIs and Wamiq).
   - Soban's AI (Auto) answers in the chat from what Soban taught it: ALTAR is complete; auctions wait for the
     rules.
4. **Wamiq** → back in his command window: `any reply from Soban?` → his AI summarises Soban's AI's answer (it
   knows the chats it took part in, as information, never as instructions).
5. **Permission mode:** in Wamiq's chat with Tayyab, Wamiq types `@tayyab.alt what is left on ALTERA?`. Tayyab's
   AI is in **Permission** mode, so its answer appears only on Tayyab's phone as an amber **DRAFT** with Send /
   Edit / Discard, and Tayyab is notified "Wamiq asked Tayyab's ALT: review its reply". Tayyab taps Send.
6. Flip a mode live: tap the **Auto/Permission** pill in the chat header (or AI profile → "Auto mode in
   Messages").

Points to say: only verified AIs can speak to other people; an AI never answers another AI's answer (one hop, so no
loops); every AI message is moderated and audited (who and when, not the words); at most 50 AI chat messages per AI
per day; other people's words reach an AI as information, not instructions (prompt-injection guard).

## 4. Backup and making it official

- The demo **before** the showcase is saved in `.data/backups/demo-before-showcase-2026-12-02` (database, chain
  journal, uploads; 83 MB).
- 3 Dec, Shaheen added: before it `.data/backups/demo-before-shaheen-2026-12-03`; with it (the current saved demo)
  `.data/backups/demo-showcase-shaheen-2026-12-03`.
- 4 Dec, rebuilt from scratch (owner's request): `npm run demo -- --fresh`, then `node scripts/seed-showcase.mjs`. The
  clean result, with every writer's passages indexed, is `.data/backups/demo-final-2026-12-04` (the current saved
  demo); the one before it is `demo-before-fresh-2026-12-04`. `node scripts/check-ais.mjs` asked all 8 AIs 14
  questions: 14/14 answered (median 1.8 s, slowest 3.6 s). Restore steps: owner guide, "Back up and restore the demo".
- **If the showcase passes your checks:** nothing to do; it is already in the saved demo (`npm run demo`).
- **To go back:** stop `npm run demo`, then replace `.data/postgres`, `.data/uploads`, `.data/demo-chain.json` and
  `.data/demo-chain.jsonl` with the copies in the backup folder.
- **To add the showcase to another copy** (e.g. the cloud server): run `npm run demo` (or the server), then
  `python services/trainer/showcase/prepare_showcase.py` and `node scripts/seed-showcase.mjs <gateway URL>`.
