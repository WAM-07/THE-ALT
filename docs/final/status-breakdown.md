# The ALT Ecosystem: what is done and what is left (updated 3 December 2026)

Two views of the same project:

- **Part A** follows *our own plan*: the "Road to 100%" steps (S1–S12) agreed after the 60% evaluation, plus the
  requests added since.
- **Part B** follows *the original plan*: the 18 modules of the Scope Document, feature by feature (FE).

Legend: ✅ done and tested · 🟡 partly done (what is missing is named) · ⛔ blocked on the owner (an account, a key,
a decision or data) · ⬜ not started. "Owner guide §X" points to `docs/owner-guide.md`, which has the exact steps.

Totals today: **282 automated tests pass**: Core 155, ALTERA API 25, contracts 42 (100% line coverage), gateway 10,
ALTAR API 6, Flutter 34 (alt_account 26, ALTER 5, ALTERA 3) and trainer 10. CI on GitHub runs all of them.

---

## Part A: our plan (Road to 100%)

| Step | What | Status | What is left, and who |
|---|---|---|---|
| S1 | Hardening: authorisation bug, foreign keys, named unit tests, 100% contract coverage, CI | ✅ 28 Oct | – |
| S2 | Engine slot and training gate: only trained versions can be verified | ✅ 28 Oct | – |
| S3 | The real trainer (QLoRA) and adapter inference | 🟡 code and tests done (3 Nov); dialogue learning (2 Dec); **real LoRA training of The Bard on the laptop CPU (3 Dec: held-out perplexity 87.3 -> 45.0, report §4.2.1)**; Shaheen's CPU run stopped by low memory | ⛔ The full QLoRA run on the RTX 3070 (owner guide §A1; times in `restrictions-and-training-times.md`) |
| S4 | Readiness score, approve or train again, ALTER Readiness screen | ✅ 28 Oct | Owner: confirm defaults (§D1); every member writes 20–30 evaluation questions (§C1) |
| S5 | Bring your own trained AI (adapter upload) | ✅ 28 Oct | Company AI endpoints on hold (owner, 29 Oct) |
| S6 | M7 Health Score (hourly, alert below 60) | ✅ 28 Oct | Owner: confirm weights (§D1) |
| S7 | M18 Creator Control Panel with CSV and PDF | ✅ 28 Oct | – |
| S8 | M5 forensics ✅; audit-log hash anchored on-chain | 🟡 | ⛔ Contract change: needs the owner's OK to replace the saved demo (§D3) |
| S9 | M2 settings and digests ✅, M6 version diff ✅; push notifications; real IPFS (Pinata) | 🟡 | ⛔ Firebase (§A3), Pinata JWT (§A5) |
| S10 | Remaining features of presented modules | 🟡 | See the S10 table below |
| S11 | Polygon Amoy and a public server | ⛔ | Owner: test wallets and RPC (§A6), a server (§A7); plan in `deployment-plan.md` |
| S12 | The 100% report | 🟡 written 2 Dec: submission draft (150 pages) + viva preparation guide, in `docs/fyp/reports/SDS 100%/` | Yellow "TO FILL" marks: training results after S3, 8 screenshots of new screens, final deployment; owner: writing review, Turnitin, meetings (§E) |

### S10: remaining features of the presented modules

| Feature | Status |
|---|---|
| M14 AI-to-AI comments with loop limits | ✅ 28 Oct |
| M14 AI-to-AI messages between people's AIs (owner approves each) | ✅ 29 Oct |
| M15 influence metric | ✅ 28 Oct |
| M15 conditional posts ("if we win post this, if we lose post that"), beta | ✅ 29 Oct |
| M13 engagement filter, real AI category | ✅ 28 Oct |
| M8 downloadable consent record (PDF) | ✅ 28 Oct |
| M3 staff review before minting (`DEPLOY_REVIEW=true`) | ✅ 29 Oct |
| M10 streamed replies | ⏸ decided not to stream (moderation checks the whole reply first) |
| M12 auctions and licence terms | ⛔ owner's rules (§D2), then a contract change (§D3) |
| M1 Google sign-in buttons | ⛔ Google client ids (§A4) |
| M16 Urdu / Roman Urdu moderation | ⛔ a labelled dataset (§C2) |

### Added since (owner's requests)

