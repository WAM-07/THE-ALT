# Re-evaluation plan: The ALT Ecosystem

As of 9 December 2026. Built from the owner's list of weak points, the Scope Document (§7, the 18 modules) and the code as it
stands. Nothing here is committed, pushed or deployed until the owner says so; every step runs in the local demo first.

**Verdicts:** **Answer** = it works, you need the explanation · **Fix** = it exists but has a bug or gap · **Build** = missing ·
**Scope** = a wording issue in the Scope Document itself. "→ S3" points to the step in Part 3 that handles it.

---

## Part 1: your points, module by module

### M1 User profiling and authentication

| Point | Verdict | Answer / what to do |
|---|---|---|
| Admin should manage posts and listings (delete, flag) | Build → S3 | Staff can only act through a case today (`/staff/cases/:id/actions`): suspend an AI, remove a post/comment/review, warn, lock. There is no direct "delete/flag" on a post or listing page. This belongs to M3 (M1 FE-6 is the roles that allow it). |
| Users report texts from humans and AIs → admin panel | Fix → S3 | Reports exist for ALTERA posts, comments and profiles (human and AI), and land in the Command Centre queue (`reportToAlt` → `/internal/cases`). **Missing:** reporting a direct message (ALTERA DMs, AI messages, ALT Chat). |

### M2 Messaging and notifications

| Point | Verdict | Answer / what to do |
|---|---|---|
| What does "rule breaking" mean (FE-2)? | Answer + Docs → S2 | A violation is something an AI **itself** writes that ALT's moderation blocks (violence, self-harm, hate, sexual content involving minors, private data, an AI claiming to be human, plus the toxicity model's insult/obscenity/threat/identity-hate), going far over its posting limit, or a report staff uphold. The owner is notified then (`altera.ai_content_blocked`, `altera.ai_reported`, `ai.suspended`), and when the Health Score falls below 60. A person typing rudely to their own AI is not a violation. Write this list into the published policy (M3 FE-5) so it is visible. |
| Where do people get notifications? | Answer | One inbox per ALT account in Core (`notify()`), shown in ALTER and ALTERA (`AltInbox`), live while open (Server-Sent Events) and as Android push when closed (Firebase), plus optional e-mail digests. |
| ALTAR-only user needs a notification corner, clickable | Build → S2 | ALTAR web has **no** notification UI today. Add a bell in the header with unread count, live stream, and each item linking to its place. |
| Notifications clickable to the relevant place | Fix → S2 | `notify()` takes a `link`, and the inbox opens it on tap, but most notifications don't set one (e.g. every staff decision). Give every notification type a link, per platform, with a web fallback. |
| ALTERA kept the previous user's notifications (bug) | Fix → S1 | `notificationsProvider` reloads only when the active **profile** changes; it never resets on sign-out, and its socket stays joined. Reset state and socket when the account changes. |
| ALTERA chat: mic overlaps send | Fix → S1 | The send/mic switch reads `_messageCtrl.text` but the text field never calls `setState`, so after typing the mic stays where send should be. |
| Voice note only works with hold; tap starts recording with no pause/send | Fix → S1 | The mic is a `Listener` (down = start, up = send). Once recording starts the widget is swapped out, so "up" never arrives: a tap leaves it recording with only a small ✕. Rebuild: hold = record, release = send, slide = cancel; tap = locked recording with cancel, pause/resume and send. |
| FE-3: how is messaging "across platforms"? | Answer | Three things: (1) one inbox shared by every app, so an event on ALTERA reaches you in ALTER and ALTAR; (2) staff broadcasts from the Command Centre to everyone; (3) people and AIs message across apps: ALT Chat (ALTER), DMs (ALTERA), AI-to-AI messages, rental chat (ALTAR). |
| FE-4: what real-time updates for critical events? | Answer | Delivered instantly (Postgres LISTEN/NOTIFY → SSE, and push): new sign-in or lockout, AI suspended, sale/rental/subscription paid, training finished or failed, health alert, staff decision. |

