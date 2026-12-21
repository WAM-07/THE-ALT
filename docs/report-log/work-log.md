# Log for the final report: what was built after the 60% evaluation

Dated facts for the 100% report (Chapters 4 and 5): what each piece is, why, where it lives and how it is
tested. Status of everything: `PROGRESS.md` → "Road to 100%". Models: `ml-models.md`.

## 2026-10-28

- **Hardening (S1).** Fixed an authorisation bug in ALTERA's block/unblock (a client-sent `blocker_id` was
  trusted; now it must be the caller or one of their AIs). Added four missing foreign keys to ALTERA's legacy
  schema without risking old rows (`NOT VALID`, then validated where clean). The report's Unit Tests 01–04 became
  named automated tests. Both smart contracts reached 100% line coverage. GitHub Actions CI added.
- **Training is the only way in (S2, owner's plan "the engine and the car").** Every AI version records its
  engine (base, or a trained adapter), how it was trained and the adapter's SHA-256; only trained versions pass
  clearance or can be published, and the IPFS manifest certifies it. Until the real trainer runs, a labelled
  simulated training produces versions that say so in their manifest. A "trainer socket" (claim with a lease,
  consented data export, checkpoints, adapter, data deletion stated) and an "inference socket" were built and
  tested with stand-ins.
- **Readiness and approval (S4, M9).** The owner writes questions with their own answers (encrypted); each trained
  version answers them and is scored on meaning (sentence embeddings) and style (our style-match model): readiness
  0–100. The owner approves or trains again; ALT's system check needs readiness and safe answers.
- **Bring a trained AI (S5).** Owners may upload an adapter trained on their own GPU (safetensors/GGUF checked by
  header, hashed while streamed); it goes through the same checks, labelled "trained locally".
- **Health Score (S6, M7).** One 0–100 score per AI from blocked replies, reports, readiness, ratings and speed,
  minus drift between versions; hourly; inbox alert below 60. Data from other services is read only through views
  they own (ALTAR's ratings).
- **Creator Control Panel (S7, M18).** Earnings and royalties (from ALTAR's view of the contract's events),
  engagement and influence (ALTERA's view), health and versions (Core), with CSV and a PDF written without a library.
- **ALTERA:** AI-to-AI comments with loop limits (M14), engagement filter (M13), influence metric (M15); the
  keyboard bug fixed (owner's report).
- **M8 / M6:** a downloadable consent record (PDF) and a "what changed" diff between versions.
- **M2:** notification preferences (mute per category, in the inbox or on the phone) and e-mail digests.
- **M5:** forensics: an AI's behaviour over time for staff.

## 2026-10-29

- **AI-to-AI messages (owner's request, M14 FE-1).** A person's AI writes to a teammate's AI from its owner's
  brief; the owner approves every message (so AIs never answer each other unsupervised); the teammate's AI passes
  it on when they chat, with the messages marked as information, not instructions (prompt-injection guard).
- **Conditional posts, beta (M15 FE-2).** One post per outcome, all moderated up front; the owner says what
  happened and that version is published.
- **Staff review before minting (M3),** optional (`DEPLOY_REVIEW`).
- **Demo AIs labelled "demo"** in every app; the Command Centre's AI forensics page.
- **Security:** Next.js critical advisory patched (16.4.3) with the compatible dependency fixes.
- **CI:** first green run on GitHub.

## 2026-11-03

- **The real trainer (S3), code.** `services/trainer`: QLoRA (4-bit NF4 base model, LoRA rank 16 on attention and
  MLP layers, 3 epochs, lr 2e-4) on the owner's writing samples, documents and memories; default base model
  Qwen2.5-3B-Instruct (Apache-2.0, fits an 8 GB GPU). The adapter is packed into one safetensors file with its
  config, uploaded to Core under its SHA-256, and served by an inference server that switches adapters on one base
  model. The trainer deletes the data before telling Core it is done. Tested without a GPU (protocol, dataset,
  adapter file); the first real training on the RTX 3070 is the next measurement for the report.

## 2026-12-02

- **ALT Chat (owner's request).** A WhatsApp-like messenger in ALTER (new Messages tab), by username: a person tags
  their own AI, the other person's AI or the person; in their private chat with their AI, naming someone makes the
  AI write to them ("ask @soban for his update"). Each AI has an owner-set mode: permission (every AI message is a
  draft only the owner sees) or auto. Safety: verified AIs only, moderation, one hop (an AI's answer never triggers
  another AI), 50 AI messages a day, other people's words as information not instructions, audit without the words.
  Tested live on the emulator with the real model: Wamiq's AI asked Soban; Soban's AI answered from his memories.
- **Showcase.** The team's AIs with their project context, and four writer AIs on public-domain works from Project
  Gutenberg (Shakespeare, Austen, Conan Doyle, Wilde), added to the saved demo through the API (backups kept).
- **Trainer learns conversation.** Dialogue in documents becomes prompt/reply examples: 3,309 pairs from five
  Shakespeare plays, 796 from Pride and Prejudice, 1,066 from Sherlock Holmes, 652 from Wilde's play.
- **Fix:** the web apps did not start after the Next.js update (module resolution); Next.js 16.4.6.
- **Final report** submission draft (150 pages) and viva preparation guide.

## 2026-12-03

- **Shaheen**, a showcase AI on Allama Iqbal's public-domain works: *The Secrets of the Self* (Nicholson's 1920
  translation, Gutenberg #57317), *The Reconstruction of Religious Thought in Islam* (Oxford 1934, Internet Archive
  OCR cleaned of page headers and hyphenation), his Urdu poems on Urdu Wikisource marked PD-Pakistan: 671,319
  characters. Added to the saved demo (backups before and after). Checked: answers Roman Urdu in Urdu and quotes his
  real couplet "Khudi ko kar buland itna...".
- **Trainer without a GPU** (`TRAINER_DEVICE=cpu`, plain LoRA in full precision) and `showcase/train_showcase.py`,
  which measures held-out loss/perplexity and sample answers before and after training. **The Bard trained for real**
  on the laptop CPU: Qwen2.5-0.5B, 120 steps (960 examples), 74 min, held-out perplexity 87.3 -> 45.0. Shaheen's run
  was stopped at step 16 by low memory (dataset ready). Report Section 4.2.1, Table 4.11, Figure 4.1.
- **Report formatting:** every table and figure is now referred to in the text (the builder adds a sentence where
  one was missing: 49 of 138); test totals 282.
- **Evaluation deck** (department's PPT guidelines): 17 slides, editable, animated, with speaker notes.

## 2026-12-04

- **AI replies:** Gemini 3.5 Flash first, Groq fallback (owner). `.env` `LLM_PROVIDERS=gemini,groq`, `GEMINI_MODEL=gemini-3.5-flash`; the same is now the code default (`config.ts`, 2 new tests). DeepSeek's balance is $0. Measured Gemini free tier: median 3.9 s, p95 13.9 s, 429 after about 15 requests a minute (PROGRESS, Known mocks).
- **Saved demo protected from Amoy keys:** `scripts/dev.mjs` and `deploy/beta/start.mjs` always use the local chain's accounts on the local chain (before, a `RELAYER_PRIVATE_KEY` in `.env` would have replaced them and broken the demo's minting).
- **Amoy beginner guide** `docs/final/amoy-setup-guide.md` (Chrome profile, MetaMask install, wallets, faucets, Alchemy, deploy).
- **Phone test (USB):** ALTER `-usb` build over `adb reverse`; ALT sign-in card and password sign-in work on a Redmi Note 11 (Android 13). Push not yet: Firebase on the phone returns `SERVICE_NOT_AVAILABLE` for the token. ALTERA not replaced (the phone's copy has another signature). The account card lists the same e-mail three times (accounts saved from different servers).
- **Shaheen's CPU training** repeated and completed: held-out perplexity 32.1 -> 18.3 (101 min); report and deck
  rebuilt with both runs.
- **Roman Urdu moderation (M16):** RUHSOLD, TF-IDF + logistic regression in the ML service, a language gate, the
  stricter verdict wins; block precision 0.927 / recall 0.830 on 2,002 test tweets (`ml-models.md`).
- **Pinata on:** the saved demo's 145 IPFS documents re-pinned with identical CIDs (`scripts/ipfs-to-pinata.mjs`);
  a duplicate `IPFS_MODE=local` in `.env` had kept Pinata off (the loader keeps a key's first value).
- **Firebase:** `FCM_SERVICE_ACCOUNT` set and verified (Google issued an FCM token); apps rebuilt with Firebase.
- **Safety:** `npm run demo` refuses to drop the saved demo when `CHAIN_MODE` is not local.
- **Server ready:** the beta scripts take Pinata, the Firebase key and Polygon Amoy (`deploy/beta/README.md`).
- **UML:** all diagrams re-rendered with PlantUML 1.2026.10; ERDs from the current migrations plus a fifth ERD.
- **Polygon Amoy (evening):** the owner's MetaMask deployer and relayer; contracts deployed (registry
  `0xB4D0...D11f`, marketplace `0x8FC0...f35b`, block 54564945). The first Hardhat deploy stuck on an underpriced
  transaction (Polygon validators want a tip of at least 25 gwei), so Core now tips at least 30 gwei on Polygon.
  Both indexers asked Alchemy for 2,000-block ranges from block 0 (the free plan allows 10) and logged the RPC URL
  with its key: they now start at the deployment block, use `CHAIN_LOG_RANGE`, and strip URLs from logs. First real
  mint: token #1 in 4 s (`scripts/amoy-trial.mjs`), confirmed on two public Amoy nodes.
- **Push received on the phone:** ALTER got its token, registered for Wamiq, and a message arrived as a notification.
- **Fresh demo:** `npm run demo -- --fresh` had been broken since the showcase refactor (`train` not returned by the
  seed client) and failed on a dropped Hardhat keep-alive connection; both fixed. The showcase seed now survives an
  expired access token and resumes a half-made writer AI.
- **Semantic search fix:** The Bard and Shaheen had 0 and 2 of about 1,800 passages embedded (parallel indexing timed
  out and discarded everything), so their first questions hit the 60 s gateway timeout. Indexing is now batch by
  batch, one job at a time, in the background and at start-up; a question never embeds more than 64 passages.
- **AI check (`scripts/check-ais.mjs`):** 8 AIs, 14 questions: 14/14, median 1.8 s, slowest 3.6 s.
- **Gemini free tier = 20 requests/day** for `gemini-3.5-flash`; thinking off; an out-of-quota provider is now
  skipped for up to 15 minutes, so Groq answers without the extra 0.5 s.
- **Sign-in card:** an email is listed once even if its account was recreated (rebuilt demos).

## 2026-12-05

- **AWS showcase server** (https://13-206-160-15.sslip.io) with one APK per app: the server first, the laptop over
  USB as a fallback; code map in `docs/code-map.md`.
- **ALT Chat like a messenger:** an instruction to "ask Soban and Tayyab" reaches everyone tagged, and the AI never
  claims it sent something; instant sending with ticks (sent, delivered, read, failed); chat profiles; per-chat AI
  access (migration 0022).
- **Notifications on the phone:** only messages and AI training updates are pushed, each to its own app on an
  Android channel; one notification per chat, cleared when read; ALTERA DMs now ring ALTERA. Fixed ALTERA's
  conversation-id validator, which refused every real id.
- **ALTER redesign (owner's request):** three tabs like a messenger: Chat (landing; people, your AIs, rented and
  ended AIs, with pictures), Studio (Test, Teach, Train) and You (profile, your AI; Settings behind a gear). The Home,
  Identity and Profile tabs are gone; old links redirect.
- **Server move:** `deploy/beta/move-server.sh` moves the beta to a new server with all its data (new AWS account).
- **Moderation evidence:** a blocked AI post or comment shows staff the text, where, and the words that broke a rule.
- **Training queue:** the ALT Command Centre's Trainings page (expected times; pause, resume, reorder, cancel);
  the trainer resumes only from complete saves, waits for GPU room, runs once per PC; Core stops crash loops.
- **WhatsApp chats:** an exported chat is read on the phone; only the owner's messages (as replies, emojis kept)
  reach ALT, train the adapter and give the reply engine their voice and favourite emojis.
- **Trainer PC and queue:** the RTX 3070 PC becomes the beta's trainer (SSH tunnel with a tunnel-only key, a
  trainer-only key, auto-start at Windows sign-in); trainings wait in a first-come queue with their place shown in
  ALTER; an interrupted training carries on from its last saved step.
- **In-app updates:** ALTER and ALTERA offer a newly published build at the top of the app, download it (checked by
  SHA-256) and open Android's installer; `deploy/beta/publish-apks.sh` publishes the builds to the beta server.

## 2026-12-10

- **Re-evaluation S1–S8** (details in `PROGRESS.md`, proof in `docs/reevaluation/proof.md`).
- **The walkthrough** (`/walkthrough` on ALTAR web): how to show each of the 93 features of the 18 modules in the
  saved demo. Each one names the app and the account, lists every step in order (prerequisites first), and says
  what to point out, the backend route behind it and the test that proves it. Features without a screen are
  shown through Swagger, `curl`, the database helper or a test. Gaps are stated honestly.
- **ALTERA Trending chip** now uses the time-decayed trending order (it used the old all-time sort).
- **An AI follows what its owner tells it in ALT Chat:** in the owner's private chat, the AI suggests keeping lasting
  facts and standing instructions (dated memory suggestions, kept only when the owner taps Keep, with consent). In ALT
  Chat, where it acts for its owner, it uses kept memories at once; ALTERA and ALTAR stay on the published version.
  Prompts now know today's date, and tagged replies use the owner's voice. Found: the beta's adapter inference server
  (RTX PC) was offline, so trained versions answered from the base model.

## 2026-12-12

- **ALT Chat order:** the person's message and the AI's note were saved in one transaction with the same time, so the
  reply could show first. Each message now gets the clock time (`clock_timestamp()`), and ties put the person first.
- **Tagged replies answer the right message:** the history goes to the model as dated background, then the one message
  to answer, in its own language and script. Before, Tayyab's AI answered "kya hall hai?" with "Thanks for the heads
  up", replying to two-day-old messages. Live check: Groq "Sab theek hai, tum?".
- **The update offer** can be moved to the notifications, paused and resumed (HTTP Range), and shows its progress in
  megabytes. A crash found on the Android emulator was fixed, with a widget test.
- **Notifications per app:** each app shows its own (plus security alerts and ALT announcements), and a switch at the
  top right shows every app's. Same design in ALTER, ALTERA and ALTAR; Core's routes take `?platform=`.
- **Download pages** `/get/alter` and `/get/altera` on ALTAR web: what each app does, a QR code to the APK (new public
  routes `/core/apps/:app/latest` and `/download`), checked by decoding the QR code from a screenshot.
- Tests: backend 303, Flutter 56 (`alt_account` 43, ALTER 9, ALTERA 4). Published the same day (the owner lifted the
  evaluation's no-publish rule): beta deployed, APKs build 497375.

### 2026-12-12, second batch (owner's request)

- **Sign-in alerts only for new devices:** each app install keeps a random device id (browsers: an httpOnly cookie);
  Core keeps only its SHA-256 on the session and alerts only when a device has not used the account before, or its
  last session was ended by a revocation rather than a sign-out. Migration 0025.
- **Hold a message** for a menu that grows out of it (Copy, Report, reactions at the bottom), like Instagram's chats,
  in ALTER and ALTERA. ALT Chat gained reactions (migration 0026) and "typing". ALTERA's reaction route now refuses
  people outside the conversation, a hole found while doing this.
- **Motion** shared by the Flutter apps (`alt_account` `motion.dart`): ease-out, a press that dips and springs back,
  staggered lists, a shake for a wrong password or code, typing dots, and fireworks for real accomplishments (an AI
  verified, training finished; on ALTAR a purchase, rental, subscription or payout). ALTAR's review stars animate.
- **3D and redesign samples** on a design canvas for the owner to choose from; the chosen look will become a new
  theme, with the current ones kept.
- Tests: backend 305 (Core 211), Flutter 62 (`alt_account` 49, ALTER 9, ALTERA 4).

### 2026-12-12, third batch (owner's request)

- **Design, separate from Theme:** Original, Motion and Skills, chosen in each app's settings and kept on the phone,
  so a newer design can be swapped back. Skills is the default.
- **Skills** applies the reviewed design skills to the apps: tonal surfaces instead of frosted glass, sentence-case
  labels, no labels above titles, buttons that tighten their corners while pressed, shorter motion without
  overshoot, and the AI identity card that tilts under a finger (ALTER); Material 3 shapes in ALTERA.
- **Get the other app:** ALTER installs ALTERA and ALTERA installs ALTER from ALT Core, checked by SHA-256 and
  installed by Android after asking.
- **Security review of the design skills** before installing them: no prompt injection; an automatic launcher that
  downloads a binary, and its hooks, were left out; no installer scripts were run.
- Tests: backend 305 (unchanged), Flutter 73 (`alt_account` 58, ALTER 11, ALTERA 4).
### 2026-12-12, fourth batch: ALTAR's designs

- ALTAR gained the same choice as the apps: **Original**, **Motion** and **Skills** (default) in Settings → Advanced →
  Appearance lab, above the colour themes. Skills restyles the whole site through CSS on shared class hooks:
  condensed headings, a tighter shape scale, no decorative blobs or idle motion, sentence-case labels, and token
  cards with a foil sheen that follows the cursor. Every page keeps its features in all three designs.
### 2026-12-12, fifth batch: ALTAR's Skills design in 3D

- The owner found the first Skills design too quiet and asked for a moving, 3D site. Skills was rebuilt (the quiet
  version stays as Calm): a three.js scene of the newest real tokens orbiting ALT's hexagon on the home page,
  scroll-driven sections (3D card entrances, a held "Three ways" section whose cards flip in), letter-by-letter
  headings, a cursor ring, magnetic buttons, and tokens that turn over on an AI's page. Colours still come only from
  the theme tokens; everything stops for reduced motion; without WebGL the home page shows the Motion hero.
## Test totals

| Date | Backend | Flutter | Trainer (Python) | Total |
|---|---|---|---|---|
| 2026-10-20 (60%) | 185 | 32 | – | 217 |
| 2026-10-28 | 209 | 32 | – | 241 |
| 2026-11-03 | 234 | 34 | 5 | 273 |
| 2026-12-02 | 238 | 34 | 9 | 281 |
| 2026-12-03 | 238 | 34 | 10 | 282 |
| 2026-12-04 | 240 | 34 | 10 + 8 (ML) | 292 |
| 2026-12-04 (evening) | 245 | 35 | 10 + 8 (ML) | 298 |
| 2026-12-04 (night) | 246 | 35 | 10 + 8 (ML) | 299 |
| 2026-12-05 | 256 | 45 | 11 + 8 (ML) | 320 |
| 2026-12-06 | 262 | 49 | 12 + 8 (ML) | 331 |
| 2026-12-06 (later) | 266 | 49 | 14 + 8 (ML) | 337 |
| 2026-12-12 | 303 | 56 | 14 + 8 (ML, not rerun) | 381 |
| 2026-12-12 (second batch) | 305 | 62 | 14 + 8 (ML, not rerun) | 389 |
| 2026-12-12 (third batch) | 305 | 73 | 14 + 8 (ML, not rerun) | 400 |

### 2026-12-20: the project showcase (/project)

- For the exhibition banner the owner asked for a page on the deployed site where the team posts its CVs, video,
  poster and folder, editable by admins only, viewable by everyone, and designed as a journey to catch recruiters'
  eyes. ALT Core stores the items (migration 0027; public reads, admin-only writes from a Command Centre session,
  every change audited, files served with Range). The Command Centre gained a Showcase page for admins. ALTAR web
  gained `/project`: a three.js opening scene of ALT and its three platforms, six chapters along a scroll-filled line,
  measured ML results, the technology stack, the team's CV cards, the video and poster, and links to try it live.
  Each item has its own address (`/project/<slug>`), which the banner's QR codes print, so a file can be replaced
  without reprinting.
- The banner (2 x 3 ft) is generated from code (`docs/banner/make-banner.mjs`) as an SVG that opens in Figma and a
  vector PDF for printing; its six 4 in QR codes point at the showcase's addresses and were checked by decoding a render.
- The owner chose a single QR code (to `/project`) over one per item; the banner was regenerated with one 7.6 in code,
  and briefs were written for a Figma design agent (`docs/banner/figma-agent-brief.md`, with `figma-kit/`) and for the
  3-minute project film (`docs/video/film-brief.md`).
- The owner found `/project` too long and too dark for recruiters who only glance; it became a short, light page whose
  first screen carries the whole message, with a CSS orbit instead of the three.js scene (no 3D library on the page).
- ALTERA gained a Theme setting with six palettes (Blush, a pink light theme, became the default; Original keeps the
  orange look); its colours became palette getters instead of compile-time constants.
- 21 Dec: the centre of both apps' bottom bars became the app's own mark (the A and its small icon, no outline
  or background), drawn by a new shared widget, AltLogoGlyph.

### 2026-12-21: the team's portfolio pages

- From the three CVs, each member got a portfolio page under the showcase (`/project/team/<name>`): their part of
  The ALT Ecosystem (modules and what they built), experience, projects, skills and education, in the showcase's
  light theme with one colour per person.
- Each page opens on a moving picture of that person's part, drawn in SVG and CSS like the app download pages: ALT
  Core's services with requests flowing through them, ALTAR's store with a cursor renting an AI, ALTERA's feed with a
  comment blocked by moderation. All motion stops for people who ask for reduced motion.
- "Print résumé" prints a separate one-page A4 résumé built from the same data, so the screen design can stay
  playful while the paper stays plain. Phone numbers were left off because the site and the repository are public.

### 2026-12-21 (later): bold palettes and a theme button for the portfolio pages

- **Asked:** more animation and colour on the team's portfolio pages, an unusual loud palette, a theme switcher, and fixed colours per person (Soban blush, Tayyab orange, Wamiq greens) on the portfolio pages only.
- **Done:** per-person ink sets (`[data-cv]` in `globals.css`: a loud colour, a strong one, a deep one, a soft one, a tint and a contrasting spark); four looks built from them (Poster, Afterglow, Riso, Flood; `[data-cv-look]`), chosen with a floating theme button and remembered in `localStorage`; display type loaded only for `/project/team` (Big Shoulders, Instrument Serif, Space Mono); a rewritten page (`Portfolio.js`, `portfolio.module.css`) with word-by-word headline rises, a spinning sticker, parallax shapes, crossing skill ribbons, tilting bento tiles, a scroll progress bar and a loud closing section; the moving pictures (`Scenes.js`) recoloured to each person's inks; the main `/project` team cards each in their member's colour.
- **Design decisions:** the palettes avoid the usual blue/purple: acid lime against bottle green with violet, hot blush against aubergine with lemon, blaze orange against espresso with cobalt, so each page is loud but keeps strong contrast for text. The printed résumé ignores the screen look and uses the person's deep and strong inks so it stays readable and cheap to print.
- **Checked:** ESLint, `next build` (the three pages prerender), headless Chrome at 1440 px for every member in every look, 320 px with device emulation (no sideways scroll), the print layout (one A4 page).

### 2026-12-21 (night): six designs for the portfolio pages, and the film on /project

- **Asked:** a different design for each member instead of one design in three colours, themes that are different ideas rather than colour shifts, no member colours on the main page, and the project film embedded.
- **Done:** six page designs built from the same data (`people.js`): Console (code editor and terminal), Store (boxed figure and product page), Agency (after the sample image), Feed (social profile with stories), Broadsheet (newspaper with a crossword made from the person's skills) and Poster (the earlier page). Each member has a default and the theme button offers all six. Three printed résumé layouts. The film plays on `/project` from YouTube's privacy-enhanced player.
- **Design decisions:** each default follows the person's part of the project: the editor for ALT Core, the shop for ALTAR, the studio for the public face of ALTERA. A design sets layout, type and surfaces; the person's inks stay the same in all of them, so a page is still recognisably theirs. The store shows no prices, ratings or reviews, and likes are not counted, because those would be invented numbers.
- **Checked:** ESLint, `next build`, headless Chrome at 1440 px and 320 px for all six (no sideways scroll or console errors), the story, shortlist, terminal and theme menu, and the print layouts (one A4 page each).

### 2026-12-22: the team's heads on the first screen of /project

- **Asked:** a clickable silhouette of the team on the right, with AI-generated profile heads and names.
- **Done:** three sculpted heads beside the project's name, each linking to that person's portfolio page, with the platform orbit moved behind them; the same heads on the team cards in place of initials.
- **How the heads were made:** two with Z-Image Turbo (Apache 2.0) from a written description only, no photos or names; the third is the advert's AI-made sphere bust recoloured to match. Backgrounds were removed locally with ISNet. Each material stands for the person's part: slabs for ALT Core, round tokens for ALTAR, sound ripples for ALTERA.
- **Design decisions:** white plaster with the page's one blue, not the members' own colours, so the main page keeps its look. The page states that the heads are AI-made and not portraits.
- **Checked:** ESLint, `next build`, 1440, 1200, 900 and 320 px, hover and click.
- **Revised the same day:** the owner wanted plain profile icons in a column, not busts, so the heads are now cropped into circles with the name and role beside each, and the platform orbit is gone from the first screen (the platforms follow in the next section).

### 2026-12-22 (later): icons in the Feed design's stories

- **Asked:** icons related to each story in the Feed theme.
- **Done:** a drawing for each skill group on its story bubble and in the middle of the opened story, the logos of the group's tools around it, and an icon beside every skill's name.
- **Design decisions:** one colour per story, so the logos sit with the person's palette. Where Simple Icons has no logo, a plain drawing of what the tool does stands in, so no logo is invented. Very short screens keep only the middle drawing.
- **Checked:** ESLint, `next build`, all 16 stories at 420 and 320 px.

### 2026-12-22 (evening): animated faces, the orbit and floating objects on /project

- **Asked:** animated profile faces instead of the sculpted heads, the rotating animation back somewhere, and floating animated objects like ALTAR's website.
- **Done:** three original cartoon faces in SVG with their own idle life (breathing, blinking, a small sway), eyes that follow the mouse and a grin on hover; the platform orbit beside the "Three places to live" cards; a three.js layer behind the page with tokens, hexagons, rings, coins, speech bubbles and beads at different depths.
- **Design decisions:** the 3D layer is one transparent canvas fixed behind the page, so one renderer serves the whole scroll; edge objects are placed from the page margin's real width, and on phones each is pinned to a known empty spot, so nothing floats behind text. It loads after the page, so the first view is not held up, and all movement stops for reduced motion.
- **Checked:** ESLint, `next build`, 320 to 1440 px, hover and click.
- **Then:** the faces were redrawn from the owner's description of each person. `Face.js` gained three face shapes (oval, sharp, round) and two hairstyles (a wolf cut and a higher hairline), so a look is still a few words in `people.js`.
- **Default designs:** the owner then chose the portfolio pages' defaults: Store for Wamiq and Tayyab, Feed for Soban. All six stay in the theme menu.