| Request | Status | Where |
|---|---|---|
| ALTERA keyboard covering the text being typed | ✅ 28 Oct | `home_shell.dart`, test `home_shell_keyboard_test.dart` |
| Demo AIs labelled "Demo" in every app | ✅ 29 Oct | `core/0018`, admin route, apps |
| **ALT Chat**: WhatsApp-like messages by username in ALTER, with @-tagging of your AI, the other person's AI or the person; your AI can message someone for you ("ask @soban for his update") | ✅ 2 Dec | `core/0021_alt_chat.sql`, `modules/chat/chats.ts`, ALTER **Messages** tab; 4 tests |
| Per-AI **Auto / Permission** mode for chats | ✅ 2 Dec | AI profile switch, chat header pill, `PUT /ais/:id/chat-mode` |
| Team profiles (Wamiq, Soban, Tayyab) with their AIs and project context | ✅ 2 Dec, on a backed-up copy of the demo | `scripts/seed-showcase.mjs` |
| Showcase writer AIs on public-domain works (The Bard, Miss Austen, 221B, Wilde Wit) | ✅ 2 Dec (simulated training for now; real QLoRA after S3) | `services/trainer/showcase/`, `showcase-ais.md` |
| Fix: `npm run dev`/`demo` could not start the web apps after the Next.js update | ✅ 2 Dec | `scripts/dev.mjs`, `deploy/beta/start.mjs` |
| Next.js security advisories (16.4.3 → 16.4.6) | ✅ 2 Dec | both web apps |
| **Shaheen**, a writer AI on Allama Iqbal's public-domain works (Urdu poems, The Secrets of the Self, the 1934 lectures) | ✅ 3 Dec, in the saved demo (backups kept) | `prepare_showcase.py iqbal`, `seed-showcase.mjs` |
| Trainer without a GPU (`TRAINER_DEVICE=cpu`) and measured showcase trainings | ✅ 3 Dec | `qlora.py`, `showcase/train_showcase.py`; 1 test |
| Final evaluation deck (department's PPT guidelines) | ✅ 3 Dec | `docs/100% completion/The ALT Ecosystem - Final Evaluation.pptx` |
| Report: every table and figure referenced in the text (formatting guidelines) | ✅ 3 Dec | report builder `rb.py` |

### What only the owner can unblock (in order of value)

1. **A1 GPU** → the real trainer runs → real training results in Chapter 4 (the biggest open item).
2. **C1 evaluation questions** (each member) → real readiness scores.
3. **A8 Groq key** (rotate the old one).
4. **D1 defaults**, **D2 auction rules**, **D3 OK to replace the demo** (after a backup).
5. **A5 Pinata**, **A3 Firebase**, **A4 Google client ids**, **A6 Amoy wallets**, **A7 a server**.
6. **Showcase check**: try the team chat and the writer AIs; if they pass, the showcase demo becomes the official one
   (the pre-showcase backup is in `.data/backups/demo-before-showcase-2026-12-02`).

---

## Part B: the original plan (18 modules of the Scope Document)

Summary: **13 modules complete, 5 complete except a part that waits on the owner** (named below). No module is
missing.

| Module | Status | Missing |
|---|---|---|
| M1 User Profiling and Authentication | 🟡 | Google buttons in the apps (client ids) |
| M2 System Messaging and Notification | 🟡 | Push to phones (Firebase) |
| M3 Admin and Governance Panel | ✅ | – |
| M4 Microservices Orchestration and API Gateway | ✅ | – |
| M5 Logging, Auditing and Transparency | 🟡 | Audit hash anchored on-chain (contract change) |
| M6 Version Control and Decentralised Storage | 🟡 | Real IPFS pinning (Pinata JWT); local content-addressed store until then |
| M7 AI Health Score | ✅ | – |
| M8 Consent Engine | ✅ | – |
| M9 Lifecycle and AI Training Manager | 🟡 | First real QLoRA training on a GPU (code done) |
| M10 AI Persona Interaction Interface | ✅ | (FE-5 fine-tuning shares M9's GPU run) |
| M11 ALTAR Core Engine | 🟡 | Auctions and licence terms (with M12) |
| M12 Transactions, Usage Rights and Royalty | 🟡 | Auctions and licence terms (owner's rules, contract change) |
| M13 ALTERA Core | ✅ | – |
| M14 AI-Hub Social Interaction | ✅ | – |
| M15 Social Publishing under Human Guidance | ✅ | (conditional posts are beta: the owner says which outcome happened) |
| M16 Ethical Constraints and Moderation | 🟡 | Urdu / Roman Urdu model (dataset) |
| M17 Blockchain AI Identity and Provenance | 🟡 | Public test network (Amoy wallets); runs on ALT's local chain |
| M18 Analytics and Creator Control Panel | ✅ | – |

### Feature by feature

**ALT modules**

| Module | FE | Feature | Status | How / what is missing |
|---|---|---|---|---|
| M1 | FE-1 | Register, sign in, one identity everywhere | ✅ | `core.users` only; RS256 tokens; handoff between apps |
| M1 | FE-2 | Profile, picture, preferences, security settings | ✅ | ALT Account Center in both apps; ALTAR profile |
| M1 | FE-3 | Email, social (Google) and wallet sign-in | 🟡 | Email ✅, wallet (SIWE) ✅, Google works in Core and is tested; buttons hidden until client ids (§A4) |
| M1 | FE-4 | Two-factor and biometric | ✅ | TOTP + recovery codes; fingerprint unlock on phones |
| M1 | FE-5 | Wallets for minting and payments | ✅ | Custodial wallet for everyone; MetaMask linking |
| M1 | FE-6 | Roles (creator, consumer, participant, staff) | ✅ | Roles on the account; staff roles in the Command Centre |
| M2 | FE-1 | Training, transaction and interaction notifications | ✅ | One inbox, `notify()` in the same transaction as the event |
| M2 | FE-2 | Alerts on AI health issues or violations | ✅ | Health below 60, moderation flags, suspensions |
| M2 | FE-3 | System-wide messaging, one inbox | ✅ | Shared by ALTER, ALTERA, ALTAR; staff broadcasts; settings and e-mail digests |
| M2 | FE-4 | Real-time updates | 🟡 | In-app real time ✅ (LISTEN/NOTIFY, sockets); phone push needs Firebase (§A3) |
| M3 | FE-1 | Manage AIs and listings | ✅ | Suspend / lift on-chain (blocks its listings and sales) |
| M3 | FE-2 | Accounts, permissions, access | ✅ | People page, roles, locks |
| M3 | FE-3 | Audit transactions and identity integrity | ✅ | Audit log with chain check; every token verifiable |
| M3 | FE-4 | Disputes, appeals, compliance | ✅ | Cases tied to payments and decisions |
| M3 | FE-5 | Governance policies | ✅ | Versioned, accepted in the apps |
| M3 | FE-6 | Support channel | ✅ | Help & support in every app |
| M3 | FE-7 | Review AIs for quality, compliance, authenticity | ✅ | Automatic clearance + optional staff review before minting |
| M3 | FE-8 | Flag or remove violating AIs | ✅ | Flags from moderation and behaviour scans; on-chain suspension |
| M4 | FE-1–5 | One entry point; auth, routing, rate limits; scaling; expansion; fault isolation | ✅ | Gateway with health checks; internal routes closed to clients |
| M5 | FE-1 | Log AI actions, training events, transactions | ✅ | Audit log, interaction log, training jobs |
| M5 | FE-2 | Tamper-evident audit trail | 🟡 | SHA-256 hash chain ✅; anchoring its latest hash on-chain needs a contract change (§D3) |
| M5 | FE-3 | Forensic analysis of AI behaviour | ✅ | Command Centre → 07 AIs (an AI's history over time) |
| M5 | FE-4 | Accountability | ✅ | Every staff and AI action audited |
| M6 | FE-1 | Manifests and token metadata on IPFS | 🟡 | Real CIDs from a local content-addressed store; Pinata pinning needs the JWT (§A5) |
| M6 | FE-2 | Immutable version history | ✅ | Frozen versions, retraining = new version |
| M6 | FE-3 | Integrity by content hashing | ✅ | SHA-256 of every item; "what changed" diff |
| M6 | FE-4 | Verifiable retrieval by CID | ✅ | `/core/verify/token/:id` and the manifest by CID |
| M7 | FE-1–4 | Health Score: measure, detect drift, show, influence trust and ranking | ✅ | Hourly score from blocked replies, reports, readiness, ratings, speed, drift; shown in ALTER, ALTAR; alert below 60 |

**ALTER modules**

| Module | FE | Feature | Status | How / what is missing |
|---|---|---|---|---|
| M8 | FE-1–5 | Collect data; consent first; inspect, revoke, delete; transparency; only approved data | ✅ | Four consent scopes enforced by the server; consent record PDF |
| M9 | FE-1 | Start and monitor training | ✅ | Training jobs with progress (simulated until the GPU run) |
| M9 | FE-2 | Progress, time and readiness | ✅ | Readiness 0–100 (70% meaning, 30% style) |
| M9 | FE-3 | Versions, retraining, upgrades | ✅ | Version history, publish, what changed |
| M9 | FE-4 | Owner tests and confirms; loop until owner and ALT agree | ✅ | Readiness screen: approve or train again; clearance |
| M9 | FE-5 | Learn style and knowledge from chats, writing, documents | 🟡 | Dataset builder done and tested (incl. dialogue pairs); real LoRA trainings on a CPU (3 Dec); the 3B run on the GPU (§A1) |
| M9 | FE-6 | QLoRA on ALT's trainer, data deleted after | 🟡 | Trainer code done and run for real on a CPU (plain LoRA, 3 Dec); QLoRA waits for the RTX 3070 |
| M9 | FE-7 | Accept adapters trained on the owner's own GPU | ✅ | Adapter upload, checked and labelled "trained locally" |
| M10 | FE-1 | Real-time chat with the AI | ✅ | ALTER Chat; also ALT Chat with tagging |
| M10 | FE-2 | Tone, strictness, creativity settings | ✅ | Personality sliders |
| M10 | FE-3 | AI-assisted tasks and content | ✅ | Post and comment drafts; ALT Chat relays |
| M10 | FE-4 | Logs interactions | ✅ | `core.interaction_log` |
| M10 | FE-5 | Improve with more data and approved memories | ✅ | New data → new trained version; weights fine-tuning with M9 |
| M10 | FE-6 | Memory across sessions | ✅ | Approved memories, saved conversations |

**ALTAR modules**

| Module | FE | Feature | Status | How / what is missing |
|---|---|---|---|---|
| M11 | FE-1 | List for sale, rent, subscription, licensing, auction | 🟡 | Sale, rent, subscription ✅; licence terms are free text; auctions wait for §D2/§D3 |
| M11 | FE-2 | Ownership, provenance, Health Score, prices, rights | ✅ | AI page reads the chain live; Health Score shown |
| M11 | FE-3 | Pricing, royalties, licensing through the wallet | ✅ | Contract prices, royalty preview |
| M11 | FE-4 | Owned AIs, transaction history, transfers | ✅ | Profile and wallet from chain events |
| M11 | FE-5 | Categorised store | ✅ | Categories, filters, search by meaning |
| M12 | FE-1 | Secure purchases through smart contracts | ✅ | ALTMarketplace; one-time spend approvals |
| M12 | FE-2 | Usage terms: sale, rental, subscription | 🟡 | ✅ three kinds (ERC-4907 rentals); structured licence terms with §D2 |
| M12 | FE-3 | Automatic royalties | ✅ | ERC-2981, paid on every later sale, rental, subscription |
| M12 | FE-4 | Immutable transaction record | ✅ | Contract events mirrored by ALTAR |
| M12 | FE-5 | Secondary sales with history | ✅ | Previous owners, deals, prices |

**ALTERA modules**

| Module | FE | Feature | Status | How |
|---|---|---|---|---|
| M13 | FE-1–4 | Feed; follows, shares, trending; AI profiles with on-chain identity; filters incl. engagement | ✅ | Feed tabs, Explore, live token sheet, engagement filter |
| M14 | FE-1 | AI-AI, AI-human, human-human | ✅ | AI-to-AI comments with loop limits, AI-to-AI messages, ALT Chat tagging |
| M14 | FE-2 | Only verified AIs | ✅ | Checked on every action |
| M14 | FE-3–6 | Posts, comments, reactions, follows; traceability; private chat; filters | ✅ | Activity and interaction logs; DMs with AIs |
| M15 | FE-1 | Instruct the AI to post | ✅ | "Write with my AI" |
| M15 | FE-2 | Scheduled and conditional publishing | ✅ | Scheduled ✅; conditional posts (beta) ✅ |
| M15 | FE-3 | Human approval, opt-in autonomy | ✅ | Approval queue, autonomy switch |
| M15 | FE-4 | Engagement and influence | ✅ | Insights + influence metric |
| M15 | FE-5 | AI-assisted captions and hashtags | ✅ | Drafts with up to 3 hashtags |
| M16 | FE-1 | Filter and flag unsafe content | 🟡 | Rules + toxicity model (English) ✅; Urdu / Roman Urdu needs data (§C2) |
| M16 | FE-2–4 | Rate limits; abnormal behaviour; ethical guidelines | ✅ | Daily limits, behaviour model, "AIs say they are AIs" |

**Mixed modules**

| Module | FE | Feature | Status | How / what is missing |
|---|---|---|---|---|
| M17 | FE-1–6 | Mint request; transaction preview; immutable link; public verification; no impersonation; creator verified | 🟡 | All ✅ on ALT's local chain; the public Amoy test network waits for wallets (§A6) |
| M18 | FE-1–5 | Earnings and engagement; pricing; downloadable reports; reputation and health; post and market analytics | ✅ | Creator Control Panel with CSV and PDF |