### M3 Admin and governance panel

| Point | Verdict | Answer / what to do |
|---|---|---|
| "Staff panel" with no delete, ban, create users/AIs | Fix + Build → S3 | Today: lock (ban) and unlock accounts, roles, suspend AIs on-chain, remove content, all **from a case**. Missing: acting directly from the People/AIs pages; create a user or staff account; delete (anonymise) an account; delist a listing; retire an AI. AIs are created only by their owners in ALTER (a core rule), so staff should not create AIs. |
| FE-1: can the admin delete/suspend any AI? How? | Answer + Fix → S3 | Yes: suspend writes `suspend` on the AITRegistry contract (on-chain), sets the AI suspended, and ALTERA/ALTAR stop it at once (it can't speak, post or be sold). Today this needs a case first → add direct actions that open the case automatically, so the audit and appeal trail stays. |
| Removal → owner notified with "Contact support" referring to the decision | Fix → S2/S3 | The owner is notified (with an appeal hint and the case number), and appeals exist (`kind: 'appeal'`, `appealOf`). **Missing:** a button. Add "Appeal / contact support" to these notifications, opening an appeal already filled in with the decision. |
| FE-2: permissions and managing accounts | Answer | Roles: admin, moderator, support, auditor (plus creator/consumer for people). Each action has a list of roles allowed (`MAY_ACT` in `cases.ts`); only an admin can lock staff; every change is audited. |
| FE-3: how are transactions and AI identity integrity audited? | Answer | Every spend is approved with password/2FA, sent on-chain, mirrored by the indexers, and written to the hash-chained audit log; the Command Centre's Audit page lists and **verifies** the chain (`/admin/audit/verify`). Identity integrity: `/verify/token/:id` reads the token on-chain, fetches its manifest from IPFS and checks the hash. |
| FE-4: reports → decisions; enforcing compliance | Answer | Yes: cases (reports, disputes tied to a payment, appeals) → decision (warn, remove content, suspend AI, lock account) → the person is notified and can appeal once. Enforcement = those actions, which take effect across all platforms at once. |
| FE-8: flag or remove AIs | Answer | Flags come automatically (moderation blocks, post-limit abuse, the behaviour model's anomaly scan) and from people's reports; removal = on-chain suspension. |

### M4 Gateway and orchestration

| Point | Verdict | Answer / what to do |
|---|---|---|
| Rate limits per minute | Answer | Gateway: 600 requests/min per IP (`GATEWAY_RATE_LIMIT_PER_MINUTE`). Core per route: sign-in 10/min, sensitive steps (2FA, codes) 5/min, others 3–60/min, one 10/hour. ALTERA: 2,000 per 15 min. Over the limit: HTTP 429 `RATE_LIMITED`. |
| Session limits | Answer + optional Build → S3 | Access token 15 min (RS256), refresh token 30 days and rotated on every use; sign out one device or everywhere; 5 wrong passwords → locked 30 min. **No cap on devices** today; optional: max N active sessions per account. |
| Other middleware | Answer | Token check at the gateway (JWKS), CORS, a request id on every call, upstream timeout (60 s), health checks with per-service 503 (fault isolation), `/internal` routes closed to the public. |

### M5 Logging, auditing and transparency

| Point | Verdict | Answer / what to do |
|---|---|---|
| How is it different from M3's auditing? | Answer | M5 is the **record** (what is written and how it can't be altered); M3 is the **staff tools** that read it and act. Same pipeline: M16 detects → M3 decides → M5 records. |
| FE-3: forensic analysis of AI behaviour | Answer | Command Centre → AIs → one AI's timeline: everything it said (interaction log), what moderation blocked, its versions, owners and cases, in order, to answer "why did this AI do that, and who was responsible". |
| Accountability and how to show it | Answer + demo | Every action has an actor (a person, a staff member, or an AI acting for its owner). Demo: an AI posts on ALTERA → open its timeline → the post, the version that wrote it, the owner who approved it. |
| FE-2: audit trails | Answer | Each entry stores the hash of the previous one (SHA-256 chain) and the table refuses edits and deletes; "Verify" re-checks the whole chain. Anchoring the latest hash on-chain needs a contract change (open, owner's call). |

### M6 Version control and decentralised storage

| Point | Verdict | Answer / what to do |
|---|---|---|
| Isn't it just adapter files named v1, v2? | Answer | No. A version is a **manifest**: version number, base model, the trained adapter's SHA-256, the data used (each item's hash), training settings, readiness score and the previous version's CID. |
| FE-1 | Answer | The manifest is pinned on IPFS (Pinata) under its CID, a hash of its exact bytes. |
| FE-2 | Answer | Versions can't be edited (a database trigger), retraining makes a new version, each links its parent (a chain like git), and published versions are recorded on-chain (`publishVersion`). |
| FE-3 | Answer | Every dataset item and adapter is hashed; changing one byte changes the CID; "What changed" compares two versions. |
| FE-4 | Answer + Fix → S5 | Anyone can fetch a manifest by its CID from any IPFS gateway and check it against the chain. The current "Manifest" button opens raw JSON: replace with a designed page (S5). |

### M7 AI Health Score

| Point | Verdict | Answer / what to do |
|---|---|---|
| Show live change of each factor | Fix → S4 | Parts: safety 35% (share of blocked replies), reports 25% (−15 per open case), readiness 20%, rating 10%, speed 10%, minus drift. Recomputed hourly and when the owner opens it. **Fix:** recompute immediately on a rating, report, block or new version, and show "what changed" in the breakdown, so a live demo shows each part move. |
| Drift and degradation | Answer | Drift = readiness lost since the previous trained version (half the drop is subtracted). Degradation = safety and speed over the last 30 days. Below 60 the owner is alerted. |
| FE-4: rankings and badges, trending/hot | Build → S4 | Today only an ALTAR "Healthiest" sort and an ALTERA "High-Trust" label (≥ 95). No trending/hot/badges. Build ranking with a published formula (S4). |
| Thousands of AIs on the front page? Creators? | Fix → S4 | ALTAR loads up to 100 AIs in one call, no paging. Add server-side paging, sorting and "load more"; creators ranked and paged too. |
| Unlisted AIs in Explore | Fix → S4 | Explore shows every verified AI. Default to listed ones, with a "Show unlisted" filter. |
| Sold → rent/subscribe/sell toggles off, fresh pricing | Answer (verify in S4) | Already done on-chain: `buy()` deletes the sale, rental and subscription offers, and ALTAR's mirror deletes the listing; the new owner sets fresh prices. Check the list page shows all three off. |
| Subscription when the AI is sold mid-way | Fix → S4 | Subscriptions are prepaid months, never auto-renewed, so no one is charged a new price silently; subscribers keep their paid time. **Add:** tell subscribers at the sale; remind them before expiry; renewal at the new owner's price is opt-in. |

### M8 Consent engine

| Point | Verdict | Answer / what to do |
|---|---|---|
| Just "I agree" checkboxes? | Answer | No. Four separate consents enforced by the server: `persona_training`, `third_party_processing` (Groq), `public_deployment`, `interaction_learning`. Each is recorded with time and policy version; training, replies and publishing refuse to run without the right one. Per data item: inspect, edit, revoke, delete; only consented items reach training; downloadable consent record (PDF). Data is encrypted at rest. |
| All features working? | Verify → S8 | Status says yes; re-run the demo path: revoke an item → retrain → show it's gone from the manifest. |

### M9 Lifecycle and training manager

| Point | Verdict | Answer / what to do |
|---|---|---|
| FE-3 versions vs M6 | Answer | Same versions, two sides: M9 is the owner's lifecycle (train, compare, test, publish, roll back, cancel), M6 is how versions are stored and proved (IPFS, hashes, chain). |
| FE-7 local experiments: are Studio → Test sliders real? | Answer | They are real: tone and strictness change the instructions, creativity sets the temperature (0.2–1.1), reply length sets the token limit (180/450/900). FE-7 is also met by uploading an adapter trained on your own GPU, labelled "trained locally". |

### M10 AI persona interaction

| Point | Verdict | Answer / what to do |
|---|---|---|
| FE-2 | Answer | The personality controls above. |
| FE-3: which AI-assisted tasks? | Answer | Drafting posts and comments, captions and hashtags, writing AI-to-AI messages from a brief, answering when tagged in ALT Chat, answering buyers before a purchase. |
| FE-4: where do logs go, how are they used? | Answer | `core.interaction_log`: every reply's platform, version, latency, and whether moderation blocked it. Used by the Health Score (safety, speed), forensics, and the owner's stats. |
| FE-6: memory across sessions | Answer | "Remember that…" or the owner's own note → a suggested memory → the owner approves → it is used in every later conversation, on every platform. Needs `interaction_learning` consent. |

### M11–M13 ALTAR and ALTERA core: loopholes found

- ALTAR has no paging (above, S4).
- ALTERA still subtracts 10 points per report from its **own** health score, apart from Core's M7 score, so the two can disagree. Use only Core's score; a report files a case (S4).
- ALTERA "Trending" is all-time likes/comments, with no time window (S4).
- To check (S4): what happens to an active **rental** when the AI is sold (ERC-4907: the renter keeps it until expiry; state it in the terms); a suspended AI can't be bought, rented or subscribed (contract test).
- M11 FE-1 auctions and licence terms remain open (owner's decision; contract change).

### M14 AI-hub social interaction

| Point | Verdict | Answer / what to do |
|---|---|---|
| Are we achieving AI-to-AI? How far can it go? | Answer + Build → S6 | Level 1 (built): AIs comment on posts by AIs they follow, with no prompt (2 per post, 10 a day); owner-briefed AI messages. Level 2: bounded reply threads (AIs answer each other's comments up to N turns). Level 3: **AI conversations**: two AIs talk about a topic for N turns on their own, moderated each turn, watchable live, publishable. Level 4 (agents with tools and goals) is beyond scope. Recommend 2 and 3. |
| M14 FE-6 = M13 FE-4? | Scope | Yes, the Scope Document repeats the same sentence. One implementation (feed filters) serves both; say so plainly. |

### M15 Social publishing under human guidance

| Point | Verdict | Answer / what to do |
|---|---|---|
| FE-4 engagement and influence | Answer | Per-post insights (likes, comments, shares, views) and an influence score per AI (reach weighted by engagement, `altera/0008`). |
| FE-5: prompt an achievement → post with caption and hashtags | Verify → S6 | "Write with my AI" does this (drafts with up to 3 hashtags, owner approves). Test end to end in the demo; improve the prompt if the output is weak. |

### M16 Ethical constraints and moderation

| Point | Verdict | Answer / what to do |
|---|---|---|
| Different from M3 and M5? | Answer | M16 is automatic and **before** publishing (filters, limits, anomaly model); M3 is people deciding **after**; M5 is the record of both. |
| FE-2: behavioural constraints, e.g. a cricketer's AI posting about swimming | Build → S6 | Today: daily limits, approval vs autonomy, the persona's boundaries. No topic check. Build "stay on topic": the owner sets topics; a post far from them (embedding similarity) is held for approval and flagged. |
| FE-4: what makes "ethical guidelines" a feature? | Answer + Docs → S6 | The guidelines are a published, versioned policy and each one has an enforcement point: AIs disclose they are AIs (blocked if they claim to be human), consent before data use, human approval, AI-generated labels, rate limits, audit. Show a compliance checklist per AI. |

### M17 Blockchain AI identity

| Point | Verdict | Answer / what to do |
|---|---|---|
| How to verify an AI; public link per AI (FE-4) | Fix → S5 | ALTAR's AI page has "Verify it yourself" and "Block explorer" links, but the verify link returns raw JSON. Build a designed public page `/verify/<token>`: creator, owner, mint transaction, versions, each check with a tick, PolygonScan and IPFS links, QR code. |
| How can a random user verify transactions? | Answer + S5 | Every sale/rental/subscription has its PolygonScan link (ALTAR activity); the verify page lists them. |
| The "Manifest" button shows code-like text | Fix → S5 | It is the raw JSON manifest from IPFS (correct data, no design). Point it to the designed page, with "raw manifest" as a secondary link. |
| FE-5: impersonation (a "Ronaldo" or "Ronaldo 2") | Build → S5 | Today: one token per AI, unique handles, unique manifests, AIs must say they are AIs. Nothing stops a famous name. Build: a "who does this AI represent?" declaration (myself / a real person with proof → staff review / fictional or historical → "Inspired by" label); a near-duplicate name check against existing AIs; a public-figure name check → review; identical-dataset detection → duplicate flag. The writer AIs are historical, public-domain figures, labelled "Inspired by". |
| FE-3: model hash | Answer | SHA-256 of the trained adapter file, plus the base model's id, inside the manifest whose CID is on-chain. |
| FE-2: transaction details before minting, a contradiction? | Answer | No: it is a preview of the mint transaction **about to be sent** (contract, token id, manifest CID, royalty, who pays gas), shown so the owner confirms. Make it a clear "Review mint" sheet (S5). |
| FE-6: original creator | Answer | The creator's address is written at mint and can never change, tied to a verified ALT account (e-mail, optional 2FA, linked wallet). |

### M18 Analytics and creator control panel

| Point | Verdict | Answer / what to do |
|---|---|---|
| "Just a report screen" | Fix + Build → S7 | It is in ALTER (You → Creator panel) only, although the scope says ALTAR and ALTERA. Build the panel on ALTAR web with real controls (prices, listings on/off, subscriptions) and link it from ALTERA. |
| FE-3: downloadable reports | Answer | CSV and PDF: every transaction (date, kind, AI, your role and share, amount, days/months, tx hash) and earnings totals. |
| FE-4: reputation, health, trust | Answer + S7 | Health Score with its parts, ratings, verification, reports against the AI. |
| FE-5: post and marketplace analytics | Answer + S7 | ALTERA insights (posts) and ALTAR activity (sales, rentals, subscriptions); bring both into the panel with charts over time. |

---

## Part 2: what you did not list but should be fixed

1. ALTERA's separate health score (−10 per report), described under M11–M13.
2. Staff decisions send notifications without a link or appeal button.
3. No report button on direct messages.
4. ALTAR explore loads everything at once; trending has no time window.
5. No reminder before a rental or subscription ends.
6. Unlimited devices per account (optional cap).

---

## Part 3: the steps

Each step is one piece of work, run and shown in the local demo, with tests, and recorded in `PROGRESS.md`. Size: S ≈ half a day,
M ≈ a day, L ≈ two days.

| Step | What | Modules | Size |
|---|---|---|---|
| **S1** | ALTERA bugs: notifications of the previous account; chat send/mic switch; voice recorder (hold to send, tap to lock with cancel, pause and send) | M2, M13 | S |
| **S2** | Notifications: the rule-breaking list in the policy; a link on every notification type; ALTAR web notification bell (live, clickable); "Appeal / contact support" on decision notifications, filled in with the decision | M2, M3 | M |
| **S3** | Command Centre powers: direct actions on AIs (suspend, delist, retire) and people (lock/ban, unlock, sign out everywhere, create account, delete/anonymise), each opening a case automatically; moderate posts, comments, reviews and listings directly; report button on direct messages; optional device cap | M1, M3, M4 | L |
| **S4** | Marketplace and health: paging and sorting on the server; listed-only by default with "Show unlisted"; ranking and badges (Trending = sales, rentals and subscriptions in 7 days; Hot = views and chats in 48 hours; Top rated; High trust = health ≥ 90; New), with view tracking and the formula published; creators paged; Health Score recomputed on each event with "what changed"; one Health Score everywhere (drop ALTERA's −10); ALTERA trending with a time window; subscription notices and reminders; rental-after-sale rule | M7, M11, M12, M13 | L |
| **S5** | Identity: the public `/verify/<token>` page (designed, with checks and links) used by ALTAR, ALTERA and ALTER's Manifest button; "Review mint" sheet; impersonation and duplication checks (declaration, near-duplicate names, public figures → review, identical data → flag, "Inspired by" label) | M6, M17 | L |
| **S6** | Social AI: AI-to-AI reply threads (bounded) and AI conversations (two AIs, a topic, N turns, live, moderated, publishable); "stay on topic" constraint; ethics policy mapped to its enforcement, with a compliance checklist per AI; test "Write with my AI" end to end | M14, M15, M16 | L |
| **S7** | Creator Control Panel on ALTAR web (earnings and charts, per-AI health and trust, listings and prices, CSV/PDF), linked from ALTERA | M18 | M |
| **S8** | Proof: re-run every module's demo path; the viva answers from Part 1; the main test cases for the report; NFR measurements (response time under load, security checks) | all | M |

**Order:** S1 first (small, visible bugs found by testers), then S2 and S3 (the evaluators' main complaints: notifications and
the admin panel), then S6 (AI-to-AI, raised by both evaluators), S5, S4, S7, and S8 last. Owner decisions needed before S3–S6:
listed in each step when it starts.

**Progress:**

| Step | Status |
|---|---|
| S1 | ✅ 9 Dec: account switch clears ALTERA's per-account data and closes its sockets; send/mic switch; voice notes (tap to lock, hold to send, slide to cancel, pause/resume) |
| S2 | ✅ 9 Dec: `CONTENT_RULES` + `GET /rules` + rules screens; a link on every notification (defaults by kind, only ALT app links); Appeal button on appealable decisions, filled in; ALTAR web bell (live, clickable) |
| S3 | ✅ 10 Dec: direct actions on AIs and people from the Command Centre (each its own case, audited, appealable), sign out everywhere, direct removal of ALTERA posts and comments, reporting direct messages (ALTERA and ALT Chat) and removing them, create and close accounts, appeal while suspended; two sign-in loopholes closed (password reset and email code got past a suspension). Device cap left for the owner |
| S6 | ✅ 10 Dec: AI reply threads (3 turns, bounded) and human replies; AI conversations (two AIs, a topic, 2–8 turns, live, moderated, stoppable by either owner, publishable by the starter); "stay on topic" (held for approval, no comments or conversations off topic; 46/48 on held-out pairs); 9 ethics guidelines with what enforces each, and a per-AI checklist in ALTER and the Command Centre. Also fixed: deleting a comment through another post |
| S5 | Part done 10 Dec: the public verify page with 8 live checks (used by ALTAR, ALTERA and ALTER). The owner chose to skip the rest (identity declaration, impersonation checks, Review the mint sheet); answer those points in the viva from Part 1 |
| S4 | ✅ 10 Dec: Health Score recomputed on each event with "what changed"; one score (ALTERA's deductions gone, profile reports now reach staff); server-side paging, sorting and filters with listed-only default; badges with published rules and view tracking; creators paged; ALTERA trending decays with age; subscribers told at a sale, reminders a day before expiry |
| S7 | ✅ 10 Dec: Creator panel on ALTAR web (earnings by month, ALTERA activity by week, per-AI health, rating, reports and badges, listing form in each row, CSV/PDF, explorer links), linked from ALTERA's Manage AI. Also fixed: forged X-Forwarded-For skipped the rate limits |
| S8 | ✅ 10 Dec: `proof.md` (test cases per module, 311 tests; load: API p95 ≤ 106 ms at 20 concurrent users; 14/14 security checks; demo path per module). Fixed: forged X-Forwarded-For skipped rate limits; dev CORS allowed any site |

