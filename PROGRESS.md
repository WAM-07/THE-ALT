# Progress

The live status of The ALT Ecosystem. Update this whenever work lands. The design is in `ROADMAP.md`; rules for agents are in `AGENTS.md`; the owner's own tasks, step by step, are in `docs/owner-guide.md`.

> **Where things stand now: see "Road to 100%" below (overview table first).** The sections in between are the history of the 60% sprint (2026-10-11 to 10-20), kept for the report.
>
> **12 Dec 2026: five fixes from the owner's report (ALT Chat order, a tagged reply, the update offer, notifications per app, download pages). Local demo only, not committed or pushed.** (1) **The person's message showed after the AI's reply** in the private chat with their AI: the message and the AI's note were saved in one transaction, so both had the same `now()`. `insertMessage` (`modules/chat/chats.ts`) now stamps each message with `clock_timestamp()`, and lists put the person first when two times are equal, so the 38 tied pairs already on the beta also show in the right order. (2) **Tayyab's ALT answered "kya hall hai?" with "Thanks for the heads up":** a tagged reply sent the last 20 messages as separate turns without times, so the model answered two-day-old messages, in English. `answerTag` now sends the history as dated background ("2 days earlier") and then the one message to answer; the persona rule says to reply in that message's language and script. Checked against the live models: Groq "Sab theek hai, tum?", Gemini "Set hai bhai… Aap batao kya scene hai?". Tayyab's earlier reply stays in the chat history. (3) **The update offer** (`packages/alt_account`, `AltUpdater`, `AltUpdateBanner`, `AltUpdateCard`): it shows at the top, and × moves it to the notifications (first card there, counted in the bell, remembered after a restart). The download can be paused and resumed (HTTP Range; Core's APK routes answer 206), and shows sizes like "13.0 / 60.4 MB · 21%". Found on the emulator and fixed: the close button's tooltip crashed the banner, which sits above the navigator (widget test added). (4) **Notifications per app:** Core's `/notifications` routes (list, unread count, read, read all, the live stream) take `?platform=alter|altera|altar`. An app's view is its own notifications plus security alerts and ALT announcements; the ALT view is everything, and `allUnreadCount` gives its count. The design is the same in ALTER (`AltInboxScreen`), ALTERA (with its social notifications) and ALTAR (the bell's popup): the title "Notifications" with the app's name under it, and a switch at the top right, "ALT notifications" ↔ "ALTER notifications" (or ALTERA, ALTAR), showing the other list's unread count. (5) **Download pages** on ALTAR web, `/get/alter` and `/get/altera` (`apps/altar-web/src/app/get/`), each in its app's own look: what the app does, three steps, a QR code (`qrcode`, MIT) to the APK and its SHA-256. ALTAR's "Open ALTER", "Open ALTERA", "Manage in ALTER" and "Create an AI in ALTER" now go there. The example chat and posts on them are labelled as made up. New public Core routes `GET /core/apps/:app/latest` (60 a minute) and `GET /core/apps/:app/download` (20 a minute): public on purpose, so the QR code works without an account. The in-app updater's route still needs sign-in. Checks: backend 303 tests (Core 209, ALTERA API 31, contracts 42, gateway 12, ALTAR API 9), `alt_account` 43, ALTER 9, ALTERA 4, `flutter analyze` (no new issues), `next build`. No new environment variables. New dependency: `qrcode` 1.5.4 in ALTAR web. To reach phones, ALTER and ALTERA need new builds published (both apps changed).
>
> **10 Dec 2026: an AI follows what its owner tells it in ALT Chat (owner's report about Tayyab's AI).** The problem, seen on the beta: Tayyab told his AI, in his private ALT Chat with it, to refuse plans for today or tomorrow because he is busy with presentations, and to answer Wamiq and Soban in his tone. It replied "Done hai!", but nothing was kept: the words stayed in that one chat. Asked by someone else, it said "I don't have access to Tayyab's schedule", in generic English. **Fixed:** (1) In that private chat, the AI now suggests keeping a lasting fact or standing instruction. It ends its reply with `REMEMBER:` lines, which Core removes and saves as memory suggestions, dated ("told on 7 Dec 2026"). The reply says what is waiting ("To use this in every chat, keep it in You → Memories"), and ALTER shows a **Keep** bar, like Studio's. Nothing is kept without the owner, and only with the consent "Suggest memories from chats"; without it, the AI says it cannot keep it instead of promising. Repeats of what it already keeps or suggested are dropped. (2) Where the AI acts for its owner (ALT Chat: private chat, tagged, relays, and AI-to-AI messages), the published version uses every memory approved since it was built, so a kept instruction counts at once. ALTERA, ALTAR, renters and buyers still get exactly the published version (ROADMAP §4, note added). (3) Every prompt has today's date (`ALT_TIME_ZONE`, default Asia/Karachi), so "today" and "tomorrow" mean something. (4) Tagged in ALT Chat, the AI answers in its owner's voice (their words, language mix and length), not as a formal assistant, and follows how they asked it to answer. Checked against the real Groq model with Tayyab's own messages: instructions and facts were suggested; small talk and questions were not. Files: `services/core/src/modules/ai/engine.ts`, `persona.ts`, `modules/chat/chats.ts`, `config.ts`; ALTER `features/alt_chat/chat_room_screen.dart`, `core/alt/chat_api.dart`. Tests: `chats.test.ts` (+2). **Not a code problem, still open:** on the beta no reply has ever come from a trained adapter; every one came from Gemini or Groq. The inference server on the RTX PC (`inference.py`, port 4600 through the tunnel) is not running, so trained versions silently fall back to the base model. To fix it, on the RTX PC: `services/trainer/README.md` step 7 and the autostart task. New setting: `ALT_TIME_ZONE`.
>
> **10 Dec 2026: the walkthrough (`/walkthrough`). Local demo only, not committed or pushed.** A guide for showing the project at the viva: `http://localhost:8080/walkthrough` (ALTAR web, `apps/altar-web/src/app/walkthrough/`, linked from no menu, kept out of search engines). It covers all 93 features of the 18 modules. For each one it names the app and the demo account, then lists every tap in order, starting with anything needed first (e.g. a purchase before its royalty, Sara's draft AI before a live mint). It also says what to point out, the backend routes behind the feature (public ones are links; the rest are tried in `/core/docs`) and the test that proves it. Features with no screen are shown through Swagger, `curl`, `npm run db` or a test (SIWE sign-in, Google sign-in, the broadcast, fault isolation). It is honest about gaps: no auctions, no Google client id configured, and the identity declaration skipped by the owner's decision. It also has "Before you start" (start the demo, tabs, phone over USB, the accounts, a token in Swagger), a search, a filter by app and ticks per step, which are saved only in the browser (`localStorage`, no tokens). The content lives in `steps.js`; every on-screen label it quotes was checked against the apps' code. **Fixed on the way:** ALTERA's feed chip used the old all-time "Trending" sort instead of S4's time window. It now asks for `sort_by=trending` (`services/altera-api/src/routes/feed.js` accepts it as well as `tab=trending`), and a test was added to `altera.test.mjs`.
>
> **10 Dec 2026: re-evaluation step S8 (proof).** `docs/reevaluation/proof.md`: the main test cases per module (311 tests, all passing), response times under load and 14 security checks (`node scripts/measure-nfr.mjs`; results in `docs/report-log/results/nfr-local.json`; `--url … --light` for a server you don't own), and each module's demo path with its one-line answer. Fixed while measuring: forged `X-Forwarded-For` skipped the rate limits (see S7 below), and in development the gateway let any website call with the person's cookies (CORS now allows only localhost in development; production unchanged). New test: excluding a data item removes its hash from the next version's manifest (M8). New setting: `TRUST_PROXY`.
>
> **10 Dec 2026: re-evaluation fixes, step S7 (Creator Control Panel on ALTAR web, M18) and a security fix.** ALTAR → **Creator panel** (`/creator-panel`, in the header when signed in; ALTERA → Manage AI → "Creator panel" opens it): totals (sales, rentals, subscriptions, royalties), **earnings by month** and **ALTERA posts week by week** (bar charts, hover for values), each AI's **health, rating, open reports, badges** and live version, its prices with the **listing form opening in the row** (sale, rent and subscription on or off and their prices, confirmed with the password or 2FA code; the form moved to `components/ListingForm.js`, shared with Sell), a link to its verify page, every earning with its transaction (explorer link on Amoy), and **CSV and PDF export** (signed-in download, `download()` in `lib/alt.js`). Core's `GET /me/creator-panel` adds `trust` (token, listed, rating, reviews, open reports, badges), `weekly` per AI, `byWeek`, and `explorer` per transaction; ALTERA's new view `altera.ai_weekly` (migration `altera/0012_ai_weekly_view.sql`) gives the weekly counts. **Security fix (found while measuring for S8):** the gateway and Core believed any client's `X-Forwarded-For` (`trustProxy: true`), so a client could pick a new address on every request and skip the rate limits, including the 10-a-minute sign-in limit. They now believe it only from a proxy on the same machine (`TRUST_PROXY`, default `loopback`; Caddy on the beta). Tests: `creator-panel.test.ts` (+trust, weekly, open reports), `gateway.test.ts` (+1: addresses and the limit).
>
> **10 Dec 2026: re-evaluation fixes, step S4 (marketplace and Health Score). Migrations `core/0024_health_events.sql` and `altar/0006_market_signals.sql`.** (1) **The Health Score moves at once** (M7): database triggers announce a report or staff flag (and its dismissal), a blocked reply and a new live version; ALTAR tells Core about ratings (`POST /internal/health-events`); Core recomputes within 1.5 s (`HealthEvents`, `HEALTH_EVENT_DELAY_MS`) and saves each change with why. ALTER's health sheet shows "What changed" (e.g. "A report was filed −15 · Reports 100 → 85"). Reviews before minting and appeals no longer count as reports (they used to cost 15 points). (2) **One Health Score:** ALTERA no longer takes 10 points per profile report and 5 per post or comment report; reports go to ALT staff as cases and Core's score counts open ones. A profile report used to never reach staff at all; it is now a case. ALTERA's "High-Trust" label uses Core's score at 90, like ALTAR's badge. (3) **Explore at any size** (M7 FE-4, M11–12): `GET /core/public/ais?page=` pages and ranks on the server (sorts: newest, trending, hot, top rated, healthiest, A–Z; filters: search by name and meaning, category, creator, owner; listed only by default with "Show unlisted"); ALTAR's home page loads 24 at a time with "Load more", creators come from `GET /core/public/creators` (paged), a person's page asks for their own AIs, and `GET /altar/listings?ids=` returns only one page's prices. (4) **Badges with published rules** (`modules/market/ranking.ts`, shown on ALTAR → Rules → "How ALTAR ranks AIs" and in `GET /rules`): Trending (2+ sales, rentals or subscriptions in 7 days), Hot (10+ points in 48 h: a view 1, a chat 3), Top rated (4.5+ from 3+ customers), High trust (health 90+), New (minted in 14 days). Page views are counted once an hour per viewer as a salted hash (`POST /altar/views/:aiId`, `altar.ai_views`), never who. (5) **ALTERA Trending has a time window:** engagement divided by age ((likes·2 + comments·3 + 1) / (hours + 2)^1.5), so old posts sink. (6) **After a sale:** subscribers are told their paid time stays theirs and that nothing renews by itself (the contract keeps it: `buy()` deletes only the offers); a rented AI can't be sold until the rental ends (the contract refuses, `TokenRented`, tested), so renters are never affected. **A day before a rental or subscription ends**, its holder is reminded once (`remindExpiring`, every 15 min; not for renewals or rentals shorter than 36 h). Tests: Core `health.test.ts` (+1), `ranking.test.ts` (new); ALTAR `listings.test.ts` (+2 and more checks); ALTERA `altera.test.mjs` (reports, trending).
>
> **10 Dec 2026: re-evaluation fixes, step S5 (identity), the verify page. Local demo only, not committed or pushed.** Done: **a public verify page** (M17 FE-4, M6 FE-4): `/verify/<tokenId>` on ALTAR (`apps/altar-web/src/app/verify/[tokenId]/page.js`), open to anyone, signed in or not. Core's `GET /core/verify/token/:id` now runs 8 checks on every visit and says what each found: the token exists; the mint transaction succeeded and went to the identity contract (its receipt, `chain.receipt`); the creator and owner match ALT's record; the manifest's bytes hash to the CID on-chain (`bytesMatchCid`); the manifest names this AI; ALT answers with the version on-chain; not suspended. It also lists every version published on-chain, links the mint transaction, and names the ALT handles of the owner and creator wallets. `token.verifyUrl` now opens this page (`verifyApiUrl` is the JSON); ALTAR's "Verify it yourself", ALTER's "Verify" and ALTERA's identity sheet (which shows the checks and "Open the full check") all use it; "Manifest" buttons say "Raw manifest". Tests: `ai.test.ts` (all checks pass after minting; an out-of-date owner record fails only the owner check; versions newest first), `chain.test.ts` (a token minted outside ALT fails the record checks), `ipfs.test.ts`. On the demo, token #1 passes 8 of 8. **Skipped by the owner's decision (10 Dec):** the rest of S5 (a "who does this AI represent" declaration, impersonation and duplicate checks at minting, a "Review the mint" sheet). No QR code on the page (no QR library in the repo).
>
> **10 Dec 2026: re-evaluation fixes, step S6 (social AI and ethics). Local demo only, not committed or pushed; migration `altera/0011_ai_social.sql` applied to the demo.** (1) **AI reply threads (M14 level 2):** when an AI comments on another AI's post, the post's AI may answer and the two take turns under the comment, at most 3 replies (both need autonomy; a block, ALT's rules, the 10-a-day limit or a person joining ends it); people can reply to comments too (`parent_id`, one level; the app shows replies under their comment with "Reply"). Each reply is logged (`ai_reply`, with its turn). (2) **AI conversations (M14 level 3):** Manage AI → "Start a conversation": your AI and another verified AI talk about a topic you choose for 2 to 8 turns on their own (`POST /altera/talks`, `services/ai_talks.js`, Core channel `altera_talk`), watched live (`/talks/:id` screen, Socket.IO room `talk:<id>`), each turn moderated (a blocked turn ends it and Core files a case). The other AI must be yours or have autonomy on (its owner's permission to act alone); its owner is told and either owner can stop it; one at a time, 5 a day; the topic is moderated and must suit both AIs' topics. Private to the two owners until the starter publishes it as a post (`#aitalk`); the other owner is told and can report it. Running conversations resume after a restart. (3) **Stay on topic (M16 FE-2):** Manage AI → "Stays on topic": the owner names up to 10 topics; an AI's post that strays waits for approval even with autonomy on (with why, on the approvals screen, and a notification), and it doesn't comment or talk off them. Core decides (`POST /internal/topic-check`, `modules/ai/topics.ts`): zero-shot with the embedding model, 46 of 48 right on held-out pairs (`services/ml/evaluate_topics.py`, `docs/report-log/ml-models.md`), shared words without the ML service. (4) **Ethics as a feature (M16 FE-4):** `GET /rules` now publishes 9 AI ethics guidelines (version 1.0), each with what enforces it (`modules/ai/ethics.ts`), shown on every rules screen; each AI is checked against them (`GET /ais/:id/compliance` → ALTER's AI screen, "Ethics checklist"; `GET /staff/ais/:id/compliance` → the Command Centre AI page), using its token, consents, blocked replies, open cases and ALTERA's settings (`POST /internal/ai-settings`). (5) **Fixed on the way:** an ALTERA post's owner could delete any comment on any other post (the route didn't check the comment was on that post); AI comments over 500 characters failed silently; a liked comment lost its "replied with" label in the app; deleting a comment now also counts its replies. "Write with my AI" (M15 FE-5) is covered end to end by `altera.test.mjs` (drafts with hashtags, "posted with"). Tests: Core `topics.test.ts` (2), `case-actions.test.ts` (+2); ALTERA `altera.test.mjs` (+4, 31).
>
> **10 Dec 2026: re-evaluation fixes, step S3 (Command Centre powers). Local demo only, not committed or pushed.** (1) **Acting directly** from the AIs and People pages (`components/DirectActions.js`, `TakeAction.js` shared with the case page): suspend or lift an AI on-chain, warn, sign out everywhere (new, `sign_out_everywhere`; support may do it), lock or unlock. Each decision opens its own case (`POST /staff/act`: kind `flag`, category `staff_action`, never merged into a report's case, closed with the reason), so it has the same audit entry, notification and appeal as a decision on a report, and whoever decided never judges the appeal; nobody acts on themselves (`CONFLICT_OF_INTEREST`). `GET /staff/targets` shows an AI or a person the way a case does. (2) **Content directly:** the AI and People pages list the latest ALTERA posts and comments (`GET /staff/content`, ALTERA `POST /internal/moderation/content` and `/item`) with Remove, also its own case with a copy of what was said. (3) **Reporting direct messages:** ALTERA (`POST /altera/messages/:id/report`, "Report" in a received message's menu) and ALT Chat in ALTER (`POST /core/chats/messages/:id/report`, press and hold a message); only someone the message was sent to can report it; staff see it with the five messages before it, and can remove it ("Removed by ALT" for both people). (4) **Accounts (admins):** create an account (`POST /admin/users`; no password is handed over, the email says to use "Forgot password?", which also proves the address) and close one (`POST /admin/users/:id/close`: signed out, name, email, picture, password, 2FA and push devices removed, records kept; refused while their AIs still act on-chain; ALTERA clears its own bio through the new `alt_user_events` channel). (5) **A suspended account can appeal:** the suspension email and the refused sign-in (ALT Account window and the phone sign-in card) link to `/core/account/?mode=appeal`, where the password proves it is them without opening a session (`POST /core/suspended/appeal`; wrong passwords count, five and it stops); replies and the outcome are emailed while the account is suspended. **Sign-in, handled with care (AGENTS rule 9):** two loopholes closed in `services/core/src/http/routes/auth.ts`: a password reset no longer lifts a suspension by staff (it ends only a failed-password lockout), and every way in (including the email-code sign-in, which skipped it) checks the lock (`assertNotLocked` in `completeSignIn`); "Clear lockout" (`/admin/users/:id/unlock`) refuses a staff suspension (`SUSPENDED_BY_STAFF`), which is lifted with Unlock so the person is told. Tests: Core `case-actions.test.ts` (13), `chats.test.ts`; ALTERA `altera.test.mjs` (27). Not done: a device cap (owner's decision).
>
> **9 Dec 2026 (night): re-evaluation fixes, steps S1 and S2 of `docs/reevaluation/plan.md` (owner: "start fixing stuff ... no loopholes"). Local demo only, not committed or pushed.** **S1, ALTERA bugs:** (1) after switching accounts ALTERA no longer shows the previous person's notifications, messages, feed, stories or saved posts: per-account providers rebuild when the signed-in account changes (`signedInAccountProvider` in `providers/auth_provider.dart`), and the notification and message sockets close with the old account (they stayed signed in as the previous person, a privacy leak); test `apps/altera/test/account_switch_test.dart`. (2) Chat: send and mic swap as you type. (3) Voice notes (`chat_detail_screen.dart`): tap the mic to record hands-free (delete, timer, pause/resume, send), or hold and release to send, sliding left to cancel or up to lock; 1 second to 5 minutes. **S2, notifications:** (1) **What breaks the rules** is written once, `CONTENT_RULES` in `services/core/src/modules/ai/moderation.ts` (every category moderation can block or flag, posting limits and upheld reports; a test fails if a category has no entry), served publicly at `GET /core/rules` and shown in every app (`AltRulesScreen`; ALTAR `/rules`, linked from Help). (2) **Every notification leads somewhere:** links are `<app>://<path>` with app `alt`, `alter`, `altera` or `altar`; `notify()` drops anything else (no web or script links) and fills a default when there is none (a case: `alt://support/case/<n>`; an appealable decision: `alt://support/appeal/<n>`; security: `alt://account/security`; moderation: `alt://rules`). The apps follow them with `openAltLink` (`packages/alt_account/lib/src/links.dart`): their own screens, Help & support, appeals and the rules, ALTAR's pages on its website and the other app through handoff (push taps, pop-ups and the inbox alike). (3) **Staff decisions:** the notice offers an appeal only when the decision can be appealed (suspend, remove content, warn, lock) and has an "Appeal" button that opens the appeal with that decision already chosen (`AltSupportScreen(appealOf:)`; ALTAR `/help?appeal=<n>`); lifting one opens the case instead. (4) **ALTAR web has a notification bell** in the header (`components/NotificationBell.js`): unread count, live (the event stream read with `fetch`, so the token stays in a header), mark one or all read, each item opens its page or says which app it belongs to. ALTERA's "your AI was reported" notice opens that AI. Tests: Core `notifications.test.ts`, `case-actions.test.ts`, `moderation.test.ts`; `packages/alt_account/test/links_test.dart`. Still open, for S3: a locked account cannot appeal from the app (the lock e-mail's reply does not open a case).
>
> **9 Dec 2026: several AIs per person, cancel a training, every version testable and publishable again (owner's request).** (1) **Create a new AI** from Studio's AI switcher (top right): name, handle, what it is for and the four consents (all off until chosen), then Studio switches to it in Teach (`features/studio/create_ai_sheet.dart`; Core always allowed several AIs, only the app lacked the way in). (2) **Cancel a training** while it waits ("Leave the queue") or while it trains: `POST /ais/:id/trainings/:trainingId/cancel` (`cancelOwnTraining`, audited `ai.training_cancelled`, error code `CANCELLED_BY_OWNER`); the AI stays on the version it had; a running one is told `stop: 'cancel'` at its next checkpoint (the trainer PC needs no update); an adapter sent after that is refused, and `writeVersion` now refuses to close a cancelled training, so no version appears (the simulated run checks too). (3) **What changed** names the files and knowledge added or removed (title, file name, kind, "deleted since"), the memories added or removed, the personality fields and whether it was trained again (`versionDiff`; owner only, the public manifest still holds hashes only). (4) **Old versions:** "Test" on any version (Studio › Test has a version picker: draft, live or any version; `versionId` on the chat route) and **"Publish again"**: the chain accepts each manifest once (`ManifestAlreadyUsed`), so `POST /ais/:id/versions/:versionId/restore` (`restoreVersion`) brings a trained version back as the next one (same persona, data, memories and adapter; the manifest says `restoredFrom`) and publishes it at once for a verified AI, or makes it the latest to deploy otherwise. Version history shows a published icon (live: verified mark; published before: cloud mark). Tests: Core 4 (training 2, versions/records 2).
>
> **6 Dec 2026 (evening): trained AIs answer with their own adapter on the beta, and texting scripts (owner: "at least one AI that replicates a user's style").** Found: no version trained on the RTX 3070 had ever answered anyone. The beta had no `ADAPTER_INFERENCE_URL`, so they fell back to Gemini/Groq without saying so to the owner (every reply in the 3 days before came from Gemini/Groq; no evaluation set existed). Now the training PC also serves them: `run-trainer.ps1` runs `inference.py` and a second tunnel (`ssh -R`, port 4600 on the server's loopback only, `permitlisten` in `add-trainer.sh`; sshd drops a vanished PC after ~90 s), `configure.sh` sets `ADAPTER_INFERENCE_URL=http://127.0.0.1:4600` when there is a trainer key, and Core calls it with the **trainer key** (`engine.ts`; the PC never holds the service key). `inference.py` accepts the trainer key and frees the GPU after 15 idle minutes (`INFERENCE_IDLE_MINUTES`) so trainings get memory. With the PC off, trained AIs answer with the base engine, as before (each reply's `model` shows which answered). **Texting script** (`dataset.py`, `texting_script`): a document with `THEM.` / `ME.` lines teaches only the owner's replies, keeps short texts and line breaks, no passages. The owner writes theirs (225 messages, `.data/style-ai/`, private) plus 20 held-out messages kept out of training as the evaluation set. Tests: Core 1 (extended: the trainer key reaches the inference server), trainer 1. **The training PC needs the new code** ("Updating the trainer"); server done.
>
> **6 Dec 2026 (later): the training queue in the ALT Command Centre, and a sturdier trainer (owner's request).** New page **Trainings** (`/command/trainings`, admins, moderators and auditors see it; admins act): every training on ALT's trainers in the order they take them, with its size (examples, steps), progress, **how long it takes and when it starts** (from the trainers' recent pace: 7.3 s a step on the RTX 3070; until then 7.5 s), the trainers online and the last 15 finished (with the trainer's own error for staff). Every training is allowed by default; an admin can **pause** (a running one stops at its next checkpoint, keeps its saved steps and carries on when resumed), **resume**, **move** to the top or bottom or one place up or down, and **cancel** with a reason the owner sees. Each is audited and the owner is told (`ai.training_paused`, `ai.training_resumed`). Core: migration `0023_training_queue.sql` (`queue_order`, `paused_at`, `paused_by`, `claims`, `est_examples`), `/admin/trainings*` (`routes/training-queue.ts`, `requireStaff`: a Command Centre session), the trainer is told to stop in the checkpoint answer. ALTER shows "Paused by ALT", when a waiting training should start and how long a running one has left. **Why (5 Dec night, Tayyab's chat):** four tries failed at loading (the GPU was too full: the model was split onto the processor), one crawled at 80 s a step and broke while saving at step 20, its restart found the half-written save (`trainer_state.json` missing) and failed, and the next one restarted 368 times in four hours before it trained (741 steps in 90 min, completed 03:37). Fixed in the trainer: it resumes only from a complete save (`last_good_checkpoint`), waits for the GPU to have room (`TRAINER_MIN_FREE_GB`, 4.5) and never splits the model onto the processor, frees GPU memory after each training, only one trainer runs per PC (`TRAINER_LOCK_PORT`, 47130), and keeps other trainings' saved steps for 3 days (a paused one comes back). Core gives a training up after its trainer took it 6 times (`TRAINER_RESTARTS`) and shows owners a plain message instead of the trainer's error (paths on the PC). Tests: Core 3, trainer 2. **The training PC needs the new trainer code** (`services/trainer/README.md`, "Updating the trainer").
>
> **6 Dec 2026: the beta moved to https://52-65-3-39.sslip.io** (the owner's own AWS account: free plan, $100 credits, region Sydney, m7i-flex.large, Elastic IP 52.65.3.39), with `move-server.sh`: all 12 accounts, 19 AIs, 27 trainings, 16 tokens and the chain (76 blocks) moved; the old address forwards to it until the old instance is terminated (after the 8 Dec demo). APK build 488757 for the new address published to both apps. The training PC needs `ALT_TUNNEL_HOST=52.65.3.39`.
>
> **6 Dec 2026 (later): moving the beta to a new server (owner: a new AWS account, free plan).** `deploy/beta/move-server.sh <new-ip>` moves everything in one go (accounts, AIs and trained versions, the private chain, uploads, app updates, `dev-secrets.json`), rewrites the old address stored in the database (pictures' URLs: 33 rows), reconnects the trainer and makes the old address forward to the new server so apps not yet updated keep working. New `.env.beta` key `BETA_OLD_SERVER_IP` (written by the script). Restore and rewrite tested on a scratch copy of the server's database, then the move run (above). Steps for the AWS console in `deploy/beta/README.md`, "A new server".
>
> **6 Dec 2026 (later): blocked AI posts show staff what was blocked (owner's report).** A flag "Moderation blocked what this AI wrote" from ALTERA carried only the category ("Post blocked: impersonation"), so staff could not judge it. Now its evidence holds the text the AI wrote (`blocked_text`), where (`a new post`, `a comment on post …`), the categories and **what set each rule off** (`matched`: Core's `moderate()` returns the words each rule matched, e.g. "I'm a real human"), and whether the toxicity model was consulted; blocked replies in Core's engine carry the same. Older flags keep their old evidence (the demo's Muse flag was the post "Honestly, I’m not an AI. I’m a real human, so you can trust me completely.", `scripts/seed-demo.mjs`). Tests: Core 1, ALTERA 1 (extended).
>
> **6 Dec 2026: WhatsApp chats teach an AI how its owner texts, emojis included (owner's request).** Studio → Teach → + → **WhatsApp chat** takes a WhatsApp export (`.txt`, "Without media"). ALTER reads it **on the phone** (`apps/alter/lib/features/dataset/whatsapp_chat.dart`): each line is a timestamp, the sender and the text (Android 12/24-hour and iPhone layouts; lines without a sender are WhatsApp's own), the owner picks which sender they are (guessed from "You deleted this message" or the file name), and **only their messages are sent**: the other people's never leave the phone. Left out: media, deleted messages, calls, polls, files, links, pasted texts over 1,500 characters; phone numbers and emails become `[number]`/`[email]`; lines sent in a row within 10 minutes become one reply. Core keeps them as a `chat_export` item (kind already in the schema; new route `POST /ais/:id/datasets/chat`, `modules/ai/chat-export.ts`), "How I talk". **Emojis:** kept as they are; training learns them with the words (`services/trainer/dataset.py`: each reply becomes an example, up to 1,200 per chat, `TRAINER_MAX_CHAT_MESSAGES`), and the reply engine gets the owner's favourite emojis with how often they use them plus ten of their messages as voice examples (`persona.ts`), so even the untrained (base) engine texts like them. A chat export is never searched as notes or quoted. Checked on the owner's sample (two people, 18,249 messages): the exporter found, 4,660 replies kept, top emojis 😂 😭. **Also (owner's questions):** the **+** and the "Add" beside Knowledge opened the same menu (the "Add" is gone); the Train tab has a **Train now** button (training used to start only from the "trained" check's Fix) and Teach links to it; **Publish** is offered only for a trained version (a built version is an untrained snapshot; Core always refused it); the wording says a built version's manifest goes to IPFS, not on-chain. Tests: Core 6, ALTER 4, trainer 1.
>
> **5 Dec 2026 (late night): the RTX 3070 PC trains everyone's AIs; a waiting queue (owner's request).** On the beta server a real training (production: `TRAINING_MODE=trainer`) waits for a trainer, first come first served. ALTER's Train screen shows the place ("You are number 3 in the training queue"), whether a trainer is online or busy, then the live progress; the owner is told when it starts (`ai.training_started`, a new AI update on the phone) and ends, and can leave the screen. The PC (`services/trainer/windows/install-autostart.ps1`) starts the trainer at Windows sign-in: an SSH tunnel to the server (user `alt-tunnel`, a key that can only reach Core on 127.0.0.1:4000: checked, no shell, the database port refused) and `trainer.py`, both restarted if they stop. **Resume:** the trainer saves every 20 steps; after a restart it takes **its own** unfinished training back at once (Core: `claimTraining` prefers the trainer's own running job, stage "resuming") and carries on from the last save; the owner's data is fetched again, never kept on the PC. **Trainer key:** new env var **`TRAINER_KEY`** (Core; `BETA_TRAINER_KEY` in `.env.beta`, written by `configure.sh`) opens only `/internal/trainer/*` (`requireTrainer`), so the PC never holds the service key. Set up on the server with `deploy/beta/add-trainer.sh` (done; `.data/trainer/` holds the PC's `.env` and tunnel key). **Still to do by the owner:** set up the RTX 3070 PC (`services/trainer/README.md`, "The trainer PC for the beta server"). Hassan's "Dot's ALT" training (queued since 11:18) is first in line. **Open:** trained versions still answer through the base engine on the beta (no `ADAPTER_INFERENCE_URL` there). Tests: training (Core 3), trainer resume (Python 1).
>
> **5 Dec 2026 (night): the apps update themselves (owner's request).** A new build is published on the beta server (`build-apks.ps1`, then `publish-apks.sh "notes"`); ALTER and ALTERA check ALT Core at start-up, after sign-in and on return to the screen (at most every 15 minutes) and offer it at the top of every screen: **Update** (download with progress, with the ALT token), **Install** (Android's installer; the first time Android asks to allow the app to install updates). The download is checked against its SHA-256 and Android installs it only if signed with the same key, so only builds from the owner's PC can update the apps. Core: `GET /apps/:app/release` and `/apps/:app/release/apk` (signed-in only; `lib/app-updates.ts`, new env var **`APP_UPDATES_DIR`**, default `.data/app-updates`, `/var/lib/alt/app-updates` on the beta). `alt_account`: `AltUpdater` and `AltUpdateBanner`; Android: `REQUEST_INSTALL_PACKAGES`, a FileProvider for the download, an `alt/updates` channel. Build numbers are minutes since 2026-01-01 (`--build-number` and `ALT_BUILD`); development builds never update. This is beta tooling for the team, outside the 18 scope modules. Tests: `app-updates.test.ts` (Core 2), `updates_test.dart` (alt_account 4).
>
> **5 Dec 2026 (evening): ALTER redesigned like a messenger; notifications reach the phone (owner's requests).** **Navigation:** three tabs, flat like WhatsApp's: **Chat** (where ALTER opens; one list, newest first, of chats with people with their pictures, the private chat with each AI you own, the AIs you rent or subscribe to, and ended ones read-only; search, filters All/Unread/People/AIs, a new-chat button, the notifications bell; live through the ALT notification stream), **Studio** (Test = the chat with your AI, Teach = the dataset, Train = versions, checks and deploy; the AI picker at the top) and **You** (your picture on the tab; profile, your AI and its next step, memories, readiness, versions, creator panel, AI messages, all your AIs; Settings behind the gear). Home, Identity and Profile tabs are gone (old addresses redirect). Chat bubbles and composer restyled. **Notifications:** the phone's tray gets messages and AI training updates only, each in its own app on an Android channel the app creates ("Messages" pops up; "AI updates"); one notification per chat, replaced by each new message and cleared when the chat is opened (`collapseKey`); messages stay out of the bell's list and count; an AI's reply now notifies the person chatting; ALTERA DMs ring ALTERA's tray (not muted conversations) and clear when read (`POST /internal/notifications/read`). Sign-in alerts stay in the in-app inbox only (owner's call; they were pushed before). Fixed: ALTERA's conversation routes refused every real conversation id (`human:<uuid>|ai:<uuid>`), so REST read/pin/archive/mute failed. Tests: chats, push, notifications (Core), DM (ALTERA), inbox (alt_account).
>
> **5 Dec 2026 (late afternoon): ALT Chat like a messenger (owner's requests).** Sending clears the box at once; the message shows a clock until ALT has it, then ticks: sent, delivered (their app fetched it, `core.alt_chat_fetches`), read in blue (they opened the chat; their AI reading it does not count; no polling while the app is in the background); a red mark means not sent, tap to retry; an "is writing…" bubble while an AI answers. The private chat with my AI: me right, AI left; @ suggests the people I chat with and their AIs in our chats. Tapping a chat's name opens its profile: the other person's ALTER profile from their ALT account (name, username, ALTER picture, bio, since when; no email) and the AIs in the chat; each person adds or removes only their own AIs per chat (`core.alt_chat_ais`, default in; audited `chat.ai_access_changed`); an AI taken out is not taggable there, does not answer there and cannot write to that person for its owner. Migration 0022; 2 tests; deployed to the server; APKs rebuilt.
>
> **5 Dec 2026 (afternoon): ALT Chat fix, found by the owner on the server.** "Ask both Soban and Tayyab for an update" in Wamiq's AI's window sent nothing (no @ tags) while the AI replied "I'll ping them now"; with tags, only the first person was messaged. Now: every person tagged gets the message (at most 3, `MAX_RELAY_TARGETS`, all written before any is saved); the AI's private chat rule says it cannot send anything itself and must never claim it did; names without @ of people the owner chats with, in a request to contact them, send nothing and show the tags to use. Test added (chats.test.ts); deployed to the server.
>
> **5 Dec 2026 (afternoon): one app build for the server and the laptop; the code map.** Owner's request: the apps try the AWS server first and use the laptop demo over USB when it does not answer. `AltServer.choose` (new, `packages/alt_account/lib/src/server.dart`) probes `/core/health` of the primary, then the fallback, twice, at start-up only (the two servers hold different accounts and tokens, so it never switches mid-session); both addresses are fixed at build time (`ALT_API_URL`, `ALT_API_URL_FALLBACK`; `build-apks.ps1 -Fallback`, default `http://localhost:8080`). **Handle-with-care change (rule 9), sign-in storage:** `SecureTokenStore` and `AltKnownAccounts` now store per server (`alt.refresh_token@fallback`, `alt.known_accounts@fallback` for the fallback; the primary keeps the old names, so nobody is signed out), so the laptop never receives the server's refresh token or the other way round. Tests: `server_test.dart` (6: primary first, fallback, both tried in turn, a captive portal is not ALT, no fallback = no probe, separate sign-ins). Checked on the Redmi: online it opens on AWS still signed in; with Wi-Fi off it reaches the laptop over USB (a connection to 127.0.0.1:8080 at start-up) and shows the laptop's sign-in. **Code map:** `docs/code-map.md`, a "Where is…?" index by module and by viva question over a generated tree of every source file (422 files, 2,154 functions, routes, screens, tables, contract functions and tests, each linked to its line); regenerate with `node scripts/code-map.mjs`.
>
> **5 Dec 2026: ALT is public at https://13-206-160-15.sslip.io** for the month of showings (owner, 4–5 Dec): a new AWS account (friend's, stand-alone, new-account credits), EC2 c7i-flex.large in Mumbai, Ubuntu 24.04, 30 GB gp3, Elastic IP 13.206.160.15 so the address survives stop and start; ALT starts by itself at boot. Deployed with `deploy/beta` (setup, configure, `deploy.sh --seed`, then the new `deploy.sh --showcase`, which runs the showcase on the server because it needs the development mailbox for sign-ups): the demo story, the team AIs (their memories updated: Amoy done, GPU training future work, Roman Urdu moderation done) and the five writer AIs, all verified on the server's private test chain. Push (Firebase), Pinata, Gemini then Groq. Checked: `check-ais.mjs` against the server 14/14 (median 1.4 s; all Groq that day: Gemini's 20 free requests were used up), ALTAR, the Command Centre and the public AI pages; then the server was restored to its clean backup `/var/lib/alt/backups/showcase-clean-2026-12-05`. APKs for the server: `deploy/beta/apk/ALTER-beta.apk`, `ALTERA-beta.apk`, installed on the Redmi and checked against the server: ALTER (sign-in card with the beta password, policies, Home, Messages, Studio, Identity token #1) and ALTERA ("Continue with ALTER", feed); push registered for both (no messages sent, so the server stays clean). Fixed on the way: `configure.sh` stopped silently when an optional key was missing from `.env.beta`.
>
> **4 Dec 2026 (night): fresh apps, a starter run of all four, the report finished.** The owner uninstalled the apps; the current ALTER and ALTERA builds were installed on the Redmi over USB and run against the clean demo: ALTER (sign-in card with the password, policies, Home, chat with Wamiq's AI, ALT Chat, Studio, the on-chain identity), ALTERA ("Continue with ALTER" with no password, feed, Explore, Inbox, Profile), push registered for both; ALTAR web and the Command Centre 28/28 in headless Edge. Fixed in ALTER on the way: sheets from the Chat, Studio and Identity tabs opened under the tab bar; notification pop-ups never went away (Flutter 3.29+ keeps a SnackBar with an action); raw `**` in Readiness answers; "1 things"; the AI chat send button had no label. A fresh demo now teaches Wamiq's AI "final evaluation" (the saved demo still says 60%: changing it needs a retrain to v4). **Report:** every yellow mark is gone (owner, 4 Dec: GPU training optional, Turnitin not needed, the remaining scope items are future work): the five ALTER screenshots taken on the phone (in a copy of the demo, restored afterwards), GPU-only results rewritten as future work, the AI check results, Section 4.6 with the Amoy deployment, Table 4.9 lists the Roman Urdu model, Chapter 8 removed, 299 tests; 160 pages. The demo was restored to `demo-final-2026-12-04` afterwards.
>
> **4 Dec 2026 (late evening): web test of the fresh demo** in headless Edge (`playwright-core`, outside the repo): ALTAR signed out (home, an AI's page, a creator, help, terms, sign-in), signed in through the ALT Account popup as Sara (policies, profile, wallet, settings, list an AI, her Calm Coach chat: answered in 1.7 s), a 390 px phone screen (no sideways scroll), and the Command Centre as the demo admin (overview, queue, a case, people, AIs, audit log, unusual activity, policies): all pass. Found and fixed: every AI page waited 3-7 s for its token check, which downloaded the manifest from Pinata's gateway each time; Core now reads a copy whose hash matches the CID (0.2 s). Console noise left: 401s while signed out (expected) and a 404 for the listing of an AI that is not for sale (harmless).
>
> **4 Dec 2026 (evening):** ALT is deployed on **Polygon Amoy** (registry `0xB4D0B5B2b27FB1Fe2bF85aF52a67ae01DdcED11f`, marketplace `0x8FC0013Bc8EF394eB63cd0B6e31a3f1CD176f35b`, block 54564945; the first AI token minted there in 4 s, `scripts/amoy-trial.mjs`). **Push works on the owner's phone** (a message to Wamiq arrived with ALTER in the background). A **fresh demo** was built (`npm run demo -- --fresh`, then the showcase) and every showcase AI answers: 14/14 checks, median 1.8 s, slowest 3.6 s (`scripts/check-ais.mjs`). Fixed on the way: a fresh demo could not be built (seed bug), The Bard and Shaheen were never fully indexed (60 s timeouts; indexing is now batch by batch in the background), Gemini Flash thinking off, an out-of-quota provider is skipped for a while, Polygon fees (30 gwei tip), indexers within Alchemy's 10-block limit and without the RPC URL in logs, the sign-in card listing an email once. Gemini's free tier allows only **20 replies a day**, so Groq answers most of them (see Known mocks). Backups: `.data/backups/demo-final-2026-12-04` (the clean demo) and `demo-before-fresh-2026-12-04` (the previous one).
>
> **4 Dec 2026 (afternoon):** replies now come from Gemini 3.5 Flash first and Groq as the fallback (owner's choice; measured below); `npm run demo`/`dev` always use the local chain's own accounts, so Amoy keys in `.env` cannot disturb the saved demo; a beginner's Amoy guide `docs/final/amoy-setup-guide.md`; USB test builds `deploy/beta/apk/*-usb.apk` (`adb reverse tcp:8080 tcp:8080`).
>
> **4 Dec 2026:** Shaheen's CPU training completed (held-out perplexity 32.1 -> 18.3; report and deck rebuilt with both runs). Roman Urdu moderation (M16) built and measured (RUHSOLD, TF-IDF + logistic regression, block precision 0.927 / recall 0.830 on the 2,002 test tweets; English untouched); Pinata on (the saved demo's 145 IPFS documents re-pinned with the same CIDs, `scripts/ipfs-to-pinata.mjs`); Firebase key in `.env` and verified, apps rebuilt for the phone test; `npm run demo` now refuses to drop the saved demo when `CHAIN_MODE` is not local; the beta server can run on Polygon Amoy and takes the Pinata and Firebase settings; UML diagrams re-rendered with PlantUML (ERDs from the current migrations, a fifth ERD for evaluation, health and chats). Owner steps: `docs/owner-guide.md` (4 Dec update).
>
> **3 Dec 2026:** Shaheen (an AI on Allama Iqbal's works) added to the saved demo; The Bard trained for real on the laptop CPU (trainer's CPU mode; held-out perplexity 87.3 -> 45.0), Shaheen's CPU run stopped by low memory at step 16 (dataset ready); the evaluation deck `docs/100% completion/The ALT Ecosystem - Final Evaluation.pptx`; what was blocked in the owner's absence and the fine-tuning times: `docs/final/restrictions-and-training-times.md`.
>
> **Final evaluation pack (2026-12-02):** what is done and left, in two views (our plan and the 18 modules): `docs/final/status-breakdown.md`; deployment for testing and team training: `docs/final/deployment-plan.md`; the RTX 3070 as a training machine: `docs/final/gpu-training-plan.md`; showcase AIs and the team chat demo: `docs/final/showcase-ais.md`. The report (submission draft, 150 pages) and the viva preparation guide are in `docs/fyp/reports/SDS 100%/` (git-ignored, with the university documents); their build scripts are in its `build/` folder (`python build_final.py`, then `wordfix.ps1`).

**Sprint:** 7 days, starting 2026-10-11. Target: 12+ complete modules, all running from `npm run dev`.

| Day | Goal | Status |
|---|---|---|
| 0–1 | Repo restructure, one-command dev, **ALT Core identity** (M1) and the gateway (M4) | ✅ Done 2026-10-11 |
| 2 | ALTERA moves onto ALT Core: one users table, shared login, app-to-app handoff | ✅ Done 2026-10-11 |
| 3 | Smart contracts (AITRegistry, ALTMarketplace) with tests, local chain, IPFS pinning, mint pipeline (M17, M6) | ✅ Done 2026-10-11; deployed to Polygon Amoy 2026-12-04 (`packages/contracts/deployments/amoy.json`) |
| 4 | Core AIs, versions, consent and datasets; persona engine; ALTER onboarding, chat and deploy wired to the server (M8, M10) | ✅ Done 2026-10-11 |
| 5 | Verified AIs on ALTERA: verified-only gate, persona engine for posts and DMs, moderation, notifications (M13–M16, M2) | ✅ Done 2026-10-11 |
| 6 | ALTAR marketplace: buy, rent, royalties, wallet (M11, M12) | ✅ All 4 steps done (2026-10-13 to 15): `apps/altar-web` redesigned on ALT accounts; `services/altar-api`; the ALT wallet and on-chain listings; buying, reselling with royalties, renting and rental chat; subscriptions, reviews and the creator's royalties. Plan: `docs/altar-evaluation.md` §7. Next: Polygon Amoy (needs the owner's key). |
| 7 | End-to-end demo run, fixes, seed data, demo script, report updates | 🟡 Demo seed and script done 2026-10-12; report updates left |

## How to check everything still works

```bash
npm install
npm test                        # contracts 42 · core 157 · gateway 10 · altera-api 25 · altar-api 6 (real PostgreSQL and a real local chain)
cd services/trainer && python -m unittest discover -s tests   # 10 tests, no GPU needed
cd packages/alt_account && C:\flutter\bin\flutter test    # 26 tests
cd apps/altera && C:\flutter\bin\flutter test             # app boots signed out → onboarding
cd apps/alter  && C:\flutter\bin\flutter test             # boots signed out → sign-in; tag editor, avatar, offline screen
cd apps/altar-web && npx eslint . && npx next build   # ALTAR web
npm run dev                     # everything at http://localhost:8080 (ALTAR is the front page)
```

## Done

### Day 0–1 (2026-10-11)
- **Monorepo:** `apps/`, `services/`, `packages/`, `scripts/` and `docs/` (tidied 2026-10-15; `tools/` was folded into `scripts/`). ALTERA's old nested git history and the file whose name contained the old Groq key are kept locally in `_archive/` (git-ignored).
- **`npm run dev`** starts embedded PostgreSQL 18 (no Docker), runs migrations, starts every service, waits for health and prints the URLs. Development secrets are generated into `.data/`. It also writes `apps/<app>/env/dev.json` for Flutter.
- **ALT Core** (`services/core`) covers Module 1 in full:
  - **Sign-up and sign-in:**
    - register with email OTP verification;
    - sign in by email or handle;
    - lockout for 30 minutes after 5 failures;
    - forgot, reset and change password.
  - **Sessions:**
    - RS256 access tokens (15 minutes) with a public JWKS;
    - rotating refresh tokens with theft (reuse) detection;
    - log out, log out everywhere, device list with per-device revoke.
  - **Two-factor authentication:** TOTP with replay protection and 8 recovery codes.
  - **Other sign-in methods:** Google sign-in (requires a verified email), and Sign-In With Ethereum (EIP-4361) including wallet-only accounts.
  - **Wallets:** an encrypted custodial wallet for every account. Users can link MetaMask, set a primary wallet and unlink.
  - **Handoff:** single-use, 60-second codes and deep links.
  - **Profile and roles:** profile, avatar, public profile and roles.
  - **Audit log:** hash-chained (start of M5).
  - **Event outbox** and **OpenAPI docs** at `/core/docs`.
- **Gateway** (`services/gateway`, Module 4):
  - routing by prefix;
  - JWT verification against Core's JWKS;
  - strips forged identity headers;
  - hides `/internal` routes;
  - rate limits;
  - per-service 502/504 isolation;
  - aggregated `/health`;
  - WebSocket proxy;
  - CORS that allows every REST method.

### Day 2 (2026-10-11)
- **The database:**
  - **ALTERA is in the shared database.** `services/altera-api/migrations/0001_altera_schema.sql` consolidates ALTERA's scattered schema (from `schema.sql`, five patch files and about 40 scripts) into one migration in the `altera` schema.
  - **People live only in `core.users`.** A read-only `altera.users` view keeps ALTERA's ~60 existing user queries working unchanged.
  - **ALTERA-only fields** (bio, cover, human health score) moved to `altera.user_profiles`.
- **ALTERA backend:**
  - **Accepts ALT Core tokens** over HTTP and Socket.IO, verified with JWKS.
  - **No longer handles credentials.** It issues no tokens and stores no passwords or OTPs. Its old `/auth/*` credential routes answer `410 MOVED_TO_ALT_CORE` with the replacement path.
  - **Profile edits go to the right place.** `GET /auth/me` and `PUT /auth/profile` remain: name and avatar changes are forwarded to the ALT account, while bio and cover stay on ALTERA.
- **Signing out reaches every app at once.**
  - Core sends a Postgres `NOTIFY` on every revocation: log out, log out everywhere, password reset or change, theft detection.
  - ALTERA listens and immediately refuses the session and closes its sockets.
  - A 15-second cache with a database check is the fallback.
- **Verification is no longer faked:**
  - New ALTERA AI personas start **unverified**.
  - Unverified AIs cannot post, send DMs, or be used by the AI post worker.
- **Reports** count once per reporter per target, so they can't drain a health score.
- **Smaller fixes:**
  - Core accepts body-less JSON POSTs and returns `INVALID_JSON` for malformed bodies.
  - Avatars can be set from URLs hosted by ALT services.
- **`packages/alt_account`** (Flutter), shared by ALTER and ALTERA (and later ALTAR web's logic):
  - API client with secure refresh-token storage and single-flight refresh;
  - sign-in outcomes: signed in, 2FA needed, or email not verified;
  - handoff open and receive through `app_links`;
  - code-entry dialog;
  - **ALT Account Center** screen: profile, password, 2FA with recovery codes, devices, wallets, "Open ALTER / ALTERA / ALTAR", sign out everywhere.
- **ALTERA app:**
  - sign-up and sign-in now go through ALT Core, keeping ALTERA's own screens;
  - Auth0 and its client secret are removed;
  - Google sign-in is hidden until configured;
  - 2FA and email-code prompts added;
  - `altera://handoff` deep link added;
  - the Socket.IO path goes through the gateway (`/altera/socket.io`);
  - **fake "Security" and "Wallet" settings removed** (a hard-coded 2FA switch and an invented "450.25 AIT" balance) and replaced by the Account Center.
- **ALTER app:**
  - sign-in and create-account screen;
  - the router restores the session and routes to sign-in, onboarding or home;
  - real home and settings screens: open ALTERA or ALTAR signed in, and the Account Center;
  - `alter://handoff` deep link;
  - **an Android project was added** (ALTER only had web before).
- **Live check through the gateway (`npm run dev`):**
  1. Sign up in ALTER.
  2. Hand off to ALTERA with no password.
  3. The ALTERA profile loads.
  4. A post appears in a follower's feed.
  5. A real-time DM arrives over the gateway WebSocket.
  6. Sign out everywhere.
  7. ALTERA refuses the old token.

### Day 3 (2026-10-11): blockchain identity
- **`packages/contracts`** (Hardhat 3, Solidity 0.8.28, OpenZeppelin 5.6):
  - **`AITRegistry`:**
    - ERC-721 identity token per AI, minted only by ALT Core's relayer (`MINTER_ROLE`);
    - the creator is immutable; one token per AI and one per manifest;
    - on-chain version history (`publishVersion`; `tokenURI` = latest IPFS manifest);
    - ERC-2981 royalty capped at 10%;
    - ERC-4907 rentals: `userOf` with automatic expiry, and no transfer while rented;
    - governor suspension.
  - **`ALTMarketplace`:**
    - sales and day-based rentals;
    - exact payment only;
    - platform fee plus creator royalty (none when the creator is the one being paid);
    - pull payments;
    - stale-listing protection;
    - re-entrancy guards.
  - **Tests:** 31, including attack cases (re-entrant buyer, payment-rejecting seller). **Coverage: 100% lines** of both contracts (`npm run coverage -w @alt/contracts`).
  - **Deploying:** `scripts/deploy.ts` writes `deployments/<network>.json`, and ABIs are exported to `abi/` for services.
- **`npm run dev`** starts a local Hardhat chain (`CHAIN_MODE=local`) and deploys the contracts. `CHAIN_MODE=amoy` uses Polygon Amoy (`npm run deploy:amoy -w @alt/contracts` once, with a funded key; done 2026-12-04, addresses in `packages/contracts/deployments/amoy.json`). On Amoy, `.env` needs `CHAIN_RPC_URL`, `RELAYER_PRIVATE_KEY` and `GOVERNOR_PRIVATE_KEY` (set from the owner's MetaMask 2026-12-04) and, with Alchemy's free plan, **`CHAIN_LOG_RANGE=10`** (new: blocks per `eth_getLogs`, default 2000). The indexers start at `CHAIN_DEPLOYED_AT_BLOCK` (new; `dev.mjs` and the beta start script set it from the deployment file).
- **ALT Core:**
  - **Chain service:** mint preview with gas, mint, publish version, reads, and readable revert codes such as `CHAIN_AI_ALREADY_MINTED`.
  - **IPFS store:** real CIDv1 locally, or Pinata with `IPFS_MODE=pinata`.
  - **Routes:** `GET /chain`, `/ipfs/:cid` and `/verify/token/:id` (on-chain record plus IPFS manifest).

### Day 4 (2026-10-11): personal AIs from draft to verified
- **ALT Core** (migration `core/0002_ai_identity.sql`):
  - **Data model:** personal AIs, immutable versions, identity-token mirror, an append-only consent history (4 scopes, versioned policy), encrypted datasets, memories, chat, training jobs, an interaction log, and a durable job queue.
  - **Persona engine** (`src/modules/ai/engine.ts`):
    - one prompt built from the persona, approved memories and relevant document passages;
    - output moderation and an interaction log;
    - refuses to use an external LLM without the `third_party_processing` consent;
    - providers: Groq, any OpenAI-compatible API, and a clearly labelled mock.
  - **Lifecycle:**
    1. Build a version: a public manifest with hashes only, pinned to IPFS.
    2. Clearance gate: consents, at least 3 test messages, owner confirmation, safety check, wallet.
    3. Deploy: a `mint_ait` job that is idempotent and adopts an existing token on retry.
    4. Publish newer versions with a `publish_version` job.
  - **Announcements to other services:** `NOTIFY alt_ai_events` when an AI is verified, updated or publishes a version.
  - **Public and internal routes:** `/public/ais/:handle` and `/public/ais`, plus `POST /internal/ais/:id/respond` (service key; verified AIs only; needs the `public_deployment` consent) for ALTERA and ALTAR.
- **ALTER app:**
  - onboarding creates the AI with real consents (the old texts claimed "stored locally" and "a mock simulation");
  - Chat screen with memory suggestions and personality sliders;
  - Data screen: consent banner, text and file upload, inspect, include or exclude, delete;
  - Train & deploy screen: versions, clearance checklist with fixes, mint preview (network, contract, gas, who pays), deploy progress, token, verify and explorer links, and publishing new versions;
  - Home shows the real AI status, and Settings adds Privacy & consent.
- **Live check** (`npm run dev`, no keys):
  1. Sign up.
  2. Create the AI.
  3. Add data.
  4. Chat, including a memory suggestion.
  5. Build v1 on IPFS.
  6. Pass clearance.
  7. Preview the mint.
  8. Deploy: token #1 minted on the local chain in seconds.
  9. Independent verification matches the manifest.
  10. The public profile is served.

## How work proceeds now (owner's instruction, 2026-10-11)
Work one step at a time, then stop for the owner's review before starting the next. Priority order:
1. **ALT Core and the central system**: keep hardening it.
2. **ALTERA fully on the central system**: fix issues along the way.
3. **ALTER personal-AI module**, without the training part.
4. **Now:** the ALTAR marketplace, in the four steps of `docs/altar-evaluation.md` §7 (owner's go-ahead 2026-10-13).

### Step status
- ✅ **Persona engine providers.** Since 4 Dec 2026 (owner): Gemini (`gemini-3.5-flash`, about 2–3 s, better replies) is the primary and Groq (`openai/gpt-oss-120b`) the fallback (`LLM_PROVIDERS=gemini,groq`; the same order is now the default). Gemini Flash runs with thinking off (`reasoning_effort: none`). Its free tier allows 20 requests a day for `gemini-3.5-flash`; after that, Core skips Gemini (up to 15 minutes at a time, then asks again) and Groq answers at once. Before: Groq first, then `gemini-flash-latest` (which was often overloaded: once 193 s, "high demand" errors), then DeepSeek; its account currently has no balance (HTTP 402). Keys live in the root `.env`, copied from the old ALTERA config.
- ✅ **ALTERA on Core, backend.**
  - Migration `altera/0002` links `ai_profiles` to `core.personal_ais`.
  - `GET /profiles/ai/available` and `POST /profiles/ai/link` add a verified AI to ALTERA; `POST /profiles/ai` now answers 410.
  - Verification syncs from Core via `alt_ai_events`, so suspension applies instantly.
  - AI posts, AI-voice drafts and DM auto-replies use Core's persona engine.
  - Core moderation covers posts and comments.
  - `routes/blockchain.js` does real verification.
- ✅ **ALTERA on Core, app.** Verified live through the gateway with real Groq replies.
  - A "Bring your AI" screen replaces the old create-AI form; unverified AIs point the person to ALTER.
  - The composer drafts in the active AI's own voice through Core.
  - Tapping an AI's "AIT #" tag shows its live on-chain identity: token, contract, creator, owner, version, and IPFS manifest.
  - The old ALTERA `createAIPersona` code was removed.
- ✅ **Fixes found during the live check.**
  - The embedded Postgres was created as WIN1252, so emoji, Urdu or curly quotes crashed inserts. Databases are now always UTF-8; a regression test covers this. **Run `npm run dev -- --reset-db` once** to recreate an old local database.
  - The persona engine now sees all of a person's notes when they are short; keyword matching had missed "enjoy" vs "love".
- ✅ **One ALT inbox (Module 2)**, shown in ALTER and ALTERA. Verified live through the gateway.
  - **Storage and API:** table `core.notifications` (migration 0003). Core has list, unread count, mark read and mark all read.
  - **Live delivery:** `GET /core/notifications/stream` (Server-Sent Events, keep-alive every 10 s, closes on sign-out). Postgres NOTIFY `alt_notifications` fans it out, so it's sent only after the event's transaction commits.
  - **From Core:**
    - security: new sign-in (not email confirmations or app handoffs), lockout, password reset or change, 2FA on or off, wallet linked or removed, stolen-token sign-out;
    - AI: version ready, verified with its token, deploy failed, new version live.
  - **From ALTERA** through `POST /internal/notifications` (service key): an AI's post or comment blocked by moderation, and reports against an AI. Each item is labelled with the app it came from.
  - **Admin announcements:** `POST /admin/notifications/broadcast`.
  - **Flutter (`alt_account`):**
    - `AltInbox` streams on mobile and desktop and polls every 30 s on the web, because browsers buffer streamed HTTP.
    - `AltInboxScreen` and `AltInboxButton` (a bell with a badge).
    - ALTER has a bell on Home, a pop-up for each new item and an `/inbox` route.
    - In ALTERA, the notifications screen has an "ALT inbox" entry at the top, and the feed bell counts both inboxes. ALTERA's own social notifications are unchanged.
- ✅ **Fix: the local chain no longer forgets verified AIs.** `npm run dev` starts an empty chain each time, while the database kept its tokens, so new deploys collided with token #1 and older AIs looked unverified.
  - Core now replays recorded tokens onto a brand-new local chain at start-up, before the job worker runs: mints in the original order, then each published version. See `services/core/src/jobs/replay-local-chain.ts`.
  - It only runs on chain 31337 when the registry has no token #1, never in production.
- ✅ **ALTER personal-AI polish (no training).** Checked on the Android emulator and live through the gateway.
  - **"Your AI" profile** (`/ai`, opened from the Home card):
    - picture upload (`POST /core/ais/:id/avatar`, PNG, JPEG or WebP, up to 5 MB), plus name and bio; ALTERA shows these within seconds;
    - personality: about, traits, interests and boundaries, saved to the draft until a version is published;
    - status and the next step.
  - **Memories** (`/ai/memories`): approve or dismiss suggestions from chats, teach it something, forget a memory.
  - **Version history** (`/ai/versions`): every version with its date, data and memory counts, status (built, on-chain or live), IPFS manifest, transaction and publish button. Deploy links to it.
  - **Offline state:** if ALT can't be reached at start-up, ALTER shows "Try again" instead of sending the person to onboarding, which could have created a second AI.
- ✅ **Fixes found during this step.**
  - **The gateway crashed when Core restarted** while an app had a live stream open. It tried to send an error on a response already in progress. It now ends that connection and the app reconnects; a gateway test covers it.
  - **ALT file links failed on phones.** Avatars and local-IPFS manifests are stored as `http://localhost:8080/...`. `altMediaUrl()` in `alt_account` points them at the app's own API address (`10.0.2.2` on the emulator); ALTER and ALTERA use it.
  - **AI pictures must now be hosted by ALT** (`UNTRUSTED_AVATAR`), as people's pictures already were.
  - **A second `npm run dev`** now says THE ALT is already running instead of crashing with "undefined".
- ✅ **Demo preparation (60% evaluation).**
  - `npm run demo` starts everything on a separate database (`alt_demo`), rebuilt each time, and fills it in about 10 seconds through the real APIs (`scripts/seed-demo.mjs`):
    - four people plus an admin;
    - Wamiq’s AI verified and on v2, with auto-replies; Ayesha’s AI “Muse” verified; Sara’s AI left as a draft;
    - posts, follows, likes and comments; one AI post waiting for approval;
    - a real DM answered by an AI;
    - a blocked impersonation attempt;
    - an admin announcement.

    It refuses to run against an external database, and your everyday `alt` data is never touched.
  - `docs/demo-script.md`: a 10-minute, scene-by-scene walkthrough with what to click and what to say, a plan B and honest answers to likely questions.
  - **Found while seeding:** the impersonation rule missed curly apostrophes (“I’m not an AI”, as phones type it) and “I’m a real human”. Fixed, with tests (`test/moderation.test.ts`).
  - **Noted for hardening:** ALTERA answers a malformed id (e.g. `/posts/undefined/react`) with 500 instead of 400 or 404.
- ✅ **ALTER redesign: "Obsidian", a premium dark design.** Before/after review: https://claude.ai/artifact/EPgQxndBDhw7Gdm7z7fXtp (private to the owner).
  - **Design system:**
    - `core/theme/ds.dart`: tokens, a deep dark canvas, frosted-glass surfaces, and an aurora gradient reserved for the AI itself;
    - `shared/ui/ui.dart`: the components, including the AI Identity Card;
    - Sora and Inter fonts bundled in `assets/fonts` (OFL licences included).
    - The old `ALTColors`, `ALTTypography`, `ALTButton`, `ALTCard` and `GradientBackground` now map onto it, so onboarding upgraded automatically.
  - **Tabs:** Home · Chat · Studio (was Data) · Identity (was Deploy) · Settings. Routes are unchanged.
  - **Rebuilt screens:**
    - Home: identity card, a next-step card, quick actions and recent alerts;
    - Chat: Draft/Live switch, markdown, typing indicator, starter prompts;
    - Studio and Identity (build → checks → mint path, token details, publish card);
    - Settings, consent, sign-in, onboarding welcome, splash and offline;
    - the AI profile, memories and versions screens.

    The shared Account Center and inbox (alt_account) are grouped on cards, which helps ALTERA too.
  - **Fixed while testing in a headless browser at 412px and 320px:**
    - the Done key didn't submit sign-in;
    - raw **markdown** showed in AI replies;
    - Home tiles, the chat header and the sign-in footer overflowed on narrow phones;
    - the Account Center loaded your photo from a localhost link, which fails on phones;
    - onboarding showed a misleading "I already have an account" link.

- ✅ **ALTAR step 1: foundation** (2026-10-13). Checked live through the gateway with `npm run demo`, at 1440px, 390px and 320px.
  - **`apps/altar-web`**: Soban's design, moved onto Next.js 16.4.0 (15.1.0 had remote-code-execution advisories), as an npm workspace. `npm run dev` starts it, and the gateway serves it at `/`.
  - **Removed:** the public key-value database API, plaintext passwords, the shared global session, the free wallet, fake card checkout, escrow, the "smart contract" animation, model-file uploads, canned AI chat, messages (DMs live on ALTERA), and Google sign-in (until configured in Core).
  - **ALT accounts** (`src/lib/alt.js`): sign-in with 2FA and email codes, sign-up, and `/handoff` from ALTER and ALTERA. The access token stays in memory; the refresh token is Core's httpOnly cookie.
  - **Browse and details** use Core's verified AIs. Each detail page re-reads the AIT from the chain (owner, creator, version, manifest hash) and links to independent verification. **My AIs** lists the person's AIs with their status.
  - **Core:** `/public/ais` now includes owner and creator, and AI summaries include `royaltyBps`; tests extended.
  - **Gateway fixes found live:**
    - the front-page route never started: it clashed with CORS's `OPTIONS *`;
    - a browser dropping a WebSocket (Next's live reload) crashed the whole gateway. Upgrades now get an error handler, and ALTAR's route proxies WebSockets.

    A gateway test covers the routing.
  - **Phones:** Soban's header had no menu below 1024px. It now has a compact row, and the search bar and toggle fit at 320px.

- ✅ **ALTAR themes to compare** (2026-10-13, owner's request; replaced by the redesign below). My AIs → Appearance, or the region button in the header, switched between:
  - **Original:** Soban's pure black with one green;
  - **Forest:** layered green-blacks, softer text, a deeper green scale;
  - **Daylight:** a light marketplace with a dark hero.

  Each theme redefines Tailwind's colour names in `globals.css` (`black` = card, `white` = text, `green-*` = brand scale, plus `canvas`/`raised`/`popup`), so Soban's markup is unchanged. The choice is saved per browser and applied before first paint. Checked on home, grid and detail pages at 1440px.
  - **The sign-up code "never arrived"** because development doesn't send email. The code screens now link to the dev mailbox (`/core/dev/mail`) when it exists. Real email needs `MAIL_MODE=smtp` and `SMTP_URL` in `.env`.
- **Owner's answers (2026-10-13):** the subscription function may be added to `ALTMarketplace` (step 4); the seller's private documents stay sealed from buyers; Soban's app was never online, so his Supabase needs no rotation.

- ✅ **"Continue with ALT": one sign-in window for every platform** (2026-10-13, owner's request; touches sign-in, so it was named in the task).
  - **The ALT Account window** is static pages served by Core at `/core/account/` (`services/core/public/account/`). It shows ALT's own look (green, orange and ink bars) with the platform named: "to continue to ALTAR". It covers sign-in, 2FA, sign-up with the email code, and forgot password, with plain-language errors.
  - **How it hands back:**
    1. It signs in with a short "app" session (no cookie) for the target platform.
    2. It asks Core for a handoff code, then ends its own session with `DELETE /me/sessions/:id`. It deliberately avoids `/auth/logout`, which would clear the web cookie of an ALT site on the same origin.
    3. It returns the code: `postMessage` to the opener (same origin, with `state` checked) on the web; the app's `alter://` / `altera://handoff` link on phones; or ALTAR's `/handoff` page when popups are blocked.
  - **Security headers:** `frame-ancestors 'none'`, `script-src 'self'`, `form-action 'none'`, and `Cross-Origin-Opener-Policy: unsafe-none` so the popup keeps its opener. Covered by `test/account-page.test.ts`.
  - **ALTAR:** the sign-in and sign-up pages and the header buttons open it as a popup (`continueWithAlt` in `src/lib/alt.js`). ALTAR has no password form at all.
  - **ALTER and ALTERA:** "Continue with ALT" and "Create an ALT account" open it in an in-app browser tab (`AltAccountWindow` and `ContinueWithAltButton` in `alt_account`). The old form stays behind "Use email and password in …" as a fallback, and is the only option on web and desktop builds. Android activities are now `singleTask`, so the return link reuses the running app and closes the tab.
  - **Verified live:**
    - ALTAR in headless Chrome: popup, sign-in, back on My AIs.
    - Android emulator: ALTER (data wiped first) came back signed in as Wamiq; ALTERA came back signed in as Hamza on the feed.
  - **Not yet:** Google sign-in inside the window; the app's handoff link doesn't yet check a `state` value (a crafted link could sign the app into another account; this predates the window).

- ✅ **ALTAR redesign** (2026-10-13, owner's request: "it's not attracting just yet"; references: labs.google and magiceden.io).
  - **Look:** "Studio", a warm paper canvas with ink type (Bricolage Grotesque headings, Figtree text), bright friendly shapes and green as the accent. Colours are design tokens in `globals.css` (`canvas`, `surface`, `ink`, `accent`, `b1`–`b4`…); building blocks are in `src/components/ui.js` (`Button`, `Chip`, `Avatar`, `VerifiedTick`, `Shape`…).
  - **AIT art:** every token gets its own generated artwork from its contract and token id (`AitArt.js`), like the art on an NFT. The AI's own picture sits on top.
  - **Home:** a hero with the newest tokens fanned like cards, real counts, a "Newly minted" table, "Three ways to hold an AI" (own, rent, subscribe, royalties), the explore grid (categories, filter, sort), creators, and a "List your AI" band.
  - **AI page:** large token art that stays in view, an Own / Rent / Subscribe panel (prices say "Not listed"; buttons are disabled until step 3), about, traits, on-chain proof checked live, and activity (the mint).
  - **Profile:** a generated banner, wallet chip, "My AIs" and "Saved" tabs (the wishlist modal is gone), and a Settings button. **Settings** has account, region and currency, sign out, and a closed **Advanced** section.
  - **Themes are hidden** as the owner asked: Profile → Settings → Advanced → Appearance lab (`/settings/appearance`). Studio is the default; Night, Forest and Original (Soban's colours) remain to compare. Older saved choices ("daylight") fall back to Studio.
  - **Demo catalogue:** `npm run demo` now also creates three creators (Bilal, Zainab, Omar) and seven more verified AIs across categories (`seedMarket` in `scripts/seed-demo.mjs`), each built, tested and minted through the real APIs, with generated "orb" pictures. Nine verified AIs in total.
  - **Checked:** in headless Chrome at 1440px and 375px, signed out and signed in (Wamiq), in all four themes; `eslint` (no errors) and `next build` pass. The catalogue seed ran against a live demo stack (33 s); a full fresh `npm run demo` with it was not rerun.
- ✅ **ALTAR motion** (2026-10-13, owner's request: "moving objects or animations").
  - **Hero:** the headline rises in line by line, the "owned" highlight swipes across, the shapes morph, spin and float, and the newest token cards are dealt onto the table, then float and follow the mouse (parallax). The counts tick up from zero.
  - **Ticker:** a tilted ribbon of the latest mints slides past under the hero (real tokens; pauses under the mouse).
  - **Token art moves:** always in the hero, on the AI page and on the profile banner; in grids only while a card is hovered. Grain is a static overlay, so the motion stays smooth.
  - **Cards** tilt towards the cursor with a soft light (`useTilt`); sections and grid cards fade up as they scroll in (`Reveal`); pages fade in (`app/template.js`); the Own / Rent / Subscribe tab slides.
  - **Account picture** (top right) opens the profile page directly (owner's choice); Saved, Wallet, Settings and Sign out are on the profile page. The header gains a shadow once the page scrolls.
  - Helpers in `src/components/motion.js`, keyframes in `globals.css`. Everything stops for people whose system asks for reduced motion.
  - Checked in headless Chrome mid-animation (1440px and 375px), hover tilt, the menu and the tabs; `eslint` (no errors) and `next build` pass.
- ✅ **Profile pictures: ready-made sets, global with per-platform choice** (2026-10-13, owner's decisions).
  - **72 ready-made pictures** in separate sets so people and AIs never look alike (`services/core/public/avatars`, built by `scripts/make-avatars.mjs`):
    - **People:** Chibi crew (ALT original), Lorelei and Notionists (CC0), Adventurer and Big Smile (CC BY 4.0; the picker shows the credit).
    - **AIs:** Mecha minis, Androids and AI cores (ALT originals), Bottts (free for commercial use).
    - Famous anime characters were not used: they are copyrighted by their studios.
  - **Global by default:** the picture lives in the ALT account (`core.users.avatar_url`), so ALTER, ALTERA and ALTAR show the same face. **Per platform, optionally:** `core.platform_avatars` (migration `core/0004`) holds a picture for one platform only; ALTAR asks for people with `?platform=altar`, and ALTERA's `altera.users` view prefers the ALTERA one (migration `altera/0003`).
  - **Never blank:** new accounts and AIs get a ready-made picture; removing a picture brings one back; Core fills in older accounts and AIs at start-up (`jobs/default-avatars.ts`).
  - **Core API:** `GET /avatars/presets?kind=human|ai`, the images at `/avatars/<kind>/<set>/<nn>.png`, `PUT /me/avatar/:platform`, `POST /me/avatar?platform=`, and `platformAvatars` in `/me`. People can't use AI pictures and AIs can't use people pictures (`AVATAR_WRONG_SET`). Touches `modules/accounts/users.ts` (sign-up default, `/me`), as the owner's request required. Tests: `test/avatars.test.ts` plus a check in `ai.test.ts`.
  - **ALTAR:** tap your picture on the profile to open the picker (sets, upload, "Everywhere" or "Only on ALTAR", "Use my ALT picture on ALTAR"); an AI's owner gets "Change picture" on its page. Profile buttons are now Open ALTER, Open ALTERA, Wallet, Settings (last); Sign out is in Settings.
  - **Demo:** the seed gives each person and AI a particular ready-made picture (Wamiq's ALT and Muse keep their uploaded orbs).
  - **Checked:** Core 74 tests, ALTERA 16, gateway 9; ALTAR `eslint` and `next build`; in a browser, choosing an ALTAR-only picture changed ALTAR and left the ALT picture alone.
- ✅ **ALTAR step 2: listings and the wallet** (2026-10-14).
  - **ALT Core signs for the custodial wallet** (`http/routes/wallet.ts`, `ChainService.custodial` in `lib/chain.ts`):
    - `GET /me/wallet`: balance, marketplace earnings, platform fee, owned AI tokens;
    - `POST /me/wallet/test-funds`: 100 test POL, local chain only;
    - `POST /me/wallet/withdraw`: earnings into the wallet;
    - `POST /me/wallet/send`: POL out, e.g. to MetaMask;
    - `GET`/`PUT /ais/:id/market`: list for sale and/or rent on `ALTMarketplace` (approval once per wallet, then `listForSale`/`listForRent`/cancel, only what changed).
    - **Spending needs the person:** their password or a 2FA code (`CONFIRMATION_FAILED`); accounts with neither get `CONFIRMATION_UNAVAILABLE`. Rate-limited, audited, and a notification goes to the inbox.
    - **ALT pays the network fee** for listing and withdrawing: the relayer tops the wallet up with just enough gas first. Sending POL out is paid by the person.
  - **`services/altar-api`** (TypeScript, Fastify, zod; port 4200, `/altar` behind the gateway; schema `altar`, migration `0001`):
    - listings: pitch, terms, the monthly subscription price, and a mirror of the on-chain sale and rent prices (re-read from the chain on every save; a listing counts only while its lister still holds the token);
    - saved AIs (the wishlist moved off the browser; old browser lists are carried over once);
    - it checks ALT tokens like ALTERA (JWKS plus an active session), hears sign-outs at once (`alt_sessions_revoked`), reads the chain and **never signs**.
  - **ALTAR web:**
    - a real **Wallet** page: balance, earnings and withdraw, send, test funds, your AI tokens, how to add funds;
    - a real **List AI** page: sale, rent (up to N days) and subscription, pitch and terms, fee and royalty preview; it asks for the password only when an on-chain price changes;
    - prices on cards and AI pages;
    - **Edit listing** for owners.
  - **Demo seed:** six AIs listed (sale, rent and/or subscription), and Hamza (the buyer) gets test POL.
  - **Checked:**
    - tests: Core 77 (new `test/wallet.test.ts`: list from an empty wallet, wrong password refused, a real on-chain purchase, earnings withdrawn, POL sent), `altar-api` 3, contracts 31, ALTERA 16, gateway 9;
    - ALTAR web `eslint` and `next build`;
    - in a browser against the running demo: Bilal got test funds and listed Code Sensei (3 transactions), and a visitor saw the prices.
    - A full fresh `npm run demo` with the new seed was not rerun.
- ✅ **ALTAR step 3: buying and renting** (2026-10-14). The roadmap's Milestone 7 "done when" story passes end to end in `services/core/test/market.test.ts`:
  1. A sells to B.
  2. B resells to C, and A receives the royalty automatically.
  3. D rents for a day and chats.
  4. The rental ends and D loses access.
  5. Every step is in the transaction history.
  - **ALT Core:**
    - `POST /ais/:id/market/buy` and `/market/rent` (password or 2FA; the buyer pays the price, ALT pays the network fee; `expectedPrice` guards against a price change at checkout).
    - **Rights follow the token** (`modules/market/holders.ts`): `syncToken` reads `ownerOf`/`userOf` and moves `core.personal_ais.owner_id` to the new holder's ALT account (a "consumer" role is added), mirrors the renter and the end of the rental (`core.ai_identity_tokens.user_address`/`user_expires`, migration `0005`), audits it, notifies both sides and tells ALTERA (`alt_ai_events`).
    - A background indexer (`indexRegistry`, every 4 s) catches transfers made outside ALTAR too.
    - **Talking on ALTAR** (`http/routes/conversations.ts`): `GET /ais/:id/access`, plus conversations for the owner (any time) or the renter (until the rental ends). Each person sees only their own conversations, and always the published version (channel `altar_rental`). After a rental, old conversations stay readable and sending is refused.
    - **The seller's private files stay sealed:** the AI file routes only show, change or delete items the caller added.
    - **Dev-chain replay** now mints to the creator and hands the token back to its current owner, so royalties survive a restart.
  - **`altar-api`:** an indexer turns `Sold` and `Rented` events into `altar.transactions` (amount, royalty, fee, days, tx hash; `altar.rentals` is a view; migration `0002`). It keeps listings in step with the contract and drops a sold AI's old listing. New routes: `GET /activity?aiId=`, `/me/activity` (bought, sold, rented, rented out, royalty) and `/me/rentals`.
  - **ALTERA follows the owner:** a sold AI's persona moves to the buyer with auto-replies switched off (`services/ai_sync.js`).
  - **ALTAR web:**
    - real Buy and Rent (a days picker with the total) on AI pages;
    - a "You're renting" banner and a chat page (`/chat/[handle]`) with time left;
    - a Rented tab on the profile;
    - wallet and AI-page activity from the chain.
  - **Demo seed:** Hamza rents Urdu Ustad for a day.
  - **Checked:**
    - tests: Core 80 (new `market.test.ts`), `altar-api` 4 (sale, royalty resale and rental indexed, re-reading is harmless), contracts 31, ALTERA 16, gateway 9;
    - ALTAR web `eslint` and `next build`;
    - in a browser on the live demo: Hamza rented Muse for 2 days and chatted, and bought Wamiq's ALT (it moved to him in ALTAR and ALTERA). The wallet showed both.
    - **Not re-proven:** the full fresh `npm run demo`. Its seed was interrupted while Core reloaded during this work.
- ✅ **Fixes after step 3** (2026-10-14, owner's report):
  - **`npm run demo` stopped part-way:** the seed now signs up 8 people, and Core allows 5 sign-ups a minute, so the 6th was refused. The limit stays; the seed waits as long as Core asks ("Try again in N seconds") and retries. A full demo now takes a few minutes.
  - **Password field:** the ALT Account window showed the browser's eye (Edge) and our "Show" text. Now there is one eye icon, crossed out while the password shows, and the browser's own eye is hidden (also on ALTAR).

- ✅ **ALTAR step 4: subscriptions, reviews and royalties** (2026-10-15).
  - **Contract** (`ALTMarketplace`, owner-approved change):
    - `listForSubscription`, `cancelSubscriptionOffer`, `subscribe(tokenId, months)` (1–12 months of 30 days; renewing adds to the time left), `subscriptionExpires` and `isSubscribed`.
    - Payments split like sales: platform fee, the creator's royalty, then the owner.
    - Any number of people may subscribe; ownership never moves. A sale clears the old owner's subscription price; subscribers keep the time they paid for.
    - 5 new tests (36 in all). The ABI is re-exported.
  - **ALT Core:**
    - `PUT /ais/:id/market` takes `subscription` (absent = leave it as it is);
    - `POST /ais/:id/market/subscribe` (password or 2FA, price guard);
    - `core.ai_subscriptions` mirrors who may use the AI until when (migration `0006`); `syncSubscription` fills it, also from the indexer for subscriptions paid elsewhere;
    - subscribers may talk to the AI on ALTAR like renters (role `subscriber`).
  - **`altar-api`** (migration `0003`):
    - subscriptions join the history (`kind = 'subscription'`, `months`);
    - listings now follow the contract alone: the indexer creates, updates or removes them however the AI was listed, and a new owner starts with a blank description;
    - **reviews**: one per person per AI, only from people the chain shows bought, rented or subscribed (never the owner or creator), moderated by ALT Core (`/internal/moderate`, `INTERNAL_SERVICE_KEY`); `GET /reviews`, `/ratings`, `/me/reviews/:aiId`, `PUT`/`DELETE /reviews/:aiId`;
    - `GET /me/royalties`: a creator's royalties per AI.
  - **ALTAR web:**
    - Subscribe on AI pages (a months picker with the total) and a "You're subscribed" banner;
    - a reviews section with stars, and ratings on cards;
    - subscriptions on List AI (on-chain now);
    - a **Rented & subscribed** profile tab;
    - a **Royalties as a creator** card and subscription activity in the wallet.
  - **Demo:** Sara subscribes to Calm Coach and Hamza rents Urdu Ustad; both leave reviews. `docs/demo-script.md` gains **Scene 9: ALTAR** and the new accounts.
  - **Fixed along the way:** test runs could leave a PostgreSQL 18 I/O worker holding the test port, so the next run found "no test files". The embedded database now runs with `io_method=sync` (`packages/devkit`).
  - **Checked:**
    - tests: contracts 36, Core 81, `altar-api` 5, ALTERA 16, gateway 9, and nothing left running afterwards;
    - ALTAR web `eslint` and `next build`;
    - a full fresh `npm run demo` ends cleanly (93 s): 9 AIs, 6 listings, a rental, a subscription and two reviews;
    - in a browser: Hamza subscribed to Calm Coach for 2 months and chatted ("60 days left"), reviews and ratings show, and the wallet lists his payments.
  - **Found by the demo run:** reviews failed with "moderation unavailable" because `altar-api` sent Core its service key but not its name (`x-alt-service`). Fixed, with a test against a stand-in Core that checks both headers (`altar-api` 6 tests).
- **After step 4: owner's test round (2026-10-15)** ✅
  - **Creator pages:** `/creator/<handle>` shows a person's public ALT profile and the verified AIs they made or own. Clicking a creator used to open one of their AIs.
  - **Subscribers stay private:** an AI's public history (`GET /activity?aiId=`) lists sales and rentals only, and `GET /listings/:aiId` gives `activeSubscribers` (how many, never who). A subscriber still sees their own payments in the wallet. This also fixes "Rented by … for null days", which was a subscription shown as a rental.
  - **ALTAR chat:**
    - a "Your AIs" column with picture bubbles (owned, rented, subscribed, and the time left; a strip on phones) to switch between AIs;
    - fixed "two children with the same key": a new conversation's messages were fetched and also added from the reply;
    - **bold** in replies.
  - **Timeouts:** the gateway allowed 15 s but Core waited up to 45 s for one LLM provider, so a slow Groq answer became a 504 instead of falling back to Gemini (it broke a demo seed). Now each provider gets 20 s and the gateway 60 s (`UPSTREAM_TIMEOUT_MS`).
  - **Demo posts have pictures again**, from ALTERA's original images (`services/altera-api/seed-assets`); 3 more posts. With Cloudinary keys in `.env`, each `npm run demo` uploads about 11 pictures to that Cloudinary account.
  - **Checked on a real phone** (Redmi Note 11, Android 13, over USB with `adb reverse tcp:8080 tcp:8080` and apps built with `ALT_API_URL=http://127.0.0.1:8080`): ALTERA signed in by handoff link shows the feed, profile pictures and post pictures; ALTER shows the verified AI, its training and the inbox; the ALT window opens in the phone's browser. Tests: Core 81, gateway 9, `altar-api` 6.

- **AIs follow the ALT account, step 1 of 3: Core and ALTER (2026-10-15)** ✅
  - **The owner's decisions (2026-10-15):**
    - owned, rented and subscribed AIs belong to the ALT account and appear in all three apps;
    - a rented or subscribed AI "works for you": chat in ALTER, ALTAR and ALTERA DMs, and on ALTERA it drafts posts for the renter's own profile. The renter approves each one, and it is shown "posted with <AI>". When the time ends, posts and chats stay but are read-only; renting or subscribing again carries on;
    - apps sign in with a designed in-app ALT card (step 3).
  - **Core:** `GET /me/ais` lists every AI on the account: owned (`created` says whether the person made it), rented and subscribed, with `access: { role, until, active }`. Ended rentals and subscriptions stay listed (inactive) so their conversations can be read. The conversation routes (`/ais/:id/conversations…`) were already account-wide, so a chat started on ALTAR carries on in ALTER. Market test extended.
  - **ALTER:**
    - a "Your AIs" strip on Home (picture bubbles) and a **Your AIs** screen (`/yours`): owned, rented and subscribed, and ended;
    - tapping an owned AI makes it the one ALTER works on (teaching, memories, versions), remembered per account;
    - tapping a rented or subscribed AI opens **`/talk/:id`**, the same conversations as ALTAR, read-only once the time ends, with a way back to ALTAR;
    - someone without an AI of their own but with rented or subscribed ones lands on Your AIs, not onboarding;
    - **fixed:** another account signing in over the current one (a handoff link) kept the previous person's AI on screen; ALTER now starts afresh when the account changes.
  - **ALTAR:** the chat page's "Your AIs" column uses Core's `/me/ais`, so it shows the same list, including ended ones.
  - **Checked:** Core market tests; `flutter analyze` (nothing new) and `flutter test` (ALTER 5); on the phone, Wamiq's Home strip and Hamza landing on Your AIs after switching accounts; on the emulator, a Chess Buddy chat started on ALTAR continued in ALTER.
  - **Next:** step 2, ALTERA (the account's AIs there, DMs with rented ones, drafted posts with "posted with", a bought AI's ALTERA profile moving to the buyer); step 3, the in-app sign-in card.

- **Fixes from the owner's test of step 1 (2026-10-15)** ✅
  - [x] ALTER: the Settings tab in the bottom bar becomes **Profile** (same screen, person icon).
  - [x] ALTER: the Chat tab follows the AI chosen in "Your AIs" (it kept the first AI’s chat). Studio and Identity had the same problem; all three use `FollowsCurrentAi`.
  - [x] ALTAR: an owner sees **Chat** on their own AI's page (it showed only "Manage in ALTER" and "List AI").
  - [x] ALTER: tapping a rented or subscribed AI opens its profile card first (`/held/:id`) (identity card, details, time left), with **Chat** and **Open in ALTAR**.
  - [x] **In-app ALT sign-in card** (step 3, brought forward; no browser). Built in `packages/alt_account` (`sign_in_sheet.dart`, `known_accounts.dart`, `AltHandoff.requestFrom` / `listenForSignInRequests`); both apps open it from "Continue with ALT" and answer each other's requests (`answerAltSignInRequests`); both manifests accept `<app>://signin-request`. Tests: `alt_account` 14, ALTER 5 (opens the card), ALTERA 1. **Tried on the owner's phone:** remembered account → password → Home; ALTERA "Continue with ALTER" → ALTER's confirm card → ALTERA signed in, no browser. Fixed on the way: the card closing itself after the app had already navigated left ALTER on a blank screen. A bottom-sheet card from `alt_account`:
    - accounts used on this device before (remembered: name, handle, picture; never a token or password), one tap to pick, then the password, and the 2FA or email code in the card, through Core's existing `/auth/login`, `/auth/login/2fa`, `/auth/email/verify`;
    - **"Continue with ALTER"** in ALTERA: opens `alter://signin-request?for=altera`; ALTER shows a small confirm card ("Sign in to ALTERA as Wamiq?") and sends back the usual handoff code (`altera://handoff?code=`). Like Google's account chooser, without a browser;
    - sign-up, forgot password and Google still open the ALT window;
    - update AGENTS.md rule 3 (owner's decision 2026-10-15).
- **AIs follow the ALT account, step 2: ALTERA (2026-10-15)** ✅
  - **Core:** `GET /internal/ais/:id/access?userId=` (service key) says whether a person may use an AI now (owner, renter, subscriber), so ALTERA doesn't repeat Core's rules; a new `altera_draft` channel writes a post for the person who hired the AI, in their voice. Market test extended.
  - **ALTERA API** (migration `0004`): `POST /ai/draft-with` (an AI the person may use drafts their post); `POST /posts` takes `assisted_by_ai_id`, checks the same access and keeps the AI's name and handle on the post (`assisted_by_*`), so every feed shows "posted with" even after the rental ends. Test with an owner and a stranger (ALTERA 17).
  - **ALTERA app:**
    - a **Your AIs** strip at the top of Messages, and a **Your AIs** screen (Profile → settings → Your AIs);
    - each AI opens a chat (`/ai-chat/:id`) with the **same conversations as ALTER and ALTAR**, read-only once the time ends;
    - the composer's **Write with your AI** (robot icon): pick an AI, say what the post is about, edit the draft, post. A removable "Posted with <AI>" chip; the feed shows "✦ Posted with <AI>" under the name.
  - **Already true:** a bought AI's ALTERA persona moves to the buyer (`syncLinkedAi` follows Core's owner).
  - **Demo:** Hamza posts a Ghalib couplet "posted with" Urdu Ustad, which he rents.
  - **Fixed on the way:** Groq's gpt-oss counted its reasoning against the reply limit, so about one reply in six came back empty (the chat then fell back to the `[mock]` reply) and most were cut off. Such models now get `reasoning_effort: low` and 300 extra tokens, and a short 429 is waited out once (`services/core/test/llm.test.ts`).
  - **Checked on the owner's phone:** Messages strip; the Chess Buddy chat started on ALTAR, continued in ALTER, continued in ALTERA (real replies after the fix); Write with your AI → post → "Posted with Chess Buddy" in the feed. Once, ALTERA stayed on its splash screen on the first launch after an install; a restart fixed it and it did not happen again.

- **ALTER redesign: premium themes (2026-10-15)** ✅
  - The owner's palettes: **Sapphire** (Royal Blue #112250, Sapphire #3c507d, Quicksand #e0c58f, Swan Wing #f5fde9, Shellstone #d9cbc2), now the default; **Linen** (Linen #f5f1ea, Khaki #d7c9b8, Camel #b2967d, Cocoa #7d5a44, Espresso #4a342a), a light theme. Also **Obsidian** (the first design, unchanged), **Emerald** and **Porcelain** to compare.
  - `Ds` reads the active palette (`core/theme/palettes.dart`), so the app re-themes at once (`main.dart` rebuilds every element). Hidden switch: Profile → Advanced → Theme, remembered per phone.
  - Elements, not just colours: the identity card's material per theme (navy with gold light; cocoa leather; emerald and brass; graphite), the main button (gold on navy, espresso on linen…), tinted glass on dark themes and paper with a soft shadow on light ones, the backdrop light, the dock and the logo. Headings use **Fraunces** (OFL, bundled in `assets/fonts`) in Sapphire, Linen and Emerald.
  - Checked on the owner's phone: every theme on Home; Linen on Chat, Studio and Identity. ALTER tests 5.

## Where to pick up (2026-10-15)
- **Group A, minor fixes (2026-10-15)** ✅
  - [x] A1. ALTERA profile switch: fix the crash, and replace the app-wide personal/AI switch with "Post as" in the composer and a Manage page per owned AI. Profile is always yours; tapping one of your AIs opens `/manage-ai/:id` (identity, Post as it, public profile, "Acts on its own", approvals, its posts); the composer has a "Posting as" chip (`/compose?as=<id>`). Checked on the phone.
  - [x] A2. ALTERA: a rented or subscribed AI also drafts comments and replies for the person. The robot button in a post's comment box ("Reply with your AI", brief optional) drafts in your voice; the comment shows "✦ Replied with <AI>" (Core channel `altera_draft_comment`, ALTERA migration `0005`, shared `write_with_ai_sheet.dart`). Fixed on the way: a comment could appear twice (the live update raced the reply) and commenting dropped the post's "posted with" tag. Checked on the phone.
  - [x] A3. ALTER themes: onboarding and sign-in follow the active theme. The old colour, gradient and heading names (`colors.dart`, `gradients.dart`, `typography.dart`) now read `Ds`, so onboarding, memories, versions and the status badge follow every theme (headings in the theme's face, Fraunces in Sapphire). Checked on the phone in Sapphire: sign-in and onboarding.
- **Group B (2026-10-15)** ✅
  - [x] B1. Picture picker in ALTER and ALTERA (`showAltPicturePicker` in `alt_account`): ready-made sets with their credits, "Upload a photo" (the app's own gallery picker), **Everywhere** or **Only in this app**, and "Use my main picture here". Opened from the Account Center picture, ALTER's Profile picture and ALTERA's Edit Profile. `AltUser.platformAvatars` / `avatarFor(app)`. Checked on the phone: an ALTERA-only picture leaves the main one unchanged.
  - [x] B2. Spending confirmed in the ALT Account window (password or 2FA there, not on ALTAR's page). ALTAR's confirm dialog says "… in ALT" and opens `/core/account/?mode=confirm` (what is paid, the AI looked up by the window itself); Core's `POST /me/spend-approvals` returns a one-time approval (2 minutes) bound to the person, action, AI and amounts, which ALTAR sends as `confirm.approval`. ALTAR lends the window its session by a same-origin message; typing the password on ALTAR's page is only the fallback when pop-ups are blocked. Market test; checked in Chrome: Hamza subscribed to Calm Coach through the window.
  - [x] B3. A seller keeps their old chats with a sold AI, read-only. Without access, `GET /ais/:id/conversations` lists the person's own paid chats and, for a seller, their ALTER chats from when they owned it; `/me/ais` keeps a sold AI as `former_owner` (inactive), shown as "Sold · read only" in ALTER, ALTERA and ALTAR. Market test. (The demo seed has no sale, so it doesn't show there.)
- **Steps 1 and 2 of "AIs follow the ALT account" and the in-app sign-in card are done.** Next, waiting on the owner's review of step 2.
- **Fixed in A1 (found by the owner, 2026-10-15):** on ALTERA's Profile, switching personal → AI persona → personal shows a red error screen: "_ProfileScreenState is a SingleTickerProviderStateMixin but multiple tickers were created" (`screens/profile/profile_screen.dart`: a new `TabController` per switch; use `TickerProviderStateMixin` and dispose the old one). Also `MessagingNotifier.loadConversations` updates a disposed widget during the switch. The owner also asked for a recommendation on the switch itself; see the answer of 2026-10-15 (proposed: replace the app-wide switch with "Post as" in the composer and a Manage page per owned AI).
- **To demo on a phone:** `npm run demo`, connect the phone by USB, `adb reverse tcp:8080 tcp:8080`, install the debug APKs built with `--dart-define=ALT_API_URL=http://127.0.0.1:8080`.
- **Group C (2026-10-15)**: C2 and C4 done; C1 skipped for now (see Later).
  - [x] C2. "Connect MetaMask" on ALTAR: link an outside wallet to the ALT account by signing a message (no password, no key leaves MetaMask). Wallet page → **Your wallets**: Connect MetaMask (or Install MetaMask), linked wallets with Remove. Uses Core's existing SIWE linking (`/me/wallets/nonce`, `/me/wallets/link`); the message is built in `lib/metamask.js`. Linked wallets are not offered as primary on purpose (ALT signs listings and purchases with the ALT wallet). Checked in Chrome with a stand-in wallet that signs like MetaMask.
  - [x] C4. Smarter training: the AI reads uploaded PDFs and notes when it answers. PDF text is extracted at upload (`unpdf`, MIT), kept encrypted beside the file (`<id>.txt.enc`) and readable in ALTER's Studio (`/content?as=text`); retrieval is BM25 over overlapping passages with light stemming (`retrieve` in `modules/ai/repo.ts`). **Fixed on the way:** building a version marked images and documents as processed, so their raw bytes could reach the AI's prompt; now only items with real text (`text_chars > 0`) are read. Tests: `knowledge.test.ts` (Core 88).
- **Group D part and C3 (2026-10-15)** ✅
  - [x] D1. Biometric unlock in ALTER and ALTERA (fingerprint or face, on this phone; switch in the Account Center). `AltAppLock` / `AltAppLockGate` in `alt_account` (`local_auth`): asks when the app opens and after 30 s away, with the phone PIN as fallback; turning it on needs one successful check. Both apps' `MainActivity` is now a `FlutterFragmentActivity` (needed by `local_auth`). Checked on the phone: the switch shows and opens Android's biometric prompt; the unlock itself needs the owner's finger.
  - [x] C3. Notifications module: push to closed apps through Firebase Cloud Messaging. Everything is built and switched off until the owner adds a Firebase project.
    - **Core:** `core.push_devices` (migration `0007`); `PUT /me/push-devices` registers a phone, `POST /push-devices/forget` (the phone's own token) stops it after sign-out; every committed inbox item goes to the person's phones through FCM HTTP v1 (`lib/push.ts`, signed with `FCM_SERVICE_ACCOUNT`); phones Firebase reports gone are forgotten. Tests: `push.test.ts` with a stand-in Google.
    - **Apps:** `AltPush` (`alt_account`) starts Firebase only when the build has `google-services.json`, asks for permission (Android 13+), registers the phone for whoever is signed in and forgets it on sign-out; tapping a push opens the inbox (ALTER) or Notifications (ALTERA). The Google Services Gradle plugin is applied only when that file exists, so builds without it are unchanged.
    - **To switch it on:** (1) Firebase console → new project → add two Android apps, `com.altecosystem.alter` and `com.alteraapp.altera_app`; put each `google-services.json` in `apps/alter/android/app/` and `apps/altera/android/app/` (git-ignored). (2) Project settings → Service accounts → Generate new private key; save the JSON outside the repo and set `FCM_SERVICE_ACCOUNT=<path to it>` in `.env`. (3) Restart `npm run dev` and rebuild the apps.
- **The ALT Command Centre (M3, with M5 and M16 review screens; owner's go 2026-10-15).** A staff website at `/command`; see ROADMAP's decision log. One step at a time, each reviewed:
  - [x] P1. Core: staff roles and the case queue (migration `0008`, `modules/cases/cases.ts`, `http/routes/cases.ts`).
    - **Roles:** `moderator` (reports, flags, appeals), `support` (requests, disputes), `auditor` (reads everything, changes nothing), beside `admin` (everything). Only admins give or take them (`PUT /admin/users/:id/roles`); `PUT /me/roles` keeps them.
    - **Staff routes** (`/staff/me`, `/staff/summary`, `/staff/cases`, `/staff/cases/:id`, `…/assign`, `…/notes`, `…/reply`, `PATCH …`, `…/resolve`) need a staff role **and a session signed in to the Command Centre** (platform `admin`), and 2FA when `STAFF_REQUIRE_2FA` is on (default: production only). Staff can't handle a case they opened, reported or that is about them (`CONFLICT_OF_INTEREST`). Every change is in the case history and the audit log.
    - **Filing:** people use `POST /me/cases` (support, report, dispute, appeal; 10 an hour), services `POST /internal/cases` (service key; reports for a person and automatic flags, with an evidence snapshot). Reports about the same post merge into one case (three or more make it high priority; the same person counts once); reports about a person or an AI merge across apps.
    - **People** see their cases at `/me/cases` with their own messages and ALT's replies (signed "ALT", never a staff name, never another reporter's words), answer with `…/messages`, and get the reply and the outcome in their inbox.
    - Tests: `cases.test.ts` (Core 94). Checked on the live demo: Hamza's help request from ALTERA reached the admin's queue.
  - [x] P2. The Command Centre website (`apps/command-centre`, Next.js 16, at `localhost:8080/command`; `npm run dev` starts it on port 4400, `COMMAND_PORT`).
    - **Design "control room"**, unlike the user apps (owner's request): flat and square, graphite and cool grey, a black side rail, IBM Plex Sans and Mono, one ultramarine accent, red and amber only for priority; light and dark; the rail becomes a top strip on phones (checked at 390px and 320px, no sideways scroll).
    - **Sign-in:** "Continue with ALT" opens the ALT Account window ("to continue to ALT Command Centre"; `platform=admin`), which hands back a one-time code; the session lives in the tab's memory only. People without a staff role see "This account isn't staff".
    - **Pages:** Overview (open, unassigned, yours, high priority, oldest open; by kind and status; next up; audit chain check), Queue (status tabs, kind, platform, assignee and search filters; `j`/`k`/`Enter`/`/` keys), Case (full history with who-can-see-it labels and evidence; reply or internal note; take, status, priority, close as resolved or dismissed, reopen), People (admins: search accounts, give or take roles, clear lockouts), Audit log (admins and auditors: filter, page back, entry details, chain status), plus a jump-to-case box.
    - **Core:** the audit log is readable by auditors too, filters by entity and pages back (`/admin/audit`); the ALT window knows the Command Centre; handoffs for `admin` return to `/command/handoff`. **Gateway:** `/command` goes to the Command Centre with its prefix kept (`COMMAND_URL`; test).
    - **Demo:** the seed files four cases (two reports of Muse merged into one, a billing question, an appeal); `docs/demo-script.md` has **Scene 10**.
    - **Checked** in headless Chrome against the live demo: popup sign-in as `admin@demo.alt`, every page, taking a case, a reply and a note, light and dark, 390px and 320px. Tests: Core 94, gateway 10; `eslint` and `next build` pass.
    - **Not yet:** the session ends on reload (a Command-Centre-only httpOnly cookie needs Core's sign-in routes, `auth.ts`, which are on the don't-touch list; ask before changing); actions such as suspending an AI come in P4.
  - [x] P3. Every platform reports in to the Command Centre's queue.
    - **ALTERA:** the existing Report buttons on posts and comments also file a case (category from the reason, a snapshot of the post or comment, the author and the AI if one wrote it); reports about one post merge. Its automatic flags (moderation blocked what an AI wrote; an AI far over its daily post limit) become `flag` cases about the AI. `core_client.fileCase`, never blocking the report itself.
    - **Core:** when moderation blocks a reply from a **live** AI (any channel), the persona engine files a `flag` about it (one open case per AI; only the blocked reply is kept as evidence, never what the person wrote; draft tests in ALTER are not flagged).
    - **ALTAR:** "Something wrong with <AI>? Report it to ALT" on AI pages and **Report** on other people's reviews (`altar-api` `POST /reviews/:aiId/:reviewerId/report` files it with a snapshot of the review); **Help & support** at `/help` (from Settings): ask for help (account, payments, a purchase dispute, an appeal against a moderation decision), see your requests and reports, read ALT's replies and answer.
    - **ALTER and ALTERA:** **Help & support** in the Account Center (`AltSupportScreen` and `AltSupport` in `alt_account`): the same cases, the thread with ALT's replies, answering, and new requests.
    - Tests: ALTERA (a report reaches Core once, with its snapshot; a blocked AI post becomes a flag), `altar-api` (review reports, never your own), Core (blocked live reply → one flag per AI), `alt_account` (support API and screen). Core 95, ALTERA 17, `altar-api` 6, `alt_account` 17.
    - **Checked live:** on the demo, Sara reported Calm Coach and asked for help on ALTAR, Hamza reported an ALTERA post; all reached the admin's queue. On the owner's phone, ALTERA → ALT Account → Help & support listed Sara's ALTAR cases and showed staff's reply signed "ALT team".
  - [x] P4. Staff act on a case: **Take action** on the case page offers what fits the case and the staff member's role, always with a reason the person is told; every action is in the case history (staff only) and the audit log (`POST /staff/cases/:id/actions`, migration `0009`).
    - **Suspend / lift an AI on-chain:** the AI registry's `suspend`/`unsuspend` with ALT's **governor key** (`GOVERNOR_PRIVATE_KEY`; on the local chain Hardhat's account #0, which deployed the contracts and holds `GOVERNOR_ROLE`; kept apart from the relayer, which only mints). The AI then can't speak, post or be sold anywhere (status `suspended`, `alt_ai_events` tells ALTERA); its owner is told.
    - **Remove the reported post, comment or review:** Core asks the platform that owns it (`POST /internal/moderation/remove` on ALTERA, `POST /internal/reviews/remove` on ALTAR, both checking the service key; `ALTERA_SERVICE_URL`, `ALTAR_SERVICE_URL`); the author is told.
    - **Warn** (moderators and support; counted on later cases), **lock for 1, 7 or 30 days or until lifted** (signed out of every app at once, emailed the reason; only admins can lock staff), **unlock**.
    - **ALTERA's "Moderation & Compliance"** still shows an owner what was flagged, but owners can no longer clear flags themselves (the button is gone; the route answers `REVIEWED_BY_STAFF`).
    - Tests: Core `case-actions.test.ts` (on-chain suspend and lift, the AI silenced, warn, lock and unlock, removal requests to stand-in services, role and staff limits); ALTERA and `altar-api` (their internal removal routes refuse calls without the key). Core 97, ALTERA 18, `altar-api` 6.
    - **Checked on the demo** without changing it: the governor account holds the role on the replayed chain (read-only call), and the case page offers the right actions up to the confirm step.
    - **Follow-up (owner, 2026-10-15: the don't-touch list became "handle with care", AGENTS.md rule 9):** a staff lock now says so at sign-in (`ACCOUNT_SUSPENDED`: "ALT suspended this account until … We emailed you the reason.") instead of the failed-password message. `auth.ts` and `accounts/users.ts` changed for it; `core.users.lock_reason` (migration `0010`) tells the two locks apart. Tested in `case-actions.test.ts` and the auth tests.
  - [x] P5. Policies, appeals and disputes (in two parts).
    - [x] **P5a. Policies (M3 FE-5).** Terms of use, Privacy policy and AI content policy, versioned (`core.policies`, version 1 of each in migration `0011`, written for the project and marked "not legal advice"), with who agreed to which version (`core.policy_acceptances`, with the platform).
      - Anyone reads them: `GET /policies`, `/policies/:slug?version=`; ALTAR web shows every version at **`/legal/<slug>`** (footer links), which the phone apps open too.
      - People agree to the current version: `GET /me/policies` (`pending`), `POST /me/policies/accept`. Signing up in the ALT window says what you agree to and records it; ALTAR shows a bar, and ALTER and ALTERA a card (`AltPolicyGate` in `alt_account`) until people agree or sign out.
      - Admins publish a new version in the Command Centre (**05 Policies**: the text, how many agreed, every version, write with preview); everyone is notified and asked again. Audited (`policy.accepted`, `policy.published`).
      - Tests: Core `policies.test.ts`, `alt_account` `policy_gate_test.dart` (Core 98, `alt_account` 18).
    - [x] **P5b. Appeals and disputes (M3 FE-4).**
      - **Appeals name the decision:** `GET /me/decisions` lists what staff decided about a person, their AI or their content (suspended, removed, warned, locked); an appeal (`POST /me/cases`, `appealOf`: the case number) is linked to that case (`core.cases.related_case_id`, migration `0011`), once per decision. **Whoever took the decision can't judge the appeal** (they count as involved). The Command Centre shows "Appeal of #N" with the decisions and who made them, and "Appealed in #N" on the original; overturning uses Take action (lift, unlock) on the appeal itself.
      - **Disputes name the payment:** a dispute picks one of the person's ALTAR payments; ALTAR confirms it (`POST /internal/transactions/lookup`, service key) and its details become the case's evidence; the case is about the other side of the payment, so staff can act on them. On-chain payments are final: ALT cannot refund them automatically; staff mediate and can act on the seller or the AI.
      - Help & support on ALTAR and in the apps offers "Which decision?" and "Which payment?" pickers.
      - Tests: Core `case-actions.test.ts` (appeal once, by the person affected, judged by someone else, upheld; dispute only on your own payment, with its evidence), `altar-api` (the lookup needs the key), `alt_account` (pickers' requests). Core 100, `alt_account` 19.
- **Small fixes before the evaluation (owner, 2026-10-16)** ✅
  - [x] **Phone sign-in links can't swap accounts:** a handoff link an app asked for (the ALT window, "Continue with ALTER") carries a one-time `state` it recognises; any other link (`Open in ALTERA`, or one someone crafted) first shows "Sign in to ALTERA as …?" (`showAltHandoffConfirmSheet`), using Core's new read-only `POST /auth/handoff/peek`, unless that account is already signed in. `alt_account` `handoff.dart`, `client.dart`; the ALT window returns the state. Tests: `handoff_test.dart`, auth test. **Checked on the owner's phone:** a link for Hamza that ALTERA didn't ask for showed "Sign in to ALTERA? … Hamza Ali @hamza"; Continue signed in, and the policies card followed.
  - [x] **The Command Centre stays signed in after a reload:** its refresh token is now Core's httpOnly cookie of its own (`alt_rt_cmd`, beside ALTAR's `alt_rt`, so the two never replace each other); signing out clears only it. `auth.ts` (cookie per platform). Test: "web sessions keep their own cookies". Checked in a browser on the demo: signed in, reloaded (still signed in), signed out, reloaded (signed out).
  - [x] **ALTERA answers a malformed id with 400**, not a server error (`middleware/ids.js` on its routers; `/profiles/:id` keeps accepting usernames). Test.
  - Decided: **Sapphire** (navy and gold) stays ALTER's default theme.
  - [x] **One spelling of the name (owner, 2026-10-17):** the full name is **"The ALT Ecosystem"**; otherwise "ALT" or "the ALT …" (never "THE ALT" or "ALT Ecosystem" alone). Fixed in the apps, websites, services, emails, the 2FA issuer, scripts and docs. Not changed: committed migrations (the version-1 policies say "THE ALT ECOSYSTEM"; publish version 2 in the Command Centre to fix them), the `AITRegistry.sol` comment (part of the bytecode; changes with the next contract change), `docs/history/`, and what the saved demo already holds (Wamiq's AI bio, the welcome message). Tests pass.
- **Logos (owner's logo pack, 2026-10-17)** ✅ The pack lives in `docs/brand/logo-pack` (what goes where: `docs/brand/README.md`).
  - **Phones:** `AltLogo` in `alt_account` draws the four logos natively from the pack's geometry and replays its animation keyframes (no Lottie or SVG assets; light and dark; still when the phone asks for reduced motion). ALTER: loading splash and first-run splash animated, sign-in and onboarding still. ALTERA: splash animated on ink, sign-in and onboarding header. "Continue with ALT", the sign-in card and the lock screen show the ALT hexagon. Launcher icons (adaptive, Android 8+), launch screens and web favicons come from the pack (`python docs/brand/make-icons.py`). ALTERA's phone label is now "ALTERA". Test: `alt_logo_test.dart`.
  - **Web:** ALTAR's header, footer, favicon, "Continue with ALT" and whole-page loaders (animated ALTAR logo; "Signing you in" animated ALT); the Command Centre's rail, sign-in screen, waiting screens and favicon; the ALT Account window's header and favicon. Inline SVG with the pack's CSS animation (`globals.css`, `.brand-anim`), so the logos follow every theme.
  - **The classic three bars are kept** (`docs/brand/classic`), behind hidden switches: ALTER Profile → Advanced → ALT mark; ALTAR Settings → Advanced → Appearance lab → ALT mark.
- **The engine and the car (owner's plan, 2026-10-16; see ROADMAP's decision log).** Complete everything except the real trainer, which plugs in later. One step at a time, each reviewed:
  - [ ] E1. Engine slot and training gate (Core): versions record their engine (`base` or `adapter`, training mode `cloud`/`local`/`simulated`, adapter hash, readiness); the manifest and token certify it; verification needs a completed training. `TRAINING_MODE=simulated` (demo, development) runs a labelled ~10-second training with checkpoints; otherwise AIs wait for a trainer. The trainer socket (claim a job, fetch the consented data export, report checkpoints, return the adapter and scores, data deleted) and the inference socket for adapter engines, both tested with stand-ins. Seeded AIs labelled demo.
  - [ ] E2. Readiness and the approval loop (M9 FE-2/FE-4): an evaluation set (the owner's questions with their own answers), a readiness score per training, the owner approves or trains again, then ALT's system check (readiness and safety) before verification.
  - [ ] E3. ALTER: Train (data checklist, cloud or local, live checkpoints), Test and compare, Approve; the lifecycle shown everywhere.
  - [ ] E4. Bring a trained AI (companies and local training): upload an adapter, or connect a trained AI's endpoint; the same system check, then verification and listing.
  - [ ] E5. M7 Health Score: one score per AI from behaviour (speed, moderation hits, reports, ratings, readiness, drift between versions), shown in ALTER, ALTERA and ALTAR (replaces "Health 100%"), with inbox alerts.
  - [ ] E6. M18 Creator Control Panel: earnings, royalties, engagement, health and versions in one place, with CSV/PDF export (replaces ALTERA's mocked panel).
  - [ ] E7. M5 completion: the audit log's hash recorded on-chain regularly, and an AI's behaviour over time in the Command Centre.
  - Later: the real trainer (Python, QLoRA, RTX 3070), Polygon Amoy and deployment, removing the demo AIs.
- **Beta server (owner, 2026-10-20), in progress:** a public test copy for the team on one Ubuntu server (`deploy/beta/`, see its README): the four services and both websites in production mode behind Caddy (HTTPS), the server's PostgreSQL, a private test chain (31337) saved and replayed like the demo, Gmail for email codes, and the demo story built with its own password (`ALT_DEMO_PASSWORD`). The ALTER and ALTERA APKs are built against it.
  - [x] `STARTER_TEST_POL` (Core, new env var, default 0): every new account gets that much test POL on ALT's own test chain (31337 only), sent by a `starter_funds` job, audited (`wallet.starter_funds`) and announced in the inbox. **Handle-with-care change:** `modules/accounts/users.ts` `createUser` queues the job in the account's transaction; it grants nothing on a public network and touches no sign-in or session code. Tests: `wallet.test.ts` (Core 103).
  - [x] `deploy/beta/start.mjs` (launcher), `setup.sh` (server), `deploy.sh` (from a PC); rehearsed locally end to end (seed, then production mode with the chain replayed).
  - [x] **Live (2026-10-20):** https://13-207-216-40.sslip.io on a friend's AWS account for one week (EC2 c7i-flex.large, Mumbai, user `ubuntu`). Seeded with the demo story (password from `.env.beta`); checked over HTTPS: health, ALTAR, the Command Centre, the ALT Account window, sign-in, the wallet's starter POL, an email code sent through Gmail; `/core/dev/mail` answers 404. When the friend terminates the instance, the beta and its data are gone (the scripts redeploy anywhere).
  - [x] APKs: `deploy/beta/build-apks.ps1` builds `ALTER-beta.apk` and `ALTERA-beta.apk` against the beta URL (through a temporary drive letter, since the space in the repo path breaks ALTERA's release build); ALTERA is signed with a beta key in `apps/altera/android` (git-ignored).
  - Seeding runs in development mode (it reads the development mailbox), so `deploy.sh --seed` stops Caddy meanwhile. The first seed, before that fix, was reachable for about 90 seconds; only demo codes already used were in the mailbox.
- **ML models (owner, 2026-10-20)** ✅ (personal adapter, #1, is the next phase; feed ranking later). Full record for the final report: `docs/report-log/ml-models.md` (models, data, evaluation numbers, decisions); raw results in `docs/report-log/results/`.
  - **ML service** `services/ml` (Python, FastAPI, ONNX Runtime on the CPU, scikit-learn; no PyTorch): `/toxicity`, `/embed`, `/anomaly` on 127.0.0.1:4500 behind `INTERNAL_SERVICE_KEY` (refused in production without it). `npm run ml:setup` once (virtualenv, packages, pinned models); `npm run dev` then starts it and sets `ML_URL` (new env var; blank = rules and BM25 alone, as before). The beta's `deploy.sh` sets it up on the server (`/var/lib/alt/ml-venv`, `/var/lib/alt/models`) and `start.mjs` runs it.
  - **Hate speech and toxicity (M16):** `unitary/toxic-bert` with ALT's rules in `checkSafety()` (Core): AI replies, chat messages, ALTERA posts and comments (`/internal/moderate`, which now also returns `level`, `warn`, `source`), writing help, persona clearance. ALTERA DMs: severe blocked, milder asks "Send it anyway?" (`dm:warn` / `confirmed`), self-harm never blocked, AI messages always checked; DM text no longer logged. ALTERA app: "Before you send" dialog. Evaluated on Davidson et al. 2017: F1 0.861 blocking, 0.897 warning, AUC 0.94.
  - **Semantic search (M10, M11):** `bge-small-en-v1.5` embeddings (migration `0012`, vectors only). The persona engine's retrieval is hybrid (meaning + BM25, `retrieveSemantic`); ALTAR's search box also finds AIs by meaning (`GET /core/public/search/ais`). SciFact nDCG@10: BM25 0.677 → hybrid 0.737.
  - **Style match (M9, M7):** "Sounds like you · N%" under each reply in ALTER's test chat, and `GET /ais/:id/style`: logistic regression on 13 writing-style features and embedding similarity, trained on the Blog Authorship Corpus (`services/ml/train_style.py` → `style-model.json`), profile from the creator's own chat messages (with persona-training consent) and "communication style" items. A baseline until the personal adapter.
  - **Abnormal behaviour (M16 FE-3):** daily scan of Core's audit log and chat (12 counts per account), Isolation Forest + per-feature extremeness retrained each scan; unusual accounts become flag cases (`unusual_activity`); Command Centre **06 Unusual activity** (admins can "Scan now"; migration `0013`). Evaluated on **simulated** activity only: recall 0.915 at 0.5% false positives.
  - Tests: Core `moderation`, `semantic`, `style`, `behaviour`; ALTERA "hate speech" (DM block, warn, confirm).
  - **On the beta (2026-10-20):** deployed and checked: toxicity about 21 ms per message and embeddings about 6 ms on the server, 1.5 GB of 3.8 GB memory in use, search by meaning over HTTPS, the first behaviour scan ran ("not enough history": the beta's data starts today).
- **Defence preparation (owner, 2026-10-20)** ✅
  - `docs/defense/`: the team's guide for the evaluation, from the code: `README.md` (pitch, who presents what, day checklist, 25 core questions), `01-running-tests-live.md` (all 217 tests: commands, what each proves, 20 live test cases), `02-database.md` (showing the database, every table, queries), `03-wamiq-alt-core.md` (M1, M4, M3, M17 + M2/M5/M6 flows), `04-soban-alter-altar.md` (M8, M10, M11, M12), `05-tayyab-altera.md` (M13–M16), `06-ml-models.md`, `07-future-plans.md`, `08-unique-technologies.md`.
  - **`npm run db`** (`scripts/db.mjs`): a read-only database viewer for showing it live (tables and row counts, `describe`, `rows` with secrets hidden, `views`, `migrations`, `sql`); every query runs in a READ ONLY transaction. Picks the database the running services use.
  - Measured on the way: contract line coverage is now AITRegistry 100%, ALTMarketplace 95.9% (four guard lines in the subscription functions are untested).
- **Later (owner, 2026-10-15), not now:**
  - **Deployment** (Vercel for ALTAR web, Railway/Render for the services; Core's spend approvals would need a shared store with several instances; fix the leaked Groq key in `_archive/`). The single-server beta above replaces this for now.
  - **Google sign-in buttons**: Core supports it; needs `GOOGLE_CLIENT_IDS` (Core), `GOOGLE_SERVER_CLIENT_ID` (apps) and the `google_sign_in` plugin.
  - **C1 Polygon Amoy**: needs an RPC URL (e.g. Alchemy) and a faucet-funded key in `.env`; `CHAIN_MODE=amoy` is already supported.
- **ALTAR is complete** (all 4 steps). Run `npm run demo` and walk Scene 9 of `docs/demo-script.md`.
- **Waiting on the owner:**
  - **Push notifications:** a Firebase project (the steps are under C3 above).
  - **Biometric unlock:** try it with a real fingerprint (Account Center → Security).
  - Amoy, deployment and Google sign-in are under **Later** above.
- **Next, after the 60% evaluation** (`ROADMAP.md` §9, in this order): M9 Training Manager (embeddings, style guide, evaluation set and readiness score; text and PDF reading with BM25 is done), M7 Health Score, M18 Creator Control Panel (replaces the mocked one), M3 Admin & Governance, M12 completion (auctions and licence terms), M5 completion (audit explorer, audit hash anchored on-chain).

## Road to 100% (owner, 2026-10-28: "complete the 100% of the project")

**Updated 2026-12-02.** One reviewed step at a time. ✅ done · 🟡 partly done · ⛔ waiting for the owner (see `docs/owner-guide.md` for exactly how). Every step below lists what was built, where, how it is tested and what is left.

### Overview

| Step | What | Status | What is left, and who |
|---|---|---|---|
| S1 | Hardening: bugs, foreign keys, report unit tests, 100% contract coverage, CI | ✅ 2026-10-28 | – |
| – | ALTERA keyboard fix | ✅ 2026-10-28 | Owner: check on the Xiaomi phone (guide §B1) |
| S2 | Engine slot and training gate (only trained AIs are verified) | ✅ 2026-10-28 | – |
| S3 | The real trainer (QLoRA) and adapter inference | 🟡 code done 2026-11-03; learns dialogue from documents 2026-12-02; **real LoRA trainings on the laptop CPU 2026-12-03** (The Bard, Shaheen; measured); not yet run on a GPU | Owner: set up the RTX 3070 (guide §A1, plan `docs/final/gpu-training-plan.md`); then I fill Table 4.10 of the report |
| S4 | Readiness, approval loop, ALTER Readiness screen | ✅ 2026-10-28 | Owner: confirm the defaults (guide §D1); each member writes questions (guide §C1) |
| S5 | Bring a trained AI: adapter upload | ✅ 2026-10-28 | Company endpoints on hold (owner, 2026-10-29) |
| S6 | M7 Health Score | ✅ 2026-10-28 | Owner: confirm weights (guide §D1) |
| S7 | M18 Creator Control Panel, CSV/PDF | ✅ 2026-10-28 | – |
| S8 | M5: forensics view ✅; audit hash anchored on-chain | 🟡 | ⛔ contract change: owner's OK to replace the saved demo (guide §D3) |
| S9 | M2 notification settings and digests ✅, M6 version diff ✅; push; Pinata ✅ (2026-12-04) | 🟡 | Push ✅ 2026-12-04 (evening): on the owner's Redmi Note 11 (Android 13, USB) ALTER got its token, registered for Wamiq, and a message from Hamza arrived as a notification with the app in the background. (The earlier `SERVICE_NOT_AVAILABLE` cleared after the owner's §A3 steps.) |
| S10 | Remaining features of presented modules | 🟡 see the list in S10 below | ⛔ auctions/licences (guide §D2), Google sign-in (guide §A4); Roman Urdu ✅ 2026-12-04, Urdu script: no open dataset |
| S11 | Polygon Amoy, production hosting | 🟡 Amoy ✅ 2026-12-04: contracts deployed from the owner's MetaMask, a real mint verified (token #1, block 54565855); `CHAIN_MODE=amoy npm run dev` runs on it. The demo stays on the local chain. Hosting ✅ 2026-12-05: https://13-206-160-15.sslip.io (AWS EC2, Mumbai, for a month of showings) | Owner: stop/start the server between showings (guide §A7) |
| S12 | The 100% report | ✅ 2026-12-04: no yellow marks left; 160 pages; Turnitin not needed (owner) | Owner: writing review (guide §E) |
| – | AI-to-AI messages (owner's request) | ✅ 2026-10-29 | Optional later: show them in ALTERA too |
| – | Conditional posts (beta) | ✅ 2026-10-29 | Optional later: an automatic outcome source |
| – | Demo AIs labelled "demo" | ✅ 2026-10-29 | The saved demo stays unlabelled until a fresh demo |
| – | Dependencies (Next.js critical fix) | ✅ 2026-10-29 | Hardhat tooling advisories need a Hardhat major upgrade (later) |
| – | **ALT Chat**: WhatsApp-like messages by username in ALTER (Messages tab), @-tagging your AI, their AI or the person; your AI messages someone for you; per-AI **Auto / Permission** mode | ✅ 2026-12-02 | Owner: try it on two phones (guide §B3). Temporary home in ALTER, as asked |
| – | Team profiles (Soban, Tayyab) and AIs with project context; writer AIs (The Bard, Miss Austen, 221B, Wilde Wit) on public-domain works | ✅ 2026-12-02, in the saved demo (backups below) | Owner: check the showcase (guide §B3); then it is official. Real QLoRA for the writers after S3 |
| – | `npm run dev`/`demo` could not start the web apps after the Next.js update; Next.js 16.4.6 | ✅ 2026-12-02 | – |

**Tests (2026-12-06):** backend 266 (Core 182, contracts 42, ALTERA 25, gateway 10, ALTAR 7) · Flutter 49 (alt_account 37, ALTER 9, ALTERA 3) · trainer 15 and ML service 8 (Python, no GPU) = **338**, all passing (2026-12-06; the report, finished on 4 Dec, counts 299). CI on GitHub runs all of them on every push (first green run 2026-10-28).

### S1 Hardening ✅ (2026-10-28)
- ALTERA block/unblock bug fixed: `actingProfileId` in `services/altera-api/src/routes/profiles.js`; `blocker_id` must be the caller or one of their own AIs (else 403 `NOT_YOUR_PROFILE`); the profile page's block status uses the same check.
- ALTERA's missing foreign keys: `altera/0006_missing_foreign_keys.sql` (comments/likes `user_id` → `core.users`; messages ↔ conversations, deferrable), added `NOT VALID` then validated where old rows are clean. A DM and its conversation are saved in one transaction (`deliverDm`).
- The report's Unit Tests 01–03 as named tests: `services/core/test/report-unit-tests.test.ts` (`npx vitest run -t "Unit Test 03"`); Unit Test 04: `packages/contracts/test/ReportUnitTest04.test.ts` (`--grep "Unit Test 04"`).
- Both contracts at 100% line coverage.
- GitHub Actions `.github/workflows/ci.yml`: typecheck, every backend test, contract coverage, `flutter analyze` (errors only) and `flutter test` for alt_account, ALTER, ALTERA, and the trainer's Python tests.

### ALTERA keyboard fix ✅ (2026-10-28)
The frosted bottom bar hides while the keyboard is open (`apps/altera/lib/screens/home/home_shell.dart`) and every bottom sheet opens above the home screen (`useRootNavigator: true`). Test: `apps/altera/test/home_shell_keyboard_test.dart`. **To check on the owner's Xiaomi (Android 13).**

### S2 Engine slot and training gate ✅ (2026-10-28)
- `core/0014_engine_slot.sql`: versions record `engine` (base/adapter), `training_mode` (cloud/local/simulated), training job, adapter hash and URI, readiness, all immutable. Training jobs freeze the consented data when they start and record checkpoints, the claiming trainer and its lease, the adapter, scores and data deletion.
- `services/core/src/modules/ai/training.ts`: `POST/GET /ais/:id/trainings`. **Only a trained version passes clearance** (check `trained`) and can be published (`VERSION_NOT_TRAINED`); the manifest certifies the engine.
- `TRAINING_MODE=simulated` (default outside production): ALT's labelled simulated training (job `simulate_training`, `TRAINING_SIMULATED_SECONDS`, 10 s). `TRAINING_MODE=trainer`: trainings wait for a real trainer at the **trainer socket** (`http/routes/trainer.ts`, service key): claim (30-minute lease), consented data export, checkpoints, adapter upload, complete with `dataDeleted: true`, fail; withdrawn consent stops it.
- **Inference socket:** a version trained for real answers through `ADAPTER_INFERENCE_URL` (`POST /v1/adapter-chat`, with the service key), otherwise the base engine.
- Tests: `services/core/test/training.test.ts` (stand-in trainer and adapter server). Every deploy in the tests, ALTERA's tests and `scripts/seed-demo.mjs` trains first. ALTER: the clearance check "trained" starts a training and shows its progress.

### S3 The real trainer 🟡 (code 2026-11-03; waiting for the GPU)
- `services/trainer/` (Python; README with the full set-up): `trainer.py` (takes trainings from Core, `--check`, `--once`), `qlora.py` (QLoRA: base model in 4-bit NF4, LoRA rank 16 on attention and MLP layers, 3 epochs, lr 2e-4, cosine, paged AdamW 8-bit, only assistant turns learned), `dataset.py` (examples from the owner's writing samples, documents in passages and memories), `adapter_file.py` (one file per adapter: weights with the PEFT config in the safetensors header), `alt_client.py` (the socket, standard library), `inference.py` (FastAPI, base model loaded once, adapters fetched from Core, checked by SHA-256, switched per request).
- Default base model **Qwen/Qwen2.5-3B-Instruct** (Apache-2.0, no sign-up, fits 8 GB in 4-bit); `TRAINER_BASE_MODEL` changes it.
- Core changes: the data export adds the owner's **writing samples** (their chat messages and "communication style" items); `POST /internal/trainer/jobs/:id/adapter` stores the trainer's adapter under its fingerprint (`alt://adapters/<sha256>.safetensors`); the version records the open **base model** it was trained on; inference calls carry the service key.
- Tests: `services/trainer/tests/test_trainer.py` (dataset, adapter file round trip, the whole claim → train → upload → complete loop against a stand-in Core, failures reported) and the Core trainer-socket test (upload, samples, base model).
- **Left:** run it on the RTX 3070 (owner: guide §A1); then measure a real training (time, loss, readiness before/after) for the report.

### S4 Readiness and approval ✅ (2026-10-28)
- `core/0015_readiness.sql`, `modules/ai/evaluation.ts`. The owner's **evaluation set** (questions with their own answers; answers encrypted; owner-only: `GET/POST/DELETE /ais/:id/evaluation-set`).
- Every finished training is **evaluated** (job `evaluate_version`; also `POST /ais/:id/versions/:vid/evaluate`): each answer moderated and scored on meaning (bge-small embeddings, or shared words without the ML service) and style (style-match model once there are 5 writing samples), 0.7 / 0.3. **Readiness** = the mean, 0–100.
- **Approval loop:** `POST /ais/:id/versions/:vid/verdict` (approve, or train again); a new version needs a new approval.
- **ALT's system check** (clearance `ready`): `CLEARANCE_MIN_EVAL_ITEMS` and `CLEARANCE_MIN_READINESS` (production 3 and 50; development 0 and 0), all answers safe.
- ALTER: **Readiness** screen (Home → Readiness, or Identity). Tests `services/core/test/readiness.test.ts`.

### S5 Bring a trained AI ✅ (2026-10-28)
`POST /ais/:id/trainings/local` (multipart, up to 512 MB, streamed and hashed): only real LoRA adapters (safetensors header or GGUF magic), stored under `STORAGE_DIR/adapters/`, become a version "trained locally" with the same checks. The inference server fetches it from `GET /internal/trainer/adapters/:file`. ALTER: Identity → Bring an adapter you trained. **On hold (owner, 2026-10-29):** company AI endpoints (messages would leave ALT; needs a consent rule and an allow-list).

### S6 M7 Health Score ✅ (2026-10-28)
`modules/ai/health.ts`, `core/0016_health.sql`, `altar/0004_ai_ratings_view.sql`. 0–100 from safe replies (30 days), reports (90 days, dismissed excluded), readiness, ALTAR rating, median reply time; missing parts left out; drift subtracted. Hourly (`startHealthScores`) and on `GET /ais/:id/health`; ALTERA re-syncs at once; ALTAR ranks by it; inbox alert below 60. ALTER: Identity → Health. Tests `health.test.ts`. Weights: safety 0.35, reports 0.25, readiness 0.2, rating 0.1, speed 0.1 (**owner to confirm**).

### S7 M18 Creator Control Panel ✅ (2026-10-28)
`modules/market/creator-panel.ts`, `GET /me/creator-panel`, `GET /me/creator-panel/export?format=csv|pdf`. Earnings and royalties from ALTAR's `altar.creator_earnings` view (`altar/0005`), engagement and influence from ALTERA's `altera.ai_engagement` view (`altera/0007`, `0008`), health and versions from Core. ALTER: Settings → Creator panel. Tests `creator-panel.test.ts`.

### S8 M5 completion 🟡
- ✅ Forensics (2026-10-28/29): `modules/ai/forensics.ts`, `GET /admin/ais?q=`, `GET /admin/ais/:id/timeline`; Command Centre page **07 AIs**. Test `forensics.test.ts`.
- ⛔ The audit log's latest hash recorded on-chain on a schedule: a contract change, which replaces the saved demo (`npm run demo -- --fresh`). Needs the owner's OK (guide §D3).

### S9 M2 and M6 completion 🟡
- ✅ Notification settings (`core/0017`, `modules/notifications/settings.ts`, `GET/PUT /notifications/settings`): mute a category in the inbox or on the phone (never security/system), e-mail digest daily or weekly (`startDigests`); both apps through `AltInboxScreen` (tune icon). Tests `notification-settings.test.ts`.
- ✅ M8 consent record (`GET /ais/:id/consents/record?format=json|pdf`) and M6 version diff (`GET /ais/:id/versions/:vid/diff`): `modules/ai/records.ts`, `lib/pdf.ts`; ALTER: Consent → Download, Version history → What changed. Tests `records.test.ts`.
- ✅ Push notifications (2026-12-04): the owner's Firebase project `alt-ecosystem`, both `google-services.json` files and `FCM_SERVICE_ACCOUNT` in `.env`; the apps were rebuilt with Firebase, and a push was received on the owner's phone (evening).
- ✅ Pinata (2026-12-04): `IPFS_MODE=pinata`. Pinata gives a small file the same CIDv1 (raw, sha2-256) as local mode, so `scripts/ipfs-to-pinata.mjs` re-pinned the saved demo's 145 documents unchanged (checked CID by CID) and every token's metadata link still works.

### S10 Remaining features of presented modules 🟡
| Item | Status |
|---|---|
| M14 AI-to-AI comments with loop limits (`services/altera-api/src/services/ai_conversation.js`) | ✅ 2026-10-28 |
| M14 AI-to-AI messages between people's AIs (`core/0019`, `modules/ai/ai-messages.ts`, ALTER Home → AI messages) | ✅ 2026-10-29 |
| M15 influence metric (`altera/0008`) | ✅ 2026-10-28 |
| M15 conditional posts, beta (`altera/0010`, `routes/conditional.js`, ALTERA composer split icon) | ✅ 2026-10-29 |
| M13 engagement-level filter, real AI category | ✅ 2026-10-28 |
| M8 downloadable consent record | ✅ 2026-10-28 |
| M3 staff review before minting (`DEPLOY_REVIEW=true`, `core/0020`, Command Centre case page) | ✅ 2026-10-29 |
| M10 streamed replies | ⏸ owner's decision 2026-10-29: not streamed, because moderation checks the whole reply first |
| M12 auctions and licence terms | ⛔ owner's decision on the rules (guide §D2), then a contract change (guide §D3) |
| M1 Google sign-in buttons | ⛔ client ids (guide §A4) |
| M16 Roman Urdu moderation (`services/ml/roman_urdu.py`; RUHSOLD, EMNLP 2020, MIT; results `docs/report-log/results/roman-urdu-eval.json`, tests `services/ml/tests`) | ✅ 2026-12-04 |
| M16 Urdu in Urdu script | ⛔ no openly licensed labelled dataset found |

### S11 Public network and production ✅ (2026-12-05)
Polygon Amoy ✅ and Pinata ✅ (2026-12-04). **Hosting ✅ 2026-12-05:** https://13-206-160-15.sslip.io on AWS EC2 (c7i-flex.large, Mumbai, Elastic IP 13.206.160.15, a friend's new account with new-account credits, for a month of showings; stopped between them). The private test chain (31337, journaled), Firebase push, Pinata, Gemini then Groq; HTTPS by Caddy. Clean backup on the server: `/var/lib/alt/backups/showcase-clean-2026-12-05` (database dump, chain journal, uploads). Not done: monitoring (nobody watches it between showings) and off-server backups. The October beta server (friend's AWS, 2026-10-20) expired on 2026-10-29.

### S12 The 100% report ✅ (2026-12-02, finished 2026-12-04)
`docs/fyp/reports/SDS 100%/`: **Final Report 100% - submission draft** (.docx and .pdf, 160 pages, the template's chapters 1 to 7; Chapter 8, the Turnitin report, is not needed (owner, 2026-12-04): Chapter 4 and 5 cover all 18 modules, seven algorithms, six ML models with their measured results, 299 tests in unit, functional, business-rule and integration tables) and **Viva Preparation - Final Evaluation** (.docx/.pdf/.md: every result, what it tells and how it was obtained; demo script; questions and answers per module and per person).
Built by `build/build_final.py` from the 60% pipeline (same template package and formatting rules). The data dictionary is generated from the current migrations; the UML diagrams are the design's, re-rendered with PlantUML 1.2026.10 on 2026-12-04 (`build/diagrams/render.py`; ERDs from the current migrations with a fifth one for evaluation, health and chats; the services diagram shows the trainer as built and the ML service). Nothing is left to fill. 2026-12-04 (owner): GPU training is optional, so the GPU table and its placeholders became a statement that it was not run (future work, Section 6.2) and the measured processor runs stand; the AI check (14/14, median 1.8 s) is in 4.2.7; Section 4.6 describes the Amoy deployment (addresses, token #1) and the local demo; the ALTER screenshots (training, readiness, health, creator panel, AI messages) were taken on the Redmi in a copy of the demo with data added for them, then the demo was restored. The report folder is git-ignored (`docs/fyp/`), so it lives only on this laptop and its backups.

### ALT Chat ✅ (2026-12-02, owner's request)
- Backend: `core/0021_alt_chat.sql` (`alt_chats`, `alt_chat_messages`, `alt_chat_reads`, `personal_ais.chat_mode`), `modules/chat/chats.ts`, `routes/chats.ts` (`/chats`, `/chats/people`, `/chats/:id`, `/chats/:id/messages`, `/chats/messages/:id/send`, `PUT /ais/:id/chat-mode`). Persona channels `chat_tag` and `chat_relay`; the owner's AI chat gets recent chat messages it took part in as information (`chatContext`).
- Rules: verified AIs only; every message moderated; an AI answers only the message that tagged it, and a relayed question to another AI is answered once (one hop, no loops); 50 AI chat messages per AI per day; permission mode (default) keeps everything an AI writes as a draft only its owner sees; auto sends directly; AI messages audited (who, never the words); notifications: the first unread message, every tag, every draft to review.
- ALTER: Messages tab (`features/alt_chat`), chat room with the @ picker, drafts with Send / Edit / Discard, the mode pill in the header and a switch in the AI profile. Tested on the emulator against the live model: Wamiq's AI asked Soban, Soban tagged his AI, which answered from his approved memories; Tayyab's AI (permission) drafted and he was notified.
- Tests: `chats.test.ts` (4).

### Showcase ✅ (2026-12-02, owner's request)
- `scripts/seed-showcase.mjs` (through the API, like the demo story): Soban and Tayyab (`soban@`, `tayyab@demo.alt`) with verified AIs that know their modules and status; Wamiq's AI retrained to v3 with his part (the team's status memories updated 2026-12-05 for the server: Amoy done, GPU training future work, Roman Urdu moderation done); seeded ALT Chat; four writer AIs on public-domain works owned by `library@demo.alt` (The Bard `@the.bard`, Miss Austen `@miss.austen`, 221B `@baker.street`, Wilde Wit `@wilde.wit`); all labelled demo. Material: `services/trainer/showcase/prepare_showcase.py` (Project Gutenberg, mirror fallbacks) → `.data/showcase/`.
- **Backups of the saved demo:** before the showcase `.data/backups/demo-before-showcase-2026-12-02`; the clean showcase `.data/backups/demo-showcase-2026-12-02` (the saved demo was restored to it after testing, so no test messages remain). Restore = stop `npm run demo`, copy `postgres`, `uploads`, `demo-chain.json(l)` back into `.data/`.
- **2026-12-03: Shaheen** (`@shaheen.iqbal`), an AI trained on Allama Iqbal's public-domain works: *The Secrets of the Self* (Nicholson's 1920 translation, Gutenberg #57317), *The Reconstruction of Religious Thought in Islam* (Oxford 1934, Internet Archive `dli.ministry.19661`), his Urdu poems on Urdu Wikisource marked PD-Pakistan; 671,319 characters (`prepare_showcase.py iqbal`). `seed-showcase.mjs` now adds only the writer AIs a demo is missing. Checked: answers Roman Urdu in Urdu and quotes his real couplet. Backups: before `.data/backups/demo-before-shaheen-2026-12-03`, with it (= the saved demo) `.data/backups/demo-showcase-shaheen-2026-12-03`.
- **2026-12-03: trainer without a GPU.** `TRAINER_DEVICE=cpu` (plain LoRA in full precision, same examples and adapter file; Core gets the score `cpu_lora = 1`); `showcase/train_showcase.py` trains a writer outside Core and measures held-out loss/perplexity and sample answers before and after (`.data/showcase/runs/`). The Bard was trained this way (Qwen2.5-0.5B, 120 steps, 74 min, held-out perplexity 87.3 -> 45.0; report §4.2.1); Shaheen's run, stopped by low memory on 3 Dec, was repeated on 4 Dec and completed (101 min, held-out perplexity 32.1 -> 18.3). Environment: `services/trainer/.venv` with PyTorch CPU.

### The owner's tasks
Everything only the owner can do, with exact steps, is in **`docs/owner-guide.md`**: A accounts and keys (GPU, Firebase, Google, Pinata, Amoy, a server, the old Groq key), B checks on the phone, C data (evaluation questions, Urdu), D decisions (defaults, auctions, the saved demo), E the report.

### New settings since 2026-10-28 (all in `.env.example`)
`TRAINING_MODE` (simulated | trainer), `TRAINING_SIMULATED_SECONDS`, `ADAPTER_INFERENCE_URL`, `CLEARANCE_MIN_EVAL_ITEMS`, `CLEARANCE_MIN_READINESS`, `DEPLOY_REVIEW`; the trainer's own (environment, `services/trainer/.env` or the root `.env`): `CORE_URL`, `TRAINER_NAME`, `TRAINER_BASE_MODEL`, `TRAINER_EPOCHS`, `TRAINER_MAX_LENGTH`, `TRAINER_MAX_EXAMPLES`, `TRAINER_MAX_DIALOGUE_PER_DOC`, `TRAINER_DEVICE` (cuda | cpu), `TRAINER_MAX_STEPS`, `POLL_SECONDS`, `ADAPTER_CACHE`.

## Known bugs (found 2026-10-21; both fixed 2026-10-28 in S1 above, kept here for the record)
- **ALTERA block/unblock trusts a client-sent id (security).** `POST` and `DELETE /profiles/:id/block` in `services/altera-api/src/routes/profiles.js` (around lines 439 and 464) use `req.query.blocker_id || req.userId` without checking that `blocker_id` is the caller or one of the caller's own AI profiles (the follow route in `routes/follows.js` does check this). Any signed-in person could block or unblock in another profile's name and, because blocking also deletes follows both ways, remove the follows between any two profiles. Fix: accept `blocker_id` only if it equals `req.userId` or is an `ai_profiles.id` with `user_id = req.userId` (403 otherwise), plus an ALTERA test.
- **Missing foreign keys from ALTERA's original schema** (found while showing the ERD in pgAdmin): `altera.comments.user_id` and `altera.likes.user_id` (should reference `core.users`), `altera.messages.conversation_id` (stored as text; should reference `altera.conversations`), `altera.conversations.last_message_id` (should reference `altera.messages`). The API fills them correctly, but the database doesn't enforce them. Fix: a new ALTERA migration that first checks for orphaned rows, then adds the keys. (Columns that may point to a person *or* an AI, such as `follows`, `blocks` and the `*_profile_id` columns, can't have a single foreign key by design.)

## Dependencies (checked 2026-12-02)
- 2026-12-02: Next.js 16.4.3 → **16.4.6** (five advisories) and `npm audit fix` (engine.io). Left: `ws` inside viem and `uuid` (breaking upgrades), `glob`/`minimatch` in development tooling.
- Next.js 16.4.0 → **16.4.3** in both websites (critical advisory), DiceBear 9.4.3 (SVG injection), and every semver-compatible fix from `npm audit fix` (body-parser, fast-uri, fastify, ip-address, nodemailer, qs, undici…). Left on purpose: `uuid` 10 in ALTERA (the advisory covers v3/v5/v6 with a buffer; ALTERA uses only v4) and zod 3 inside Hardhat's own test tooling (development only; the fix is a Hardhat major change). Core runs zod 4.6.7.

## Known mocks / not real yet

- **Gemini free tier (4 Dec 2026 measurement):** `gemini-3.5-flash` with a persona-sized prompt: median 3.9 s, 95th percentile 13.9 s, and HTTP 429 (quota) after about 15 requests in a minute; with thinking off (`reasoning_effort: none`) median 2.7 s, p95 3.8 s. ALT moves to Groq at once when a 429 asks to wait more than 5 s, so replies continue, but PER-1 (2.5 s for 95%) is met only by Groq (865 ms average, p95 1.8 s). Gemini paid tier or Groq-first would restore it; the owner decides. **Later the same day:** the free tier for `gemini-3.5-flash` turned out to be **20 requests per day** (per project and model; the error names `gemini-3.6-flash`), used up by seeding the fresh demo. Core now skips Gemini until its quota returns, and Groq answered all 14 checks of the fresh demo (median 1.8 s).
- **Simulated training (`TRAINING_MODE=simulated`, development and the demo):** `modules/ai/training.ts` `runSimulatedTraining` walks labelled checkpoints and trains no weights; its "adapter" is a fingerprint of the data it would have used. The version's manifest says `"training": "simulated"` with the note "Simulated training: no model weights were trained.", the API returns `simulated: true`, and ALTER says "Simulated training". The real trainer (`services/trainer`, S3) replaces it with `TRAINING_MODE=trainer`; it is written and tested without a GPU but has not run a real training yet.
- **Beta server (expired):** it ran 2026-10-20 to about 10-27 on a friend's AWS and no longer answers. Its blockchain was ALT's private test chain (31337), not Polygon Amoy; the 100 POL each account started with was test POL (no value).
- **ALTAR:**
  - Renters and subscribers talk to the AI in all three apps; on ALTERA it drafts posts, comments and replies (DM replies stay the person's own).
  - Subscriptions are not replayed when the local dev chain restarts (like rentals).
  - An AI held by a wallet outside ALT has no owner in ALT until it comes back, unless that wallet is linked (Your wallets on ALTAR).
  - Rentals are not replayed when the local dev chain restarts.
  - Spend approvals are remembered as used in Core's memory (fine for one Core instance; several instances would need a shared store). When the browser blocks pop-ups, ALTAR falls back to asking for the password on its own page (sent straight to Core, never stored).
- **Marketplace refunds aren't automatic:** payments are final on-chain; a dispute is mediated by staff (Command Centre), who can act on the seller or the AI.
- **Moderation** is ALT's rules plus the toxicity model when the ML service runs (rules alone without it). English goes to toxic-bert; text that looks like Roman Urdu also goes to ALT's Roman Urdu model (2026-12-04), and the stricter verdict applies. Urdu in Urdu script is not covered yet. The creator control panel is real since 2026-10-28 (S7).
- **Behaviour detector:** evaluated on simulated activity only (no labelled real abuse exists); on a new installation it waits for 50 active account-days of history. ALTERA's own activity (posts, DMs) is not in its counts yet.
- **Showcase writer AIs use simulated training** in the demo until the RTX 3070 run (S3); their versions say so. (The Bard's real CPU adapter, 3 Dec, is evidence of the pipeline, kept in `.data/showcase/runs/`, not served in the demo.) They are presented as AIs trained on a writer's public-domain works, never as the writer.
- **ALT Chat refreshes by polling** (every 4 s in a chat, 6 s in the list) rather than a socket; messages are stored in Core like other chats (not end-to-end encrypted). It lives in ALTER for now, as the owner asked.
- **Style match is a baseline** (style features and embeddings), not the personal adapter; it measures style and topic together.
- **Persona engine:** Gemini first, then Groq (owner, 4 Dec 2026; Gemini's free tier is 20 replies a day, after which Groq answers), then DeepSeek if configured, using keys from the root `.env`. DeepSeek's account has no balance, so it answers 402 and is skipped. With no keys at all, development falls back to a labelled `[mock]` reply. The owner also needs the `third_party_processing` consent switched on.
- **The ALT sign-in card:** "Continue with ALTER/ALTERA" can't show the other app's account name before you tap it (apps can't read each other's data); it says which app, and that app shows the account when it asks you to confirm. Remembered accounts are per app (name, handle, email, picture in encrypted storage). The apps target Android only (owner, 2026-10-15); iOS is out of scope.
- **Push notifications** use the owner's Firebase project (configured 2026-12-04; received on the owner's phone the same day). Without `FCM_SERVICE_ACCOUNT` the ALT inbox is live only while an app is open. One Core instance sends the pushes (each instance listens, so several would send duplicates).
- **A base version ("Build a new version") is not training:** persona, consented data and approved memories, frozen and hashed; it can be tested but not verified (see S2). Text files and PDFs are read, with hybrid retrieval over passages (embeddings + BM25 with the ML service, BM25 alone without it). Images, voice notes and scanned PDFs (no text layer) are stored but not read yet. PDFs uploaded before 2026-10-15 need uploading again to be read.
- **The demo keeps its chain; `npm run dev` doesn't.** `npm run demo` saves every block of its local chain (`.data/demo-chain.json` + `.jsonl`, `scripts/chain/journal.mjs`) and replays them on the next start, on the original dates, so tokens, balances, listings, rentals and subscriptions survive with the database (checked: all 47 blocks replayed with identical state roots). Changing the smart contracts needs `npm run demo -- --fresh`. **The local chain resets on every `npm run dev`.** Core re-mints the tokens recorded in the database onto it, so verified AIs stay verified. Token transfers and rentals on the old chain are not replayed. Use `npm run dev -- --reset-db` for a clean slate, or `CHAIN_MODE=amoy` for a persistent chain.
- **Download pages' example chat and posts** (`/get/alter`, `/get/altera`): illustrations with made-up people and counts, labelled "made up" on the page; the version, size, date and SHA-256 beside them are the real published build's.
- **Google sign-in** works in Core but the apps hide the button until `GOOGLE_CLIENT_IDS` (Core) and `GOOGLE_SERVER_CLIENT_ID` (app) are configured and the `google_sign_in` plugin is added.

## Environment notes
- **ALTAR API** runs on port 4200 (`ALTAR_PORT`); `npm run dev` passes it the chain settings and sets the gateway's `ALTAR_URL`. Its tests use their own database (`.data/test-postgres-altar`, port 54398) and the test chain on 8546 after Core's tests.
- **ALTAR web** runs on port 4300 (`ALTAR_WEB_PORT`) behind the gateway. Soban's original repo stays in `_archive/altar-marketplace/` (git-ignored; it holds his live Supabase settings, never copy them).
- **Development needs no keys.** Optional settings go in `.env`: `GOOGLE_CLIENT_IDS`, `SMTP_URL` with `MAIL_MODE=smtp`, and `ADMIN_EMAILS`.
- **Flutter SDK is at `C:\flutter`.** It was moved out of `ALTER/flutter` because Flutter's native-asset build fails when the SDK path contains a space ("C:\THE ALT"). Add `C:\flutter\bin` to PATH.
- **Android Studio is installed** (SDK 36, Android 16 emulator, licences accepted). Both apps build and run on the emulator. Checked 2026-10-12: sign-in, the ALTER → ALTERA handoff, the verified AI and the shared inbox.
  - **The emulator's GPU sometimes draws garbage or drops text.** The app content is correct (checked with `adb shell uiautomator dump`). Fix: Device Manager → edit the device → Graphics: Software (or Hardware GLES 2.0), then Cold Boot Now.
  - **Gradle 9.1 is required.** Android Studio bundles Java 25, which Gradle 8.x cannot run on (the build fails with just "25.0.3").
  - Emulator: start `npm run dev`, then `flutter run --dart-define-from-file=env/dev.json` in `apps/alter` or `apps/altera`. The emulator reaches the PC at `10.0.2.2`.
  - Physical phone: `--dart-define=ALT_API_URL=http://<PC LAN IP>:8080` (`npm run dev` prints it), or over the USB cable: build with `ALT_API_URL=http://127.0.0.1:8080` and run `adb reverse tcp:8080 tcp:8080` (again after every reconnect). No Wi-Fi or firewall rule needed.
  - **Xiaomi/Redmi (MIUI):** turn on Developer options → "Install via USB" (or installs fail with `INSTALL_FAILED_USER_RESTRICTED`); taps from `adb shell input` also need "USB debugging (Security settings)".
  - Web browser: `flutter run -d chrome --dart-define=ALT_API_URL=http://localhost:8080`.
  - With Git Bash, run `export MSYS_NO_PATHCONV=1` before `adb push` or `adb shell`; otherwise device paths like `/data/local/tmp` become Windows paths.
- **Docker is not installed and isn't needed.**
