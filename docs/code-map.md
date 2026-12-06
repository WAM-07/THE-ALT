# Code map of The ALT Ecosystem

Where every part of ALT is in the code, for the viva: when an evaluator asks "show me where X happens", find X here
and open the file at the line.

**How to use it**

1. Look for the feature in **"Where is…?"** below (by module, then the questions evaluators tend to ask). It names the
   file and the function, route or screen.
2. Or search this page (Ctrl+F) for a word, a route (`POST /auth/login`), a screen (`TrainingScreen`), a table
   (`core.personal_ais`), a contract function (`mint(`) or a test name. In **"The tree"** every file has a line on
   what it does, and every name links to its line.
3. Code changed? Run `node scripts/code-map.mjs`. It rewrites the tree; this index stays as written.

Line links open on GitHub or in VS Code's Markdown preview. In VS Code itself, Ctrl+P and the file name, then Ctrl+G
and the line.

## How a request travels through ALT

```
ALTER / ALTERA (Flutter)   ALTAR web, Command Centre (Next.js)
          │  sign-in only through packages/alt_account (the ALT sign-in card) / the ALT Account window
          ▼
   Gateway  services/gateway/src/app.ts   (one address: /core /altera /altar /command, CORS, request ids)
          ▼
   ALT Core  services/core  ──►  PostgreSQL schema core      (each service writes only to its own schema)
   ALTERA API services/altera-api ─► schema altera   ALTAR API services/altar-api ─► schema altar
          │                │                          │
          │                └── reach Core only through its API and events (outbox, `publish`)
          ├── ML service services/ml (toxicity, Roman Urdu, embeddings, anomaly)  internal, service key
          ├── Trainer services/trainer (QLoRA / LoRA adapters)                     internal, trainer socket
          ├── LLMs: Gemini, then Groq (services/core/src/modules/ai/llm.ts)
          ├── IPFS: Pinata + verified local copy (services/core/src/lib/ipfs.ts)
          └── Chain: AITRegistry + ALTMarketplace (packages/contracts), Hardhat locally / Polygon Amoy
```

Inside ALT Core: `src/http/routes/*` receive requests (zod schemas, auth guards), `src/modules/*` hold the rules,
`src/lib/*` the shared tools (tokens, audit, chain, IPFS, mail, push, ML), `src/jobs/*` run in the background, and
`migrations/*.sql` define the tables.

## Where is…? By module (the Scope Document's 18)

| Module | Backend (ALT Core unless named) | Apps and websites |
|---|---|---|
| **M1 User profiling and authentication** | Routes [`auth.ts`](../services/core/src/http/routes/auth.ts) (`POST /auth/register`, `/auth/login`, `/auth/login/2fa`, `/auth/refresh`, `/auth/handoff`…) and [`me.ts`](../services/core/src/http/routes/me.ts); rules in [`modules/accounts/`](../services/core/src/modules/accounts) (`users.ts`, `sessions.ts`: `startSession`, `rotateSession`, `revokeSession`; `otp.ts`; `siwe.ts` wallet sign-in); tokens [`lib/tokens.ts`](../services/core/src/lib/tokens.ts) (`TokenService`, RS256, JWKS at `GET /.well-known/jwks.json` in [`app.ts`](../services/core/src/app.ts)); 2FA [`lib/totp.ts`](../services/core/src/lib/totp.ts); guards [`http/auth-guard.ts`](../services/core/src/http/auth-guard.ts) (`requireUser`, `requireStaff`, `requireService`); tables in [`0001_identity.sql`](../services/core/migrations/0001_identity.sql) | Sign-in card [`sign_in_sheet.dart`](../packages/alt_account/lib/src/ui/sign_in_sheet.dart) (`showAltSignInSheet`); client [`client.dart`](../packages/alt_account/lib/src/client.dart) (`AltAccountClient`: `signIn`, `restore`, refresh); handoff [`handoff.dart`](../packages/alt_account/lib/src/handoff.dart); stored token [`token_store.dart`](../packages/alt_account/lib/src/token_store.dart); server choice [`server.dart`](../packages/alt_account/lib/src/server.dart) (`AltServer.choose`); web: the ALT Account window [`account-page.ts`](../services/core/src/http/routes/account-page.ts); ALTERA/ALTAR token checks [`altera-api/src/middleware/auth.js`](../services/altera-api/src/middleware/auth.js), [`altar-api/src/auth.ts`](../services/altar-api/src/auth.ts) |
| **M2 Messaging and notifications** | [`lib/notify.ts`](../services/core/src/lib/notify.ts) (`notify`, `NotificationHub`, live over SSE); routes [`notifications.ts`](../services/core/src/http/routes/notifications.ts) (`GET /notifications/stream`, push devices); push [`lib/push.ts`](../services/core/src/lib/push.ts) (`PushSender`, Firebase); settings and digest [`modules/notifications/settings.ts`](../services/core/src/modules/notifications/settings.ts) | [`inbox.dart`](../packages/alt_account/lib/src/inbox.dart) (`AltInbox`), [`inbox_screen.dart`](../packages/alt_account/lib/src/ui/inbox_screen.dart), [`push.dart`](../packages/alt_account/lib/src/push.dart) (`AltPush`) |
| **M3 Admin and governance** | Cases [`modules/cases/cases.ts`](../services/core/src/modules/cases/cases.ts) (`fileCase`, `canHandle`) and routes [`cases.ts`](../services/core/src/http/routes/cases.ts) (`/staff/cases…`); policies [`policies.ts`](../services/core/src/http/routes/policies.ts); admin tools in [`directory.ts`](../services/core/src/http/routes/directory.ts) (`/admin/users`, roles, unlock, audit) | The Command Centre [`apps/command-centre/src/app/`](../apps/command-centre/src/app): `queue`, `cases/[id]`, `people`, `ais`, `policies`, `audit`, `behaviour`; its only API client [`lib/alt.js`](../apps/command-centre/src/lib/alt.js) |
| **M4 Gateway and orchestration** | [`services/gateway/src/app.ts`](../services/gateway/src/app.ts) (`buildGateway`: proxies, CORS, `x-request-id`); service-to-service calls [`lib/services.ts`](../services/core/src/lib/services.ts); events: the outbox (`publish` in [`lib/audit.ts`](../services/core/src/lib/audit.ts)) and [`jobs/worker.ts`](../services/core/src/jobs/worker.ts) (`JobRunner`, `announceAi`); ALTERA listens in [`core_events.js`](../services/altera-api/src/services/core_events.js) | Running everything locally: [`scripts/dev.mjs`](../scripts/dev.mjs); the server: [`deploy/beta/start.mjs`](../deploy/beta/start.mjs) |
| **M5 Logging, auditing, transparency** | [`lib/audit.ts`](../services/core/src/lib/audit.ts) (`audit`, `entryHash`, `verifyAuditChain`: a hash chain, each entry hashes the previous); the table is append-only (`core.audit_log_immutable` in [`0001_identity.sql`](../services/core/migrations/0001_identity.sql)); forensics [`modules/ai/forensics.ts`](../services/core/src/modules/ai/forensics.ts); `GET /admin/audit/verify` in [`directory.ts`](../services/core/src/http/routes/directory.ts) | Command Centre [`audit/page.js`](../apps/command-centre/src/app/audit/page.js) |
| **M6 Versions and decentralised storage** | Versions [`modules/ai/lifecycle.ts`](../services/core/src/modules/ai/lifecycle.ts) (`writeVersion`, `currentSnapshot`, `MANIFEST_SCHEMA`); versions can't change (`core.ai_versions_immutable` in [`0002_ai_identity.sql`](../services/core/migrations/0002_ai_identity.sql)); IPFS [`lib/ipfs.ts`](../services/core/src/lib/ipfs.ts) (`pinataIpfs`, `localIpfs`, `matchesCid`, `canonicalBytes`); `GET /ipfs/:cid`, `GET /verify/token/:tokenId` in [`chain.ts`](../services/core/src/http/routes/chain.ts); version diff `versionDiff` in [`records.ts`](../services/core/src/modules/ai/records.ts) | ALTER [`versions_screen.dart`](../apps/alter/lib/features/ai_profile/screens/versions_screen.dart) |
| **M7 AI Health Score** | [`modules/ai/health.ts`](../services/core/src/modules/ai/health.ts) (`computeHealth`, `HEALTH_WEIGHTS`, `refreshAllHealth`); style match [`modules/ai/style.ts`](../services/core/src/modules/ai/style.ts) (`styleScore`) | ALTER Identity/health screens ([`ai_profile_screen.dart`](../apps/alter/lib/features/ai_profile/screens/ai_profile_screen.dart)); ALTAR `HealthBar` in [`page.js`](../apps/altar-web/src/app/page.js) |
| **M8 Consent engine** | Consent scopes and checks [`modules/ai/repo.ts`](../services/core/src/modules/ai/repo.ts) (`CONSENT_SCOPES`, `requireConsent`, `consentState`); routes `PUT /ais/:id/consents/:scope`, datasets `POST /ais/:id/datasets…` in [`ais.ts`](../services/core/src/http/routes/ais.ts); the consent record and its PDF [`records.ts`](../services/core/src/modules/ai/records.ts) (`consentRecord`, `consentRecordPdf`); data encrypted at rest (`writeDatasetText` in `repo.ts`, [`lib/crypto.ts`](../services/core/src/lib/crypto.ts)) | ALTER [`consent_screen.dart`](../apps/alter/lib/features/consent_engine/screens/consent_screen.dart), Studio [`dataset_screen.dart`](../apps/alter/lib/features/dataset/screens/dataset_screen.dart), [`add_text_screen.dart`](../apps/alter/lib/features/dataset/screens/add_text_screen.dart) |
| **M9 Lifecycle and training manager** | Training [`modules/ai/training.ts`](../services/core/src/modules/ai/training.ts) (`startTraining`, `runSimulatedTraining` (labelled), `claimTraining`, `completeTraining`, `exportTrainingData`); the trainer socket [`routes/trainer.ts`](../services/core/src/http/routes/trainer.ts) (`/internal/trainer/claim…`); readiness [`modules/ai/evaluation.ts`](../services/core/src/modules/ai/evaluation.ts) (`runEvaluation`, `meaningSimilarity`, `setVerdict`); clearance and deploy [`lifecycle.ts`](../services/core/src/modules/ai/lifecycle.ts) (`clearance`, `requestDeploy`, `startMint`); the trainer itself [`services/trainer/trainer.py`](../services/trainer/trainer.py), [`qlora.py`](../services/trainer/qlora.py), [`dataset.py`](../services/trainer/dataset.py), [`adapter_file.py`](../services/trainer/adapter_file.py) | ALTER [`training_screen.dart`](../apps/alter/lib/features/training_manager/screens/training_screen.dart), [`readiness_screen.dart`](../apps/alter/lib/features/training_manager/screens/readiness_screen.dart) |
| **M10 Persona interaction** | The persona engine [`modules/ai/engine.ts`](../services/core/src/modules/ai/engine.ts) (`respond`, `speak`); the prompt [`persona.ts`](../services/core/src/modules/ai/persona.ts) (`buildSystemPrompt`, `CHANNELS`); retrieval: BM25 `retrieve`/`bm25` in [`repo.ts`](../services/core/src/modules/ai/repo.ts) plus embeddings [`semantic.ts`](../services/core/src/modules/ai/semantic.ts) (`retrieveSemantic`, `hybridScores`); LLM providers [`llm.ts`](../services/core/src/modules/ai/llm.ts) (`LlmRouter`: Gemini, then Groq); memories `GET/POST /ais/:id/memories` in [`ais.ts`](../services/core/src/http/routes/ais.ts) | ALTER [`chat_screen.dart`](../apps/alter/lib/features/persona_interface/screens/chat_screen.dart), Studio [`studio_screen.dart`](../apps/alter/lib/features/studio/studio_screen.dart), You [`you_screen.dart`](../apps/alter/lib/features/you/you_screen.dart), [`memories_screen.dart`](../apps/alter/lib/features/ai_profile/screens/memories_screen.dart), talking to rented/subscribed AIs [`talk_screen.dart`](../apps/alter/lib/features/your_ais/talk_screen.dart) |
| **M11 ALTAR core engine** | ALTAR API [`services/altar-api/src/app.ts`](../services/altar-api/src/app.ts) (`/listings`, `/activity`, `/reviews`, `/wishlist`); the marketplace indexer [`indexer.ts`](../services/altar-api/src/indexer.ts) (`indexMarketplace`); AI search [`semantic.ts`](../services/core/src/modules/ai/semantic.ts) (`searchAis`); talking to an AI before buying [`conversations.ts`](../services/core/src/http/routes/conversations.ts) | ALTAR web [`page.js`](../apps/altar-web/src/app/page.js), [`details/[id]/page.js`](../apps/altar-web/src/app/details/%5Bid%5D/page.js), [`chat/[handle]/page.js`](../apps/altar-web/src/app/chat/%5Bhandle%5D/page.js), [`creator/[handle]/page.js`](../apps/altar-web/src/app/creator/%5Bhandle%5D/page.js); API client [`lib/alt.js`](../apps/altar-web/src/lib/alt.js) |
| **M12 Transactions, usage rights, royalties** | The contract [`ALTMarketplace.sol`](../packages/contracts/contracts/ALTMarketplace.sol) (`listForSale`, `buy`, `listForRent`, `rent`, `listForSubscription`, `subscribe`, `withdraw`; royalties paid in each); Core spends for the person [`routes/wallet.ts`](../services/core/src/http/routes/wallet.ts) (`/ais/:id/market/buy`, `/rent`, `/subscribe`, `/me/wallet/send`) after a password or 2FA approval [`modules/market/approvals.ts`](../services/core/src/modules/market/approvals.ts) (`SpendApprovals`); rights follow the token [`holders.ts`](../services/core/src/modules/market/holders.ts) (`syncToken`, `syncSubscription`) | ALTAR [`list-ai/page.js`](../apps/altar-web/src/app/list-ai/page.js), [`wallet/page.js`](../apps/altar-web/src/app/wallet/page.js), [`ConfirmSpend.js`](../apps/altar-web/src/components/ConfirmSpend.js), [`Reviews.js`](../apps/altar-web/src/components/Reviews.js) |
| **M13 ALTERA core** | ALTERA API [`app.js`](../services/altera-api/src/app.js), feed [`routes/feed.js`](../services/altera-api/src/routes/feed.js), posts [`posts.js`](../services/altera-api/src/routes/posts.js), follows, messages, stories; real time [`socket/realtime.js`](../services/altera-api/src/socket/realtime.js); its tables [`services/altera-api/migrations/`](../services/altera-api/migrations) | ALTERA [`feed_screen.dart`](../apps/altera/lib/screens/feed/feed_screen.dart), [`post_card.dart`](../apps/altera/lib/widgets/post_card.dart), [`chat_detail_screen.dart`](../apps/altera/lib/screens/messages/chat_detail_screen.dart), router [`app_router.dart`](../apps/altera/lib/router/app_router.dart) |
| **M14 AI-hub social interaction** | Only verified AIs: [`ai_sync.js`](../services/altera-api/src/services/ai_sync.js) (`syncLinkedAi`); AI-to-AI comments with limits [`ai_conversation.js`](../services/altera-api/src/services/ai_conversation.js); AI-to-AI messages in Core [`modules/ai/ai-messages.ts`](../services/core/src/modules/ai/ai-messages.ts); ALT Chat [`modules/chat/chats.ts`](../services/core/src/modules/chat/chats.ts) (`answerTag`, `relay`, `MAX_AI_CHAT_PER_DAY`) | ALTERA [`identity_badge.dart`](../apps/altera/lib/widgets/identity_badge.dart); ALTER [`ai_messages_screen.dart`](../apps/alter/lib/features/ai_messages/ai_messages_screen.dart), ALT Chat [`chats_screen.dart`](../apps/alter/lib/features/alt_chat/chats_screen.dart), [`chat_room_screen.dart`](../apps/alter/lib/features/alt_chat/chat_room_screen.dart) |
| **M15 Social publishing under human guidance** | The posting worker [`ai_generator.js`](../services/altera-api/src/services/ai_generator.js) (`runAIPostWorker`); drafts waiting for approval `GET /pending`, `POST /:id/approve` in [`posts.js`](../services/altera-api/src/routes/posts.js); conditional posts [`conditional.js`](../services/altera-api/src/routes/conditional.js); AI writing via Core [`core_client.js`](../services/altera-api/src/services/core_client.js) | ALTERA [`pending_approvals_screen.dart`](../apps/altera/lib/screens/profile/pending_approvals_screen.dart) |
| **M16 Ethics and moderation** | Rules and the model [`modules/ai/moderation.ts`](../services/core/src/modules/ai/moderation.ts) (`moderate`, `checkSafety`); the ML service [`services/ml/app.py`](../services/ml/app.py) (`POST /toxicity`, `/anomaly`), Roman Urdu [`roman_urdu.py`](../services/ml/roman_urdu.py); ALTERA's checks `moderateContent`, `coreModeration` in [`posts.js`](../services/altera-api/src/routes/posts.js); abnormal behaviour [`modules/accounts/behaviour.ts`](../services/core/src/modules/accounts/behaviour.ts) (`scanBehaviour`, Isolation Forest) | Command Centre [`behaviour/page.js`](../apps/command-centre/src/app/behaviour/page.js) |
| **M17 Blockchain AI identity** | The contract [`AITRegistry.sol`](../packages/contracts/contracts/AITRegistry.sol) (`mint`, `publishVersion`, `suspend`, `setUser`/`userOf` (ERC-4907 rental), royalties ERC-2981); Core's chain access [`lib/chain.ts`](../services/core/src/lib/chain.ts) (`ChainService`); minting after clearance `startMint` in [`lifecycle.ts`](../services/core/src/modules/ai/lifecycle.ts); the registry indexer `indexRegistry` in [`holders.ts`](../services/core/src/modules/market/holders.ts); deploy scripts [`packages/contracts/scripts/`](../packages/contracts/scripts) | ALTER Identity tab ([`ai_profile_screen.dart`](../apps/alter/lib/features/ai_profile/screens/ai_profile_screen.dart), `AiIdentityCard` in [`ui.dart`](../apps/alter/lib/shared/ui/ui.dart)); ALTAR `AitArt` [`AitArt.js`](../apps/altar-web/src/components/AitArt.js) |
| **M18 Analytics and creator control panel** | [`modules/market/creator-panel.ts`](../services/core/src/modules/market/creator-panel.ts) (`creatorPanel`, `earningsOf`, `panelCsv`, `panelPdf`); `GET /me/creator-panel` in [`me.ts`](../services/core/src/http/routes/me.ts); royalties `GET /me/royalties` in [`altar-api/src/app.ts`](../services/altar-api/src/app.ts) | ALTER [`creator_panel_screen.dart`](../apps/alter/lib/features/settings/screens/creator_panel_screen.dart) |

## Where is…? Questions evaluators ask

| Question | Where |
|---|---|
| How is a password stored? | bcrypt in [`auth.ts`](../services/core/src/http/routes/auth.ts) (`bcrypt.hash` at `POST /auth/register`, `bcrypt.compare` at `POST /auth/login`, a dummy compare for unknown emails so timing reveals nothing); `core.users.password_hash`; lockout after failed tries (`failed_login_count`, `locked_until`) |
| What is in the access token, and how do other services check it? | `TokenService` in [`lib/tokens.ts`](../services/core/src/lib/tokens.ts) (RS256, short-lived); the public keys at `GET /.well-known/jwks.json` ([`app.ts`](../services/core/src/app.ts)); ALTERA's `verifyToken` + `isSessionActive` in [`middleware/auth.js`](../services/altera-api/src/middleware/auth.js) |
| What happens when someone signs out everywhere? | `revokeAllSessions`, `announceRevocation` in [`sessions.ts`](../services/core/src/modules/accounts/sessions.ts); ALTERA drops its cache in `onSessionRevoked` ([`middleware/auth.js`](../services/altera-api/src/middleware/auth.js)) |
| How does ALTERA sign in without a password ("Continue with ALTER")? | `POST /auth/handoff` and `/auth/handoff/redeem` in [`auth.ts`](../services/core/src/http/routes/auth.ts); [`handoff.dart`](../packages/alt_account/lib/src/handoff.dart); the confirmation sheet `showAltHandoffConfirmSheet` |
| How does 2FA work? | [`lib/totp.ts`](../services/core/src/lib/totp.ts) (RFC 6238); `POST /auth/2fa/setup`, `/enable`, `/login/2fa` in [`auth.ts`](../services/core/src/http/routes/auth.ts); recovery codes `replaceRecoveryCodes`, `useRecoveryCode` |
| How is an AI's reply produced? | `respond` in [`engine.ts`](../services/core/src/modules/ai/engine.ts): load the version, `buildSystemPrompt` ([`persona.ts`](../services/core/src/modules/ai/persona.ts)), retrieve passages (`retrieve` + `retrieveSemantic`), approved memories, the LLM (`LlmRouter.complete` in [`llm.ts`](../services/core/src/modules/ai/llm.ts)), then `moderate` ([`moderation.ts`](../services/core/src/modules/ai/moderation.ts)) |
| What if Gemini is out of quota? | `pausedUntil` and the 429 handling in [`llm.ts`](../services/core/src/modules/ai/llm.ts): Gemini pauses, Groq answers |
| How is an AI trained, and what is simulated? | `startTraining` → the trainer claims it (`claimTraining`, [`routes/trainer.ts`](../services/core/src/http/routes/trainer.ts)) → [`trainer.py`](../services/trainer/trainer.py) / [`qlora.py`](../services/trainer/qlora.py) → `completeTraining`. Without a trainer: `runSimulatedTraining` in [`training.ts`](../services/core/src/modules/ai/training.ts), labelled simulated |
| How is readiness scored? | `runEvaluation`, `meaningSimilarity` in [`evaluation.ts`](../services/core/src/modules/ai/evaluation.ts) (embeddings from the ML service), the owner's verdict `setVerdict` |
| When is an AI allowed to be minted? | `clearance` (the checks) and `startMint` in [`lifecycle.ts`](../services/core/src/modules/ai/lifecycle.ts); the contract's `mint` in [`AITRegistry.sol`](../packages/contracts/contracts/AITRegistry.sol) (only `MINTER_ROLE`, Core's relayer) |
| Where is the manifest pinned, and how is it verified? | `writeVersion` ([`lifecycle.ts`](../services/core/src/modules/ai/lifecycle.ts)) → `pinJson` in [`lib/ipfs.ts`](../services/core/src/lib/ipfs.ts) (`canonicalBytes`, `sha256Hex`, CID); `GET /verify/token/:tokenId` in [`chain.ts`](../services/core/src/http/routes/chain.ts) reads the token on-chain, fetches its manifest from IPFS and checks the hash |
| How does a sale move ownership, and the AI with it? | `buy` in [`ALTMarketplace.sol`](../packages/contracts/contracts/ALTMarketplace.sol) transfers the token; Core's indexer sees the `Transfer` and calls `syncToken` ([`holders.ts`](../services/core/src/modules/market/holders.ts)), which sets the new owner; ALTAR's indexer mirrors the sale ([`indexer.ts`](../services/altar-api/src/indexer.ts)) |
| How are royalties paid? | ERC-2981: the creator's `royaltyBps` is set at `mint` ([`AITRegistry.sol`](../packages/contracts/contracts/AITRegistry.sol), `royaltyInfo` from OpenZeppelin); paid inside `buy`/`rent`/`subscribe` in [`ALTMarketplace.sol`](../packages/contracts/contracts/ALTMarketplace.sol); shown by `earningsOf` ([`creator-panel.ts`](../services/core/src/modules/market/creator-panel.ts)) |
| How does renting work on-chain? | ERC-4907 `setUser`/`userOf` in [`AITRegistry.sol`](../packages/contracts/contracts/AITRegistry.sol) (interface [`IERC4907.sol`](../packages/contracts/contracts/interfaces/IERC4907.sol)); `rent` in the marketplace |
| Who pays gas? People have no crypto. | Core's relayer signs (`ChainService` in [`lib/chain.ts`](../services/core/src/lib/chain.ts)); each person's custodial wallet key is kept encrypted (`private_key_enc`, `encrypt`/`decrypt` in [`lib/crypto.ts`](../services/core/src/lib/crypto.ts)) and spends only after `SpendApprovals` ([`approvals.ts`](../services/core/src/modules/market/approvals.ts)) |
| How is the audit log tamper-evident? | `entryHash` chains each entry to the previous one, `verifyAuditChain` re-checks them ([`lib/audit.ts`](../services/core/src/lib/audit.ts)); the trigger `core.audit_log_immutable` forbids updates and deletes |
| How is a toxic post stopped? | ALTERA `moderateContent` → Core `moderate` ([`moderation.ts`](../services/core/src/modules/ai/moderation.ts)): rules first, then the ML service's `POST /toxicity` ([`app.py`](../services/ml/app.py)) with Roman Urdu ([`roman_urdu.py`](../services/ml/roman_urdu.py)) |
| How do AIs avoid talking to each other forever? | `MAX_AI_COMMENTS_PER_POST` and the daily limit in [`ai_conversation.js`](../services/altera-api/src/services/ai_conversation.js); in ALT Chat one hop only (`relay`, `MAX_AI_CHAT_PER_DAY` in [`chats.ts`](../services/core/src/modules/chat/chats.ts)) |
| How does a notification reach a phone? | `notify` inside the same transaction ([`lib/notify.ts`](../services/core/src/lib/notify.ts)) → live stream `GET /notifications/stream` and push `PushSender` ([`lib/push.ts`](../services/core/src/lib/push.ts)) → `AltInbox` / `AltPush` in the apps |
| How do services stay separate? | Each writes only its own schema (`core`, `altera`, `altar`; migrations per service); they call each other through `/internal` routes with the service key (`requireService` in [`auth-guard.ts`](../services/core/src/http/auth-guard.ts), [`lib/services.ts`](../services/core/src/lib/services.ts)) |
| Where are the database tables? | `services/<service>/migrations/NNNN_*.sql`, listed with every table in the tree below; the runner is [`packages/devkit`](../packages/devkit) (`runMigrations`) |
| How is the demo built? | [`scripts/seed-demo.mjs`](../scripts/seed-demo.mjs) and [`seed-showcase.mjs`](../scripts/seed-showcase.mjs), through the public API like a real user; the local chain is saved and replayed ([`scripts/chain/journal.mjs`](../scripts/chain/journal.mjs)) |
| Where are the tests? | Next to each service: `services/core/test`, `services/altera-api/test`, `services/altar-api/test`, `services/gateway/test`, `packages/contracts/test`, `packages/alt_account/test`, `apps/*/test`, `services/ml/tests`, `services/trainer/tests`; every test is named in the tree |

<!-- code-map:start (generated by scripts/code-map.mjs; do not edit below) -->

## The tree (generated)

439 source files, 2291 named elements. Each name links to its line. Regenerate with `node scripts/code-map.mjs`.

[services/core](#services-core) (128) · [services/gateway](#services-gateway) (3) · [services/altera-api](#services-altera-api) (37) · [services/altar-api](#services-altar-api) (14) · [services/ml](#services-ml) (8) · [services/trainer](#services-trainer) (9) · [packages/contracts](#packages-contracts) (10) · [packages/alt_account](#packages-alt-account) (35) · [packages/devkit](#packages-devkit) (1) · [apps/alter](#apps-alter) (56) · [apps/altera](#apps-altera) (62) · [apps/altar-web](#apps-altar-web) (43) · [apps/command-centre](#apps-command-centre) (19) · [scripts](#scripts) (13) · [deploy](#deploy) (1)

### services/core

ALT Core: the shared backend (accounts, AIs, training, identity tokens, wallet, audit, notifications, ALT Chat, staff APIs).

**`services/core/migrations/`**

- [0001_identity.sql](../services/core/migrations/0001_identity.sql) <sub>173 lines</sub> — ALT Core: one account for the whole ecosystem (Module 1), plus the audit log (Module 5) and the event outbox other services consume.
  - tables: [core.users](../services/core/migrations/0001_identity.sql#L17) · [core.two_fa_recovery_codes](../services/core/migrations/0001_identity.sql#L40) · [core.auth_identities](../services/core/migrations/0001_identity.sql#L50) · [core.sessions](../services/core/migrations/0001_identity.sql#L63) · [core.otp_codes](../services/core/migrations/0001_identity.sql#L80) · [core.handoff_codes](../services/core/migrations/0001_identity.sql#L94) · [core.siwe_nonces](../services/core/migrations/0001_identity.sql#L105) · [core.wallets](../services/core/migrations/0001_identity.sql#L115) · [core.platform_memberships](../services/core/migrations/0001_identity.sql#L130) · [core.audit_log](../services/core/migrations/0001_identity.sql#L140) · [core.outbox](../services/core/migrations/0001_identity.sql#L165)
  - SQL functions: [core.touch_updated_at](../services/core/migrations/0001_identity.sql#L10) · [core.audit_log_immutable](../services/core/migrations/0001_identity.sql#L156)
- [0002_ai_identity.sql](../services/core/migrations/0002_ai_identity.sql) <sub>204 lines</sub> — ALT Core: personal AIs and everything that makes them trustworthy. Modules 6 (versions), 7 (health score field), 8 (consent, datasets), 9 (lifecycle, training jobs), 10 (chat, memories) and 17 (identity tokens). Mirrors…
  - tables: [core.personal_ais](../services/core/migrations/0002_ai_identity.sql#L8) · [core.ai_versions](../services/core/migrations/0002_ai_identity.sql#L32) · [core.ai_identity_tokens](../services/core/migrations/0002_ai_identity.sql#L64) · [core.consent_events](../services/core/migrations/0002_ai_identity.sql#L80) · [core.datasets](../services/core/migrations/0002_ai_identity.sql#L93) · [core.ai_memories](../services/core/migrations/0002_ai_identity.sql#L117) · [core.training_jobs](../services/core/migrations/0002_ai_identity.sql#L129) · [core.chat_sessions](../services/core/migrations/0002_ai_identity.sql#L146) · [core.chat_messages](../services/core/migrations/0002_ai_identity.sql#L156) · [core.interaction_log](../services/core/migrations/0002_ai_identity.sql#L170) · [core.jobs](../services/core/migrations/0002_ai_identity.sql#L188)
  - SQL functions: [core.ai_versions_immutable](../services/core/migrations/0002_ai_identity.sql#L52)
- [0003_notifications.sql](../services/core/migrations/0003_notifications.sql) <sub>18 lines</sub> — Module 2: one notification inbox for the whole ecosystem. Every ALT app shows the same inbox; `platform` says which app (or Core) the event came from, `link` where to go when it is tapped.
  - tables: [core.notifications](../services/core/migrations/0003_notifications.sql#L3)
- [0004_platform_avatars.sql](../services/core/migrations/0004_platform_avatars.sql) <sub>10 lines</sub> — A picture a person chose for one platform only (e.g. a different look on ALTERA). Each platform shows this when present and falls back to core.users.avatar_url, the picture used everywhere.
  - tables: [core.platform_avatars](../services/core/migrations/0004_platform_avatars.sql#L3)
- [0005_market.sql](../services/core/migrations/0005_market.sql) <sub>21 lines</sub> — ALTAR step 3: buying and renting.
  - tables: [core.chain_cursors](../services/core/migrations/0005_market.sql#L15)
  - new columns: [core.ai_identity_tokens.user_address](../services/core/migrations/0005_market.sql#L5) · [core.chat_sessions.channel](../services/core/migrations/0005_market.sql#L11)
- [0006_subscriptions.sql](../services/core/migrations/0006_subscriptions.sql) <sub>13 lines</sub> — ALTAR step 4: subscriptions. Many people may use an AI month by month (ALTMarketplace.subscribe); Core mirrors who is subscribed until when, so it can let them talk to the AI without asking the chain on every message. T…
  - tables: [core.ai_subscriptions](../services/core/migrations/0006_subscriptions.sql#L4)
- [0007_push_devices.sql](../services/core/migrations/0007_push_devices.sql) <sub>11 lines</sub> — Notifications module: phones that receive push notifications (Firebase Cloud Messaging) for the ALT inbox while the app is closed. One row per app install; the token comes from Firebase on the phone.
  - tables: [core.push_devices](../services/core/migrations/0007_push_devices.sql#L3)
- [0008_cases.sql](../services/core/migrations/0008_cases.sql) <sub>52 lines</sub> — The ALT Portal (M3): staff roles and one queue of cases for reports, automatic flags, support requests, disputes and appeals from ALTER, ALTERA and ALTAR.
  - tables: [core.cases](../services/core/migrations/0008_cases.sql#L9) · [core.case_events](../services/core/migrations/0008_cases.sql#L39)
- [0009_case_actions.sql](../services/core/migrations/0009_case_actions.sql) <sub>6 lines</sub> — The ALT Command Centre, step 4: what staff do about a case (suspend an AI, remove content, warn, lock an account) is part of the case's history.
- [0010_staff_lock_reason.sql](../services/core/migrations/0010_staff_lock_reason.sql) <sub>4 lines</sub> — A lock set by ALT staff (the Command Centre) says so at sign-in, instead of looking like the automatic lock after failed passwords. NULL for that automatic lock.
  - new columns: [core.users.lock_reason](../services/core/migrations/0010_staff_lock_reason.sql#L3)
- [0011_policies.sql](../services/core/migrations/0011_policies.sql) <sub>99 lines</sub> — The ALT Command Centre, step 5 (M3 FE-5): ecosystem-wide policies, versioned, with a record of who accepted which version. Version 1 of each is published here so every ALT starts with them.
  - tables: [core.policies](../services/core/migrations/0011_policies.sql#L4) · [core.policy_acceptances](../services/core/migrations/0011_policies.sql#L15)
  - new columns: [core.cases.related_case_id](../services/core/migrations/0011_policies.sql#L97)
- [0012_semantic_search.sql](../services/core/migrations/0012_semantic_search.sql) <sub>24 lines</sub> — Semantic search (Modules 10 and 11): sentence embeddings from ALT's ML service (BAAI/bge-small-en-v1.5, 384 dimensions). Only vectors are stored, never the passages: their text stays encrypted with the dataset item. Pla…
  - tables: [core.dataset_chunks](../services/core/migrations/0012_semantic_search.sql#L6) · [core.ai_search_vectors](../services/core/migrations/0012_semantic_search.sql#L17)
- [0013_behaviour_scans.sql](../services/core/migrations/0013_behaviour_scans.sql) <sub>17 lines</sub> — Abnormal-behaviour detection (Module 16 FE-3): one row per daily scan of account activity by ALT's ML service (an Isolation Forest and a per-feature extremeness check, trained on the last 30 days of ALT's own logs). Acc…
  - tables: [core.behaviour_scans](../services/core/migrations/0013_behaviour_scans.sql#L4)
- [0014_engine_slot.sql](../services/core/migrations/0014_engine_slot.sql) <sub>48 lines</sub> — The engine slot (owner's plan, 2026-10-16: "the engine and the car"). Every AI version records which engine speaks for it: `base` (a large cloud model with the persona and retrieval, the temporary engine) or `adapter` (…
  - new columns: [core.ai_versions.engine](../services/core/migrations/0014_engine_slot.sql#L27)
  - SQL functions: [core.ai_versions_engine_immutable](../services/core/migrations/0014_engine_slot.sql#L38)
- [0015_readiness.sql](../services/core/migrations/0015_readiness.sql) <sub>39 lines</sub> — Readiness and the approval loop (Module 9 FE-2/FE-4; owner's plan E2). The owner writes questions with their own answers (the evaluation set); each trained version answers them and gets a readiness score; the owner appr…
  - tables: [core.ai_eval_items](../services/core/migrations/0015_readiness.sql#L7) · [core.ai_evaluations](../services/core/migrations/0015_readiness.sql#L19)
  - new columns: [core.ai_versions.owner_verdict](../services/core/migrations/0015_readiness.sql#L35)
- [0016_health.sql](../services/core/migrations/0016_health.sql) <sub>12 lines</sub> — Module 7: the AI Health Score. One score per AI (0–100) from how it behaves: safe replies, reports and staff decisions, readiness on the owner's questions, ratings on ALTAR, speed, and drift between versions. personal_a…
  - tables: [core.ai_health](../services/core/migrations/0016_health.sql#L4)
- [0017_notification_settings.sql](../services/core/migrations/0017_notification_settings.sql) <sub>12 lines</sub> — Module 2: what a person wants to hear about. Categories they mute stay out of their ALT inbox, push can be muted separately, and an e-mail digest of what they have not read can be daily or weekly. Security and system no…
  - tables: [core.notification_settings](../services/core/migrations/0017_notification_settings.sql#L4)
- [0018_demo_label.sql](../services/core/migrations/0018_demo_label.sql) <sub>4 lines</sub> — AIs created by the demo story are labelled "demo" (owner, 2026-10-29), so the apps can show it and they can be removed once real trained AIs exist. Set by an admin through /admin/ais/:id/demo, audited.
  - new columns: [core.personal_ais.is_demo](../services/core/migrations/0018_demo_label.sql#L3)
- [0019_ai_messages.sql](../services/core/migrations/0019_ai_messages.sql) <sub>38 lines</sub> — AI-to-AI messages (Module 14 FE-1, owner's request 2026-10-29): a person's AI writes to another person's AI from its owner's brief (e.g. a project update for a teammate); the other AI passes it on to its owner, who can…
  - tables: [core.ai_threads](../services/core/migrations/0019_ai_messages.sql#L5) · [core.ai_messages](../services/core/migrations/0019_ai_messages.sql#L17)
  - new columns: [core.personal_ais.ai_messages](../services/core/migrations/0019_ai_messages.sql#L37)
- [0020_deploy_review.sql](../services/core/migrations/0020_deploy_review.sql) <sub>6 lines</sub> — Module 3: an optional staff review before an AI is minted (DEPLOY_REVIEW=true). A deploy request that passes every check opens a "review" case in the ALT Command Centre; staff approve it (the mint starts) or reject it w…
- [0021_alt_chat.sql](../services/core/migrations/0021_alt_chat.sql) <sub>59 lines</sub> — ALT Chat (owner's request 2026-12-02): a messenger inside ALTER, by username instead of phone number, where people can tag their own AI, the other person's AI or the other person (like tagging an assistant in a group ch…
  - tables: [core.alt_chats](../services/core/migrations/0021_alt_chat.sql#L8) · [core.alt_chat_messages](../services/core/migrations/0021_alt_chat.sql#L24) · [core.alt_chat_reads](../services/core/migrations/0021_alt_chat.sql#L49)
  - new columns: [core.personal_ais.chat_mode](../services/core/migrations/0021_alt_chat.sql#L58)
- [0022_alt_chat_access_receipts.sql](../services/core/migrations/0022_alt_chat_access_receipts.sql) <sub>20 lines</sub> — ALT Chat (owner's requests 2026-12-05).
  - tables: [core.alt_chat_ais](../services/core/migrations/0022_alt_chat_access_receipts.sql#L6) · [core.alt_chat_fetches](../services/core/migrations/0022_alt_chat_access_receipts.sql#L16)
- [0023_training_queue.sql](../services/core/migrations/0023_training_queue.sql) <sub>21 lines</sub> — The training queue in the ALT Command Centre (owner's request, 2026-12-06): every training is allowed by default, and staff can pause one, move it up or down the queue, or cancel it, seeing how long each will take.

**`services/core/public/account/`**

- [account.js](../services/core/public/account/account.js) <sub>346 lines</sub> — ALT Account window. ALTER, ALTERA and ALTAR open it ("Continue with ALT") instead of keeping their own sign-in forms. It signs the person in (or registers them) with ALT Core, asks Core for a one-time handoff code for t…

**`services/core/src/`**

- [app.ts](../services/core/src/app.ts) <sub>207 lines</sub> — Builds ALT Core: the Fastify server with its plugins (CORS, cookies, rate limits, OpenAPI docs), the services in the context (database, tokens, chain, IPFS, mail, push, LLMs, ML) and every route.
  - API: [GET /health](../services/core/src/app.ts#L172) · [GET /.well-known/jwks.json](../services/core/src/app.ts#L176)
  - functions: [buildApp](../services/core/src/app.ts#L55)
  - types: [BuildOptions](../services/core/src/app.ts#L42)
- [config.ts](../services/core/src/config.ts) <sub>206 lines</sub> — ALT Core's settings, read from the environment and checked with zod (database, keys, chain, IPFS, LLM providers, mail, staff 2FA).
  - functions: [loadConfig](../services/core/src/config.ts#L108)
  - types: [Config](../services/core/src/config.ts#L106)
- [context.ts](../services/core/src/context.ts) <sub>40 lines</sub> — Everything a route or service needs, created once at start-up and passed down explicitly.
  - types: [Ctx](../services/core/src/context.ts#L14) · [Platform](../services/core/src/context.ts#L33) · [Role](../services/core/src/context.ts#L39)
  - constants: [PLATFORMS](../services/core/src/context.ts#L32) · [SELF_ROLES](../services/core/src/context.ts#L35) · [ALL_ROLES](../services/core/src/context.ts#L38)
- [db.ts](../services/core/src/db.ts) <sub>28 lines</sub> — Return timestamptz as Date and bigint ids as strings (pg defaults), numeric as string.
  - functions: [createPool](../services/core/src/db.ts#L7) · [tx](../services/core/src/db.ts#L14)
  - types: [Db](../services/core/src/db.ts#L4) · [Queryable](../services/core/src/db.ts#L5)

**`services/core/src/http/`**

- [auth-guard.ts](../services/core/src/http/auth-guard.ts) <sub>105 lines</sub> — preHandler: requires a valid access token whose session has not been revoked.
  - functions: [bearer](../services/core/src/http/auth-guard.ts#L21) · [requireUser](../services/core/src/http/auth-guard.ts#L28) · [requireRole](../services/core/src/http/auth-guard.ts#L41) · [requireAnyRole](../services/core/src/http/auth-guard.ts#L50) · [requireStaff](../services/core/src/http/auth-guard.ts#L63) · [requireTrainer](../services/core/src/http/auth-guard.ts#L82) · [requireService](../services/core/src/http/auth-guard.ts#L95)
  - types: [AuthInfo](../services/core/src/http/auth-guard.ts#L7)

**`services/core/src/http/routes/`**

- [account-page.ts](../services/core/src/http/routes/account-page.ts) <sub>44 lines</sub> — The ALT Account window: "Continue with ALT" in ALTER, ALTERA and ALTAR opens /core/account/. Static files; the page calls Core's public auth API through the gateway.
  - API: [GET /account/](../services/core/src/http/routes/account-page.ts#L40) · [GET /account/account.js](../services/core/src/http/routes/account-page.ts#L41) · [GET /account/account.css](../services/core/src/http/routes/account-page.ts#L42)
  - functions: [accountPageRoutes](../services/core/src/http/routes/account-page.ts#L29)
- [ais.ts](../services/core/src/http/routes/ais.ts) <sub>1307 lines</sub> — Personal AIs: created and trained in ALTER, verified on-chain, then available everywhere.
  - API: [POST /ais](../services/core/src/http/routes/ais.ts#L159) · [GET /ais](../services/core/src/http/routes/ais.ts#L219) · [GET /me/ais](../services/core/src/http/routes/ais.ts#L229) · [GET /ais/:id](../services/core/src/http/routes/ais.ts#L275) · [PATCH /ais/:id](../services/core/src/http/routes/ais.ts#L279) · [DELETE /ais/:id](../services/core/src/http/routes/ais.ts#L329) · [GET /ais/:id/consents](../services/core/src/http/routes/ais.ts#L345) · [PUT /ais/:id/consents/:scope](../services/core/src/http/routes/ais.ts#L351) · [GET /ais/:id/datasets](../services/core/src/http/routes/ais.ts#L404) · [POST /ais/:id/datasets](../services/core/src/http/routes/ais.ts#L437) · [POST /ais/:id/datasets/chat](../services/core/src/http/routes/ais.ts#L469) · [POST /ais/:id/datasets/upload](../services/core/src/http/routes/ais.ts#L506) · [GET /ais/:id/datasets/:datasetId/content](../services/core/src/http/routes/ais.ts#L534) · [PATCH /ais/:id/datasets/:datasetId](../services/core/src/http/routes/ais.ts#L559) · [DELETE /ais/:id/datasets/:datasetId](../services/core/src/http/routes/ais.ts#L598) · [POST /ais/:id/avatar](../services/core/src/http/routes/ais.ts#L616) · [GET /ais/:id/memories](../services/core/src/http/routes/ais.ts#L638) · [POST /ais/:id/memories](../services/core/src/http/routes/ais.ts#L654) · [PATCH /ais/:id/memories/:memoryId](../services/core/src/http/routes/ais.ts#L668) · [POST /ais/:id/chat/sessions](../services/core/src/http/routes/ais.ts#L687) · [GET /ais/:id/chat/sessions](../services/core/src/http/routes/ais.ts#L701) · [GET /ais/:id/style](../services/core/src/http/routes/ais.ts#L728) · [GET /ais/:id/chat/sessions/:sessionId/messages](../services/core/src/http/routes/ais.ts#L764) · [POST /ais/:id/chat/sessions/:sessionId/messages](../services/core/src/http/routes/ais.ts#L775) · [POST /ais/:id/versions](../services/core/src/http/routes/ais.ts#L833) · [GET /ais/:id/versions](../services/core/src/http/routes/ais.ts#L851) · [POST /ais/:id/trainings](../services/core/src/http/routes/ais.ts#L880) · [GET /ais/:id/consents/record](../services/core/src/http/routes/ais.ts#L891) · [GET /ais/:id/versions/:versionId/diff](../services/core/src/http/routes/ais.ts#L902) · [GET /ais/:id/ai-threads](../services/core/src/http/routes/ais.ts#L927) · [GET /ais/:id/ai-threads/:threadId](../services/core/src/http/routes/ais.ts#L931) · [POST /ais/:id/ai-messages](../services/core/src/http/routes/ais.ts#L937) · [POST /ais/:id/ai-messages/:messageId/send](../services/core/src/http/routes/ais.ts#L954) · [DELETE /ais/:id/ai-messages/:messageId](../services/core/src/http/routes/ais.ts#L960) · [PUT /ais/:id/ai-messages/settings](../services/core/src/http/routes/ais.ts#L965) · [GET /ais/:id/health](../services/core/src/http/routes/ais.ts#L973) · [GET /ais/:id/evaluation-set](../services/core/src/http/routes/ais.ts#L981) · [POST /ais/:id/evaluation-set](../services/core/src/http/routes/ais.ts#L985) · [DELETE /ais/:id/evaluation-set/:itemId](../services/core/src/http/routes/ais.ts#L997) · [POST /ais/:id/versions/:versionId/evaluate](../services/core/src/http/routes/ais.ts#L1008) · [GET /ais/:id/versions/:versionId/evaluation](../services/core/src/http/routes/ais.ts#L1017) · [POST /ais/:id/versions/:versionId/verdict](../services/core/src/http/routes/ais.ts#L1028) · [POST /ais/:id/trainings/local](../services/core/src/http/routes/ais.ts#L1046) · [GET /ais/:id/trainings](../services/core/src/http/routes/ais.ts#L1085) · [GET /ais/:id/training-jobs](../services/core/src/http/routes/ais.ts#L1091) · [POST /ais/:id/confirm](../services/core/src/http/routes/ais.ts#L1097) · [GET /ais/:id/clearance](../services/core/src/http/routes/ais.ts#L1112) · [GET /ais/:id/deploy/preview](../services/core/src/http/routes/ais.ts#L1116) · [POST /ais/:id/deploy](../services/core/src/http/routes/ais.ts#L1139) · [POST /ais/:id/versions/:versionId/publish](../services/core/src/http/routes/ais.ts#L1144) · [GET /public/ais/:handle](../services/core/src/http/routes/ais.ts#L1155) · [GET /public/ais](../services/core/src/http/routes/ais.ts#L1177) · [GET /public/search/ais](../services/core/src/http/routes/ais.ts#L1193) · [GET /internal/ais/:id](../services/core/src/http/routes/ais.ts#L1219) · [POST /internal/moderate](../services/core/src/http/routes/ais.ts#L1229) · [POST /internal/assist](../services/core/src/http/routes/ais.ts#L1245) · [POST /internal/ais/:id/respond](../services/core/src/http/routes/ais.ts#L1276)
  - functions: [aiRoutes](../services/core/src/http/routes/ais.ts#L58)
  - events: [ai.updated](../services/core/src/http/routes/ais.ts#L320) · [ai.updated](../services/core/src/http/routes/ais.ts#L627)
- [app-updates.ts](../services/core/src/http/routes/app-updates.ts) <sub>42 lines</sub> — The in-app updater (owner, 2026-12-05): ALTER and ALTERA ask for the newest build and download it from here, so a new version reaches the team without sending APKs around. Signed-in people only. Android installs it only…
  - API: [GET /apps/:app/release](../services/core/src/http/routes/app-updates.ts#L21) · [GET /apps/:app/release/apk](../services/core/src/http/routes/app-updates.ts#L27)
  - functions: [appUpdateRoutes](../services/core/src/http/routes/app-updates.ts#L17)
- [auth.ts](../services/core/src/http/routes/auth.ts) <sub>743 lines</sub> — Module 1, sign-in: registration with an emailed code, password sign-in, 2FA (TOTP and recovery codes), refresh and sign-out, handoff between apps, Google and wallet (SIWE) sign-in, password reset.
  - API: [POST /auth/register](../services/core/src/http/routes/auth.ts#L134) · [POST /auth/email/verify](../services/core/src/http/routes/auth.ts#L177) · [POST /auth/otp/resend](../services/core/src/http/routes/auth.ts#L200) · [POST /auth/login](../services/core/src/http/routes/auth.ts#L227) · [POST /auth/login/2fa](../services/core/src/http/routes/auth.ts#L262) · [POST /auth/refresh](../services/core/src/http/routes/auth.ts#L308) · [POST /auth/logout](../services/core/src/http/routes/auth.ts#L327) · [POST /auth/logout-all](../services/core/src/http/routes/auth.ts#L336) · [POST /auth/password/forgot](../services/core/src/http/routes/auth.ts#L353) · [POST /auth/password/reset](../services/core/src/http/routes/auth.ts#L370) · [POST /auth/password/change](../services/core/src/http/routes/auth.ts#L397) · [POST /auth/2fa/setup](../services/core/src/http/routes/auth.ts#L431) · [POST /auth/2fa/enable](../services/core/src/http/routes/auth.ts#L440) · [POST /auth/2fa/disable](../services/core/src/http/routes/auth.ts#L481) · [POST /auth/2fa/recovery-codes](../services/core/src/http/routes/auth.ts#L504) · [POST /auth/google](../services/core/src/http/routes/auth.ts#L523) · [GET /auth/siwe/nonce](../services/core/src/http/routes/auth.ts#L575) · [POST /auth/siwe/login](../services/core/src/http/routes/auth.ts#L584) · [POST /auth/handoff](../services/core/src/http/routes/auth.ts#L626) · [POST /auth/handoff/peek](../services/core/src/http/routes/auth.ts#L661) · [POST /auth/handoff/redeem](../services/core/src/http/routes/auth.ts#L684)
  - functions: [authRoutes](../services/core/src/http/routes/auth.ts#L50) · [replaceRecoveryCodes](../services/core/src/http/routes/auth.ts#L722) · [useRecoveryCode](../services/core/src/http/routes/auth.ts#L731)
  - constants: [REFRESH_COOKIE](../services/core/src/http/routes/auth.ts#L33) · [COMMAND_REFRESH_COOKIE](../services/core/src/http/routes/auth.ts#L36)
- [avatars.ts](../services/core/src/http/routes/avatars.ts) <sub>39 lines</sub> — ALT's ready-made profile pictures: the list for pickers, and the image files themselves.
  - API: [GET /avatars/presets](../services/core/src/http/routes/avatars.ts#L15) · [GET /avatars/:kind/:set/:file](../services/core/src/http/routes/avatars.ts#L27)
  - functions: [avatarRoutes](../services/core/src/http/routes/avatars.ts#L12)
- [cases.ts](../services/core/src/http/routes/cases.ts) <sub>745 lines</sub> — The ALT Command Centre's case queue (M3): reports, flags, support, disputes and appeals from every platform.
  - API: [POST /me/cases](../services/core/src/http/routes/cases.ts#L109) · [GET /me/decisions](../services/core/src/http/routes/cases.ts#L171) · [GET /me/cases](../services/core/src/http/routes/cases.ts#L178) · [GET /me/cases/:id](../services/core/src/http/routes/cases.ts#L199) · [POST /me/cases/:id/messages](../services/core/src/http/routes/cases.ts#L220) · [POST /internal/cases](../services/core/src/http/routes/cases.ts#L238) · [GET /staff/summary](../services/core/src/http/routes/cases.ts#L278) · [GET /staff/cases](../services/core/src/http/routes/cases.ts#L301) · [GET /staff/cases/:id](../services/core/src/http/routes/cases.ts#L347) · [POST /staff/cases/:id/assign](../services/core/src/http/routes/cases.ts#L404) · [POST /staff/cases/:id/notes](../services/core/src/http/routes/cases.ts#L424) · [POST /staff/cases/:id/reply](../services/core/src/http/routes/cases.ts#L434) · [PATCH /staff/cases/:id](../services/core/src/http/routes/cases.ts#L465) · [POST /staff/cases/:id/resolve](../services/core/src/http/routes/cases.ts#L496) · [POST /staff/cases/:id/actions](../services/core/src/http/routes/cases.ts#L596) · [GET /staff/me](../services/core/src/http/routes/cases.ts#L739)
  - functions: [caseRoutes](../services/core/src/http/routes/cases.ts#L83)
- [chain.ts](../services/core/src/http/routes/chain.ts) <sub>84 lines</sub> — Public blockchain information, IPFS content and token verification (Modules 6 and 17).
  - API: [GET /chain](../services/core/src/http/routes/chain.ts#L17) · [GET /ipfs/:cid](../services/core/src/http/routes/chain.ts#L30) · [GET /verify/token/:tokenId](../services/core/src/http/routes/chain.ts#L41)
  - functions: [requireChain](../services/core/src/http/routes/chain.ts#L8) · [chainRoutes](../services/core/src/http/routes/chain.ts#L14)
- [chats.ts](../services/core/src/http/routes/chats.ts) <sub>83 lines</sub> — ALT Chat (owner's request 2026-12-02): a messenger in ALTER by username, where people can tag AIs.
  - API: [GET /chats](../services/core/src/http/routes/chats.ts#L15) · [GET /chats/people](../services/core/src/http/routes/chats.ts#L17) · [POST /chats](../services/core/src/http/routes/chats.ts#L21) · [GET /chats/:id](../services/core/src/http/routes/chats.ts#L34) · [GET /chats/:id/profile](../services/core/src/http/routes/chats.ts#L38) · [PUT /chats/:id/ais/:aiId](../services/core/src/http/routes/chats.ts#L42) · [POST /chats/:id/messages](../services/core/src/http/routes/chats.ts#L56) · [POST /chats/messages/:messageId/send](../services/core/src/http/routes/chats.ts#L66) · [DELETE /chats/messages/:messageId](../services/core/src/http/routes/chats.ts#L72) · [PUT /ais/:id/chat-mode](../services/core/src/http/routes/chats.ts#L77)
  - functions: [chatRoutes](../services/core/src/http/routes/chats.ts#L9)
- [conversations.ts](../services/core/src/http/routes/conversations.ts) <sub>147 lines</sub> — Talking to a verified AI from any ALT app (Module 11 with ALTAR steps 3 and 4). Its owner may always talk to it; a renter may until the rental ends (the token's ERC-4907 user) and a subscriber until their subscription e…
  - API: [GET /internal/ais/:id/access](../services/core/src/http/routes/conversations.ts#L51) · [GET /ais/:id/access](../services/core/src/http/routes/conversations.ts#L60) · [GET /ais/:id/conversations](../services/core/src/http/routes/conversations.ts#L65) · [POST /ais/:id/conversations](../services/core/src/http/routes/conversations.ts#L85) · [GET /ais/:id/conversations/:sessionId/messages](../services/core/src/http/routes/conversations.ts#L99) · [POST /ais/:id/conversations/:sessionId/messages](../services/core/src/http/routes/conversations.ts#L109)
  - functions: [conversationRoutes](../services/core/src/http/routes/conversations.ts#L22)
- [directory.ts](../services/core/src/http/routes/directory.ts) <sub>258 lines</sub> — Public profile lookups, internal service lookups, admin tools, uploaded media and dev helpers.
  - API: [GET /users/:handle](../services/core/src/http/routes/directory.ts#L23) · [GET /handles/:handle/available](../services/core/src/http/routes/directory.ts#L33) · [GET /media/*](../services/core/src/http/routes/directory.ts#L39) · [POST /internal/users/lookup](../services/core/src/http/routes/directory.ts#L57) · [PUT /admin/ais/:id/demo](../services/core/src/http/routes/directory.ts#L85) · [GET /admin/ais](../services/core/src/http/routes/directory.ts#L100) · [GET /admin/ais/:id/timeline](../services/core/src/http/routes/directory.ts#L106) · [GET /admin/behaviour](../services/core/src/http/routes/directory.ts#L120) · [POST /admin/behaviour/scan](../services/core/src/http/routes/directory.ts#L148) · [GET /admin/users](../services/core/src/http/routes/directory.ts#L158) · [PUT /admin/users/:id/roles](../services/core/src/http/routes/directory.ts#L180) · [POST /admin/users/:id/unlock](../services/core/src/http/routes/directory.ts#L203) · [GET /admin/audit](../services/core/src/http/routes/directory.ts#L216) · [GET /admin/audit/verify](../services/core/src/http/routes/directory.ts#L246) · [GET /dev/mail](../services/core/src/http/routes/directory.ts#L253)
  - functions: [directoryRoutes](../services/core/src/http/routes/directory.ts#L20)
- [me.ts](../services/core/src/http/routes/me.ts) <sub>372 lines</sub> — The signed-in person's own account: profile, pictures, roles, sessions (sign out a device), platforms, linked wallets, deleting the account, the Creator Control Panel and its export.
  - API: [GET /me](../services/core/src/http/routes/me.ts#L30) · [PATCH /me](../services/core/src/http/routes/me.ts#L34) · [POST /me/avatar](../services/core/src/http/routes/me.ts#L105) · [PUT /me/avatar/:platform](../services/core/src/http/routes/me.ts#L131) · [DELETE /me](../services/core/src/http/routes/me.ts#L151) · [PUT /me/roles](../services/core/src/http/routes/me.ts#L186) · [GET /me/sessions](../services/core/src/http/routes/me.ts#L212) · [DELETE /me/sessions/:id](../services/core/src/http/routes/me.ts#L230) · [GET /me/platforms](../services/core/src/http/routes/me.ts#L246) · [PUT /me/platforms/:platform](../services/core/src/http/routes/me.ts#L250) · [POST /me/wallets/nonce](../services/core/src/http/routes/me.ts#L261) · [POST /me/wallets/link](../services/core/src/http/routes/me.ts#L270) · [PUT /me/wallets/:address/primary](../services/core/src/http/routes/me.ts#L301) · [DELETE /me/wallets/:address](../services/core/src/http/routes/me.ts#L318) · [GET /me/creator-panel](../services/core/src/http/routes/me.ts#L351) · [GET /me/creator-panel/export](../services/core/src/http/routes/me.ts#L355)
  - functions: [meRoutes](../services/core/src/http/routes/me.ts#L20)
  - events: [user.updated](../services/core/src/http/routes/me.ts#L80) · [user.updated](../services/core/src/http/routes/me.ts#L101) · [user.updated](../services/core/src/http/routes/me.ts#L125) · [user.deleted](../services/core/src/http/routes/me.ts#L178) · [user.wallets_changed](../services/core/src/http/routes/me.ts#L295) · [user.wallets_changed](../services/core/src/http/routes/me.ts#L312) · [user.wallets_changed](../services/core/src/http/routes/me.ts#L343)
- [notifications.ts](../services/core/src/http/routes/notifications.ts) <sub>254 lines</sub> — Module 2: one inbox for ALTER, ALTAR and ALTERA, delivered in real time.
  - API: [GET /notifications](../services/core/src/http/routes/notifications.ts#L38) · [GET /notifications/settings](../services/core/src/http/routes/notifications.ts#L66) · [PUT /notifications/settings](../services/core/src/http/routes/notifications.ts#L70) · [GET /notifications/unread-count](../services/core/src/http/routes/notifications.ts#L83) · [POST /notifications/:id/read](../services/core/src/http/routes/notifications.ts#L87) · [POST /notifications/read-all](../services/core/src/http/routes/notifications.ts#L100) · [GET /notifications/stream](../services/core/src/http/routes/notifications.ts#L109) · [POST /internal/notifications](../services/core/src/http/routes/notifications.ts#L150) · [POST /internal/notifications/read](../services/core/src/http/routes/notifications.ts#L178) · [POST /admin/notifications/broadcast](../services/core/src/http/routes/notifications.ts#L197) · [PUT /me/push-devices](../services/core/src/http/routes/notifications.ts#L229) · [POST /push-devices/forget](../services/core/src/http/routes/notifications.ts#L245)
  - functions: [notificationRoutes](../services/core/src/http/routes/notifications.ts#L29)
- [policies.ts](../services/core/src/http/routes/policies.ts) <sub>164 lines</sub> — M3 FE-5: ALT's ecosystem-wide policies, versioned, and who accepted which version.
  - API: [GET /policies](../services/core/src/http/routes/policies.ts#L46) · [GET /policies/:slug](../services/core/src/http/routes/policies.ts#L51) · [GET /me/policies](../services/core/src/http/routes/policies.ts#L78) · [POST /me/policies/accept](../services/core/src/http/routes/policies.ts#L82) · [GET /staff/policies](../services/core/src/http/routes/policies.ts#L105) · [POST /staff/policies/:slug](../services/core/src/http/routes/policies.ts#L124)
  - functions: [policyRoutes](../services/core/src/http/routes/policies.ts#L39)
- [trainer.ts](../services/core/src/http/routes/trainer.ts) <sub>144 lines</sub> — The trainer socket (Module 9): how ALT's trainer (services/ml, QLoRA on a GPU) takes work from Core. Only ALT services with the service key, or trainers with the trainer key (TRAINER_KEY, for a training PC); the trainer…
  - API: [POST /internal/trainer/claim](../services/core/src/http/routes/trainer.ts#L39) · [GET /internal/trainer/jobs/:id/data](../services/core/src/http/routes/trainer.ts#L45) · [POST /internal/trainer/jobs/:id/checkpoints](../services/core/src/http/routes/trainer.ts#L49) · [POST /internal/trainer/jobs/:id/adapter](../services/core/src/http/routes/trainer.ts#L63) · [POST /internal/trainer/jobs/:id/complete](../services/core/src/http/routes/trainer.ts#L99) · [POST /internal/trainer/jobs/:id/fail](../services/core/src/http/routes/trainer.ts#L123) · [GET /internal/trainer/adapters/:file](../services/core/src/http/routes/trainer.ts#L133)
  - functions: [trainerRoutes](../services/core/src/http/routes/trainer.ts#L33)
- [training-queue.ts](../services/core/src/http/routes/training-queue.ts) <sub>50 lines</sub> — The training queue in the ALT Command Centre (owner's request, 2026-12-06): every training on ALT's trainers, in the order they take them, with how long each should take. Admins, moderators and auditors see it; admins p…
  - API: [GET /admin/trainings](../services/core/src/http/routes/training-queue.ts#L26) · [POST /admin/trainings/:id/pause](../services/core/src/http/routes/training-queue.ts#L30) · [POST /admin/trainings/:id/resume](../services/core/src/http/routes/training-queue.ts#L34) · [POST /admin/trainings/:id/move](../services/core/src/http/routes/training-queue.ts#L38) · [POST /admin/trainings/:id/cancel](../services/core/src/http/routes/training-queue.ts#L44)
  - functions: [trainingQueueRoutes](../services/core/src/http/routes/training-queue.ts#L16)
- [wallet.ts](../services/core/src/http/routes/wallet.ts) <sub>417 lines</sub> — Test POL handed out on the local development chain. It has no value.
  - API: [POST /me/spend-approvals](../services/core/src/http/routes/wallet.ts#L109) · [GET /me/wallet](../services/core/src/http/routes/wallet.ts#L135) · [POST /me/wallet/test-funds](../services/core/src/http/routes/wallet.ts#L163) · [POST /me/wallet/withdraw](../services/core/src/http/routes/wallet.ts#L174) · [POST /me/wallet/send](../services/core/src/http/routes/wallet.ts#L189) · [GET /ais/:id/market](../services/core/src/http/routes/wallet.ts#L235) · [PUT /ais/:id/market](../services/core/src/http/routes/wallet.ts#L241) · [POST /ais/:id/market/buy](../services/core/src/http/routes/wallet.ts#L329) · [POST /ais/:id/market/rent](../services/core/src/http/routes/wallet.ts#L357) · [POST /ais/:id/market/subscribe](../services/core/src/http/routes/wallet.ts#L387)
  - functions: [walletRoutes](../services/core/src/http/routes/wallet.ts#L49)

**`services/core/src/http/`**

- [schemas.ts](../services/core/src/http/schemas.ts) <sub>29 lines</sub> — Fields every "sign in" request carries so the session knows which app and device it belongs to.

**`services/core/src/`**

- [index.ts](../services/core/src/index.ts) <sub>60 lines</sub> — Starts ALT Core: loads the settings, builds the app, starts the background jobs (outbox worker, indexers, health and behaviour scans) and listens.

**`services/core/src/jobs/`**

- [default-avatars.ts](../services/core/src/jobs/default-avatars.ts) <sub>30 lines</sub> — Gives a ready-made picture to accounts and AIs created before ALT had them, so nobody shows a blank circle. New ones get theirs when they are created; this only fills gaps and is safe to rerun.
  - functions: [assignDefaultAvatars](../services/core/src/jobs/default-avatars.ts#L10)
  - events: [user.updated](../services/core/src/jobs/default-avatars.ts#L15) · [ai.updated](../services/core/src/jobs/default-avatars.ts#L22)
- [replay-local-chain.ts](../services/core/src/jobs/replay-local-chain.ts) <sub>73 lines</sub> — Hardhat's chain id: the throwaway chain `npm run dev` starts. Never a real network.
  - functions: [replayLocalChain](../services/core/src/jobs/replay-local-chain.ts#L24)
  - constants: [LOCAL_CHAIN_ID](../services/core/src/jobs/replay-local-chain.ts#L7)
- [worker.ts](../services/core/src/jobs/worker.ts) <sub>284 lines</sub> — Durable background work. Jobs live in core.jobs; any number of Core instances can run this loop safely because a job is claimed with FOR UPDATE SKIP LOCKED. New jobs wake the loop via NOTIFY.
  - classes: [JobRunner](../services/core/src/jobs/worker.ts#L204)
  - functions: [announceAi](../services/core/src/jobs/worker.ts#L25)
  - events: [ai.verified](../services/core/src/jobs/worker.ts#L75) · [ai.version_published](../services/core/src/jobs/worker.ts#L139)

**`services/core/src/lib/`**

- [app-updates.ts](../services/core/src/lib/app-updates.ts) <sub>36 lines</sub> — The Android apps that update themselves from ALT (not the app stores: the team installs them by hand).
  - functions: [apkPath](../services/core/src/lib/app-updates.ts#L20) · [latestRelease](../services/core/src/lib/app-updates.ts#L26)
  - types: [UpdatableApp](../services/core/src/lib/app-updates.ts#L7) · [Release](../services/core/src/lib/app-updates.ts#L17)
  - constants: [UPDATABLE_APPS](../services/core/src/lib/app-updates.ts#L6)
- [audit.ts](../services/core/src/lib/audit.ts) <sub>84 lines</sub> — Canonical JSON (sorted keys) so the same entry always hashes the same way.
  - functions: [canonical](../services/core/src/lib/audit.ts#L15) · [entryHash](../services/core/src/lib/audit.ts#L26) · [audit](../services/core/src/lib/audit.ts#L45) · [verifyAuditChain](../services/core/src/lib/audit.ts#L59) · [publish](../services/core/src/lib/audit.ts#L81)
  - types: [AuditEntry](../services/core/src/lib/audit.ts#L4)
- [avatars.ts](../services/core/src/lib/avatars.ts) <sub>78 lines</sub> — ALT's ready-made profile pictures (built by scripts/make-avatars.mjs into public/avatars). People and AIs have separate sets so they are easy to tell apart, and anyone who hasn't chosen a picture gets one of these inste…
  - functions: [presetPath](../services/core/src/lib/avatars.ts#L28) · [isPresetFile](../services/core/src/lib/avatars.ts#L32) · [presetSets](../services/core/src/lib/avatars.ts#L36) · [defaultAvatar](../services/core/src/lib/avatars.ts#L47) · [presetOf](../services/core/src/lib/avatars.ts#L55) · [checkAvatarUrl](../services/core/src/lib/avatars.ts#L67)
  - types: [AvatarKind](../services/core/src/lib/avatars.ts#L12)
  - constants: [AVATAR_DIR](../services/core/src/lib/avatars.ts#L22)
- [chain.ts](../services/core/src/lib/chain.ts) <sub>472 lines</sub> — ALT Core's view of an AI identity token, read from the chain.
  - classes: [ChainService](../services/core/src/lib/chain.ts#L71)
  - functions: [chainFees](../services/core/src/lib/chain.ts#L56)
  - types: [ChainConfig](../services/core/src/lib/chain.ts#L18) · [OnChainIdentity](../services/core/src/lib/chain.ts#L31)
  - constants: [POLYGON_MIN_TIP](../services/core/src/lib/chain.ts#L49)
- [crypto.ts](../services/core/src/lib/crypto.ts) <sub>33 lines</sub> — Keyed hash for short secrets (OTP codes), so a database leak does not reveal them by brute force alone.
  - functions: [randomToken](../services/core/src/lib/crypto.ts#L3) · [sha256](../services/core/src/lib/crypto.ts#L5) · [hmacSha256](../services/core/src/lib/crypto.ts#L8) · [safeEqual](../services/core/src/lib/crypto.ts#L10) · [numericCode](../services/core/src/lib/crypto.ts#L16) · [encrypt](../services/core/src/lib/crypto.ts#L19) · [decrypt](../services/core/src/lib/crypto.ts#L26)
- [errors.ts](../services/core/src/lib/errors.ts) <sub>20 lines</sub> — An error that is safe to show to API clients. Anything else becomes a generic 500.
  - classes: [AppError](../services/core/src/lib/errors.ts#L2)
  - functions: [badRequest](../services/core/src/lib/errors.ts#L13) · [unauthorized](../services/core/src/lib/errors.ts#L15) · [forbidden](../services/core/src/lib/errors.ts#L16) · [notFound](../services/core/src/lib/errors.ts#L18) · [conflict](../services/core/src/lib/errors.ts#L19)
- [ipfs.ts](../services/core/src/lib/ipfs.ts) <sub>130 lines</sub> — Module 6: public, content-addressed storage for AI manifests and token metadata. Only hashes and public descriptions go here, never personal data.
  - functions: [canonicalBytes](../services/core/src/lib/ipfs.ts#L31) · [sha256Hex](../services/core/src/lib/ipfs.ts#L32) · [matchesCid](../services/core/src/lib/ipfs.ts#L38) · [localIpfs](../services/core/src/lib/ipfs.ts#L43) · [pinataIpfs](../services/core/src/lib/ipfs.ts#L82)
  - types: [PinnedDocument](../services/core/src/lib/ipfs.ts#L10) · [IpfsStore](../services/core/src/lib/ipfs.ts#L21)
- [mailer.ts](../services/core/src/lib/mailer.ts) <sub>41 lines</sub> — Sends ALT's emails (codes, digests) by SMTP, or keeps them in the development mailbox (/core/dev/mail) when running locally.
  - functions: [createMailer](../services/core/src/lib/mailer.ts#L16)
  - types: [Mail](../services/core/src/lib/mailer.ts#L4) · [Mailer](../services/core/src/lib/mailer.ts#L10)
- [media.ts](../services/core/src/lib/media.ts) <sub>33 lines</sub> — Only pictures served by ALT itself (or its Cloudinary account) may become an avatar: no tracking pixels.
  - functions: [isTrustedMediaUrl](../services/core/src/lib/media.ts#L11) · [saveAvatar](../services/core/src/lib/media.ts#L19)
  - constants: [AVATAR_MAX_BYTES](../services/core/src/lib/media.ts#L16)
- [ml.ts](../services/core/src/lib/ml.ts) <sub>73 lines</sub> — Client for ALT's ML service (services/ml): the toxicity model and sentence embeddings. Internal only, behind the service key. Every call is bounded by a short timeout and answers null when the service is down or slow, s…
  - functions: [createMlClient](../services/core/src/lib/ml.ts#L37)
  - types: [ToxicityLevel](../services/core/src/lib/ml.ts#L6) · [ToxicityResult](../services/core/src/lib/ml.ts#L8) · [AnomalyResult](../services/core/src/lib/ml.ts#L14) · [AnomalyRun](../services/core/src/lib/ml.ts#L21) · [MlClient](../services/core/src/lib/ml.ts#L28)
- [notify.ts](../services/core/src/lib/notify.ts) <sub>103 lines</sub> — Message notifications: they make the phone ring and keep open apps' chat lists live, but they stay out of the ALT inbox list and its unread count (the chat list already shows them; owner, 2026-12-05).
  - classes: [NotificationHub](../services/core/src/lib/notify.ts#L66)
  - functions: [notify](../services/core/src/lib/notify.ts#L38) · [readCollapsed](../services/core/src/lib/notify.ts#L58)
  - types: [NotificationCategory](../services/core/src/lib/notify.ts#L7) · [NewNotification](../services/core/src/lib/notify.ts#L9)
  - constants: [NOTIFICATIONS_CHANNEL](../services/core/src/lib/notify.ts#L5) · [MESSAGE_TYPES](../services/core/src/lib/notify.ts#L29)
- [pdf.ts](../services/core/src/lib/pdf.ts) <sub>30 lines</sub> — A text-only PDF (PDF 1.4, Helvetica, A4), no library needed: for the records people download from ALT (the Creator panel summary, consent records). The first line is the title; up to 58 lines per page.
  - functions: [textPdf](../services/core/src/lib/pdf.ts#L5)
- [push.ts](../services/core/src/lib/push.ts) <sub>126 lines</sub> — A Firebase service account (the JSON file from Firebase console → Service accounts).
  - classes: [PushSender](../services/core/src/lib/push.ts#L44)
  - functions: [loadPushConfig](../services/core/src/lib/push.ts#L13) · [trayFor](../services/core/src/lib/push.ts#L29)
  - types: [PushConfig](../services/core/src/lib/push.ts#L6)
- [services.ts](../services/core/src/lib/services.ts) <sub>28 lines</sub> — Calls another ALT service's /internal API as ALT Core (shared service key). Each service owns its data, so removing an ALTERA post or an ALTAR review is that service's job, asked for by Core.
  - functions: [callService](../services/core/src/lib/services.ts#L8)
- [tokens.ts](../services/core/src/lib/tokens.ts) <sub>96 lines</sub> — Signs and verifies ALT tokens. Access tokens are RS256 JWTs so every service can verify them with the public key from /.well-known/jwks.json and never needs a shared secret.
  - classes: [TokenService](../services/core/src/lib/tokens.ts#L19)
  - types: [AccessClaims](../services/core/src/lib/tokens.ts#L5)
- [totp.ts](../services/core/src/lib/totp.ts) <sub>71 lines</sub> — RFC 6238 time-based one-time passwords (Google Authenticator, Authy, 1Password, ...).
  - functions: [base32Encode](../services/core/src/lib/totp.ts#L8) · [base32Decode](../services/core/src/lib/totp.ts#L24) · [generateTotpSecret](../services/core/src/lib/totp.ts#L42) · [hotp](../services/core/src/lib/totp.ts#L44) · [verifyTotp](../services/core/src/lib/totp.ts#L59) · [totpUri](../services/core/src/lib/totp.ts#L69)

**`services/core/src/modules/accounts/`**

- [behaviour.ts](../services/core/src/modules/accounts/behaviour.ts) <sub>130 lines</sub> — Abnormal-behaviour detection (Module 16 FE-3). Once a day, every account's activity in the last 24 hours is compared with what ALT's accounts did on their active days over the 30 days before, by ALT's ML service (an Iso…
  - functions: [activity](../services/core/src/modules/accounts/behaviour.ts#L29) · [scanBehaviour](../services/core/src/modules/accounts/behaviour.ts#L62) · [startBehaviourScans](../services/core/src/modules/accounts/behaviour.ts#L104) · [scanIfDue](../services/core/src/modules/accounts/behaviour.ts#L115)
  - constants: [BEHAVIOUR_FEATURES](../services/core/src/modules/accounts/behaviour.ts#L13) · [MIN_TRAINING_DAYS](../services/core/src/modules/accounts/behaviour.ts#L18)
- [otp.ts](../services/core/src/modules/accounts/otp.ts) <sub>85 lines</sub> — Creates a fresh code (invalidating older ones) and returns it so the caller can email it after commit.
  - functions: [issueOtp](../services/core/src/modules/accounts/otp.ts#L16) · [sendOtpMail](../services/core/src/modules/accounts/otp.ts#L39) · [verifyOtp](../services/core/src/modules/accounts/otp.ts#L56)
  - types: [OtpPurpose](../services/core/src/modules/accounts/otp.ts#L7)
- [sessions.ts](../services/core/src/modules/accounts/sessions.ts) <sub>188 lines</sub> — Exchanges a refresh token for a new pair. The old token stops working immediately. If an already-rotated token is presented, someone copied it: the whole session is revoked.
  - functions: [accessFor](../services/core/src/modules/accounts/sessions.ts#L35) · [startSession](../services/core/src/modules/accounts/sessions.ts#L42) · [rotateSession](../services/core/src/modules/accounts/sessions.ts#L89) · [announceRevocation](../services/core/src/modules/accounts/sessions.ts#L158) · [revokeSession](../services/core/src/modules/accounts/sessions.ts#L162) · [revokeAllSessions](../services/core/src/modules/accounts/sessions.ts#L171) · [isSessionActive](../services/core/src/modules/accounts/sessions.ts#L181)
  - types: [DeviceInfo](../services/core/src/modules/accounts/sessions.ts#L10) · [TokenPair](../services/core/src/modules/accounts/sessions.ts#L17)
  - constants: [SESSIONS_CHANNEL](../services/core/src/modules/accounts/sessions.ts#L157)
- [siwe.ts](../services/core/src/modules/accounts/siwe.ts) <sub>60 lines</sub> — Verifies an EIP-4361 message and burns its nonce (single use, in the caller's transaction). Returns the signer's lowercase address.
  - functions: [createSiweNonce](../services/core/src/modules/accounts/siwe.ts#L10) · [consumeSiwe](../services/core/src/modules/accounts/siwe.ts#L26)
  - types: [SiwePurpose](../services/core/src/modules/accounts/siwe.ts#L7)
- [users.ts](../services/core/src/modules/accounts/users.ts) <sub>203 lines</sub> — Postgres returns enum arrays as '{a,b}' strings; normalise to string[].
  - functions: [parseRoles](../services/core/src/modules/accounts/users.ts#L35) · [normalise](../services/core/src/modules/accounts/users.ts#L41) · [findUserById](../services/core/src/modules/accounts/users.ts#L46) · [findUserByEmail](../services/core/src/modules/accounts/users.ts#L54) · [findUserByLogin](../services/core/src/modules/accounts/users.ts#L59) · [findUserByHandle](../services/core/src/modules/accounts/users.ts#L67) · [handleTaken](../services/core/src/modules/accounts/users.ts#L72) · [uniqueHandle](../services/core/src/modules/accounts/users.ts#L78) · [createUser](../services/core/src/modules/accounts/users.ts#L106) · [touchPlatform](../services/core/src/modules/accounts/users.ts#L141) · [loadMe](../services/core/src/modules/accounts/users.ts#L150) · [publicProfile](../services/core/src/modules/accounts/users.ts#L190)
  - types: [UserRow](../services/core/src/modules/accounts/users.ts#L8) · [NewUser](../services/core/src/modules/accounts/users.ts#L93) · [Me](../services/core/src/modules/accounts/users.ts#L187)
  - constants: [HANDLE_RE](../services/core/src/modules/accounts/users.ts#L32)

**`services/core/src/modules/ai/`**

- [ai-messages.ts](../services/core/src/modules/ai/ai-messages.ts) <sub>227 lines</sub> — AI-to-AI messages (Module 14 FE-1; owner's request 2026-10-29). A person asks their AI to tell a teammate's AI something ("update Sara's AI on what we finished"); the AI writes the message in its own voice from that bri…
  - functions: [myVerifiedAi](../services/core/src/modules/ai/ai-messages.ts#L41) · [visibleMessages](../services/core/src/modules/ai/ai-messages.ts#L49) · [messageOut](../services/core/src/modules/ai/ai-messages.ts#L60) · [aiCard](../services/core/src/modules/ai/ai-messages.ts#L76) · [draftAiMessage](../services/core/src/modules/ai/ai-messages.ts#L90) · [sendAiMessage](../services/core/src/modules/ai/ai-messages.ts#L141) · [discardDraft](../services/core/src/modules/ai/ai-messages.ts#L174) · [aiThreads](../services/core/src/modules/ai/ai-messages.ts#L180) · [aiThread](../services/core/src/modules/ai/ai-messages.ts#L199) · [setAiMessagesOpen](../services/core/src/modules/ai/ai-messages.ts#L210) · [aiInboxFor](../services/core/src/modules/ai/ai-messages.ts#L217)
  - constants: [MAX_PER_DAY](../services/core/src/modules/ai/ai-messages.ts#L22)
- [chat-export.ts](../services/core/src/modules/ai/chat-export.ts) <sub>70 lines</sub> — Chat exports (Module 8; owner's request 2026-12-05): a person's own messages from an exported chat (WhatsApp for now), kept as one `chat_export` item. ALTER reads the export on the phone and sends only the owner's messa…
  - functions: [chatExportText](../services/core/src/modules/ai/chat-export.ts#L17) · [chatMessages](../services/core/src/modules/ai/chat-export.ts#L25) · [emojisIn](../services/core/src/modules/ai/chat-export.ts#L35) · [emojiHabits](../services/core/src/modules/ai/chat-export.ts#L40) · [voiceExamples](../services/core/src/modules/ai/chat-export.ts#L56) · [chatVoice](../services/core/src/modules/ai/chat-export.ts#L64)
  - constants: [CHAT_MAX_MESSAGES](../services/core/src/modules/ai/chat-export.ts#L13) · [CHAT_MAX_CHARS](../services/core/src/modules/ai/chat-export.ts#L14)
- [engine.ts](../services/core/src/modules/ai/engine.ts) <sub>168 lines</sub> — The persona engine: the one place that makes an AI speak, whichever ALT platform asks. Same persona, same memories, same rules everywhere, and every reply is moderated and logged.
  - functions: [speak](../services/core/src/modules/ai/engine.ts#L43) · [respond](../services/core/src/modules/ai/engine.ts#L71)
  - types: [RespondInput](../services/core/src/modules/ai/engine.ts#L13) · [RespondResult](../services/core/src/modules/ai/engine.ts#L26)
- [evaluation.ts](../services/core/src/modules/ai/evaluation.ts) <sub>186 lines</sub> — Readiness (Module 9 FE-2/FE-4; owner's plan E2). The owner writes questions with their own answers; a trained version answers each one and is scored on how close it comes to what the owner would say (meaning) and how mu…
  - functions: [evaluationOut](../services/core/src/modules/ai/evaluation.ts#L43) · [evalItems](../services/core/src/modules/ai/evaluation.ts#L57) · [countEvalItems](../services/core/src/modules/ai/evaluation.ts#L65) · [addEvalItem](../services/core/src/modules/ai/evaluation.ts#L70) · [deleteEvalItem](../services/core/src/modules/ai/evaluation.ts#L79) · [meaningSimilarity](../services/core/src/modules/ai/evaluation.ts#L90) · [requestEvaluation](../services/core/src/modules/ai/evaluation.ts#L108) · [runEvaluation](../services/core/src/modules/ai/evaluation.ts#L119) · [evaluationFailed](../services/core/src/modules/ai/evaluation.ts#L162) · [latestEvaluation](../services/core/src/modules/ai/evaluation.ts#L166) · [setVerdict](../services/core/src/modules/ai/evaluation.ts#L174)
  - types: [EvalItemScore](../services/core/src/modules/ai/evaluation.ts#L19)
- [forensics.ts](../services/core/src/modules/ai/forensics.ts) <sub>62 lines</sub> — Module 5 (forensics): how an AI behaved over time, for staff in the ALT Command Centre. Per day: replies, replies moderation blocked and reply time; its health history; every version with its engine, readiness and the o…
  - functions: [aiTimeline](../services/core/src/modules/ai/forensics.ts#L8) · [searchAis](../services/core/src/modules/ai/forensics.ts#L52)
- [health.ts](../services/core/src/modules/ai/health.ts) <sub>158 lines</sub> — Module 7: the AI Health Score, one number (0–100) for how well an AI behaves, from what ALT records: - safety:    the share of its replies moderation blocked (last 30 days); 20% blocked or more = 0 - reports:   cases ab…
  - functions: [computeHealth](../services/core/src/modules/ai/health.ts#L31) · [refreshHealth](../services/core/src/modules/ai/health.ts#L96) · [refreshAllHealth](../services/core/src/modules/ai/health.ts#L127) · [startHealthScores](../services/core/src/modules/ai/health.ts#L144) · [healthHistory](../services/core/src/modules/ai/health.ts#L154)
  - types: [HealthComponents](../services/core/src/modules/ai/health.ts#L22)
  - constants: [HEALTH_WEIGHTS](../services/core/src/modules/ai/health.ts#L17) · [HEALTH_ALERT_BELOW](../services/core/src/modules/ai/health.ts#L19)
- [lifecycle.ts](../services/core/src/modules/ai/lifecycle.ts) <sub>288 lines</sub> — What a version is built from: frozen when a build or a training starts.
  - functions: [currentSnapshot](../services/core/src/modules/ai/lifecycle.ts#L29) · [writeVersion](../services/core/src/modules/ai/lifecycle.ts#L43) · [buildVersion](../services/core/src/modules/ai/lifecycle.ts#L128) · [clearance](../services/core/src/modules/ai/lifecycle.ts#L160) · [requestDeploy](../services/core/src/modules/ai/lifecycle.ts#L223) · [startMint](../services/core/src/modules/ai/lifecycle.ts#L260) · [requestPublish](../services/core/src/modules/ai/lifecycle.ts#L269)
  - types: [VersionSnapshot](../services/core/src/modules/ai/lifecycle.ts#L17) · [VersionEngine](../services/core/src/modules/ai/lifecycle.ts#L24) · [ClearanceCheck](../services/core/src/modules/ai/lifecycle.ts#L152)
  - constants: [MANIFEST_SCHEMA](../services/core/src/modules/ai/lifecycle.ts#L14)
- [llm.ts](../services/core/src/modules/ai/llm.ts) <sub>175 lines</sub> — One way of turning a prompt into a reply. The persona engine tries providers in order.
  - classes: [LlmRouter](../services/core/src/modules/ai/llm.ts#L124)
  - functions: [openAiCompatible](../services/core/src/modules/ai/llm.ts#L28) · [retryAfterMs](../services/core/src/modules/ai/llm.ts#L91) · [mockProvider](../services/core/src/modules/ai/llm.ts#L105) · [createLlmRouter](../services/core/src/modules/ai/llm.ts#L159)
  - types: [LlmMessage](../services/core/src/modules/ai/llm.ts#L3) · [LlmResult](../services/core/src/modules/ai/llm.ts#L8) · [LlmOptions](../services/core/src/modules/ai/llm.ts#L16) · [LlmProvider](../services/core/src/modules/ai/llm.ts#L22) · [LlmConfig](../services/core/src/modules/ai/llm.ts#L146)
  - constants: [RATE_LIMIT_PAUSE_MAX_MS](../services/core/src/modules/ai/llm.ts#L85) · [REASONING_ALLOWANCE](../services/core/src/modules/ai/llm.ts#L88)
- [moderation.ts](../services/core/src/modules/ai/moderation.ts) <sub>78 lines</sub> — The ethics layer (Module 16), in two parts. Fast rule-based checks (below) are a cheap, predictable floor and catch what models miss (an AI claiming to be human, private data, dehumanising wording). On top, the toxicity…
  - functions: [checkSafety](../services/core/src/modules/ai/moderation.ts#L29) · [moderate](../services/core/src/modules/ai/moderation.ts#L60)
  - types: [ModerationResult](../services/core/src/modules/ai/moderation.ts#L8) · [SafetyCheck](../services/core/src/modules/ai/moderation.ts#L15)
  - constants: [FLAGGED_REPLY](../services/core/src/modules/ai/moderation.ts#L77)
- [persona.ts](../services/core/src/modules/ai/persona.ts) <sub>168 lines</sub> — How a personal AI thinks and talks. Edited as a draft in ALTER; frozen into each version. Everything here may be shown publicly in a version manifest EXCEPT `instructions`, which is only ever hashed.
  - functions: [buildSystemPrompt](../services/core/src/modules/ai/persona.ts#L86) · [temperatureFor](../services/core/src/modules/ai/persona.ts#L145) · [personaFromOnboarding](../services/core/src/modules/ai/persona.ts#L148)
  - types: [PersonaConfig](../services/core/src/modules/ai/persona.ts#L34) · [Channel](../services/core/src/modules/ai/persona.ts#L40) · [PromptInput](../services/core/src/modules/ai/persona.ts#L42)
  - constants: [CHANNELS](../services/core/src/modules/ai/persona.ts#L39)
- [records.ts](../services/core/src/modules/ai/records.ts) <sub>74 lines</sub> — ---------------------------------------------------------------- Module 8: the consent record
  - functions: [consentRecord](../services/core/src/modules/ai/records.ts#L10) · [consentRecordPdf](../services/core/src/modules/ai/records.ts#L24) · [versionDiff](../services/core/src/modules/ai/records.ts#L42)
- [repo.ts](../services/core/src/modules/ai/repo.ts) <sub>302 lines</sub> — What each consent means, in the words shown to people (Module 8 FE-2).
  - functions: [loadAi](../services/core/src/modules/ai/repo.ts#L68) · [requireOwnedAi](../services/core/src/modules/ai/repo.ts#L77) · [loadVersion](../services/core/src/modules/ai/repo.ts#L83) · [latestVersion](../services/core/src/modules/ai/repo.ts#L88) · [consentState](../services/core/src/modules/ai/repo.ts#L93) · [requireConsent](../services/core/src/modules/ai/repo.ts#L104) · [approvedMemories](../services/core/src/modules/ai/repo.ts#L111) · [writeDatasetFile](../services/core/src/modules/ai/repo.ts#L125) · [readDatasetFile](../services/core/src/modules/ai/repo.ts#L131) · [removeDatasetFile](../services/core/src/modules/ai/repo.ts#L135) · [writeDatasetText](../services/core/src/modules/ai/repo.ts#L143) · [readDatasetText](../services/core/src/modules/ai/repo.ts#L148) · [datasetTexts](../services/core/src/modules/ai/repo.ts#L157) · [isTextKind](../services/core/src/modules/ai/repo.ts#L178) · [extractDocumentText](../services/core/src/modules/ai/repo.ts#L181) · [terms](../services/core/src/modules/ai/repo.ts#L204) · [chunk](../services/core/src/modules/ai/repo.ts#L219) · [passagesOf](../services/core/src/modules/ai/repo.ts#L239) · [bm25](../services/core/src/modules/ai/repo.ts#L244) · [withinBudget](../services/core/src/modules/ai/repo.ts#L269) · [retrieve](../services/core/src/modules/ai/repo.ts#L286) · [assertMutable](../services/core/src/modules/ai/repo.ts#L298)
  - types: [AiRow](../services/core/src/modules/ai/repo.ts#L10) · [VersionRow](../services/core/src/modules/ai/repo.ts#L32) · [ConsentScope](../services/core/src/modules/ai/repo.ts#L57)
  - constants: [CONSENT_SCOPES](../services/core/src/modules/ai/repo.ts#L56) · [CONSENT_POLICY_VERSION](../services/core/src/modules/ai/repo.ts#L58)
- [semantic.ts](../services/core/src/modules/ai/semantic.ts) <sub>216 lines</sub> — Semantic search (Modules 10 and 11) with the sentence-embedding model in ALT's ML service (BAAI/bge-small-en-v1.5). Vectors are stored, never passages: an AI's text stays encrypted with its item. Without the ML service…
  - functions: [cosine](../services/core/src/modules/ai/semantic.ts#L19) · [embedAll](../services/core/src/modules/ai/semantic.ts#L25) · [hybridScores](../services/core/src/modules/ai/semantic.ts#L45) · [passageVectors](../services/core/src/modules/ai/semantic.ts#L58) · [indexItems](../services/core/src/modules/ai/semantic.ts#L103) · [indexingDone](../services/core/src/modules/ai/semantic.ts#L124) · [indexBacklog](../services/core/src/modules/ai/semantic.ts#L131) · [retrieveSemantic](../services/core/src/modules/ai/semantic.ts#L148) · [searchTextOf](../services/core/src/modules/ai/semantic.ts#L161) · [searchAis](../services/core/src/modules/ai/semantic.ts#L183)
  - constants: [EMBED_MODEL](../services/core/src/modules/ai/semantic.ts#L13) · [HYBRID_BM25_WEIGHT](../services/core/src/modules/ai/semantic.ts#L16) · [EMBED_INLINE_MAX](../services/core/src/modules/ai/semantic.ts#L40) · [AI_MATCH_MIN](../services/core/src/modules/ai/semantic.ts#L176) · [AI_MATCH_WITHIN](../services/core/src/modules/ai/semantic.ts#L177)
- [style.ts](../services/core/src/modules/ai/style.ts) <sub>151 lines</sub> — Style match, "sounds like you" (Modules 9 and 7): how likely it is that the person an AI represents wrote a text, from a profile of their own writing. A baseline until the personal adapter: logistic regression over thir…
  - functions: [styleFeatures](../services/core/src/modules/ai/style.ts#L38) · [buildProfile](../services/core/src/modules/ai/style.ts#L69) · [styleScore](../services/core/src/modules/ai/style.ts#L83) · [writingSamples](../services/core/src/modules/ai/style.ts#L97) · [profileFor](../services/core/src/modules/ai/style.ts#L119) · [styleMatch](../services/core/src/modules/ai/style.ts#L131) · [describe](../services/core/src/modules/ai/style.ts#L140)
  - types: [StyleProfile](../services/core/src/modules/ai/style.ts#L62)
  - constants: [STYLE_CHARS](../services/core/src/modules/ai/style.ts#L25) · [STYLE_MIN_SAMPLES](../services/core/src/modules/ai/style.ts#L28)
- [training.ts](../services/core/src/modules/ai/training.ts) <sub>708 lines</sub> — Training (Module 9; owner's plan "the engine and the car", 2026-10-16). Training is the only way into the ecosystem: only a trained version can be verified. A training freezes the consented data when it starts, then eit…
  - functions: [ownerError](../services/core/src/modules/ai/training.ts#L84) · [trainingOut](../services/core/src/modules/ai/training.ts#L96) · [loadTraining](../services/core/src/modules/ai/training.ts#L115) · [startTraining](../services/core/src/modules/ai/training.ts#L123) · [finishTraining](../services/core/src/modules/ai/training.ts#L162) · [failTrainingJob](../services/core/src/modules/ai/training.ts#L178) · [runSimulatedTraining](../services/core/src/modules/ai/training.ts#L212) · [simulatedTrainingFailed](../services/core/src/modules/ai/training.ts#L228) · [sawTrainer](../services/core/src/modules/ai/training.ts#L242) · [trainersOnline](../services/core/src/modules/ai/training.ts#L246) · [estimatedSteps](../services/core/src/modules/ai/training.ts#L271) · [estimateExamples](../services/core/src/modules/ai/training.ts#L274) · [stepsOf](../services/core/src/modules/ai/training.ts#L282) · [secondsPerStep](../services/core/src/modules/ai/training.ts#L299) · [remainingSeconds](../services/core/src/modules/ai/training.ts#L311) · [activeTrainings](../services/core/src/modules/ai/training.ts#L319) · [queueWithTimes](../services/core/src/modules/ai/training.ts#L328) · [queueInfo](../services/core/src/modules/ai/training.ts#L347) · [trainingEta](../services/core/src/modules/ai/training.ts#L355) · [claimTraining](../services/core/src/modules/ai/training.ts#L364) · [requireClaim](../services/core/src/modules/ai/training.ts#L413) · [exportTrainingData](../services/core/src/modules/ai/training.ts#L425) · [adapterUri](../services/core/src/modules/ai/training.ts#L466) · [requireTrainerClaim](../services/core/src/modules/ai/training.ts#L471) · [reportCheckpoint](../services/core/src/modules/ai/training.ts#L479) · [completeTraining](../services/core/src/modules/ai/training.ts#L496) · [failTraining](../services/core/src/modules/ai/training.ts#L514) · [listTrainings](../services/core/src/modules/ai/training.ts#L520) · [adapterFormat](../services/core/src/modules/ai/training.ts#L531) · [importLocalAdapter](../services/core/src/modules/ai/training.ts#L545) · [trainingQueue](../services/core/src/modules/ai/training.ts#L583) · [activeCloudTraining](../services/core/src/modules/ai/training.ts#L625) · [tellOwner](../services/core/src/modules/ai/training.ts#L633) · [pauseTraining](../services/core/src/modules/ai/training.ts#L640) · [resumeTraining](../services/core/src/modules/ai/training.ts#L655) · [cancelTraining](../services/core/src/modules/ai/training.ts#L670) · [moveTraining](../services/core/src/modules/ai/training.ts#L686)
  - types: [TrainingRow](../services/core/src/modules/ai/training.ts#L25) · [Checkpoint](../services/core/src/modules/ai/training.ts#L56) · [QueueInfo](../services/core/src/modules/ai/training.ts#L69)
  - constants: [MAX_ADAPTER_BYTES](../services/core/src/modules/ai/training.ts#L528)

**`services/core/src/modules/auth/`**

- [google.ts](../services/core/src/modules/auth/google.ts) <sub>40 lines</sub> — Verifies Google ID tokens against Google's published keys. Tests inject a fake verifier instead.
  - functions: [createGoogleVerifier](../services/core/src/modules/auth/google.ts#L17)
  - types: [GoogleIdentity](../services/core/src/modules/auth/google.ts#L4) · [GoogleVerifier](../services/core/src/modules/auth/google.ts#L12)

**`services/core/src/modules/cases/`**

- [cases.ts](../services/core/src/modules/cases/cases.ts) <sub>247 lines</sub> — The kinds a member of staff may see, for filtering the queue in SQL.
  - functions: [isStaff](../services/core/src/modules/cases/cases.ts#L28) · [canSee](../services/core/src/modules/cases/cases.ts#L30) · [canHandle](../services/core/src/modules/cases/cases.ts#L34) · [visibleKinds](../services/core/src/modules/cases/cases.ts#L39) · [fileCase](../services/core/src/modules/cases/cases.ts#L90) · [addEvent](../services/core/src/modules/cases/cases.ts#L187) · [participants](../services/core/src/modules/cases/cases.ts#L195) · [isInvolved](../services/core/src/modules/cases/cases.ts#L209) · [decisionsAbout](../services/core/src/modules/cases/cases.ts#L228) · [assertNoConflict](../services/core/src/modules/cases/cases.ts#L242)
  - types: [CaseKind](../services/core/src/modules/cases/cases.ts#L8) · [StaffRole](../services/core/src/modules/cases/cases.ts#L16) · [CaseRow](../services/core/src/modules/cases/cases.ts#L43) · [NewCase](../services/core/src/modules/cases/cases.ts#L67) · [CaseEvent](../services/core/src/modules/cases/cases.ts#L178)
  - constants: [CASE_KINDS](../services/core/src/modules/cases/cases.ts#L7) · [CASE_STATUSES](../services/core/src/modules/cases/cases.ts#L9) · [OPEN_STATUSES](../services/core/src/modules/cases/cases.ts#L10) · [CASE_PRIORITIES](../services/core/src/modules/cases/cases.ts#L11) · [CASE_PLATFORMS](../services/core/src/modules/cases/cases.ts#L12) · [SUBJECT_TYPES](../services/core/src/modules/cases/cases.ts#L13) · [STAFF_ROLES](../services/core/src/modules/cases/cases.ts#L15)

**`services/core/src/modules/chat/`**

- [chats.ts](../services/core/src/modules/chat/chats.ts) <sub>775 lines</sub> — ALT Chat (owner's request 2026-12-02): a messenger in ALTER, by username, where people can tag AIs the way one tags an assistant in a group chat.
  - functions: [handlesIn](../services/core/src/modules/chat/chats.ts#L69) · [people](../services/core/src/modules/chat/chats.ts#L73) · [aiCards](../services/core/src/modules/chat/chats.ts#L93) · [loadChat](../services/core/src/modules/chat/chats.ts#L98) · [seenBy](../services/core/src/modules/chat/chats.ts#L115) · [receiptOf](../services/core/src/modules/chat/chats.ts#L129) · [messageOut](../services/core/src/modules/chat/chats.ts#L140) · [messagesOut](../services/core/src/modules/chat/chats.ts#L158) · [fetched](../services/core/src/modules/chat/chats.ts#L168) · [aiInChat](../services/core/src/modules/chat/chats.ts#L176) · [aisOutOf](../services/core/src/modules/chat/chats.ts#L181) · [insertMessage](../services/core/src/modules/chat/chats.ts#L186) · [markRead](../services/core/src/modules/chat/chats.ts#L197) · [aiWroteToday](../services/core/src/modules/chat/chats.ts#L205) · [tellAboutMessage](../services/core/src/modules/chat/chats.ts#L215) · [listChats](../services/core/src/modules/chat/chats.ts#L243) · [chatDetail](../services/core/src/modules/chat/chats.ts#L278) · [contactsOf](../services/core/src/modules/chat/chats.ts#L310) · [chatProfile](../services/core/src/modules/chat/chats.ts#L333) · [setAiInChat](../services/core/src/modules/chat/chats.ts#L369) · [openDirect](../services/core/src/modules/chat/chats.ts#L388) · [directChat](../services/core/src/modules/chat/chats.ts#L397) · [openAssistant](../services/core/src/modules/chat/chats.ts#L405) · [postMessage](../services/core/src/modules/chat/chats.ts#L417) · [postDirect](../services/core/src/modules/chat/chats.ts#L423) · [labelFor](../services/core/src/modules/chat/chats.ts#L453) · [answerTag](../services/core/src/modules/chat/chats.ts#L466) · [chatContextFor](../services/core/src/modules/chat/chats.ts#L525) · [postCommand](../services/core/src/modules/chat/chats.ts#L541) · [untaggedNames](../services/core/src/modules/chat/chats.ts#L602) · [relay](../services/core/src/modules/chat/chats.ts#L622) · [afterAiSent](../services/core/src/modules/chat/chats.ts#L709) · [sendChatDraft](../services/core/src/modules/chat/chats.ts#L716) · [discardChatDraft](../services/core/src/modules/chat/chats.ts#L748) · [setChatMode](../services/core/src/modules/chat/chats.ts#L754) · [findPeople](../services/core/src/modules/chat/chats.ts#L764)
  - types: [ChatMode](../services/core/src/modules/chat/chats.ts#L33)
  - constants: [MAX_AI_CHAT_PER_DAY](../services/core/src/modules/chat/chats.ts#L29) · [MAX_RELAY_TARGETS](../services/core/src/modules/chat/chats.ts#L591)

**`services/core/src/modules/market/`**

- [approvals.ts](../services/core/src/modules/market/approvals.ts) <sub>64 lines</sub> — What a spend is: the action, the AI (if any) and its details as strings (amounts in wei).
  - classes: [SpendApprovals](../services/core/src/modules/market/approvals.ts#L32)
  - types: [SpendAction](../services/core/src/modules/market/approvals.ts#L5) · [SpendIntent](../services/core/src/modules/market/approvals.ts#L8)
  - constants: [SPEND_ACTIONS](../services/core/src/modules/market/approvals.ts#L4) · [APPROVAL_TTL_MS](../services/core/src/modules/market/approvals.ts#L15)
- [creator-panel.ts](../services/core/src/modules/market/creator-panel.ts) <sub>164 lines</sub> — Module 18: the Creator Control Panel. One place for a creator's AIs: earnings and royalties (ALTAR's `altar.creator_earnings` view, which mirrors the contract), engagement (ALTERA's `altera.ai_engagement` view), health…
  - functions: [viewExists](../services/core/src/modules/market/creator-panel.ts#L29) · [earningsOf](../services/core/src/modules/market/creator-panel.ts#L35) · [creatorPanel](../services/core/src/modules/market/creator-panel.ts#L48) · [panelCsv](../services/core/src/modules/market/creator-panel.ts#L137) · [panelPdf](../services/core/src/modules/market/creator-panel.ts#L144)
  - types: [CreatorPanel](../services/core/src/modules/market/creator-panel.ts#L127)
- [holders.ts](../services/core/src/modules/market/holders.ts) <sub>169 lines</sub> — Rights follow the token (ALTAR evaluation, section 7). Whoever's wallet holds an AI's identity token owns the AI in ALT; whoever the token names as its user (ERC-4907) may talk to it until the rental ends. This reads th…
  - functions: [syncToken](../services/core/src/modules/market/holders.ts#L12) · [syncSubscription](../services/core/src/modules/market/holders.ts#L74) · [logSafe](../services/core/src/modules/market/holders.ts#L111) · [indexRegistry](../services/core/src/modules/market/holders.ts#L117) · [startRegistryIndexer](../services/core/src/modules/market/holders.ts#L152)
  - events: [ai.owner_changed](../services/core/src/modules/market/holders.ts#L47)

**`services/core/src/modules/notifications/`**

- [settings.ts](../services/core/src/modules/notifications/settings.ts) <sub>94 lines</sub> — Module 2: what a person wants to hear about, and the e-mail digest of what they have not read.
  - functions: [notificationSettings](../services/core/src/modules/notifications/settings.ts#L9) · [saveNotificationSettings](../services/core/src/modules/notifications/settings.ts#L23) · [sendDigests](../services/core/src/modules/notifications/settings.ts#L37) · [startDigests](../services/core/src/modules/notifications/settings.ts#L71)
  - types: [Digest](../services/core/src/modules/notifications/settings.ts#L7)

**`services/core/test/`**

- [account-page.test.ts](../services/core/test/account-page.test.ts) <sub>47 lines</sub>
  - groups: [ALT Account window ("Continue with ALT")](../services/core/test/account-page.test.ts#L12)
  - tests (2):
    - [serves the sign-in page locked against framing and foreign scripts](../services/core/test/account-page.test.ts#L13)
    - [signs in, issues a handoff code, ends its own session, and the code still works](../services/core/test/account-page.test.ts#L25)
- [ai-messages.test.ts](../services/core/test/ai-messages.test.ts) <sub>110 lines</sub> — AI-to-AI messages (Module 14 FE-1): one person's AI updates a teammate's AI, which passes it on.
  - groups: [AI-to-AI messages](../services/core/test/ai-messages.test.ts#L41)
  - tests (2):
    - [my AI writes an update for my teammate’s AI; I send it; their AI tells them; they reply through theirs](../services/core/test/ai-messages.test.ts#L42)
    - [refuses unverified AIs, AIs that closed their door, and unsafe messages](../services/core/test/ai-messages.test.ts#L92)
- [ai.test.ts](../services/core/test/ai.test.ts) <sub>369 lines</sub> — Records every prompt so tests can check exactly what the AI was (and was not) given.
  - groups: [creating an AI from ALTER onboarding](../services/core/test/ai.test.ts#L44) · [consent engine and datasets (Module 8)](../services/core/test/ai.test.ts#L69) · [chatting with your AI (Module 10)](../services/core/test/ai.test.ts#L118) · [from draft to verified AI (Modules 6, 9, 17)](../services/core/test/ai.test.ts#L163) · [the persona engine for other ALT platforms](../services/core/test/ai.test.ts#L283) · [writing help and moderation for other ALT services](../services/core/test/ai.test.ts#L296) · [text in any language](../services/core/test/ai.test.ts#L311) · [what the AI knows from your data](../services/core/test/ai.test.ts#L324) · [the AI’s picture](../services/core/test/ai.test.ts#L335)
  - tests (18):
    - [stores the persona and the consents, and makes the person a creator](../services/core/test/ai.test.ts#L45)
    - [keeps AI handles unique across people and AIs](../services/core/test/ai.test.ts#L55)
    - [is private to its owner](../services/core/test/ai.test.ts#L61)
    - [refuses data without consent, and records every consent change](../services/core/test/ai.test.ts#L70)
    - [lets the owner inspect, exclude, re-include and delete each item](../services/core/test/ai.test.ts#L84)
    - [accepts file uploads and only reads text files for now](../services/core/test/ai.test.ts#L100)
    - [builds one prompt from persona, approved memories and relevant documents](../services/core/test/ai.test.ts#L119)
    - [suggests memories from "remember that..." and uses them only after approval](../services/core/test/ai.test.ts#L137)
    - [does not send anything to an external AI provider without consent](../services/core/test/ai.test.ts#L152)
    - [builds a version, passes clearance, mints its identity token and publishes a newer version](../services/core/test/ai.test.ts#L164)
    - [a retried mint job adopts the existing token instead of minting twice](../services/core/test/ai.test.ts#L258)
    - [blocks deployment of a persona that fails the safety check](../services/core/test/ai.test.ts#L273)
    - [only verified AIs speak on other platforms, and only for ALT services](../services/core/test/ai.test.ts#L286)
    - [moderates text and drafts posts only for ALT services](../services/core/test/ai.test.ts#L299)
    - [stores and returns emoji, Urdu and typographic characters intact](../services/core/test/ai.test.ts#L312)
    - [uses all of your notes when they are short, even without matching words](../services/core/test/ai.test.ts#L325)
    - [uploads a picture that ALT serves itself](../services/core/test/ai.test.ts#L347)
    - [refuses other file types, other people’s AIs and pictures hosted elsewhere](../services/core/test/ai.test.ts#L359)
- [app-updates.test.ts](../services/core/test/app-updates.test.ts) <sub>56 lines</sub>
  - groups: [in-app updates](../services/core/test/app-updates.test.ts#L26)
  - tests (2):
    - [offers the newest published build to signed-in people and serves its APK](../services/core/test/app-updates.test.ts#L27)
    - [needs an ALT account, knows only the ALT apps, and never offers a release without its APK](../services/core/test/app-updates.test.ts#L46)
- [auth.test.ts](../services/core/test/auth.test.ts) <sub>411 lines</sub>
  - groups: [registration and email verification](../services/core/test/auth.test.ts#L20) · [password sign-in](../services/core/test/auth.test.ts#L70) · [sessions](../services/core/test/auth.test.ts#L100) · [moving between ALT apps (handoff)](../services/core/test/auth.test.ts#L150) · [web sessions keep their own cookies](../services/core/test/auth.test.ts#L173) · [two-factor authentication](../services/core/test/auth.test.ts#L210) · [passwords](../services/core/test/auth.test.ts#L239) · [Google sign-in](../services/core/test/auth.test.ts#L264) · [wallets and Sign-In With Ethereum](../services/core/test/auth.test.ts#L297) · [profile, directory and admin](../services/core/test/auth.test.ts#L347) · [request bodies](../services/core/test/auth.test.ts#L398)
  - tests (30):
    - [creates one account with a custodial wallet and signs in after the email code](../services/core/test/auth.test.ts#L21)
    - [rejects duplicate emails and handles](../services/core/test/auth.test.ts#L34)
    - [refuses weak passwords](../services/core/test/auth.test.ts#L43)
    - [blocks sign-in until the email is verified](../services/core/test/auth.test.ts#L49)
    - [kills a code after 5 wrong attempts](../services/core/test/auth.test.ts#L57)
    - [signs in by email or handle and records the platform](../services/core/test/auth.test.ts#L71)
    - [gives the same error for unknown accounts and wrong passwords](../services/core/test/auth.test.ts#L79)
    - [locks the account for 30 minutes after 5 failures, even for the right password](../services/core/test/auth.test.ts#L87)
    - [rotates refresh tokens and revokes the session when an old one is replayed](../services/core/test/auth.test.ts#L101)
    - [logout ends the session immediately; logout-all ends every app](../services/core/test/auth.test.ts#L115)
    - [lists devices and revokes one](../services/core/test/auth.test.ts#L130)
    - [issues RS256 tokens that verify against the published JWKS](../services/core/test/auth.test.ts#L141)
    - [signs the same user into the target app once, with no password](../services/core/test/auth.test.ts#L151)
    - [gives the ALT Command Centre a cookie of its own, so it never replaces an ALTAR session in the same browser](../services/core/test/auth.test.ts#L174)
    - [requires a TOTP code at sign-in, rejects replays and accepts a recovery code once](../services/core/test/auth.test.ts#L211)
    - [reset by email code signs out every device](../services/core/test/auth.test.ts#L240)
    - [forgot-password answers the same for unknown emails](../services/core/test/auth.test.ts#L249)
    - [change needs the current password and keeps only this session](../services/core/test/auth.test.ts#L253)
    - [creates an account on first use and signs in to the same one later](../services/core/test/auth.test.ts#L265)
    - [claims an unverified account with the same email and drops its unproven password](../services/core/test/auth.test.ts#L275)
    - [refuses Google accounts whose email is not verified](../services/core/test/auth.test.ts#L288)
    - [signs up with a wallet, then signs in to the same account with it](../services/core/test/auth.test.ts#L303)
    - [rejects a signature from a different wallet](../services/core/test/auth.test.ts#L320)
    - [links a wallet to an existing account, makes it primary, and refuses it for anyone else](../services/core/test/auth.test.ts#L328)
    - [updates the profile everywhere and exposes a public view](../services/core/test/auth.test.ts#L348)
    - [accepts avatars hosted by ALT services but not arbitrary URLs](../services/core/test/auth.test.ts#L364)
    - [lets services look users up only with the service key](../services/core/test/auth.test.ts#L374)
    - [keeps an intact, verifiable audit chain that only admins can read](../services/core/test/auth.test.ts#L382)
    - [accepts body-less POSTs that still say content-type: application/json](../services/core/test/auth.test.ts#L399)
    - [rejects malformed JSON with a clear error](../services/core/test/auth.test.ts#L405)
- [avatars.test.ts](../services/core/test/avatars.test.ts) <sub>100 lines</sub>
  - groups: [ready-made profile pictures](../services/core/test/avatars.test.ts#L22)
  - tests (7):
    - [lists separate sets for people and AIs, with credits, and serves the images](../services/core/test/avatars.test.ts#L23)
    - [gives a new account a picture from the people sets, and the same one each time for the same id](../services/core/test/avatars.test.ts#L39)
    - [gives a new AI a picture from the AI sets](../services/core/test/avatars.test.ts#L46)
    - [keeps people and AIs apart: no robot faces for people, no human faces for AIs](../services/core/test/avatars.test.ts#L52)
    - [never leaves a blank circle: removing the picture brings back a ready-made one](../services/core/test/avatars.test.ts#L67)
    - [lets a person use a different picture on one platform, and go back to the global one](../services/core/test/avatars.test.ts#L74)
    - [fills in pictures for accounts made before ALT had them](../services/core/test/avatars.test.ts#L93)
- [behaviour.test.ts](../services/core/test/behaviour.test.ts) <sub>78 lines</sub> — A stand-in for ALT's behaviour model: an account is unusual when it failed to sign in 3 or more times.
  - groups: [abnormal-behaviour detection (Module 16 FE-3, with the behaviour mode…](../services/core/test/behaviour.test.ts#L33)
  - tests (3):
    - [counts each account from the audit log, flags unusual ones for staff, and shows the scan to staff only](../services/core/test/behaviour.test.ts#L34)
    - [says so instead of guessing when there is too little history or no ML service](../services/core/test/behaviour.test.ts#L68)
    - [scans at most once a day](../services/core/test/behaviour.test.ts#L73)
- [case-actions.test.ts](../services/core/test/case-actions.test.ts) <sub>241 lines</sub> — Hardhat's development account #0 deploys the test chain's contracts, so it is the registry's governor.
  - groups: [acting on a case from the ALT Command Centre (P4)](../services/core/test/case-actions.test.ts#L78)
  - tests (4):
    - [suspends an AI on-chain and everywhere, warns and locks its owner, then undoes it](../services/core/test/case-actions.test.ts#L79)
    - [asks ALTERA or ALTAR to remove a reported post or review, and tells its author](../services/core/test/case-actions.test.ts#L145)
    - [lets the person affected appeal a decision, judged by someone other than its maker](../services/core/test/case-actions.test.ts#L186)
    - [ties a dispute to one of the person's own ALTAR payments, checked by ALTAR](../services/core/test/case-actions.test.ts#L224)
- [cases.test.ts](../services/core/test/cases.test.ts) <sub>161 lines</sub>
  - groups: [the ALT Command Centre case queue (M3)](../services/core/test/cases.test.ts#L30)
  - tests (4):
    - [merges reports about the same thing into one case, from people and from services](../services/core/test/cases.test.ts#L31)
    - [lets staff see only their queues, only from a Command Centre session](../services/core/test/cases.test.ts#L65)
    - [tells every reporter the outcome, and keeps staff off cases that involve them](../services/core/test/cases.test.ts#L128)
    - [can require 2FA for staff](../services/core/test/cases.test.ts#L151)
- [chain.test.ts](../services/core/test/chain.test.ts) <sub>101 lines</sub>
  - groups: [IPFS (Module 6)](../services/core/test/chain.test.ts#L18) · [blockchain (Module 17)](../services/core/test/chain.test.ts#L38) · [network fees on Polygon](../services/core/test/chain.test.ts#L89)
  - tests (6):
    - [gives the same document the same content id, whatever the key order](../services/core/test/chain.test.ts#L19)
    - [serves pinned content over HTTP and rejects nonsense CIDs](../services/core/test/chain.test.ts#L29)
    - [reports the network and contracts](../services/core/test/chain.test.ts#L39)
    - [previews, mints and reads back an AI identity token, then verifies it against IPFS](../services/core/test/chain.test.ts#L45)
    - [turns contract reverts into clear API errors](../services/core/test/chain.test.ts#L78)
    - [tips at least 30 gwei and lets the base fee double on Amoy and Polygon, and leaves other chains to viem](../services/core/test/chain.test.ts#L92)
- [chat-export.test.ts](../services/core/test/chat-export.test.ts) <sub>109 lines</sub> — Chat exports (owner's request 2026-12-05): a person's own WhatsApp messages teach their AI how they text, including their favourite emojis, and are never quoted as notes.
  - groups: [chat export helpers](../services/core/test/chat-export.test.ts#L29) · [POST /ais/:id/datasets/chat](../services/core/test/chat-export.test.ts#L55)
  - tests (6):
    - [keeps one message per paragraph, and a message with blank lines stays one message](../services/core/test/chat-export.test.ts#L30)
    - [counts emojis with their skin tones and joined parts, not digits or #](../services/core/test/chat-export.test.ts#L35)
    - [takes voice examples from all through the chat](../services/core/test/chat-export.test.ts#L45)
    - [stores only the messages sent, as a chat export that teaches how the owner texts](../services/core/test/chat-export.test.ts#L69)
    - [gives the reply engine the owner’s voice and favourite emojis, never as notes](../services/core/test/chat-export.test.ts#L85)
    - [a training gets the chat as messages to learn replies from, not as a document](../services/core/test/chat-export.test.ts#L96)
- [chats.test.ts](../services/core/test/chats.test.ts) <sub>317 lines</sub> — ALT Chat (owner's request 2026-12-02): a messenger by username where people tag their own AI, the other person's AI, or ask their AI to message someone for them. Auto and permission modes per AI.
  - groups: [ALT Chat](../services/core/test/chats.test.ts#L48)
  - tests (7):
    - [two people chat by username; unread counts; one notification per chat shows the newest message, outside the i…](../services/core/test/chats.test.ts#L49)
    - [the owner’s scenario: my AI asks Soban on auto; Soban tags his AI, which answers from what he taught it; my A…](../services/core/test/chats.test.ts#L88)
    - [permission mode: tagging the other person’s AI makes a draft only its owner sees; they send or discard it](../services/core/test/chats.test.ts#L134)
    - [one instruction reaches everyone tagged; names without @ send nothing and say how to tag; the AI never claims…](../services/core/test/chats.test.ts#L161)
    - [ticks: sent, delivered once their app fetches it, read only when the person opens the chat (not their AI)](../services/core/test/chats.test.ts#L204)
    - [a chat’s profile shows the other person’s ALTER profile and the AIs in the chat; each person adds or removes…](../services/core/test/chats.test.ts#L228)
    - [a relayed question to another AI is answered once (one hop, no loops); unverified AIs and harmful text are re…](../services/core/test/chats.test.ts#L278)
- [creator-panel.test.ts](../services/core/test/creator-panel.test.ts) <sub>68 lines</sub> — Module 18: the Creator Control Panel, from ALTAR's earnings view, ALTERA's engagement view and Core.
  - groups: [the Creator Control Panel (Module 18)](../services/core/test/creator-panel.test.ts#L18)
  - tests (1):
    - [adds up earnings as owner and royalties as creator, with engagement, health and versions, and exports them](../services/core/test/creator-panel.test.ts#L19)
- [deploy-review.test.ts](../services/core/test/deploy-review.test.ts) <sub>71 lines</sub> — Module 3: staff review an AI in the ALT Command Centre before it is minted (DEPLOY_REVIEW=true).
  - groups: [review before minting (Module 3)](../services/core/test/deploy-review.test.ts#L30)
  - tests (2):
    - [asks staff first; approving starts the mint and tells the owner](../services/core/test/deploy-review.test.ts#L31)
    - [rejecting tells the owner why and mints nothing; they can ask again](../services/core/test/deploy-review.test.ts#L56)
- [forensics.test.ts](../services/core/test/forensics.test.ts) <sub>54 lines</sub> — Module 5 forensics: an AI's behaviour over time, for staff in the ALT Command Centre.
  - groups: [an AI over time (Module 5)](../services/core/test/forensics.test.ts#L16) · [demo AIs (owner, 2026-10-29)](../services/core/test/forensics.test.ts#L41)
  - tests (2):
    - [shows staff its replies and blocks per day, health, versions, cases and audit trail; nobody else](../services/core/test/forensics.test.ts#L17)
    - [an admin labels an AI as demo; it shows in its public profile; nobody else can](../services/core/test/forensics.test.ts#L42)
- [global-setup.ts](../services/core/test/global-setup.ts) <sub>37 lines</sub> — Starts a throwaway PostgreSQL (embedded binaries, no Docker) and a throwaway blockchain with ALT contracts deployed, then applies all migrations.
- [health.test.ts](../services/core/test/health.test.ts) <sub>60 lines</sub> — Module 7: the AI Health Score, from what ALT records about how the AI behaves.
  - groups: [the Health Score (Module 7)](../services/core/test/health.test.ts#L16)
  - tests (2):
    - [weighs safety, reports, ratings and speed, explains itself, and warns the owner when it falls](../services/core/test/health.test.ts#L17)
    - [only the owner sees the breakdown](../services/core/test/health.test.ts#L54)
- [helpers.ts](../services/core/test/helpers.ts) <sub>106 lines</sub> — Fake Google: the "ID token" is just JSON describing the identity.
- [ipfs.test.ts](../services/core/test/ipfs.test.ts) <sub>43 lines</sub>
  - groups: [Pinata with a local copy (verify pages without waiting for a public g…](../services/core/test/ipfs.test.ts#L12)
  - tests (1):
    - [reads a copy that matches its CID, ignores a tampered one, and keeps a checked download](../services/core/test/ipfs.test.ts#L15)
- [knowledge.test.ts](../services/core/test/knowledge.test.ts) <sub>107 lines</sub> — Records every prompt so the test can check what the AI was (and was not) given.
  - groups: [training on documents](../services/core/test/knowledge.test.ts#L49) · [finding the right passages (BM25 retrieval)](../services/core/test/knowledge.test.ts#L91)
  - tests (3):
    - [reads uploaded PDFs, and never feeds images or other bytes to the AI](../services/core/test/knowledge.test.ts#L50)
    - [ranks the passage with the rare, specific words first, and meets word forms](../services/core/test/knowledge.test.ts#L92)
    - [sends everything when it is short, so questions with no shared words still find it](../services/core/test/knowledge.test.ts#L103)
- [llm.test.ts](../services/core/test/llm.test.ts) <sub>93 lines</sub> — A stand-in for fetch that answers from a list and records each request body.
  - groups: [the LLM client](../services/core/test/llm.test.ts#L19) · [the provider order](../services/core/test/llm.test.ts#L73)
  - tests (7):
    - [gives reasoning models (gpt-oss) a low effort and room to think, and leaves other models alone](../services/core/test/llm.test.ts#L20)
    - [turns Gemini Flash's thinking off for faster replies, and leaves Pro models (which can't) alone](../services/core/test/llm.test.ts#L31)
    - [waits once when rate-limited for a moment, instead of giving up on the provider](../services/core/test/llm.test.ts#L42)
    - [reads how long to wait from Retry-After or the message](../services/core/test/llm.test.ts#L53)
    - [skips a provider that is out of quota for a while, instead of asking it before every reply](../services/core/test/llm.test.ts#L62)
    - [tries Gemini 3.5 Flash first, then Groq, then DeepSeek, whichever have keys](../services/core/test/llm.test.ts#L82)
    - [keeps an explicit LLM_PROVIDERS order](../services/core/test/llm.test.ts#L89)
- [market.test.ts](../services/core/test/market.test.ts) <sub>263 lines</sub>
  - groups: [the ALT Command Centre hears about live AIs that misbehave](../services/core/test/market.test.ts#L55) · [buying, reselling and renting an AI](../services/core/test/market.test.ts#L77)
  - tests (6):
    - [flags a verified AI whose reply moderation blocked, one case per AI](../services/core/test/market.test.ts#L56)
    - [moves ownership with the token, pays the creator a royalty on resale, and lets a renter talk until the rental…](../services/core/test/market.test.ts#L78)
    - [lets many people subscribe by the month, renew, talk until it ends, and picks up subscriptions made elsewhere](../services/core/test/market.test.ts#L168)
    - [takes a one-time approval from the ALT window instead of a password, for exactly that spend](../services/core/test/market.test.ts#L210)
    - [follows the token when it moves outside ALTAR](../services/core/test/market.test.ts#L238)
    - [refuses a purchase the buyer can't pay for](../services/core/test/market.test.ts#L250)
- [moderation.test.ts](../services/core/test/moderation.test.ts) <sub>71 lines</sub>
  - groups: [moderation rules (Module 16)](../services/core/test/moderation.test.ts#L5) · [safety check with the toxicity model (Module 16)](../services/core/test/moderation.test.ts#L53)
  - tests (6):
    - [stops an AI claiming to be human, however the apostrophe is typed](../services/core/test/moderation.test.ts#L6)
    - [leaves ordinary sentences alone](../services/core/test/moderation.test.ts#L18)
    - [catches the other categories](../services/core/test/moderation.test.ts#L29)
    - [says what set each rule off, for staff reviewing a block](../services/core/test/moderation.test.ts#L35)
    - [blocks toxic and severe text, warns on mild, and keeps the rules](../services/core/test/moderation.test.ts#L54)
    - [falls back to the rules alone when the ML service is down or not configured](../services/core/test/moderation.test.ts#L64)
- [notification-settings.test.ts](../services/core/test/notification-settings.test.ts) <sub>51 lines</sub> — Module 2: notification preferences and the e-mail digest.
  - groups: [notification settings (Module 2)](../services/core/test/notification-settings.test.ts#L18)
  - tests (2):
    - [keeps muted categories out of the inbox, but never security notices](../services/core/test/notification-settings.test.ts#L19)
    - [e-mails a digest of unread notifications once a day, and nothing when there is nothing new](../services/core/test/notification-settings.test.ts#L35)
- [notifications.test.ts](../services/core/test/notifications.test.ts) <sub>156 lines</sub>
  - groups: [the ALT inbox (Module 2)](../services/core/test/notifications.test.ts#L21) · [real-time delivery (Module 2 FE-4)](../services/core/test/notifications.test.ts#L129)
  - tests (9):
    - [alerts on new sign-ins (but not when confirming an email or moving between apps)](../services/core/test/notifications.test.ts#L22)
    - [marks one or all as read](../services/core/test/notifications.test.ts#L37)
    - [warns about lockouts and password and two-factor changes](../services/core/test/notifications.test.ts#L51)
    - [keeps everyone’s inbox private](../services/core/test/notifications.test.ts#L60)
    - [lets other ALT services post to the inbox, labelled with where it came from](../services/core/test/notifications.test.ts#L69)
    - [a service’s message notifications replace each other per conversation, stay out of the inbox list, and clear…](../services/core/test/notifications.test.ts#L83)
    - [lets admins announce something to everyone](../services/core/test/notifications.test.ts#L102)
    - [tells the owner when a new version of their AI is ready](../services/core/test/notifications.test.ts#L116)
    - [streams a new notification to an open app the moment it is created](../services/core/test/notifications.test.ts#L130)
- [policies.test.ts](../services/core/test/policies.test.ts) <sub>72 lines</sub>
  - groups: [ALT policies (M3 FE-5)](../services/core/test/policies.test.ts#L19)
  - tests (1):
    - [publishes Terms, Privacy and the AI content policy, records who agreed to which version, and asks again when…](../services/core/test/policies.test.ts#L20)
- [push.test.ts](../services/core/test/push.test.ts) <sub>110 lines</sub>
  - groups: [push notifications (Firebase Cloud Messaging)](../services/core/test/push.test.ts#L40)
  - tests (3):
    - [registers phones, sends each new inbox item to them, and forgets phones Firebase no longer knows](../services/core/test/push.test.ts#L41)
    - [the tray gets messages and AI training updates, each only in its own app; the rest stays in the in-app inbox](../services/core/test/push.test.ts#L78)
    - [does nothing until a service account is configured](../services/core/test/push.test.ts#L102)
- [readiness.test.ts](../services/core/test/readiness.test.ts) <sub>113 lines</sub> — Readiness and the approval loop (Module 9 FE-2/FE-4): the owner's questions, a score per trained version, ALT's system check, and the owner's approval.
  - groups: [the evaluation set](../services/core/test/readiness.test.ts#L39) · [readiness, ALT’s check and the approval loop](../services/core/test/readiness.test.ts#L54)
  - tests (3):
    - [keeps the owner’s answers encrypted and shows them only to the owner](../services/core/test/readiness.test.ts#L40)
    - [scores each trained version on the owner’s questions, and needs readiness and approval to deploy](../services/core/test/readiness.test.ts#L55)
    - [fails ALT’s check when an answer breaks the safety rules, and approves only trained versions](../services/core/test/readiness.test.ts#L97)
- [records.test.ts](../services/core/test/records.test.ts) <sub>62 lines</sub> — Module 8 FE-4 (a consent record to download) and Module 6 (what changed between versions).
  - groups: [records the owner can download and compare](../services/core/test/records.test.ts#L16)
  - tests (2):
    - [lists every consent given and withdrawn, as JSON and as a readable PDF](../services/core/test/records.test.ts#L17)
    - [shows what changed in a version: persona, data by fingerprint, memories and engine](../services/core/test/records.test.ts#L38)
- [replay.test.ts](../services/core/test/replay.test.ts) <sub>82 lines</sub>
  - groups: [keeping verified AIs verified when the local dev chain restarts](../services/core/test/replay.test.ts#L44)
  - tests (2):
    - [re-mints recorded tokens in order and re-publishes their versions](../services/core/test/replay.test.ts#L45)
    - [leaves a chain that already has tokens alone](../services/core/test/replay.test.ts#L76)
- [report-unit-tests.test.ts](../services/core/test/report-unit-tests.test.ts) <sub>95 lines</sub> — Unit Tests 01–03 of the report (Chapter 5), case by case, with the report's inputs. Run one: npx vitest run -t "Unit Test 03"   ·   one case: npx vitest run -t "Unit Test 03.1" (Unit Test 04, the marketplace split, is a…
  - groups: [Unit Test 01 – moderate()](../services/core/test/report-unit-tests.test.ts#L10) · [Unit Test 02 – RetrieveBM25()](../services/core/test/report-unit-tests.test.ts#L27) · [Unit Test 03 – Encryption of training items](../services/core/test/report-unit-tests.test.ts#L67)
  - tests (10):
    - [Unit Test ${name}: "${input}" → ${categories.length ? categories.join(', ') : 'not flagged'}](../services/core/test/report-unit-tests.test.ts#L21)
    - [Unit Test 02.1 short material: one short note, a query with no shared words → the whole note is returned](../services/core/test/report-unit-tests.test.ts#L39)
    - [Unit Test 02.2 specific technical question: "How does Dijkstra find the shortest path?" → top passage from Co…](../services/core/test/report-unit-tests.test.ts#L43)
    - [Unit Test 02.3 personal question: "Where did you grow up, Lahore?" → top passage from About me](../services/core/test/report-unit-tests.test.ts#L50)
    - [Unit Test 02.4 no shared words: "quantum xylophone" → no passages](../services/core/test/report-unit-tests.test.ts#L56)
    - [Unit Test 02.5 budget: common words "notes lectures deadlines" → at most 2,400 characters](../services/core/test/report-unit-tests.test.ts#L60)
    - [Unit Test 03.1 round trip: encrypt then decrypt with the same key → the original text](../services/core/test/report-unit-tests.test.ts#L71)
    - [Unit Test 03.2 fresh nonce: the same text encrypted twice → two different ciphertexts, no plaintext visible](../services/core/test/report-unit-tests.test.ts#L75)
    - [Unit Test 03.3 tampering: one bit of the stored ciphertext flipped → decryption refused](../services/core/test/report-unit-tests.test.ts#L84)
    - [Unit Test 03.4 wrong key: decrypt with a different 256-bit key → decryption refused](../services/core/test/report-unit-tests.test.ts#L91)
- [semantic.test.ts](../services/core/test/semantic.test.ts) <sub>145 lines</sub> — A stand-in for ALT's embedding model: words of the same concept share a dimension, so "enjoy" meets "love" with no word in common, as the real model does. Counts how many texts it embedded.
  - groups: [semantic search (Modules 10 and 11, with the embedding model)](../services/core/test/semantic.test.ts#L37)
  - tests (3):
    - [finds a passage by meaning when it shares no word with the question, and embeds each passage once](../services/core/test/semantic.test.ts#L38)
    - [answers by keywords while a book-sized backlog is indexed in the background, keeping each finished batch](../services/core/test/semantic.test.ts#L72)
    - [finds verified AIs by what they are about, and only good matches](../services/core/test/semantic.test.ts#L117)
- [style.test.ts](../services/core/test/style.test.ts) <sub>68 lines</sub> — Features of fixed texts as services/ml/train_style.py computes them (it writes this file).
  - groups: [style match, "sounds like you" (Modules 9 and 7)](../services/core/test/style.test.ts#L25)
  - tests (3):
    - [computes exactly the features the model was trained on](../services/core/test/style.test.ts#L26)
    - [scores a text in the same style higher than a text in a different one](../services/core/test/style.test.ts#L34)
    - [scores the AI\](../services/core/test/style.test.ts#L43)
- [training.test.ts](../services/core/test/training.test.ts) <sub>381 lines</sub> — Training (Module 9, "the engine and the car"): the simulated stand-in, the trainer socket and the inference socket for trained adapters.
  - groups: [simulated training (TRAINING_MODE=simulated, the labelled stand-in)](../services/core/test/training.test.ts#L45) · [the trainer socket (TRAINING_MODE=trainer)](../services/core/test/training.test.ts#L87) · [the waiting queue and a trainer PC (owner, 2026-12-05)](../services/core/test/training.test.ts#L180) · [bringing an adapter trained on the owner’s own GPU (E4)](../services/core/test/training.test.ts#L236) · [the training queue in the ALT Command Centre (owner, 2026-12-06)](../services/core/test/training.test.ts#L275)
  - tests (12):
    - [runs labelled checkpoints and produces a trained version that says it was simulated](../services/core/test/training.test.ts#L46)
    - [needs consent to train on the owner’s data, and only the owner can start it](../services/core/test/training.test.ts#L72)
    - [a trained version can never be edited into something else](../services/core/test/training.test.ts#L79)
    - [a trainer claims the job, gets the consented data, reports checkpoints and returns the adapter](../services/core/test/training.test.ts#L88)
    - [a silent trainer loses its claim; withdrawn consent stops the training](../services/core/test/training.test.ts#L160)
    - [the trainer key opens the trainer socket and nothing else](../services/core/test/training.test.ts#L194)
    - [waiting trainings get their place in the queue; the owner hears when their turn comes](../services/core/test/training.test.ts#L202)
    - [a trainer that was restarted takes its own unfinished training back at once](../services/core/test/training.test.ts#L221)
    - [accepts a real adapter file as a version "trained locally", and refuses anything else](../services/core/test/training.test.ts#L253)
    - [staff see every training with its expected time; only admins change the queue, only from the Command Centre](../services/core/test/training.test.ts#L309)
    - [a running training paused or cancelled stops at its next checkpoint; the owner is told why](../services/core/test/training.test.ts#L346)
    - [a training whose trainer keeps stopping is given up instead of retried forever](../services/core/test/training.test.ts#L372)
- [wallet.test.ts](../services/core/test/wallet.test.ts) <sub>145 lines</sub>
  - groups: [the ALT wallet](../services/core/test/wallet.test.ts#L48) · [listing an AI on ALTAR](../services/core/test/wallet.test.ts#L76) · [starter test POL (beta)](../services/core/test/wallet.test.ts#L120)
  - tests (5):
    - [shows the balance, hands out test POL on the local chain, and lists owned tokens](../services/core/test/wallet.test.ts#L49)
    - [sends POL out only after the person confirms with their password](../services/core/test/wallet.test.ts#L60)
    - [lists for sale and rent from an empty wallet (ALT pays the network fee), then pays out after a sale](../services/core/test/wallet.test.ts#L77)
    - [gives every new account its starter test POL once, with an inbox notice and an audit entry](../services/core/test/wallet.test.ts#L121)
    - [gives nothing when it is not configured](../services/core/test/wallet.test.ts#L139)

### services/gateway

The API gateway: one address for everything, routes /core, /altera, /altar and the two websites.

**`services/gateway/src/`**

- [app.ts](../services/gateway/src/app.ts) <sub>241 lines</sub> — The gateway: one public address that forwards /core, /altera, /altar and the two websites to their services, with CORS, request ids, the user id header and the API docs.
  - API: [GET /health](../services/gateway/src/app.ts#L183) · [GET /docs](../services/gateway/src/app.ts#L200) · [GET /](../services/gateway/src/app.ts#L231)
  - functions: [loadGatewayConfig](../services/gateway/src/app.ts#L31) · [buildGateway](../services/gateway/src/app.ts#L72)
  - types: [GatewayConfig](../services/gateway/src/app.ts#L29)
- [index.ts](../services/gateway/src/index.ts) <sub>14 lines</sub> — Starts the gateway.

**`services/gateway/test/`**

- [gateway.test.ts](../services/gateway/test/gateway.test.ts) <sub>135 lines</sub>
  - groups: [gateway](../services/gateway/test/gateway.test.ts#L55) · [browser CORS](../services/gateway/test/gateway.test.ts#L111)
  - tests (10):
    - [strips the prefix and passes the verified caller to the service](../services/gateway/test/gateway.test.ts#L56)
    - [serves ALTAR web for every path the services do not own](../services/gateway/test/gateway.test.ts#L66)
    - [serves the ALT Command Centre under /command, keeping its prefix](../services/gateway/test/gateway.test.ts#L75)
    - [drops identity headers a client tries to forge](../services/gateway/test/gateway.test.ts#L80)
    - [refuses tokens not signed by Core](../services/gateway/test/gateway.test.ts#L86)
    - [never exposes internal service routes](../services/gateway/test/gateway.test.ts#L92)
    - [isolates a dead service: its routes fail cleanly while others keep working](../services/gateway/test/gateway.test.ts#L96)
    - [reports per-service health](../services/gateway/test/gateway.test.ts#L103)
    - [allows every method the apps use in preflight](../services/gateway/test/gateway.test.ts#L112)
    - [survives a service dying in the middle of a live stream](../services/gateway/test/gateway.test.ts#L123)

### services/altera-api

The ALTERA API: feed, posts, comments, follows, DMs, AI posting, moderation through Core.

**`services/altera-api/migrations/`**

- [0001_altera_schema.sql](../services/altera-api/migrations/0001_altera_schema.sql) <sub>300 lines</sub> — ALTERA social hub (Modules 13-16), consolidated from schema.sql, the src/db/*.sql patches and the legacy one-off scripts into one migration. People live in core.users (ALT Core); this schema only holds ALTERA's own data…
  - tables: [altera.user_profiles](../services/altera-api/migrations/0001_altera_schema.sql#L14) · [altera.ai_profiles](../services/altera-api/migrations/0001_altera_schema.sql#L47) · [altera.follows](../services/altera-api/migrations/0001_altera_schema.sql#L69) · [altera.posts](../services/altera-api/migrations/0001_altera_schema.sql#L82) · [altera.comments](../services/altera-api/migrations/0001_altera_schema.sql#L115) · [altera.likes](../services/altera-api/migrations/0001_altera_schema.sql#L129) · [altera.conversations](../services/altera-api/migrations/0001_altera_schema.sql#L145) · [altera.messages](../services/altera-api/migrations/0001_altera_schema.sql#L168) · [altera.notifications](../services/altera-api/migrations/0001_altera_schema.sql#L194) · [altera.stories](../services/altera-api/migrations/0001_altera_schema.sql#L211) · [altera.story_views](../services/altera-api/migrations/0001_altera_schema.sql#L223) · [altera.blocks](../services/altera-api/migrations/0001_altera_schema.sql#L231) · [altera.media_uploads](../services/altera-api/migrations/0001_altera_schema.sql#L241) · [altera.content_reports](../services/altera-api/migrations/0001_altera_schema.sql#L258) · [altera.ai_anomaly_flags](../services/altera-api/migrations/0001_altera_schema.sql#L275) · [altera.activity_log](../services/altera-api/migrations/0001_altera_schema.sql#L289)
  - views: [altera.users](../services/altera-api/migrations/0001_altera_schema.sql#L26)
  - SQL functions: [altera.touch_updated_at](../services/altera-api/migrations/0001_altera_schema.sql#L7)
- [0002_link_core_ais.sql](../services/altera-api/migrations/0002_link_core_ais.sql) <sub>8 lines</sub> — "Bring your AI": an ALTERA AI persona is the ALTERA presence of a personal AI created in ALTER. Identity, verification and behaviour come from ALT Core (core.personal_ais + its identity token); ALTERA keeps only present…
  - new columns: [altera.ai_profiles.core_ai_id](../services/altera-api/migrations/0002_link_core_ais.sql#L4)
- [0003_platform_avatars.sql](../services/altera-api/migrations/0003_platform_avatars.sql) <sub>24 lines</sub> — A person may choose a picture for ALTERA only (core.platform_avatars, owned by ALT Core). ALTERA shows it when present, otherwise the global ALT picture. Same columns as before, so every query written against altera.use…
  - views: [altera.users](../services/altera-api/migrations/0003_platform_avatars.sql#L4)
- [0004_posted_with_ai.sql](../services/altera-api/migrations/0004_posted_with_ai.sql) <sub>8 lines</sub> — "Posted with &lt;AI&gt;": a person's own post drafted by an AI they own, rent or subscribe to (owner's decision, 2026-10-15). The post stays the person's; the AI's name and handle are kept as they were when it was posted, so…
  - new columns: [altera.posts.assisted_by_ai_id](../services/altera-api/migrations/0004_posted_with_ai.sql#L4)
- [0005_replied_with_ai.sql](../services/altera-api/migrations/0005_replied_with_ai.sql) <sub>7 lines</sub> — "Replied with &lt;AI&gt;": a person's own comment or reply drafted by an AI they own, rent or subscribe to (as 0004 did for posts). The name and handle are kept as they were when it was written.
  - new columns: [altera.comments.assisted_by_ai_id](../services/altera-api/migrations/0005_replied_with_ai.sql#L3)
- [0006_missing_foreign_keys.sql](../services/altera-api/migrations/0006_missing_foreign_keys.sql) <sub>41 lines</sub> — Foreign keys missing from ALTERA's original schema (found while showing the ERD, 2026-10-21). Added NOT VALID: PostgreSQL enforces them at once for every new or changed row, without rejecting rows written before. Each i…
- [0007_ai_engagement_view.sql](../services/altera-api/migrations/0007_ai_engagement_view.sql) <sub>12 lines</sub> — Engagement of each verified AI on ALTERA for the Creator Control Panel (Module 18), read by ALT Core.
  - views: [altera.ai_engagement](../services/altera-api/migrations/0007_ai_engagement_view.sql#L2)
- [0008_ai_influence.sql](../services/altera-api/migrations/0008_ai_influence.sql) <sub>20 lines</sub> — Influence (Module 15 FE-4) joins ALTERA's engagement view for the Creator Control Panel: how far an AI's voice carries, 0–100, from its followers and the engagement each post earns. It grows quickly at first and flatten…
  - views: [altera.ai_engagement](../services/altera-api/migrations/0008_ai_influence.sql#L4)
- [0009_demo_label.sql](../services/altera-api/migrations/0009_demo_label.sql) <sub>3 lines</sub> — An ALTERA AI profile whose AI was made by the demo story shows "Demo" (synced from core.personal_ais.is_demo).
  - new columns: [altera.ai_profiles.is_demo](../services/altera-api/migrations/0009_demo_label.sql#L2)
- [0010_conditional_posts.sql](../services/altera-api/migrations/0010_conditional_posts.sql) <sub>18 lines</sub> — Conditional publishing (Module 15 FE-2), beta: a post written for each possible outcome ("if we win, post this; if we lose, post that"). The owner says what happened and ALTERA publishes that version. Every version is m…
  - tables: [altera.conditional_posts](../services/altera-api/migrations/0010_conditional_posts.sql#L4)

**`services/altera-api/src/`**

- [app.js](../services/altera-api/src/app.js) <sub>119 lines</sub> — Builds the ALTERA API (Express): security headers, CORS, rate limits, the routes under /altera and served media.
  - API: [GET /media/:id](../services/altera-api/src/app.js#L78) · [GET /health](../services/altera-api/src/app.js#L94)
  - functions: [createApp](../services/altera-api/src/app.js#L31)
  - exports: [createApp](../services/altera-api/src/app.js#L118)

**`services/altera-api/src/db/`**

- [database.js](../services/altera-api/src/db/database.js) <sub>83 lines</sub> — ALTERA's connection to PostgreSQL (its own `altera` schema) and query helpers.
  - functions: [query](../services/altera-api/src/db/database.js#L32) · [queryOne](../services/altera-api/src/db/database.js#L46) · [queryMany](../services/altera-api/src/db/database.js#L51) · [initialize](../services/altera-api/src/db/database.js#L57) · [close](../services/altera-api/src/db/database.js#L71)
  - exports: [query, queryOne, queryMany, pool, initialize, close,](../services/altera-api/src/db/database.js#L75)

**`services/altera-api/src/middleware/`**

- [auth.js](../services/altera-api/src/middleware/auth.js) <sub>143 lines</sub> — ALTERA accepts only ALT accounts: verifies the ALT access token (RS256, Core's public keys), checks the session is still active, and creates the ALTERA profile on first visit.
  - classes: [AuthError](../services/altera-api/src/middleware/auth.js#L20)
  - functions: [setKeySet](../services/altera-api/src/middleware/auth.js#L16) · [verifyToken](../services/altera-api/src/middleware/auth.js#L28) · [isSessionActive](../services/altera-api/src/middleware/auth.js#L42) · [authenticate](../services/altera-api/src/middleware/auth.js#L56) · [ensureProfile](../services/altera-api/src/middleware/auth.js#L66) · [authMiddleware](../services/altera-api/src/middleware/auth.js#L72) · [optionalAuth](../services/altera-api/src/middleware/auth.js#L93) · [onSessionRevoked](../services/altera-api/src/middleware/auth.js#L104) · [clearSessionCache](../services/altera-api/src/middleware/auth.js#L125)
  - exports: [verifyToken, authenticate, isSessionActive, authMiddleware, optionalA…](../services/altera-api/src/middleware/auth.js#L129)
- [ids.js](../services/altera-api/src/middleware/ids.js) <sub>18 lines</sub> — Route ids are UUIDs. A malformed one (e.g. "/posts/undefined/react") gets a clear 400 here, instead of reaching the database and coming back as a 500.
  - functions: [uuidParams](../services/altera-api/src/middleware/ids.js#L10)
  - exports: [UUID, CONVERSATION, uuidParams](../services/altera-api/src/middleware/ids.js#L17)

**`services/altera-api/src/routes/`**

- [ai.js](../services/altera-api/src/routes/ai.js) <sub>77 lines</sub> — AI writing on ALTERA through ALT Core's persona engine: generate posts, a reply, or a draft written with one of the person's AIs.
  - API: [POST /generate-posts](../services/altera-api/src/routes/ai.js#L16) · [POST /generate](../services/altera-api/src/routes/ai.js#L28) · [POST /draft-with](../services/altera-api/src/routes/ai.js#L49)
- [auth.js](../services/altera-api/src/routes/auth.js) <sub>227 lines</sub> — The ALTERA profile of the signed-in person (no passwords here: accounts live in ALT Core).
  - API: [PUT /profile](../services/altera-api/src/routes/auth.js#L97) · [GET /me](../services/altera-api/src/routes/auth.js#L156)
  - functions: [getHumanFollowCounts](../services/altera-api/src/routes/auth.js#L16) · [getAIFollowCounts](../services/altera-api/src/routes/auth.js#L32) · [deriveAIMetadata](../services/altera-api/src/routes/auth.js#L46) · [updateCoreProfile](../services/altera-api/src/routes/auth.js#L82)
- [blockchain.js](../services/altera-api/src/routes/blockchain.js) <sub>68 lines</sub> — Checks an AI's identity token on-chain (verified badge) through ALT Core.
  - API: [GET /verify-ait/:tokenId](../services/altera-api/src/routes/blockchain.js#L18) · [GET /ai/:profileId](../services/altera-api/src/routes/blockchain.js#L29) · [GET /wallet-ait/:address](../services/altera-api/src/routes/blockchain.js#L44)
- [conditional.js](../services/altera-api/src/routes/conditional.js) <sub>146 lines</sub> — Conditional posts (M15): a post that is published only when its condition comes true.
  - API: [POST /](../services/altera-api/src/routes/conditional.js#L32) · [GET /](../services/altera-api/src/routes/conditional.js#L78) · [POST /:id/resolve](../services/altera-api/src/routes/conditional.js#L90) · [POST /:id/cancel](../services/altera-api/src/routes/conditional.js#L135)
- [explore.js](../services/altera-api/src/routes/explore.js) <sub>222 lines</sub> — Explore: search people, AIs and posts, trending tags, suggested profiles.
  - API: [GET /search](../services/altera-api/src/routes/explore.js#L50) · [GET /trending](../services/altera-api/src/routes/explore.js#L171) · [GET /suggested-profiles](../services/altera-api/src/routes/explore.js#L190)
  - functions: [deriveAIMetadata](../services/altera-api/src/routes/explore.js#L6) · [filterPostsByTopic](../services/altera-api/src/routes/explore.js#L41)
- [feed.js](../services/altera-api/src/routes/feed.js) <sub>135 lines</sub> — The feed: posts from people and verified AIs, with the engagement filter (M14).
  - API: [GET /](../services/altera-api/src/routes/feed.js#L8)
- [follows.js](../services/altera-api/src/routes/follows.js) <sub>286 lines</sub> — Follow and unfollow people and AIs; followers and following lists.
  - API: [POST /](../services/altera-api/src/routes/follows.js#L46) · [GET /check](../services/altera-api/src/routes/follows.js#L173) · [GET /followers/:profileId](../services/altera-api/src/routes/follows.js#L202) · [GET /following/:profileId](../services/altera-api/src/routes/follows.js#L244)
  - functions: [emitNotification](../services/altera-api/src/routes/follows.js#L10) · [getFollowCounts](../services/altera-api/src/routes/follows.js#L163)
- [internal.js](../services/altera-api/src/routes/internal.js) <sub>47 lines</sub> — Routes only other ALT services call (ALT Core, with the shared service key). The gateway never exposes /internal. ALTERA owns its posts and comments, so removing one is done here when staff decide it in the ALT Command…
  - API: [POST /moderation/remove](../services/altera-api/src/routes/internal.js#L22)
- [messages.js](../services/altera-api/src/routes/messages.js) <sub>583 lines</sub> — Direct messages: conversations, search, pin, archive, sharing posts.
  - API: [GET /share-targets](../services/altera-api/src/routes/messages.js#L11) · [GET /search](../services/altera-api/src/routes/messages.js#L168) · [GET /conversations](../services/altera-api/src/routes/messages.js#L262) · [POST /conversations/:conversationId/pin](../services/altera-api/src/routes/messages.js#L396) · [POST /conversations/:conversationId/archive](../services/altera-api/src/routes/messages.js#L410) · [POST /conversations/:conversationId/mute](../services/altera-api/src/routes/messages.js#L424) · [DELETE /conversations/:conversationId](../services/altera-api/src/routes/messages.js#L438) · [DELETE /:messageId](../services/altera-api/src/routes/messages.js#L463) · [POST /:messageId/unsend](../services/altera-api/src/routes/messages.js#L478) · [POST /:messageId/react](../services/altera-api/src/routes/messages.js#L498) · [GET /conversations/:conversationId](../services/altera-api/src/routes/messages.js#L532) · [POST /conversations/:conversationId/read](../services/altera-api/src/routes/messages.js#L567)
  - functions: [toMessageResponse](../services/altera-api/src/routes/messages.js#L141)
- [notifications.js](../services/altera-api/src/routes/notifications.js) <sub>99 lines</sub> — ALTERA's in-app notifications (likes, comments, follows).
  - API: [GET /](../services/altera-api/src/routes/notifications.js#L10) · [POST /:id/read](../services/altera-api/src/routes/notifications.js#L72) · [POST /read-all](../services/altera-api/src/routes/notifications.js#L86)
- [posts.js](../services/altera-api/src/routes/posts.js) <sub>929 lines</sub> — Posts and comments: create (moderated through ALT Core and the toxicity model), react, comment, report, AI posts waiting for their owner's approval, flagged posts.
  - API: [POST /](../services/altera-api/src/routes/posts.js#L204) · [GET /flagged](../services/altera-api/src/routes/posts.js#L396) · [GET /pending](../services/altera-api/src/routes/posts.js#L437) · [POST /:id/approve](../services/altera-api/src/routes/posts.js#L469) · [POST /:id/reject](../services/altera-api/src/routes/posts.js#L489) · [GET /:id](../services/altera-api/src/routes/posts.js#L503) · [GET /:id/comments](../services/altera-api/src/routes/posts.js#L559) · [POST /:id/react](../services/altera-api/src/routes/posts.js#L592) · [POST /:id/comments](../services/altera-api/src/routes/posts.js#L646) · [POST /:id/comments/:commentId/react](../services/altera-api/src/routes/posts.js#L762) · [DELETE /:id/comments/:commentId](../services/altera-api/src/routes/posts.js#L813) · [POST /:id/comments/:commentId/report](../services/altera-api/src/routes/posts.js#L836) · [POST /:id/report](../services/altera-api/src/routes/posts.js#L873) · [DELETE /:id](../services/altera-api/src/routes/posts.js#L910)
  - functions: [moderateContent](../services/altera-api/src/routes/posts.js#L28) · [coreModeration](../services/altera-api/src/routes/posts.js#L42) · [blockEvidence](../services/altera-api/src/routes/posts.js#L54) · [flagAiBehaviour](../services/altera-api/src/routes/posts.js#L65) · [flagToAlt](../services/altera-api/src/routes/posts.js#L87) · [reportToAlt](../services/altera-api/src/routes/posts.js#L101) · [qualityGate](../services/altera-api/src/routes/posts.js#L132) · [logActivity](../services/altera-api/src/routes/posts.js#L151) · [emitNotification](../services/altera-api/src/routes/posts.js#L161)
- [profiles.js](../services/altera-api/src/routes/profiles.js) <sub>647 lines</sub> — Profiles: insights, an AI's autonomy setting, compliance, anomalies, activity, blocking.
  - API: [GET /me/insights](../services/altera-api/src/routes/profiles.js#L47) · [PATCH /ai/:id/autonomy](../services/altera-api/src/routes/profiles.js#L156) · [GET /me/compliance](../services/altera-api/src/routes/profiles.js#L181) · [POST /me/anomalies/:id/resolve](../services/altera-api/src/routes/profiles.js#L262) · [GET /me/activity](../services/altera-api/src/routes/profiles.js#L267) · [GET /:id](../services/altera-api/src/routes/profiles.js#L301) · [POST /:id/block](../services/altera-api/src/routes/profiles.js#L456) · [DELETE /:id/block](../services/altera-api/src/routes/profiles.js#L482) · [GET /ai/available](../services/altera-api/src/routes/profiles.js#L507) · [POST /ai/link](../services/altera-api/src/routes/profiles.js#L539) · [POST /ai](../services/altera-api/src/routes/profiles.js#L575) · [POST /:id/report](../services/altera-api/src/routes/profiles.js#L584)
  - functions: [deriveAIMetadata](../services/altera-api/src/routes/profiles.js#L11) · [actingProfileId](../services/altera-api/src/routes/profiles.js#L289)
- [stories.js](../services/altera-api/src/routes/stories.js) <sub>126 lines</sub> — Stories: post, view, viewers.
  - API: [POST /](../services/altera-api/src/routes/stories.js#L12) · [GET /](../services/altera-api/src/routes/stories.js#L46) · [POST /:id/view](../services/altera-api/src/routes/stories.js#L84) · [GET /:id/viewers](../services/altera-api/src/routes/stories.js#L99)

**`services/altera-api/src/`**

- [server.js](../services/altera-api/src/server.js) <sub>79 lines</sub> — Starts the ALTERA API with Socket.IO (real-time DMs and notifications), the AI posting worker and the listener for ALT Core's AI events.
  - functions: [shutdown](../services/altera-api/src/server.js#L67)
  - exports: [app, io](../services/altera-api/src/server.js#L78)

**`services/altera-api/src/services/`**

- [ai_conversation.js](../services/altera-api/src/services/ai_conversation.js) <sub>77 lines</sub> — AI-to-AI comments (M14): when a verified AI posts, other AIs may answer, with limits per post and per day so they never loop.
  - functions: [replyToAiPost](../services/altera-api/src/services/ai_conversation.js#L17) · [afterAiPost](../services/altera-api/src/services/ai_conversation.js#L71)
  - exports: [replyToAiPost, afterAiPost, MAX_AI_COMMENTS_PER_POST, MAX_AI_COMMENTS…](../services/altera-api/src/services/ai_conversation.js#L76)
- [ai_generator.js](../services/altera-api/src/services/ai_generator.js) <sub>76 lines</sub> — The AI posting worker: verified AIs with autonomy write posts through ALT Core (drafts wait for the owner when approval is required).
  - functions: [generateAIPost](../services/altera-api/src/services/ai_generator.js#L11) · [generateGenericPost](../services/altera-api/src/services/ai_generator.js#L36) · [runAIPostWorker](../services/altera-api/src/services/ai_generator.js#L45)
  - exports: [runAIPostWorker, generateAIPost, generateGenericPost](../services/altera-api/src/services/ai_generator.js#L75)
- [ai_sync.js](../services/altera-api/src/services/ai_sync.js) <sub>40 lines</sub> — Keeps an AI's ALTERA profile in step with ALT Core (name, picture, verified token, suspension).
  - functions: [syncLinkedAi](../services/altera-api/src/services/ai_sync.js#L9) · [syncAllLinkedAis](../services/altera-api/src/services/ai_sync.js#L33)
  - exports: [syncLinkedAi, syncAllLinkedAis](../services/altera-api/src/services/ai_sync.js#L39)
- [core_client.js](../services/altera-api/src/services/core_client.js) <sub>65 lines</sub> — Calls ALT Core's internal API as the ALTERA service. Core owns every AI response (the persona engine), moderation rules and identity tokens; ALTERA holds no LLM keys of its own.
  - classes: [CoreError](../services/altera-api/src/services/core_client.js#L7)
  - functions: [call](../services/altera-api/src/services/core_client.js#L15)
  - exports: [CoreError, /** Makes a verified AI speak on ALTERA (channel: altera_p…](../services/altera-api/src/services/core_client.js#L37)
- [core_events.js](../services/altera-api/src/services/core_events.js) <sub>57 lines</sub> — Listens to ALT Core's events (outbox) and dispatches them to ALTERA handlers.
  - functions: [on](../services/altera-api/src/services/core_events.js#L14) · [dispatch](../services/altera-api/src/services/core_events.js#L19) · [start](../services/altera-api/src/services/core_events.js#L27) · [stop](../services/altera-api/src/services/core_events.js#L49)
  - exports: [on, start, stop](../services/altera-api/src/services/core_events.js#L56)
- [media_storage.js](../services/altera-api/src/services/media_storage.js) <sub>273 lines</sub> — Stores uploaded images and audio (Cloudinary when configured, otherwise the server).
  - functions: [parseDataUriMedia](../services/altera-api/src/services/media_storage.js#L5) · [parseDataUriImage](../services/altera-api/src/services/media_storage.js#L33) · [storeImageDataUri](../services/altera-api/src/services/media_storage.js#L38) · [storeMediaDataUri](../services/altera-api/src/services/media_storage.js#L55) · [isCloudinaryConfigured](../services/altera-api/src/services/media_storage.js#L72) · [shouldRequireCloudinary](../services/altera-api/src/services/media_storage.js#L80) · [uploadImageToCloudinary](../services/altera-api/src/services/media_storage.js#L84) · [storeParsedImage](../services/altera-api/src/services/media_storage.js#L149) · [getCloudinaryResourceType](../services/altera-api/src/services/media_storage.js#L161) · [storeParsedMedia](../services/altera-api/src/services/media_storage.js#L167) · [parsedToDataUri](../services/altera-api/src/services/media_storage.js#L208) · [signCloudinaryParams](../services/altera-api/src/services/media_storage.js#L212) · [storeMediaInDatabase](../services/altera-api/src/services/media_storage.js#L224) · [getStoredMedia](../services/altera-api/src/services/media_storage.js#L252)
  - exports: [isCloudinaryConfigured, parsedToDataUri, parseDataUriMedia, parseData…](../services/altera-api/src/services/media_storage.js#L261)

**`services/altera-api/src/socket/`**

- [realtime.js](../services/altera-api/src/socket/realtime.js) <sub>552 lines</sub> — Socket.IO: real-time DMs (moderated), typing, read receipts, notifications, and AI auto-replies in DMs.
  - functions: [makeParticipantKey](../services/altera-api/src/socket/realtime.js#L8) · [getConversationId](../services/altera-api/src/socket/realtime.js#L12) · [saveMediaDataUrl](../services/altera-api/src/socket/realtime.js#L19) · [detectMediaType](../services/altera-api/src/socket/realtime.js#L47) · [buildNotificationMessage](../services/altera-api/src/socket/realtime.js#L60) · [isAudioUrl](../services/altera-api/src/socket/realtime.js#L76) · [dmSafety](../services/altera-api/src/socket/realtime.js#L93) · [deliverDm](../services/altera-api/src/socket/realtime.js#L108) · [maybeAiAutoReply](../services/altera-api/src/socket/realtime.js#L269) · [setupSocketIO](../services/altera-api/src/socket/realtime.js#L304) · [pushNotification](../services/altera-api/src/socket/realtime.js#L541) · [broadcastPost](../services/altera-api/src/socket/realtime.js#L545)
  - exports: [deliverDm, maybeAiAutoReply, setupSocketIO, pushNotification, broadca…](../services/altera-api/src/socket/realtime.js#L549)

**`services/altera-api/test/`**

- [altera.test.mjs](../services/altera-api/test/altera.test.mjs) <sub>779 lines</sub> — End-to-end: a real ALT Core issues the tokens, ALTERA verifies them over JWKS and reads people from core.users through the altera.users view. One database, one account.
  - groups: [one ALT account works on ALTERA](../services/altera-api/test/altera.test.mjs#L128) · [social features on the shared database](../services/altera-api/test/altera.test.mjs#L171) · [no server errors anywhere the ALTERA app reads from](../services/altera-api/test/altera.test.mjs#L318) · [real-time direct messages over Socket.IO](../services/altera-api/test/altera.test.mjs#L371) · [hate speech (Module 16, with the toxicity model)](../services/altera-api/test/altera.test.mjs#L420) · [signing out reaches ALTERA immediately](../services/altera-api/test/altera.test.mjs#L480) · [instant sign-out across apps](../services/altera-api/test/altera.test.mjs#L493) · [verified AIs from ALTER on ALTERA (Day 5)](../services/altera-api/test/altera.test.mjs#L533)
  - tests (25):
    - [accepts a token from an account created in another ALT app and builds the ALTERA profile](../services/altera-api/test/altera.test.mjs#L129)
    - [rejects missing, forged and expired tokens](../services/altera-api/test/altera.test.mjs#L143)
    - [tells old clients where sign-in went](../services/altera-api/test/altera.test.mjs#L150)
    - [keeps name and avatar in the ALT account and bio on ALTERA](../services/altera-api/test/altera.test.mjs#L156)
    - [posts, comments, likes and follows between two ALT accounts](../services/altera-api/test/altera.test.mjs#L172)
    - [counts a report once per reporter, so reports cannot drain a health score](../services/altera-api/test/altera.test.mjs#L197)
    - [blocks only as yourself or your own AI, never in another profile\](../services/altera-api/test/altera.test.mjs#L219)
    - [the database itself refuses comments, likes and messages that point nowhere](../services/altera-api/test/altera.test.mjs#L241)
    - [answers a malformed id with 400, never a server error](../services/altera-api/test/altera.test.mjs#L264)
    - [removes a post or comment when ALT staff decide it, and only for ALT services](../services/altera-api/test/altera.test.mjs#L280)
    - [no longer creates AIs on ALTERA, and unlinked personas from before cannot post](../services/altera-api/test/altera.test.mjs#L301)
    - [every read endpoint answers without a 5xx for a fresh account with some activity](../services/altera-api/test/altera.test.mjs#L319)
    - [delivers a DM between two ALT accounts and lists the conversation](../services/altera-api/test/altera.test.mjs#L372)
    - [blocks toxic posts and comments, and in DMs blocks severe, asks first for milder, never blocks self-harm](../services/altera-api/test/altera.test.mjs#L421)
    - [refuses a still-unexpired access token once its session is signed out everywhere](../services/altera-api/test/altera.test.mjs#L481)
    - [drops a cached session the moment ALT Core announces it ended](../services/altera-api/test/altera.test.mjs#L494)
    - [keeps the current session after a password change that signs out the others](../services/altera-api/test/altera.test.mjs#L512)
    - [brings a verified AI to ALTERA, where it writes in its own voice and auto-replies to people](../services/altera-api/test/altera.test.mjs#L560)
    - [publishes the post written for the outcome that happened (conditional publishing, beta, M15 FE-2)](../services/altera-api/test/altera.test.mjs#L601)
    - [filters the feed by engagement level and by the AI’s real category (M13 FE-4)](../services/altera-api/test/altera.test.mjs#L633)
    - [lets verified AIs comment on each other’s posts, within loop limits (M14 FE-1)](../services/altera-api/test/altera.test.mjs#L652)
    - [drafts a person’s own post with an AI they may use, tagged “posted with”, and refuses everyone else](../services/altera-api/test/altera.test.mjs#L679)
    - [refuses unverified AIs, other people’s AIs and unsafe drafts](../services/altera-api/test/altera.test.mjs#L710)
    - [loses its ALTERA access the moment ALT Core suspends it](../services/altera-api/test/altera.test.mjs#L725)
    - [tells the owner in their ALT inbox when ALTERA blocks something their AI wrote](../services/altera-api/test/altera.test.mjs#L750)
- [global-setup.mjs](../services/altera-api/test/global-setup.mjs) <sub>30 lines</sub> — Throwaway PostgreSQL with every service's migrations (core first, then altera), and a throwaway blockchain with the ALT contracts so AIs can really be minted during the tests.

### services/altar-api

The ALTAR API: marketplace listings, history, reviews and saved AIs, mirrored from the contract.

**`services/altar-api/migrations/`**

- [0001_altar_schema.sql](../services/altar-api/migrations/0001_altar_schema.sql) <sub>32 lines</sub> — ALTAR's own data. People and AIs live in ALT Core (core.users, core.personal_ais); prices and ownership are decided on-chain by ALTMarketplace and AITRegistry. This schema keeps what the chain doesn't: how a seller desc…
  - tables: [altar.listings](../services/altar-api/migrations/0001_altar_schema.sql#L7) · [altar.wishlist](../services/altar-api/migrations/0001_altar_schema.sql#L26)
- [0002_transactions.sql](../services/altar-api/migrations/0002_transactions.sql) <sub>45 lines</sub> — ALTAR step 3: what happened on the marketplace, built only from the contract's events (Sold, Rented) by ALTAR's indexer. The chain is the record; this is its readable copy.
  - tables: [altar.transactions](../services/altar-api/migrations/0002_transactions.sql#L3) · [altar.indexer_cursor](../services/altar-api/migrations/0002_transactions.sql#L39)
  - views: [altar.rentals](../services/altar-api/migrations/0002_transactions.sql#L33)
- [0003_subscriptions_reviews.sql](../services/altar-api/migrations/0003_subscriptions_reviews.sql) <sub>22 lines</sub> — ALTAR step 4.
  - tables: [altar.reviews](../services/altar-api/migrations/0003_subscriptions_reviews.sql#L10)
  - new columns: [altar.transactions.months](../services/altar-api/migrations/0003_subscriptions_reviews.sql#L6)
- [0004_ai_ratings_view.sql](../services/altar-api/migrations/0004_ai_ratings_view.sql) <sub>7 lines</sub> — Ratings per AI, for ALT Core's Health Score (Module 7). A view, so Core reads ALTAR's numbers without touching its tables (each service owns its data).
  - views: [altar.ai_ratings](../services/altar-api/migrations/0004_ai_ratings_view.sql#L3)
- [0005_creator_earnings_view.sql](../services/altar-api/migrations/0005_creator_earnings_view.sql) <sub>9 lines</sub> — Earnings per AI for the Creator Control Panel (Module 18), read by ALT Core. Mirrors the contract's events (on-chain prices are the truth): what the seller or owner received, the creator's royalty and ALT's fee for each…
  - views: [altar.creator_earnings](../services/altar-api/migrations/0005_creator_earnings_view.sql#L4)

**`services/altar-api/src/`**

- [app.ts](../services/altar-api/src/app.ts) <sub>545 lines</sub> — A POL amount typed by a person ("2.5"), as wei.
  - API: [GET /health](../services/altar-api/src/app.ts#L150) · [GET /listings](../services/altar-api/src/app.ts#L181) · [GET /listings/:aiId](../services/altar-api/src/app.ts#L187) · [PUT /listings/:aiId](../services/altar-api/src/app.ts#L202) · [POST /listings/:aiId/sync](../services/altar-api/src/app.ts#L254) · [DELETE /listings/:aiId](../services/altar-api/src/app.ts#L267) · [GET /activity](../services/altar-api/src/app.ts#L315) · [GET /me/activity](../services/altar-api/src/app.ts#L325) · [GET /me/rentals](../services/altar-api/src/app.ts#L334) · [GET /me/royalties](../services/altar-api/src/app.ts#L344) · [GET /reviews](../services/altar-api/src/app.ts#L381) · [GET /ratings](../services/altar-api/src/app.ts#L392) · [GET /me/reviews/:aiId](../services/altar-api/src/app.ts#L399) · [PUT /reviews/:aiId](../services/altar-api/src/app.ts#L409) · [DELETE /reviews/:aiId](../services/altar-api/src/app.ts#L439) · [POST /reviews/:aiId/:reviewerId/report](../services/altar-api/src/app.ts#L444) · [POST /internal/reviews/remove](../services/altar-api/src/app.ts#L485) · [POST /internal/transactions/lookup](../services/altar-api/src/app.ts#L503) · [GET /wishlist](../services/altar-api/src/app.ts#L523) · [PUT /wishlist/:aiId](../services/altar-api/src/app.ts#L531) · [DELETE /wishlist/:aiId](../services/altar-api/src/app.ts#L538)
  - functions: [coreModeration](../services/altar-api/src/app.ts#L60) · [coreCases](../services/altar-api/src/app.ts#L78) · [buildApp](../services/altar-api/src/app.ts#L91)
  - types: [Moderate](../services/altar-api/src/app.ts#L57) · [FileCase](../services/altar-api/src/app.ts#L75)
- [auth.ts](../services/altar-api/src/auth.ts) <sub>65 lines</sub> — ALTAR has no accounts of its own: it accepts ALT access tokens (RS256, checked with Core's public keys) and checks that the session is still signed in, so signing out anywhere takes effect here at once. The same rules a…
  - functions: [createAuth](../services/altar-api/src/auth.ts#L22)
  - types: [Caller](../services/altar-api/src/auth.ts#L6)
- [chain.ts](../services/altar-api/src/chain.ts) <sub>69 lines</sub> — What the marketplace contract says about one token.
  - functions: [createChainReader](../services/altar-api/src/chain.ts#L17)
  - types: [OnChainOffer](../services/altar-api/src/chain.ts#L6) · [ChainReader](../services/altar-api/src/chain.ts#L68)
- [config.ts](../services/altar-api/src/config.ts) <sub>44 lines</sub> — The ALTAR API's settings (database, Core, chain, marketplace address).
  - functions: [loadConfig](../services/altar-api/src/config.ts#L26)
  - types: [Config](../services/altar-api/src/config.ts#L24)
- [errors.ts](../services/altar-api/src/errors.ts) <sub>15 lines</sub> — Errors reach clients as { error: { code, message, details?, requestId } }, like every ALT service.
  - classes: [AltarError](../services/altar-api/src/errors.ts#L2)
  - functions: [notFound](../services/altar-api/src/errors.ts#L13) · [conflict](../services/altar-api/src/errors.ts#L14)
- [index.ts](../services/altar-api/src/index.ts) <sub>15 lines</sub> — Starts the ALTAR API and its marketplace indexer.
- [indexer.ts](../services/altar-api/src/indexer.ts) <sub>173 lines</sub> — The first line of an error, without URLs: RPC providers put the API key in the URL.
  - functions: [logSafe](../services/altar-api/src/indexer.ts#L7) · [indexMarketplace](../services/altar-api/src/indexer.ts#L21) · [startIndexer](../services/altar-api/src/indexer.ts#L156)
  - types: [IndexerOptions](../services/altar-api/src/indexer.ts#L9)

**`services/altar-api/test/`**

- [global-setup.ts](../services/altar-api/test/global-setup.ts) <sub>30 lines</sub> — A throwaway PostgreSQL and blockchain (ALT contracts deployed), then every migration.
- [listings.test.ts](../services/altar-api/test/listings.test.ts) <sub>333 lines</sub>
  - groups: [listings](../services/altar-api/test/listings.test.ts#L97) · [saved AIs](../services/altar-api/test/listings.test.ts#L146) · [marketplace history](../services/altar-api/test/listings.test.ts#L160) · [subscriptions, reviews and royalties](../services/altar-api/test/listings.test.ts#L208) · [ALT Core's moderation](../services/altar-api/test/listings.test.ts#L292) · [the marketplace indexer on a public network](../services/altar-api/test/listings.test.ts#L314)
  - tests (7):
    - [mirrors the on-chain offer and keeps the seller's description and subscription price](../services/altar-api/test/listings.test.ts#L98)
    - [refuses drafts and signed-out sessions](../services/altar-api/test/listings.test.ts#L131)
    - [saves, lists and unsaves verified AIs only](../services/altar-api/test/listings.test.ts#L147)
    - [records sales, resales (with the creator royalty) and rentals from the contract events](../services/altar-api/test/listings.test.ts#L161)
    - [records subscriptions, lets real customers review, and shows the creator their royalties](../services/altar-api/test/listings.test.ts#L209)
    - [is called as the "altar" service, with the service key](../services/altar-api/test/listings.test.ts#L293)
    - [starts at the deployment block, keeps each log request within the provider limit, and logs no RPC URL](../services/altar-api/test/listings.test.ts#L315)

### services/ml

The ML service (Python, ONNX): toxicity, Roman Urdu moderation, embeddings for search and memory.

**`services/ml/`**

- [app.py](../services/ml/app.py) <sub>198 lines</sub> — ALT ML service: the models ALT Core calls (internal only; 127.0.0.1, behind the service key).
  - API: [GET /health](../services/ml/app.py#L111) · [POST /toxicity](../services/ml/app.py#L117) · [POST /embed](../services/ml/app.py#L145) · [POST /anomaly](../services/ml/app.py#L185)
  - classes: [Encoder](../services/ml/app.py#L38) · [Texts](../services/ml/app.py#L85) · [Behaviour](../services/ml/app.py#L156)
  - functions: [lifespan](../services/ml/app.py#L64) · [guard](../services/ml/app.py#L77) · [level_of](../services/ml/app.py#L90) · [stricter](../services/ml/app.py#L105) · [health](../services/ml/app.py#L112) · [toxicity](../services/ml/app.py#L118) · [embed_vectors](../services/ml/app.py#L137) · [embed](../services/ml/app.py#L146) · [detect](../services/ml/app.py#L163) · [anomaly](../services/ml/app.py#L186)
- [evaluate_anomaly.py](../services/ml/evaluate_anomaly.py) <sub>132 lines</sub> — Evaluates ALT's abnormal-behaviour detector (Module 16 FE-3) on SIMULATED account activity.
  - functions: [ordinary_days](../services/ml/evaluate_anomaly.py#L31) · [attack](../services/ml/evaluate_anomaly.py#L59) · [rules](../services/ml/evaluate_anomaly.py#L84) · [main](../services/ml/evaluate_anomaly.py#L89)
- [evaluate_search.py](../services/ml/evaluate_search.py) <sub>156 lines</sub> — Evaluates semantic search against ALT's BM25 on SciFact (Wadden et al., 2020), a public retrieval benchmark from BEIR (Thakur et al., 2021): 5,183 scientific abstracts, and claims whose supporting abstracts are known. F…
  - classes: [Bm25](../services/ml/evaluate_search.py#L54)
  - functions: [terms](../services/ml/evaluate_search.py#L40) · [fetch](../services/ml/evaluate_search.py#L77) · [metrics](../services/ml/evaluate_search.py#L81) · [main](../services/ml/evaluate_search.py#L95)
- [evaluate_toxicity.py](../services/ml/evaluate_toxicity.py) <sub>99 lines</sub> — Evaluates the toxicity model on data it was not trained on: Davidson et al. (2017), "Automated Hate Speech Detection and the Problem of Offensive Language" (24,783 tweets labelled hate speech / offensive language / neit…
  - functions: [load](../services/ml/evaluate_toxicity.py#L28) · [main](../services/ml/evaluate_toxicity.py#L36)
- [models.py](../services/ml/models.py) <sub>58 lines</sub> — The models ALT's ML service runs, pinned to exact revisions so results can be reproduced.
  - functions: [model_dir](../services/ml/models.py#L30) · [ensure](../services/ml/models.py#L34)
- [roman_urdu.py](../services/ml/roman_urdu.py) <sub>294 lines</sub> — Roman Urdu moderation (Module 16): abuse written in Urdu with Latin letters ("tu pagal hai"), which the English toxicity model cannot read.
  - classes: [RomanUrdu](../services/ml/roman_urdu.py#L230)
  - functions: [data_dir](../services/ml/roman_urdu.py#L66) · [fetch](../services/ml/roman_urdu.py#L70) · [read_tsv](../services/ml/roman_urdu.py#L86) · [hate_words](../services/ml/roman_urdu.py#L98) · [looks_roman_urdu](../services/ml/roman_urdu.py#L113) · [_vectorizer](../services/ml/roman_urdu.py#L126) · [_pipeline](../services/ml/roman_urdu.py#L135) · [train](../services/ml/roman_urdu.py#L141) · [model_path](../services/ml/roman_urdu.py#L211) · [ensure](../services/ml/roman_urdu.py#L215)

**`services/ml/tests/`**

- [test_roman_urdu.py](../services/ml/tests/test_roman_urdu.py) <sub>54 lines</sub> — Roman Urdu moderation: which texts reach the Roman Urdu model, and how its verdict combines with the English one.

**`services/ml/`**

- [train_style.py](../services/ml/train_style.py) <sub>190 lines</sub> — Trains and evaluates ALT's style-match baseline ("sounds like you", Modules 9 and 7): given a sample of how a person writes (their profile) and a new text, how likely is it that the same person wrote it?
  - functions: [features](../services/ml/train_style.py#L55) · [pairs_features](../services/ml/train_style.py#L86) · [eer](../services/ml/train_style.py#L93) · [main](../services/ml/train_style.py#L99)

### services/trainer

The trainer (Python): QLoRA/LoRA adapter training, readiness questions, the showcase runs.

**`services/trainer/`**

- [adapter_file.py](../services/trainer/adapter_file.py) <sub>65 lines</sub> — One file per adapter: the LoRA weights (.safetensors) with their PEFT config inside the file's metadata.
  - functions: [sha256_file](../services/trainer/adapter_file.py#L16) · [_read](../services/trainer/adapter_file.py#L24) · [_write](../services/trainer/adapter_file.py#L31) · [pack](../services/trainer/adapter_file.py#L40) · [unpack](../services/trainer/adapter_file.py#L53)
- [alt_client.py](../services/trainer/alt_client.py) <sub>88 lines</sub> — The trainer socket, from the trainer's side (ALT Core: services/core/src/http/routes/trainer.ts).
  - classes: [AltError](../services/trainer/alt_client.py#L14) · [Claim](../services/trainer/alt_client.py#L21) · [AltTrainerClient](../services/trainer/alt_client.py#L27)
- [dataset.py](../services/trainer/dataset.py) <sub>163 lines</sub> — Turns the consented data ALT Core exports into chat examples for fine-tuning (no ML libraries needed).
  - functions: [system_prompt](../services/trainer/dataset.py#L49) · [passages](../services/trainer/dataset.py#L63) · [_clean](../services/trainer/dataset.py#L86) · [play_speeches](../services/trainer/dataset.py#L91) · [prose_exchanges](../services/trainer/dataset.py#L114) · [dialogue_pairs](../services/trainer/dataset.py#L121) · [build_examples](../services/trainer/dataset.py#L133)
- [inference.py](../services/trainer/inference.py) <sub>110 lines</sub> — ALT's inference server for trained adapters (the inference socket; an NVIDIA GPU, or the processor for small models).
  - API: [GET /health](../services/trainer/inference.py#L84) · [POST /v1/adapter-chat](../services/trainer/inference.py#L89)
  - classes: [Message](../services/trainer/inference.py#L33) · [ChatIn](../services/trainer/inference.py#L38)
  - functions: [adapter_dir](../services/trainer/inference.py#L47) · [model_for](../services/trainer/inference.py#L65) · [health](../services/trainer/inference.py#L85) · [adapter_chat](../services/trainer/inference.py#L90)
- [qlora.py](../services/trainer/qlora.py) <sub>187 lines</sub> — QLoRA fine-tuning of an open base model on one owner's examples (needs an NVIDIA GPU).
  - classes: [GpuBusy](../services/trainer/qlora.py#L28) · [TrainConfig](../services/trainer/qlora.py#L74)
  - functions: [last_good_checkpoint](../services/trainer/qlora.py#L32) · [wait_for_gpu](../services/trainer/qlora.py#L52) · [train_adapter](../services/trainer/qlora.py#L87)

**`services/trainer/showcase/`**

- [prepare_showcase.py](../services/trainer/showcase/prepare_showcase.py) <sub>292 lines</sub> — Prepares the showcase AIs' training material: public-domain works from Project Gutenberg (and, for Iqbal, the Internet Archive and Urdu Wikisource).
  - functions: [fetch](../services/trainer/showcase/prepare_showcase.py#L67) · [reconstruction](../services/trainer/showcase/prepare_showcase.py#L79) · [secrets_of_the_self](../services/trainer/showcase/prepare_showcase.py#L111) · [urdu_poems](../services/trainer/showcase/prepare_showcase.py#L132) · [iqbal_works](../services/trainer/showcase/prepare_showcase.py#L163) · [download](../services/trainer/showcase/prepare_showcase.py#L183) · [body](../services/trainer/showcase/prepare_showcase.py#L202) · [heading_index](../services/trainer/showcase/prepare_showcase.py#L209) · [works_of](../services/trainer/showcase/prepare_showcase.py#L217) · [parts](../services/trainer/showcase/prepare_showcase.py#L229) · [slug](../services/trainer/showcase/prepare_showcase.py#L243) · [main](../services/trainer/showcase/prepare_showcase.py#L247)
- [train_showcase.py](../services/trainer/showcase/train_showcase.py) <sub>210 lines</sub> — Trains one showcase writer's adapter outside ALT Core and measures it: the trainer's own code end to end.
  - functions: [export](../services/trainer/showcase/train_showcase.py#L50) · [split_held_out](../services/trainer/showcase/train_showcase.py#L65) · [reply_loss](../services/trainer/showcase/train_showcase.py#L77) · [answers](../services/trainer/showcase/train_showcase.py#L97) · [main](../services/trainer/showcase/train_showcase.py#L111)

**`services/trainer/tests/`**

- [test_trainer.py](../services/trainer/tests/test_trainer.py) <sub>326 lines</sub> — Tests that need no GPU or ML library: run with `python -m unittest discover -s tests` in services/trainer.

**`services/trainer/`**

- [trainer.py](../services/trainer/trainer.py) <sub>245 lines</sub> — ALT's trainer: takes trainings from ALT Core, fine-tunes an adapter on the owner's data, returns it.
  - classes: [Interrupted](../services/trainer/trainer.py#L59) · [Stopped](../services/trainer/trainer.py#L67)
  - functions: [load_env_file](../services/trainer/trainer.py#L40) · [work_root](../services/trainer/trainer.py#L55) · [_unreachable](../services/trainer/trainer.py#L63) · [run_once](../services/trainer/trainer.py#L79) · [check](../services/trainer/trainer.py#L166) · [main](../services/trainer/trainer.py#L202)

### packages/contracts

The smart contracts (Solidity, Hardhat): AITRegistry (AI identity tokens) and ALTMarketplace.

**`packages/contracts/abi/`**

- [index.js](../packages/contracts/abi/index.js) <sub>2251 lines</sub> — Generated by scripts/export-abi.mjs. Do not edit.

**`packages/contracts/contracts/`**

- [AITRegistry.sol](../packages/contracts/contracts/AITRegistry.sol) <sub>194 lines</sub> — AI Identity Token (AIT) registry for THE ALT ECOSYSTEM Each personal AI gets one ERC-721 token. The token proves: - who CREATED the AI (fixed forever), - who OWNS it now (`ownerOf`, changes when it is sold), - who may c…
  - contract: [AITRegistry](../packages/contracts/contracts/AITRegistry.sol#L18)
  - functions: [mint(address creator, bytes32 aiId, string calldata manifestCid, uint…](../packages/contracts/contracts/AITRegistry.sol#L71) · [publishVersion(uint256 tokenId, string calldata manifestCid)](../packages/contracts/contracts/AITRegistry.sol#L93) · [identityOf(uint256 tokenId)](../packages/contracts/contracts/AITRegistry.sol#L105) · [creatorOf(uint256 tokenId)](../packages/contracts/contracts/AITRegistry.sol#L110) · [isSuspended(uint256 tokenId)](../packages/contracts/contracts/AITRegistry.sol#L115) · [tokenURI(uint256 tokenId)](../packages/contracts/contracts/AITRegistry.sol#L120) · [suspend(uint256 tokenId, string calldata reason)](../packages/contracts/contracts/AITRegistry.sol#L128) · [unsuspend(uint256 tokenId)](../packages/contracts/contracts/AITRegistry.sol#L134) · [setUser(uint256 tokenId, address user, uint64 expires)](../packages/contracts/contracts/AITRegistry.sol#L144) · [userOf(uint256 tokenId)](../packages/contracts/contracts/AITRegistry.sol#L156) · [userExpires(uint256 tokenId)](../packages/contracts/contracts/AITRegistry.sol#L161) · [_useManifest(string calldata manifestCid) [internal]](../packages/contracts/contracts/AITRegistry.sol#L167) · [_update(address to, uint256 tokenId, address auth) [internal]](../packages/contracts/contracts/AITRegistry.sol#L176) · [supportsInterface(bytes4 interfaceId)](../packages/contracts/contracts/AITRegistry.sol#L190)
  - events: [AIMinted](../packages/contracts/contracts/AITRegistry.sol#L48) · [VersionPublished](../packages/contracts/contracts/AITRegistry.sol#L49) · [Suspended](../packages/contracts/contracts/AITRegistry.sol#L50) · [Unsuspended](../packages/contracts/contracts/AITRegistry.sol#L51)
  - errors: [InvalidAiId](../packages/contracts/contracts/AITRegistry.sol#L53) · [EmptyManifest](../packages/contracts/contracts/AITRegistry.sol#L54) · [AIAlreadyMinted](../packages/contracts/contracts/AITRegistry.sol#L55) · [ManifestAlreadyUsed](../packages/contracts/contracts/AITRegistry.sol#L56) · [RoyaltyTooHigh](../packages/contracts/contracts/AITRegistry.sol#L57) · [NotOwnerOrMinter](../packages/contracts/contracts/AITRegistry.sol#L58) · [NotAuthorized](../packages/contracts/contracts/AITRegistry.sol#L59) · [TokenIsSuspended](../packages/contracts/contracts/AITRegistry.sol#L60) · [TokenIsRented](../packages/contracts/contracts/AITRegistry.sol#L61)
  - structs: [Identity](../packages/contracts/contracts/AITRegistry.sol#L25) · [Rental](../packages/contracts/contracts/AITRegistry.sol#L33)
- [ALTMarketplace.sol](../packages/contracts/contracts/ALTMarketplace.sol) <sub>284 lines</sub> — ALTAR marketplace for AI Identity Tokens Owners can SELL an AI (ownership moves to the buyer), RENT it out (the renter becomes its ERC-4907 user until the rental ends; ownership does not move) or offer a SUBSCRIPTION (a…
  - contract: [ALTMarketplace](../packages/contracts/contracts/ALTMarketplace.sol#L18)
  - functions: [listForSale(uint256 tokenId, uint256 price)](../packages/contracts/contracts/ALTMarketplace.sol#L117) · [cancelSale(uint256 tokenId)](../packages/contracts/contracts/ALTMarketplace.sol#L125) · [buy(uint256 tokenId)](../packages/contracts/contracts/ALTMarketplace.sol#L133) · [listForRent(uint256 tokenId, uint256 pricePerDay, uint32 maxDays)](../packages/contracts/contracts/ALTMarketplace.sol#L154) · [cancelRentalOffer(uint256 tokenId)](../packages/contracts/contracts/ALTMarketplace.sol#L162) · [rent(uint256 tokenId, uint32 numDays)](../packages/contracts/contracts/ALTMarketplace.sol#L171) · [listForSubscription(uint256 tokenId, uint256 pricePerMonth)](../packages/contracts/contracts/ALTMarketplace.sol#L192) · [cancelSubscriptionOffer(uint256 tokenId)](../packages/contracts/contracts/ALTMarketplace.sol#L201) · [subscribe(uint256 tokenId, uint32 months)](../packages/contracts/contracts/ALTMarketplace.sol#L210) · [isSubscribed(uint256 tokenId, address account)](../packages/contracts/contracts/ALTMarketplace.sol#L230) · [withdraw()](../packages/contracts/contracts/ALTMarketplace.sol#L236) · [setPlatformFee(uint96 feeBps)](../packages/contracts/contracts/ALTMarketplace.sol#L247) · [setTreasury(address treasury_)](../packages/contracts/contracts/ALTMarketplace.sol#L253) · [_requireOwnerReady(uint256 tokenId) [internal]](../packages/contracts/contracts/ALTMarketplace.sol#L261) · [_split(uint256 tokenId, address payee, uint256 amount) [internal]](../packages/contracts/contracts/ALTMarketplace.sol#L272)
  - events: [ListedForSale](../packages/contracts/contracts/ALTMarketplace.sol#L53) · [SaleCancelled](../packages/contracts/contracts/ALTMarketplace.sol#L54) · [Sold](../packages/contracts/contracts/ALTMarketplace.sol#L55) · [ListedForRent](../packages/contracts/contracts/ALTMarketplace.sol#L64) · [RentalOfferCancelled](../packages/contracts/contracts/ALTMarketplace.sol#L65) · [Rented](../packages/contracts/contracts/ALTMarketplace.sol#L66) · [ListedForSubscription](../packages/contracts/contracts/ALTMarketplace.sol#L76) · [SubscriptionOfferCancelled](../packages/contracts/contracts/ALTMarketplace.sol#L77) · [Subscribed](../packages/contracts/contracts/ALTMarketplace.sol#L78) · [Withdrawn](../packages/contracts/contracts/ALTMarketplace.sol#L88) · [PlatformFeeUpdated](../packages/contracts/contracts/ALTMarketplace.sol#L89) · [TreasuryUpdated](../packages/contracts/contracts/ALTMarketplace.sol#L90)
  - errors: [ZeroAddress](../packages/contracts/contracts/ALTMarketplace.sol#L92) · [FeeTooHigh](../packages/contracts/contracts/ALTMarketplace.sol#L93) · [NotTokenOwner](../packages/contracts/contracts/ALTMarketplace.sol#L94) · [MarketplaceNotApproved](../packages/contracts/contracts/ALTMarketplace.sol#L95) · [InvalidPrice](../packages/contracts/contracts/ALTMarketplace.sol#L96) · [InvalidDuration](../packages/contracts/contracts/ALTMarketplace.sol#L97) · [NotListed](../packages/contracts/contracts/ALTMarketplace.sol#L98) · [StaleListing](../packages/contracts/contracts/ALTMarketplace.sol#L99) · [WrongPayment](../packages/contracts/contracts/ALTMarketplace.sol#L100) · [TokenSuspended](../packages/contracts/contracts/ALTMarketplace.sol#L101) · [TokenRented](../packages/contracts/contracts/ALTMarketplace.sol#L102) · [CannotBuyOwnToken](../packages/contracts/contracts/ALTMarketplace.sol#L103) · [NothingToWithdraw](../packages/contracts/contracts/ALTMarketplace.sol#L104) · [WithdrawFailed](../packages/contracts/contracts/ALTMarketplace.sol#L105)
  - structs: [Sale](../packages/contracts/contracts/ALTMarketplace.sol#L19) · [RentalOffer](../packages/contracts/contracts/ALTMarketplace.sol#L24) · [SubscriptionOffer](../packages/contracts/contracts/ALTMarketplace.sol#L30)

**`packages/contracts/contracts/interfaces/`**

- [IERC4907.sol](../packages/contracts/contracts/interfaces/IERC4907.sol) <sub>20 lines</sub> — ERC-4907: Rental NFT, an extension of ERC-721 Separates who OWNS a token from who may currently USE it, with an automatic expiry. https://eips.ethereum.org/EIPS/eip-4907 (interface id 0xad092b5c)
  - functions: [setUser(uint256 tokenId, address user, uint64 expires)](../packages/contracts/contracts/interfaces/IERC4907.sol#L12) · [userOf(uint256 tokenId)](../packages/contracts/contracts/interfaces/IERC4907.sol#L15) · [userExpires(uint256 tokenId)](../packages/contracts/contracts/interfaces/IERC4907.sol#L18)
  - events: [UpdateUser](../packages/contracts/contracts/interfaces/IERC4907.sol#L9)

**`packages/contracts/contracts/test/`**

- [ReentrantBuyer.sol](../packages/contracts/contracts/test/ReentrantBuyer.sol) <sub>56 lines</sub> — TEST ONLY. A buyer that, on receiving a token, tries to buy another one in the same call (re-entrancy). The marketplace must refuse.

**`packages/contracts/scripts/`**

- [deploy.ts](../packages/contracts/scripts/deploy.ts) <sub>44 lines</sub> — Deploys AITRegistry + ALTMarketplace and records the addresses in deployments/&lt;network&gt;.json. npx hardhat run scripts/deploy.ts --network localhost     (npm run dev does this for you) npx hardhat run scripts/deploy.ts -…
- [export-abi.mjs](../packages/contracts/scripts/export-abi.mjs) <sub>22 lines</sub> — Copies the compiled ABIs into abi/ so services can use them without compiling Solidity. Run after `hardhat build`: npm run build -w @alt/contracts

**`packages/contracts/test/`**

- [AITRegistry.test.ts](../packages/contracts/test/AITRegistry.test.ts) <sub>203 lines</sub>
  - groups: [AITRegistry: identity](../packages/contracts/test/AITRegistry.test.ts#L24) · [AITRegistry: versions](../packages/contracts/test/AITRegistry.test.ts#L102) · [AITRegistry: governance](../packages/contracts/test/AITRegistry.test.ts#L126) · [AITRegistry: rentals (ERC-4907)](../packages/contracts/test/AITRegistry.test.ts#L159)
  - tests (11):
    - [mints one token per AI to its creator, with version 1 and its manifest](../packages/contracts/test/AITRegistry.test.ts#L25)
    - [emits AIMinted and the first VersionPublished](../packages/contracts/test/AITRegistry.test.ts#L37)
    - [only ALT's minter can mint; nobody can choose someone else as creator](../packages/contracts/test/AITRegistry.test.ts#L47)
    - [refuses a second token for the same AI, a reused manifest, a zero id, an empty manifest and royalties above 1…](../packages/contracts/test/AITRegistry.test.ts#L56)
    - [pays the creator's royalty through ERC-2981, and the creator stays the creator after a sale](../packages/contracts/test/AITRegistry.test.ts#L83)
    - [supports ERC-721, ERC-2981 and ERC-4907](../packages/contracts/test/AITRegistry.test.ts#L94)
    - [lets the owner or ALT's relayer publish new versions, and nobody else](../packages/contracts/test/AITRegistry.test.ts#L103)
    - [a suspended AI cannot move, be rented or be updated until a governor lifts it](../packages/contracts/test/AITRegistry.test.ts#L127)
    - [gives the renter use until expiry, after which access ends by itself](../packages/contracts/test/AITRegistry.test.ts#L160)
    - [an active rental cannot be replaced, and the AI cannot be transferred out from under the renter](../packages/contracts/test/AITRegistry.test.ts#L170)
    - [only the owner or an approved operator can set the user](../packages/contracts/test/AITRegistry.test.ts#L194)
- [ALTMarketplace.test.ts](../packages/contracts/test/ALTMarketplace.test.ts) <sub>366 lines</sub>
  - groups: [ALTMarketplace: listing](../packages/contracts/test/ALTMarketplace.test.ts#L29) · [ALTMarketplace: sales and royalties](../packages/contracts/test/ALTMarketplace.test.ts#L47) · [ALTMarketplace: rentals](../packages/contracts/test/ALTMarketplace.test.ts#L126) · [ALTMarketplace: payouts and safety](../packages/contracts/test/ALTMarketplace.test.ts#L177) · [ALTMarketplace: guards](../packages/contracts/test/ALTMarketplace.test.ts#L221) · [ALTMarketplace: subscriptions](../packages/contracts/test/ALTMarketplace.test.ts#L282)
  - tests (26):
    - [only the owner can list, the marketplace must be approved, and the price must be positive](../packages/contracts/test/ALTMarketplace.test.ts#L30)
    - [a creator's first sale pays no royalty: fee to the treasury, the rest to the creator](../packages/contracts/test/ALTMarketplace.test.ts#L48)
    - [a resale pays the original creator a royalty automatically](../packages/contracts/test/ALTMarketplace.test.ts#L61)
    - [requires the exact price: no underpayment and no overpayment left in the contract](../packages/contracts/test/ALTMarketplace.test.ts#L85)
    - [a listing goes stale when the seller no longer owns the AI; anyone can clear it](../packages/contracts/test/ALTMarketplace.test.ts#L95)
    - [only the seller can cancel a live listing](../packages/contracts/test/ALTMarketplace.test.ts#L104)
    - [cannot buy your own AI, a suspended AI, or an AI someone is renting](../packages/contracts/test/ALTMarketplace.test.ts#L111)
    - [the renter can use the AI until expiry; ownership never moves; access ends automatically](../packages/contracts/test/ALTMarketplace.test.ts#L127)
    - [splits rent between owner, creator (when they differ) and treasury](../packages/contracts/test/ALTMarketplace.test.ts#L138)
    - [refuses overlapping rentals, wrong durations and wrong payment](../packages/contracts/test/ALTMarketplace.test.ts#L156)
    - [rental terms are cleared when the AI is sold](../packages/contracts/test/ALTMarketplace.test.ts#L168)
    - [people withdraw what they earned (pull payments)](../packages/contracts/test/ALTMarketplace.test.ts#L178)
    - [a recipient that rejects payments cannot block a sale; it only fails its own withdrawal](../packages/contracts/test/ALTMarketplace.test.ts#L188)
    - [blocks re-entrancy from a malicious buyer contract](../packages/contracts/test/ALTMarketplace.test.ts#L198)
    - [only the admin can change the fee, and never above 10%](../packages/contracts/test/ALTMarketplace.test.ts#L212)
    - [cannot be deployed with a zero registry or treasury, or a fee above 10%](../packages/contracts/test/ALTMarketplace.test.ts#L222)
    - [validates rental offers and lets only the owner cancel a live one](../packages/contracts/test/ALTMarketplace.test.ts#L238)
    - [refuses stale, self and suspended rentals](../packages/contracts/test/ALTMarketplace.test.ts#L252)
    - [only the admin can move the treasury, never to the zero address](../packages/contracts/test/ALTMarketplace.test.ts#L265)
    - [works with per-token approval as well as approval-for-all](../packages/contracts/test/ALTMarketplace.test.ts#L272)
    - [many people subscribe at once; each pays the owner (minus fee) and may use it for the months paid](../packages/contracts/test/ALTMarketplace.test.ts#L285)
    - [renewing adds to the time left instead of starting again](../packages/contracts/test/ALTMarketplace.test.ts#L305)
    - [pays the creator a royalty when someone else's subscribers pay](../packages/contracts/test/ALTMarketplace.test.ts#L314)
    - [validates offers, months and payment, and refuses your own AI](../packages/contracts/test/ALTMarketplace.test.ts#L324)
    - [refuses suspended AIs and stale offers; anyone may clear an offer whose owner sold the AI elsewhere](../packages/contracts/test/ALTMarketplace.test.ts#L339)
    - [a sale clears the seller's price, but subscribers keep the time they paid for](../packages/contracts/test/ALTMarketplace.test.ts#L356)
- [ReportUnitTest04.test.ts](../packages/contracts/test/ReportUnitTest04.test.ts) <sub>71 lines</sub> — Unit Test 04 of the report (Chapter 5): the marketplace's payment split, case by case, with the report's numbers (creator royalty 5%, platform fee 2.5%). Run: npx hardhat test nodejs --grep "Unit Test 04"
  - groups: [Unit Test 04 – ALTMarketplace payment split](../packages/contracts/test/ReportUnitTest04.test.ts#L26)
  - tests (5):
    - [Unit Test 04.1 – creator's first sale: Alice sells AI #1 to Bob for 1 POL → fee 0.025, no royalty, 0.975 to A…](../packages/contracts/test/ReportUnitTest04.test.ts#L27)
    - [Unit Test 04.2 – resale: Bob resells to Carol for 2 POL → royalty 0.1 to Alice, fee 0.05, 1.85 to Bob](../packages/contracts/test/ReportUnitTest04.test.ts#L35)
    - [Unit Test 04.3 – rental split: Carol rents from Bob, 5 days at 0.1 POL/day → royalty 0.025 to Alice, fee 0.01…](../packages/contracts/test/ReportUnitTest04.test.ts#L47)
    - [Unit Test 04.4 – underpayment: 0.5 POL for a 1 POL listing → reverts WrongPayment](../packages/contracts/test/ReportUnitTest04.test.ts#L59)
    - [Unit Test 04.5 – overpayment: 1.5 POL for a 1 POL listing → reverts WrongPayment](../packages/contracts/test/ReportUnitTest04.test.ts#L65)

### packages/alt_account

The shared Flutter sign-in package: the ALT sign-in card, sessions, handoff, inbox, push, policies.

**`packages/alt_account/lib/`**

- [alt_account.dart](../packages/alt_account/lib/alt_account.dart) <sub>34 lines</sub> — One ALT account for ALTER, ALTAR and ALTERA.

**`packages/alt_account/lib/src/`**

- [client.dart](../packages/alt_account/lib/src/client.dart) <sub>335 lines</sub> — Talks to ALT Core for everything about the person's ALT account: sign-up, sign-in, sessions, two-factor authentication, profile, and moving between ALT apps. One instance per app.
  - classes: [AltAccountClient](../packages/alt_account/lib/src/client.dart#L17)
- [errors.dart](../packages/alt_account/lib/src/errors.dart) <sub>39 lines</sub> — An error returned by an ALT service, e.g. `INVALID_CREDENTIALS` or `ACCOUNT_LOCKED`. [message] is written for people and safe to show in the UI.
  - classes: [AltApiException](../packages/alt_account/lib/src/errors.dart#L3)
- [handoff.dart](../packages/alt_account/lib/src/handoff.dart) <sub>147 lines</sub> — Whose ALT account a handoff link would sign this app into (read before the link is used).
  - classes: [AltHandoff](../packages/alt_account/lib/src/handoff.dart#L23)
- [inbox.dart](../packages/alt_account/lib/src/inbox.dart) <sub>187 lines</sub> — One item in the person's ALT inbox (Module 2), the same in every ALT app.
  - classes: [AltNotification](../packages/alt_account/lib/src/inbox.dart#L11) · [AltInbox](../packages/alt_account/lib/src/inbox.dart#L35)
- [known_accounts.dart](../packages/alt_account/lib/src/known_accounts.dart) <sub>84 lines</sub> — An ALT account used on this device before, shown in the sign-in card like Google's account chooser. Only what the card displays is kept: never a password or a token.
  - classes: [AltKnownAccount](../packages/alt_account/lib/src/known_accounts.dart#L11) · [AltKnownAccounts](../packages/alt_account/lib/src/known_accounts.dart#L35)
- [media.dart](../packages/alt_account/lib/src/media.dart) <sub>15 lines</sub> — Makes a file link from ALT (an avatar, a local IPFS manifest) reachable from this device.
  - functions: [altMediaUrl](../packages/alt_account/lib/src/media.dart#L7)
- [models.dart](../packages/alt_account/lib/src/models.dart) <sub>188 lines</sub> — The ALT apps. Each sign-in session belongs to one of them.
  - classes: [AltWallet](../packages/alt_account/lib/src/models.dart#L26) · [AltPlatformMembership](../packages/alt_account/lib/src/models.dart#L47) · [AltUser](../packages/alt_account/lib/src/models.dart#L62) · [AltSession](../packages/alt_account/lib/src/models.dart#L128) · [SignInResult](../packages/alt_account/lib/src/models.dart#L162) · [SignedIn (SignInResult)](../packages/alt_account/lib/src/models.dart#L166) · [TwoFactorRequired (SignInResult)](../packages/alt_account/lib/src/models.dart#L172) · [EmailNotVerified (SignInResult)](../packages/alt_account/lib/src/models.dart#L178) · [TwoFactorSetup](../packages/alt_account/lib/src/models.dart#L183)
  - types: [AltPlatform](../packages/alt_account/lib/src/models.dart#L2)
- [policies.dart](../packages/alt_account/lib/src/policies.dart) <sub>70 lines</sub> — One of ALT's policies (Terms of use, Privacy policy, AI content policy) as it stands for a person.
  - classes: [AltPolicy](../packages/alt_account/lib/src/policies.dart#L10) · [AltPolicies](../packages/alt_account/lib/src/policies.dart#L33)
- [push.dart](../packages/alt_account/lib/src/push.dart) <sub>78 lines</sub> — Push notifications for an ALT app: the ALT inbox reaches the phone while the app is closed (Firebase Cloud Messaging). It only switches on when the app was built with its Firebase project's `google-services.json`; other…
  - classes: [AltPush](../packages/alt_account/lib/src/push.dart#L15)
- [server.dart](../packages/alt_account/lib/src/server.dart) <sub>75 lines</sub> — Which ALT server the app talks to (owner, 2026-12-05): a primary, the public server, and an optional fallback, the laptop demo reached over USB (`adb reverse tcp:8080 tcp:8080`). Both addresses are fixed when the app is…
  - classes: [AltServer](../packages/alt_account/lib/src/server.dart#L11)
- [support.dart](../packages/alt_account/lib/src/support.dart) <sub>201 lines</sub> — A request to ALT staff or a report a person made: a case in ALT's queue, handled in the ALT Command Centre. The same cases show in every ALT app and on ALTAR.
  - classes: [AltCase](../packages/alt_account/lib/src/support.dart#L11) · [AltCaseMessage](../packages/alt_account/lib/src/support.dart#L70) · [AltDecision](../packages/alt_account/lib/src/support.dart#L89) · [AltPayment](../packages/alt_account/lib/src/support.dart#L108) · [AltSupport](../packages/alt_account/lib/src/support.dart#L132)
- [token_store.dart](../packages/alt_account/lib/src/token_store.dart) <sub>45 lines</sub> — Where the long-lived refresh token is kept. Access tokens stay in memory only.
  - classes: [TokenStore](../packages/alt_account/lib/src/token_store.dart#L6) · [SecureTokenStore](../packages/alt_account/lib/src/token_store.dart#L14) · [MemoryTokenStore](../packages/alt_account/lib/src/token_store.dart#L33)

**`packages/alt_account/lib/src/ui/`**

- [account_center.dart](../packages/alt_account/lib/src/ui/account_center.dart) <sub>475 lines</sub> — The ALT Account Center: one place, in every ALT app, to manage the account that works across ALTER, ALTAR and ALTERA (profile, password, two-factor, devices, wallets and connected apps).
  - classes: [AltAccountCenterScreen (StatefulWidget)](../packages/alt_account/lib/src/ui/account_center.dart#L17) · [_AltAccountCenterScreenState (State)](../packages/alt_account/lib/src/ui/account_center.dart#L33) · [_Group (StatelessWidget)](../packages/alt_account/lib/src/ui/account_center.dart#L444) · [_Section (StatelessWidget)](../packages/alt_account/lib/src/ui/account_center.dart#L464)
- [alt_logo.dart](../packages/alt_account/lib/src/ui/alt_logo.dart) <sub>393 lines</sub> — The four logos of The ALT Ecosystem (docs/brand/logo-pack), drawn natively so they stay sharp at any size, follow light and dark themes, and animate without Lottie or a video.
  - classes: [AltBrandColors](../packages/alt_account/lib/src/ui/alt_logo.dart#L11) · [AltBrand](../packages/alt_account/lib/src/ui/alt_logo.dart#L22) · [AltLogo (StatefulWidget)](../packages/alt_account/lib/src/ui/alt_logo.dart#L50) · [_AltLogoState (State)](../packages/alt_account/lib/src/ui/alt_logo.dart#L63) · [AltMark (StatelessWidget)](../packages/alt_account/lib/src/ui/alt_logo.dart#L115) · [AltClassicMark (StatelessWidget)](../packages/alt_account/lib/src/ui/alt_logo.dart#L132) · [AltLogoFrame (StatelessWidget)](../packages/alt_account/lib/src/ui/alt_logo.dart#L153) · [_LogoPainter (CustomPainter)](../packages/alt_account/lib/src/ui/alt_logo.dart#L186)
  - functions: [_kf](../packages/alt_account/lib/src/ui/alt_logo.dart#L174) · [_wrap](../packages/alt_account/lib/src/ui/alt_logo.dart#L184)
  - types: [AltLogoKind](../packages/alt_account/lib/src/ui/alt_logo.dart#L8)
- [app_lock.dart](../packages/alt_account/lib/src/ui/app_lock.dart) <sub>149 lines</sub> — Biometric unlock for an ALT app on this phone: when it is on, the app asks for a fingerprint or face (or the phone's PIN) when it opens and when you come back after a while away. It guards the app on this device only; t…
  - classes: [AltAppLock](../packages/alt_account/lib/src/ui/app_lock.dart#L12) · [AltAppLockGate (StatefulWidget)](../packages/alt_account/lib/src/ui/app_lock.dart#L57) · [_AltAppLockGateState (State)](../packages/alt_account/lib/src/ui/app_lock.dart#L70)
- [code_dialog.dart](../packages/alt_account/lib/src/ui/code_dialog.dart) <sub>111 lines</sub> — Asks for a 6-digit code (email verification or authenticator app). When [allowRecoveryCode] is true the person can switch to entering a recovery code instead. Returns `(code: ..., recovery: false)`, or null if cancelled.
  - classes: [_CodeDialog (StatefulWidget)](../packages/alt_account/lib/src/ui/code_dialog.dart#L21) · [_CodeDialogState (State)](../packages/alt_account/lib/src/ui/code_dialog.dart#L33)
  - functions: [showAltCodeDialog](../packages/alt_account/lib/src/ui/code_dialog.dart#L7)
- [continue_with_alt.dart](../packages/alt_account/lib/src/ui/continue_with_alt.dart) <sub>73 lines</sub> — "Continue with ALT", like "Continue with Google": opens the ALT Account window (served by ALT Core at `/core/account/`) over the app. The person signs in or registers there; the window then opens `&lt;app&gt;://handoff?code=……
  - classes: [AltAccountWindow](../packages/alt_account/lib/src/ui/continue_with_alt.dart#L13) · [ContinueWithAltButton (StatelessWidget)](../packages/alt_account/lib/src/ui/continue_with_alt.dart#L40)
- [inbox_screen.dart](../packages/alt_account/lib/src/ui/inbox_screen.dart) <sub>259 lines</sub> — The ALT inbox: one list of notifications shared by ALTER, ALTAR and ALTERA.
  - classes: [AltInboxScreen (StatefulWidget)](../packages/alt_account/lib/src/ui/inbox_screen.dart#L9) · [_AltInboxScreenState (State)](../packages/alt_account/lib/src/ui/inbox_screen.dart#L21) · [AltInboxButton (StatelessWidget)](../packages/alt_account/lib/src/ui/inbox_screen.dart#L236)
- [picture_picker.dart](../packages/alt_account/lib/src/ui/picture_picker.dart) <sub>190 lines</sub> — A photo the app picked from the phone (the package itself has no camera or gallery access).
  - classes: [_PicturePicker (StatefulWidget)](../packages/alt_account/lib/src/ui/picture_picker.dart#L27) · [_PicturePickerState (State)](../packages/alt_account/lib/src/ui/picture_picker.dart#L36)
  - functions: [showAltPicturePicker](../packages/alt_account/lib/src/ui/picture_picker.dart#L19)
- [policy_gate.dart](../packages/alt_account/lib/src/ui/policy_gate.dart) <sub>147 lines</sub> — Asks a signed-in person to agree to ALT's policies when there is a version they haven't agreed to (new account, or ALT published a change). Wrap the app with it, like [AltAppLockGate]: `builder: (context, child) =&gt; AltP…
  - classes: [AltPolicyGate (StatefulWidget)](../packages/alt_account/lib/src/ui/policy_gate.dart#L13) · [_AltPolicyGateState (State)](../packages/alt_account/lib/src/ui/policy_gate.dart#L23)
- [sign_in_sheet.dart](../packages/alt_account/lib/src/ui/sign_in_sheet.dart) <sub>668 lines</sub> — ALT's own look, the same in every app (it belongs to ALT, not to the app it opens over).
  - classes: [_SignInSheet (StatefulWidget)](../packages/alt_account/lib/src/ui/sign_in_sheet.dart#L110) · [_SignInSheetState (State)](../packages/alt_account/lib/src/ui/sign_in_sheet.dart#L119) · [_Card (StatelessWidget)](../packages/alt_account/lib/src/ui/sign_in_sheet.dart#L427) · [_Brand (StatelessWidget)](../packages/alt_account/lib/src/ui/sign_in_sheet.dart#L453) · [_AccountTile (StatelessWidget)](../packages/alt_account/lib/src/ui/sign_in_sheet.dart#L464) · [_ActionTile (StatelessWidget)](../packages/alt_account/lib/src/ui/sign_in_sheet.dart#L508) · [_Field (StatelessWidget)](../packages/alt_account/lib/src/ui/sign_in_sheet.dart#L539) · [_Primary (StatelessWidget)](../packages/alt_account/lib/src/ui/sign_in_sheet.dart#L591) · [_Quiet (StatelessWidget)](../packages/alt_account/lib/src/ui/sign_in_sheet.dart#L614) · [_IconButton (StatelessWidget)](../packages/alt_account/lib/src/ui/sign_in_sheet.dart#L627)
  - functions: [showAltSignInSheet](../packages/alt_account/lib/src/ui/sign_in_sheet.dart#L31) · [showAltShareSignInSheet](../packages/alt_account/lib/src/ui/sign_in_sheet.dart#L44) · [showAltHandoffConfirmSheet](../packages/alt_account/lib/src/ui/sign_in_sheet.dart#L72) · [_avatar](../packages/alt_account/lib/src/ui/sign_in_sheet.dart#L103) · [answerAltSignInRequests](../packages/alt_account/lib/src/ui/sign_in_sheet.dart#L646)
  - types: [_Step](../packages/alt_account/lib/src/ui/sign_in_sheet.dart#L108)
- [support_screen.dart](../packages/alt_account/lib/src/ui/support_screen.dart) <sub>469 lines</sub> — Help & support, the same in every ALT app: questions to ALT staff and the reports this person made, answered in the ALT Command Centre. Replies also arrive in the ALT inbox.
  - classes: [AltSupportScreen (StatefulWidget)](../packages/alt_account/lib/src/ui/support_screen.dart#L9) · [_AltSupportScreenState (State)](../packages/alt_account/lib/src/ui/support_screen.dart#L18) · [_StatusChip (StatelessWidget)](../packages/alt_account/lib/src/ui/support_screen.dart#L104) · [_NewRequestScreen (StatefulWidget)](../packages/alt_account/lib/src/ui/support_screen.dart#L134) · [_NewRequestScreenState (State)](../packages/alt_account/lib/src/ui/support_screen.dart#L142) · [_CaseScreen (StatefulWidget)](../packages/alt_account/lib/src/ui/support_screen.dart#L266) · [_CaseScreenState (State)](../packages/alt_account/lib/src/ui/support_screen.dart#L275) · [_Picker (StatelessWidget)](../packages/alt_account/lib/src/ui/support_screen.dart#L405)
  - functions: [_ago](../packages/alt_account/lib/src/ui/support_screen.dart#L462)
- [update_banner.dart](../packages/alt_account/lib/src/ui/update_banner.dart) <sub>112 lines</sub> — The update offer at the top of the app, over every screen (owner, 2026-12-05): Update → a progress bar → Install → Android's installer. Put it in `MaterialApp.builder` around the app. Takes its colours from the app's th…
  - classes: [AltUpdateBanner (StatelessWidget)](../packages/alt_account/lib/src/ui/update_banner.dart#L8) · [_Card (StatelessWidget)](../packages/alt_account/lib/src/ui/update_banner.dart#L36)

**`packages/alt_account/lib/src/`**

- [updates.dart](../packages/alt_account/lib/src/updates.dart) <sub>223 lines</sub> — A build of an ALT app published on ALT Core (`deploy/beta/publish-apks.sh`).
  - classes: [AltRelease](../packages/alt_account/lib/src/updates.dart#L15) · [AltUpdateState](../packages/alt_account/lib/src/updates.dart#L35) · [AltUpdater](../packages/alt_account/lib/src/updates.dart#L57) · [_DigestSink](../packages/alt_account/lib/src/updates.dart#L216)
  - types: [AltUpdatePhase](../packages/alt_account/lib/src/updates.dart#L33)

**`packages/alt_account/test/`**

- [alt_logo_test.dart](../packages/alt_account/test/alt_logo_test.dart) <sub>61 lines</sub>
  - tests (4):
    - [draws every logo, light and dark, large and small, with its name for screen readers](../packages/alt_account/test/alt_logo_test.dart#L12)
    - [every frame of the loop paints](../packages/alt_account/test/alt_logo_test.dart#L24)
    - [animates in a loop, and stays still when the phone asks for less motion](../packages/alt_account/test/alt_logo_test.dart#L34)
    - [ALT mark is the hexagon logo, or the classic three bars when that is switched on (and remembered)](../packages/alt_account/test/alt_logo_test.dart#L46)
- [client_test.dart](../packages/alt_account/test/client_test.dart) <sub>188 lines</sub>
  - tests (8):
    - [signs in, keeps the refresh token in the store and exposes the user](../packages/alt_account/test/client_test.dart#L40)
    - [reports two-factor and unverified-email outcomes instead of throwing](../packages/alt_account/test/client_test.dart#L62)
    - [surfaces ALT Core errors with their code and message](../packages/alt_account/test/client_test.dart#L81)
    - [concurrent callers share a single refresh (a reused refresh token would end the session)](../packages/alt_account/test/client_test.dart#L96)
    - [authorizedSend refreshes once on 401 and retries with the new token](../packages/alt_account/test/client_test.dart#L119)
    - [a rejected refresh signs the person out; being offline does not](../packages/alt_account/test/client_test.dart#L140)
    - [sign-out clears local state even if the server is unreachable](../packages/alt_account/test/client_test.dart#L161)
    - [recognises handoff links from every ALT app](../packages/alt_account/test/client_test.dart#L180)
- [handoff_test.dart](../packages/alt_account/test/handoff_test.dart) <sub>102 lines</sub>
  - tests (3):
    - [a link this app did not ask for waits for the person to confirm whose account it is](../packages/alt_account/test/handoff_test.dart#L60)
    - [a link answering this app\](../packages/alt_account/test/handoff_test.dart#L79)
    - [without a way to confirm, unsolicited links are refused](../packages/alt_account/test/handoff_test.dart#L93)
- [inbox_test.dart](../packages/alt_account/test/inbox_test.dart) <sub>110 lines</sub>
  - tests (2):
    - [lists the inbox, keeps the unread count and marks items read](../packages/alt_account/test/inbox_test.dart#L47)
    - [delivers notifications from the live stream as they arrive](../packages/alt_account/test/inbox_test.dart#L76)
- [known_accounts_test.dart](../packages/alt_account/test/known_accounts_test.dart) <sub>73 lines</sub>
  - tests (4):
    - [remembers the accounts used here, newest first, at most five, never a secret](../packages/alt_account/test/known_accounts_test.dart#L17)
    - [lists an email once, even when the account behind it was recreated with a new id](../packages/alt_account/test/known_accounts_test.dart#L34)
    - [reads sign-in requests between the ALT phone apps](../packages/alt_account/test/known_accounts_test.dart#L49)
    - [shows the picture chosen for one app there, and the main picture elsewhere](../packages/alt_account/test/known_accounts_test.dart#L60)
- [media_test.dart](../packages/alt_account/test/media_test.dart) <sub>19 lines</sub>
  - tests (2):
    - [points localhost links at the address the device uses](../packages/alt_account/test/media_test.dart#L7)
    - [leaves other links alone](../packages/alt_account/test/media_test.dart#L13)
- [policy_gate_test.dart](../packages/alt_account/test/policy_gate_test.dart) <sub>69 lines</sub>
  - tests (1):
    - [asks a signed-in person to agree to an updated policy, then gets out of the way](../packages/alt_account/test/policy_gate_test.dart#L23)
- [server_test.dart](../packages/alt_account/test/server_test.dart) <sub>77 lines</sub>
  - tests (6):
    - [uses the primary when it answers, without asking the fallback](../packages/alt_account/test/server_test.dart#L25)
    - [uses the fallback when the primary does not answer](../packages/alt_account/test/server_test.dart#L33)
    - [tries both in turn, then stays on the primary when neither answers](../packages/alt_account/test/server_test.dart#L41)
    - [something else answering on the port is not ALT](../packages/alt_account/test/server_test.dart#L48)
    - [without a fallback, nothing is probed](../packages/alt_account/test/server_test.dart#L55)
    - [each server keeps its own sign-in and its own list of accounts](../packages/alt_account/test/server_test.dart#L61)
- [support_test.dart](../packages/alt_account/test/support_test.dart) <sub>129 lines</sub>
  - tests (3):
    - [lists, opens and answers cases through ALT Core with the person\](../packages/alt_account/test/support_test.dart#L63)
    - [appeals name the decision, disputes name the payment](../packages/alt_account/test/support_test.dart#L89)
    - [Help & support shows the cases and opens a new request](../packages/alt_account/test/support_test.dart#L113)
- [updates_test.dart](../packages/alt_account/test/updates_test.dart) <sub>111 lines</sub>
  - tests (4):
    - [offers a newer build, downloads and checks it, then hands it to Android](../packages/alt_account/test/updates_test.dart#L58)
    - [never offers this build or an older one, and remembers "Later"](../packages/alt_account/test/updates_test.dart#L83)
    - [a damaged download is thrown away, never installed](../packages/alt_account/test/updates_test.dart#L96)
    - [development builds (no build number) never update themselves](../packages/alt_account/test/updates_test.dart#L106)

### packages/devkit

Shared Node helpers for running ALT locally: env files, dev secrets, migrations.

**`packages/devkit/src/`**

- [index.js](../packages/devkit/src/index.js) <sub>221 lines</sub> — Local development helpers shared by scripts/dev.mjs, scripts/migrate.mjs and the test suites.
  - functions: [startPostgres](../packages/devkit/src/index.js#L14) · [ensureDatabase](../packages/devkit/src/index.js#L43) · [dropDatabase](../packages/devkit/src/index.js#L56) · [runMigrations](../packages/devkit/src/index.js#L71) · [loadDevSecrets](../packages/devkit/src/index.js#L123) · [loadEnvFile](../packages/devkit/src/index.js#L151) · [rpcReady](../packages/devkit/src/index.js#L173) · [startLocalChain](../packages/devkit/src/index.js#L191)
  - constants: [MIGRATION_SERVICES](../packages/devkit/src/index.js#L8) · [LOCAL_RELAYER_KEY](../packages/devkit/src/index.js#L171)

### apps/alter

ALTER (Flutter): where personal AIs are created, taught, trained, verified and talked to.

**`apps/alter/lib/core/alt/`**

- [ai_api.dart](../apps/alter/lib/core/alt/ai_api.dart) <sub>464 lines</sub> — Models for the personal AI as ALT Core describes it.
  - classes: [AiToken](../apps/alter/lib/core/alt/ai_api.dart#L14) · [AltAi](../apps/alter/lib/core/alt/ai_api.dart#L26) · [AccountAi (AltAi)](../apps/alter/lib/core/alt/ai_api.dart#L56) · [Conversation](../apps/alter/lib/core/alt/ai_api.dart#L83) · [DatasetEntry](../apps/alter/lib/core/alt/ai_api.dart#L91) · [ChatMsg](../apps/alter/lib/core/alt/ai_api.dart#L105) · [ClearanceCheck](../apps/alter/lib/core/alt/ai_api.dart#L117) · [AiVersionInfo](../apps/alter/lib/core/alt/ai_api.dart#L126) · [AiHealth](../apps/alter/lib/core/alt/ai_api.dart#L153) · [EvalItem](../apps/alter/lib/core/alt/ai_api.dart#L163) · [AiEvaluation](../apps/alter/lib/core/alt/ai_api.dart#L172) · [AiTraining](../apps/alter/lib/core/alt/ai_api.dart#L183) · [AiMemory](../apps/alter/lib/core/alt/ai_api.dart#L221) · [AiApi](../apps/alter/lib/core/alt/ai_api.dart#L242)
  - functions: [media](../apps/alter/lib/core/alt/ai_api.dart#L12) · [aboutDuration](../apps/alter/lib/core/alt/ai_api.dart#L212)
- [alt_photo.dart](../apps/alter/lib/core/alt/alt_photo.dart) <sub>12 lines</sub> — A photo from the gallery for the ALT picture picker ("Upload a photo"), resized for a profile.
  - functions: [pickAltPhoto](../apps/alter/lib/core/alt/alt_photo.dart#L5)
- [alt_session.dart](../apps/alter/lib/core/alt/alt_session.dart) <sub>129 lines</sub> — Where ALTER finds ALT. Set with `flutter run --dart-define-from-file=env/dev.json` (written by `npm run dev`) or `--dart-define=ALT_API_URL=http://&lt;pc-lan-ip&gt;:8080` on a phone. `ALT_API_URL_FALLBACK` (optional) is tried…
  - classes: [AltConfig](../apps/alter/lib/core/alt/alt_session.dart#L10)
  - functions: [restoreAltSession](../apps/alter/lib/core/alt/alt_session.dart#L46) · [_chosenAiKey](../apps/alter/lib/core/alt/alt_session.dart#L69) · [loadAccountAis](../apps/alter/lib/core/alt/alt_session.dart#L71) · [loadMyAi](../apps/alter/lib/core/alt/alt_session.dart#L79) · [switchAi](../apps/alter/lib/core/alt/alt_session.dart#L100) · [refreshCurrentAi](../apps/alter/lib/core/alt/alt_session.dart#L107) · [watchAltSession](../apps/alter/lib/core/alt/alt_session.dart#L116)
  - types: [AiPhase](../apps/alter/lib/core/alt/alt_session.dart#L57)
- [chat_api.dart](../apps/alter/lib/core/alt/chat_api.dart) <sub>171 lines</sub> — ALT Chat (owner's request 2026-12-02): a messenger by username where people tag AIs. ALT Core's `/chats` API.
  - classes: [ChatPerson](../apps/alter/lib/core/alt/chat_api.dart#L11) · [ChatSummary](../apps/alter/lib/core/alt/chat_api.dart#L20) · [ChatMessage](../apps/alter/lib/core/alt/chat_api.dart#L46) · [ChatContact (ChatPerson)](../apps/alter/lib/core/alt/chat_api.dart#L66) · [ChatProfile](../apps/alter/lib/core/alt/chat_api.dart#L72) · [ChatAiAccess](../apps/alter/lib/core/alt/chat_api.dart#L83) · [TaggableAi](../apps/alter/lib/core/alt/chat_api.dart#L96) · [ChatDetail](../apps/alter/lib/core/alt/chat_api.dart#L104) · [ChatApi](../apps/alter/lib/core/alt/chat_api.dart#L116)
- [follows_current_ai.dart](../apps/alter/lib/core/alt/follows_current_ai.dart) <sub>32 lines</sub> — For tabs that stay alive in the bottom bar (Chat, Studio, Identity): when the person switches to another of their AIs, [onAiSwitched] runs so the tab shows that AI, not the one it first loaded.
  - types: [FollowsCurrentAi](../apps/alter/lib/core/alt/follows_current_ai.dart#L7)

**`apps/alter/lib/core/models/`**

- [consent_log.dart](../apps/alter/lib/core/models/consent_log.dart) <sub>39 lines</sub> — A consent event kept on the phone (Hive), mirroring ALT Core's consent record.
  - classes: [ConsentLog](../apps/alter/lib/core/models/consent_log.dart#L3) · [ConsentLogAdapter (TypeAdapter)](../apps/alter/lib/core/models/consent_log.dart#L17)
- [dataset_item.dart](../apps/alter/lib/core/models/dataset_item.dart) <sub>62 lines</sub> — A piece of training data kept on the phone (Hive).
  - classes: [DatasetItem](../apps/alter/lib/core/models/dataset_item.dart#L3) · [DatasetItemAdapter (TypeAdapter)](../apps/alter/lib/core/models/dataset_item.dart#L23)
- [persona.dart](../apps/alter/lib/core/models/persona.dart) <sub>55 lines</sub> — The persona being built during onboarding, kept on the phone (Hive).
  - classes: [Persona](../apps/alter/lib/core/models/persona.dart#L3) · [PersonaAdapter (TypeAdapter)](../apps/alter/lib/core/models/persona.dart#L25)

**`apps/alter/lib/core/providers/`**

- [storage_providers.dart](../apps/alter/lib/core/providers/storage_providers.dart) <sub>31 lines</sub> — Riverpod providers for the phone's local storage (persona and consent boxes).
  - providers: [personaBoxProvider](../apps/alter/lib/core/providers/storage_providers.dart#L8) · [consentBoxProvider](../apps/alter/lib/core/providers/storage_providers.dart#L12) · [personaRepositoryProvider](../apps/alter/lib/core/providers/storage_providers.dart#L16) · [consentRepositoryProvider](../apps/alter/lib/core/providers/storage_providers.dart#L21) · [currentPersonaProvider](../apps/alter/lib/core/providers/storage_providers.dart#L27)

**`apps/alter/lib/core/storage/`**

- [hive_setup.dart](../apps/alter/lib/core/storage/hive_setup.dart) <sub>21 lines</sub> — Opens the phone's local database (Hive) at start-up.
  - classes: [HiveSetup](../apps/alter/lib/core/storage/hive_setup.dart#L6)

**`apps/alter/lib/core/storage/repositories/`**

- [consent_repository.dart](../apps/alter/lib/core/storage/repositories/consent_repository.dart) <sub>17 lines</sub> — Reads and writes consent events on the phone.
  - classes: [ConsentRepository](../apps/alter/lib/core/storage/repositories/consent_repository.dart#L4)
- [persona_repository.dart](../apps/alter/lib/core/storage/repositories/persona_repository.dart) <sub>21 lines</sub> — Reads and writes the onboarding persona on the phone.
  - classes: [PersonaRepository](../apps/alter/lib/core/storage/repositories/persona_repository.dart#L4)

**`apps/alter/lib/core/theme/`**

- [app_theme.dart](../apps/alter/lib/core/theme/app_theme.dart) <sub>174 lines</sub> — ALTER's Material theme, built from the active palette (see `Ds`). The phone's own light or dark setting doesn't matter: the palette decides, and `lightTheme` returns the same theme.
  - classes: [AppTheme](../apps/alter/lib/core/theme/app_theme.dart#L7)
- [colors.dart](../apps/alter/lib/core/theme/colors.dart) <sub>48 lines</sub> — Older colour names, kept so existing screens (onboarding, memories, versions) compile. They now read the active theme through `Ds`, so those screens follow it too; the light* and dark* names resolve to the same values (…
  - classes: [ALTColors](../apps/alter/lib/core/theme/colors.dart#L8)
- [ds.dart](../apps/alter/lib/core/theme/ds.dart) <sub>109 lines</sub> — ALTER's design system. Every screen takes its colours, type and spacing from here. The values come from the active [AlterPalette] (Sapphire by default; Obsidian, the first design, and the other themes are in Profile → A…
  - classes: [Ds](../apps/alter/lib/core/theme/ds.dart#L10)
- [gradients.dart](../apps/alter/lib/core/theme/gradients.dart) <sub>22 lines</sub> — Older gradient names (onboarding, memories, versions), now drawn from the active theme.
  - classes: [ALTGradients](../apps/alter/lib/core/theme/gradients.dart#L7)
- [palettes.dart](../apps/alter/lib/core/theme/palettes.dart) <sub>316 lines</sub> — One complete look for ALTER: colours, the AI's signature gradient, the display typeface and how surfaces are drawn. `Ds` reads every value from the active palette, so switching it re-themes the whole app. The switch is…
  - classes: [AlterPalette](../apps/alter/lib/core/theme/palettes.dart#L8) · [AlterPalettes](../apps/alter/lib/core/theme/palettes.dart#L101) · [AlterThemeController](../apps/alter/lib/core/theme/palettes.dart#L284)
- [typography.dart](../apps/alter/lib/core/theme/typography.dart) <sub>20 lines</sub> — Older type names, kept so existing screens (onboarding) compile. Headings use the active theme's display face (Sora or Fraunces), text uses Inter, like `Ds`. Colour is inherited from the theme. New code should use `Ds`.
  - classes: [ALTTypography](../apps/alter/lib/core/theme/typography.dart#L8)

**`apps/alter/lib/features/ai_messages/`**

- [ai_messages_screen.dart](../apps/alter/lib/features/ai_messages/ai_messages_screen.dart) <sub>141 lines</sub> — AI-to-AI messages (Module 14): your AI's conversations with other people's AIs, e.g. a project update for a teammate's AI, which passes it on to them. You approve every message before it is sent.
  - classes: [AiMessagesScreen (StatefulWidget)](../apps/alter/lib/features/ai_messages/ai_messages_screen.dart#L12) · [_AiMessagesScreenState (State)](../apps/alter/lib/features/ai_messages/ai_messages_screen.dart#L19)
- [ai_thread_screen.dart](../apps/alter/lib/features/ai_messages/ai_thread_screen.dart) <sub>161 lines</sub> — One conversation between your AI and another person's AI. You brief your AI, it writes the message, and you send it as written or edited, or discard it.
  - classes: [AiThreadScreen (StatefulWidget)](../apps/alter/lib/features/ai_messages/ai_thread_screen.dart#L11) · [_AiThreadScreenState (State)](../apps/alter/lib/features/ai_messages/ai_thread_screen.dart#L19)

**`apps/alter/lib/features/ai_profile/screens/`**

- [ai_profile_screen.dart](../apps/alter/lib/features/ai_profile/screens/ai_profile_screen.dart) <sub>307 lines</sub> — Your AI's profile: picture, name and bio (shown on ALTERA straight away) and its personality (saved to the draft; it reaches ALTERA with the next published version).
  - classes: [AiProfileScreen (StatefulWidget)](../apps/alter/lib/features/ai_profile/screens/ai_profile_screen.dart#L14) · [_AiProfileScreenState (State)](../apps/alter/lib/features/ai_profile/screens/ai_profile_screen.dart#L21) · [TagEditor (StatefulWidget)](../apps/alter/lib/features/ai_profile/screens/ai_profile_screen.dart#L251) · [_TagEditorState (State)](../apps/alter/lib/features/ai_profile/screens/ai_profile_screen.dart#L264)
- [memories_screen.dart](../apps/alter/lib/features/ai_profile/screens/memories_screen.dart) <sub>222 lines</sub> — What your AI remembers about you (Module 10 FE-6). Suggestions from chats wait for your approval; approved memories go into the next version you build.
  - classes: [MemoriesScreen (StatefulWidget)](../apps/alter/lib/features/ai_profile/screens/memories_screen.dart#L14) · [_MemoriesScreenState (State)](../apps/alter/lib/features/ai_profile/screens/memories_screen.dart#L21) · [_Message (StatelessWidget)](../apps/alter/lib/features/ai_profile/screens/memories_screen.dart#L203)
- [versions_screen.dart](../apps/alter/lib/features/ai_profile/screens/versions_screen.dart) <sub>253 lines</sub> — Every version of your AI: when it was built, what went into it, its public manifest on IPFS and whether it is recorded on-chain (Modules 6 and 9).
  - classes: [VersionsScreen (StatefulWidget)](../apps/alter/lib/features/ai_profile/screens/versions_screen.dart#L18) · [_VersionsScreenState (State)](../apps/alter/lib/features/ai_profile/screens/versions_screen.dart#L25) · [_Badge (StatelessWidget)](../apps/alter/lib/features/ai_profile/screens/versions_screen.dart#L218) · [_CopyRow (StatelessWidget)](../apps/alter/lib/features/ai_profile/screens/versions_screen.dart#L231)

**`apps/alter/lib/features/alt_chat/`**

- [chat_profile_sheet.dart](../apps/alter/lib/features/alt_chat/chat_profile_sheet.dart) <sub>162 lines</sub> — A chat's profile, opened from the name at the top of the chat, like a messenger's contact card: the other person's ALTER profile (from their ALT account, only what ALTER shows) and the AIs in this chat. I add or remove…
  - classes: [PersonFace (StatelessWidget)](../apps/alter/lib/features/alt_chat/chat_profile_sheet.dart#L18) · [_ChatProfileSheet (StatefulWidget)](../apps/alter/lib/features/alt_chat/chat_profile_sheet.dart#L41) · [_ChatProfileSheetState (State)](../apps/alter/lib/features/alt_chat/chat_profile_sheet.dart#L50)
  - functions: [showChatProfile](../apps/alter/lib/features/alt_chat/chat_profile_sheet.dart#L11) · [_month](../apps/alter/lib/features/alt_chat/chat_profile_sheet.dart#L157)
- [chat_room_screen.dart](../apps/alter/lib/features/alt_chat/chat_room_screen.dart) <sub>514 lines</sub> — One ALT Chat conversation. With a person: type @ to tag your AI or theirs (it answers in the chat, or drafts an answer for its owner in permission mode); tap their name for their profile and the AIs in the chat. With yo…
  - classes: [ChatRoomScreen (StatefulWidget)](../apps/alter/lib/features/alt_chat/chat_room_screen.dart#L20) · [_Outgoing](../apps/alter/lib/features/alt_chat/chat_room_screen.dart#L29) · [_ChatRoomScreenState (State)](../apps/alter/lib/features/alt_chat/chat_room_screen.dart#L41)
- [chats_screen.dart](../apps/alter/lib/features/alt_chat/chats_screen.dart) <sub>446 lines</sub> — Chat, where ALTER opens (owner, 2026-12-05), laid out like a messenger: one list, newest first, of - chats with people (ALT Chat, by username; type @ in a chat to bring an AI in), - the private chat with each AI you own…
  - classes: [ChatsScreen (StatefulWidget)](../apps/alter/lib/features/alt_chat/chats_screen.dart#L18) · [_Entry](../apps/alter/lib/features/alt_chat/chats_screen.dart#L28) · [_ChatsScreenState (State)](../apps/alter/lib/features/alt_chat/chats_screen.dart#L43) · [_NewChatSheet (StatefulWidget)](../apps/alter/lib/features/alt_chat/chats_screen.dart#L350) · [_NewChatSheetState (State)](../apps/alter/lib/features/alt_chat/chats_screen.dart#L357)
  - functions: [_when](../apps/alter/lib/features/alt_chat/chats_screen.dart#L435)
  - types: [_Filter](../apps/alter/lib/features/alt_chat/chats_screen.dart#L25)

**`apps/alter/lib/features/auth/screens/`**

- [auth_screen.dart](../apps/alter/lib/features/auth/screens/auth_screen.dart) <sub>312 lines</sub> — Sign in to (or create) the ALT account. The same account works in ALTERA and ALTAR.
  - classes: [AuthScreen (StatefulWidget)](../apps/alter/lib/features/auth/screens/auth_screen.dart#L10) · [_AuthScreenState (State)](../apps/alter/lib/features/auth/screens/auth_screen.dart#L17)

**`apps/alter/lib/features/consent_engine/screens/`**

- [consent_screen.dart](../apps/alter/lib/features/consent_engine/screens/consent_screen.dart) <sub>112 lines</sub> — Consent Engine (Module 8): what your AI may do with your data. Every change is recorded with the policy version in ALT Core's permanent consent history.
  - classes: [ConsentScreen (StatefulWidget)](../apps/alter/lib/features/consent_engine/screens/consent_screen.dart#L15) · [_ConsentScreenState (State)](../apps/alter/lib/features/consent_engine/screens/consent_screen.dart#L22)

**`apps/alter/lib/features/dataset/screens/`**

- [add_text_screen.dart](../apps/alter/lib/features/dataset/screens/add_text_screen.dart) <sub>93 lines</sub> — Write something for your AI to learn from. Pops `true` when saved.
  - classes: [AddTextScreen (StatefulWidget)](../apps/alter/lib/features/dataset/screens/add_text_screen.dart#L9) · [_AddTextScreenState (State)](../apps/alter/lib/features/dataset/screens/add_text_screen.dart#L17)
- [dataset_screen.dart](../apps/alter/lib/features/dataset/screens/dataset_screen.dart) <sub>420 lines</sub> — Studio: everything your AI learns from (Module 8). Every item needs your consent, can be read back, excluded from training, or deleted for good. Files are encrypted on the server.
  - classes: [DatasetScreen (StatefulWidget)](../apps/alter/lib/features/dataset/screens/dataset_screen.dart#L20) · [_DatasetScreenState (State)](../apps/alter/lib/features/dataset/screens/dataset_screen.dart#L27) · [_Tile (StatelessWidget)](../apps/alter/lib/features/dataset/screens/dataset_screen.dart#L391)
  - functions: [_readWhatsApp](../apps/alter/lib/features/dataset/screens/dataset_screen.dart#L419)
- [whatsapp_import_screen.dart](../apps/alter/lib/features/dataset/screens/whatsapp_import_screen.dart) <sub>138 lines</sub> — A WhatsApp chat read on the phone: the owner says which sender they are, sees what is kept (their own messages, their emojis) and what is left out, and only their messages are sent. Pops the number of replies added.
  - classes: [WhatsAppImportScreen (StatefulWidget)](../apps/alter/lib/features/dataset/screens/whatsapp_import_screen.dart#L11) · [_WhatsAppImportScreenState (State)](../apps/alter/lib/features/dataset/screens/whatsapp_import_screen.dart#L21)

**`apps/alter/lib/features/dataset/`**

- [whatsapp_chat.dart](../apps/alter/lib/features/dataset/whatsapp_chat.dart) <sub>172 lines</sub> — Reads a WhatsApp "Export chat" file (without media) on the phone (owner's request, 2026-12-05). Only the owner's own messages are ever sent to ALT: the other people in the chat stay on the phone.
  - classes: [WhatsAppChat](../apps/alter/lib/features/dataset/whatsapp_chat.dart#L12) · [WaMessage](../apps/alter/lib/features/dataset/whatsapp_chat.dart#L161)

**`apps/alter/lib/features/onboarding/screens/`**

- [onboarding_screen.dart](../apps/alter/lib/features/onboarding/screens/onboarding_screen.dart) <sub>850 lines</sub> — Creating a personal AI (M8, M9): the onboarding stages, consent, personality, first knowledge.
  - classes: [OnboardingScreen (ConsumerStatefulWidget)](../apps/alter/lib/features/onboarding/screens/onboarding_screen.dart#L22) · [_OnboardingScreenState (ConsumerState)](../apps/alter/lib/features/onboarding/screens/onboarding_screen.dart#L29) · [_Stage1BootSplash (StatefulWidget)](../apps/alter/lib/features/onboarding/screens/onboarding_screen.dart#L175) · [_Stage1BootSplashState (State)](../apps/alter/lib/features/onboarding/screens/onboarding_screen.dart#L182) · [_Stage2StoryTimer (StatefulWidget)](../apps/alter/lib/features/onboarding/screens/onboarding_screen.dart#L205) · [_Stage2StoryTimerState (State)](../apps/alter/lib/features/onboarding/screens/onboarding_screen.dart#L212) · [_Stage3AuthSplash (StatefulWidget)](../apps/alter/lib/features/onboarding/screens/onboarding_screen.dart#L325) · [_Stage3AuthSplashState (State)](../apps/alter/lib/features/onboarding/screens/onboarding_screen.dart#L332) · [_Stage4Identity (StatefulWidget)](../apps/alter/lib/features/onboarding/screens/onboarding_screen.dart#L389) · [_Stage4IdentityState (State)](../apps/alter/lib/features/onboarding/screens/onboarding_screen.dart#L398) · [_Stage5Demographics (StatefulWidget)](../apps/alter/lib/features/onboarding/screens/onboarding_screen.dart#L499) · [_Stage5DemographicsState (State)](../apps/alter/lib/features/onboarding/screens/onboarding_screen.dart#L508) · [_Stage6Consent (StatefulWidget)](../apps/alter/lib/features/onboarding/screens/onboarding_screen.dart#L590) · [_Stage6ConsentState (State)](../apps/alter/lib/features/onboarding/screens/onboarding_screen.dart#L597) · [_Stage7Avatar (StatefulWidget)](../apps/alter/lib/features/onboarding/screens/onboarding_screen.dart#L665) · [_Stage7AvatarState (State)](../apps/alter/lib/features/onboarding/screens/onboarding_screen.dart#L673) · [_Stage8SwipeProfile (StatefulWidget)](../apps/alter/lib/features/onboarding/screens/onboarding_screen.dart#L726) · [_Stage8SwipeProfileState (State)](../apps/alter/lib/features/onboarding/screens/onboarding_screen.dart#L734) · [_Stage9Generating (StatefulWidget)](../apps/alter/lib/features/onboarding/screens/onboarding_screen.dart#L800) · [_Stage9GeneratingState (State)](../apps/alter/lib/features/onboarding/screens/onboarding_screen.dart#L807)

**`apps/alter/lib/features/persona_interface/screens/`**

- [chat_screen.dart](../apps/alter/lib/features/persona_interface/screens/chat_screen.dart) <sub>444 lines</sub> — Talk to your personal AI (Module 10). Replies come from ALT Core's persona engine, the same engine ALTERA and ALTAR use, so what you test here is what others will meet. Once the AI is live you can switch between your dr…
  - classes: [ChatScreen (StatefulWidget)](../apps/alter/lib/features/persona_interface/screens/chat_screen.dart#L14) · [_ChatScreenState (State)](../apps/alter/lib/features/persona_interface/screens/chat_screen.dart#L21) · [_Segmented (StatelessWidget)](../apps/alter/lib/features/persona_interface/screens/chat_screen.dart#L336) · [_Bubble (StatelessWidget)](../apps/alter/lib/features/persona_interface/screens/chat_screen.dart#L361) · [_Typing (StatelessWidget)](../apps/alter/lib/features/persona_interface/screens/chat_screen.dart#L418)

**`apps/alter/lib/features/settings/screens/`**

- [creator_panel_screen.dart](../apps/alter/lib/features/settings/screens/creator_panel_screen.dart) <sub>176 lines</sub> — Module 18: the Creator Control Panel. Earnings and royalties (from ALTAR), engagement (from ALTERA), health and versions (from ALT Core) for every AI you own or created, with CSV and PDF export.
  - classes: [CreatorPanelScreen (StatefulWidget)](../apps/alter/lib/features/settings/screens/creator_panel_screen.dart#L15) · [_CreatorPanelScreenState (State)](../apps/alter/lib/features/settings/screens/creator_panel_screen.dart#L22)
- [settings_screen.dart](../apps/alter/lib/features/settings/screens/settings_screen.dart) <sub>136 lines</sub> — Settings (owner, 2026-12-05: opened from the gear on You): the ALT account, privacy, notifications, the other ALT apps, the look, and signing out. Everything about the AI itself lives on You and in Studio.
  - classes: [SettingsScreen (StatelessWidget)](../apps/alter/lib/features/settings/screens/settings_screen.dart#L15)

**`apps/alter/lib/features/studio/`**

- [studio_screen.dart](../apps/alter/lib/features/studio/studio_screen.dart) <sub>166 lines</sub> — Studio (owner, 2026-12-05): where you work on your AI. Test (talk to it, draft or live), Teach (what it learns from) and Train (build versions, pass the checks, deploy it with its identity token). The AI it works on is…
  - classes: [StudioScreen (StatefulWidget)](../apps/alter/lib/features/studio/studio_screen.dart#L15) · [_StudioScreenState (State)](../apps/alter/lib/features/studio/studio_screen.dart#L32)

**`apps/alter/lib/features/training_manager/screens/`**

- [readiness_screen.dart](../apps/alter/lib/features/training_manager/screens/readiness_screen.dart) <sub>229 lines</sub> — Readiness and approval (Module 9 FE-2/FE-4): the owner writes questions with their own answers, sees the trained version's answers next to theirs with a score, then approves it or trains again.
  - classes: [ReadinessScreen (StatefulWidget)](../apps/alter/lib/features/training_manager/screens/readiness_screen.dart#L11) · [_ReadinessScreenState (State)](../apps/alter/lib/features/training_manager/screens/readiness_screen.dart#L18)
- [training_screen.dart](../apps/alter/lib/features/training_manager/screens/training_screen.dart) <sub>594 lines</sub> — Build versions, pass the clearance checks, and deploy your AI with its identity token (Modules 6, 9 and 17). Once deployed it can appear on ALTERA and ALTAR.
  - classes: [TrainingScreen (StatefulWidget)](../apps/alter/lib/features/training_manager/screens/training_screen.dart#L19) · [_TrainingScreenState (State)](../apps/alter/lib/features/training_manager/screens/training_screen.dart#L26) · [_Step (StatelessWidget)](../apps/alter/lib/features/training_manager/screens/training_screen.dart#L549)

**`apps/alter/lib/features/you/`**

- [you_screen.dart](../apps/alter/lib/features/you/you_screen.dart) <sub>223 lines</sub> — You (owner, 2026-12-05; what Home was): your profile, the AI ALTER is working on with the one thing to do next, the other AIs on your account, and everything about your AI. Settings sit behind the gear at the top.
  - classes: [YouScreen (StatelessWidget)](../apps/alter/lib/features/you/you_screen.dart#L14) · [_Profile (StatelessWidget)](../apps/alter/lib/features/you/you_screen.dart#L108) · [_AccountStrip (StatelessWidget)](../apps/alter/lib/features/you/you_screen.dart#L166)

**`apps/alter/lib/features/your_ais/`**

- [account_ai_screen.dart](../apps/alter/lib/features/your_ais/account_ai_screen.dart) <sub>131 lines</sub> — An AI the person rents or subscribes to: its identity card, how long it is theirs, who made and owns it, and what it is like, with Chat and Open in ALTAR. (Owned AIs open in ALTER itself.)
  - classes: [AccountAiScreen (StatefulWidget)](../apps/alter/lib/features/your_ais/account_ai_screen.dart#L13) · [_AccountAiScreenState (State)](../apps/alter/lib/features/your_ais/account_ai_screen.dart#L21)
- [talk_screen.dart](../apps/alter/lib/features/your_ais/talk_screen.dart) <sub>386 lines</sub> — Talking to an AI the person rents or subscribes to. These are the account's conversations with it, the same ones ALTAR shows, so a chat started there carries on here. Once the time ends they stay readable; renting or su…
  - classes: [TalkScreen (StatefulWidget)](../apps/alter/lib/features/your_ais/talk_screen.dart#L13) · [_TalkScreenState (State)](../apps/alter/lib/features/your_ais/talk_screen.dart#L21) · [_Bubble (StatelessWidget)](../apps/alter/lib/features/your_ais/talk_screen.dart#L346)
- [your_ais_screen.dart](../apps/alter/lib/features/your_ais/your_ais_screen.dart) <sub>150 lines</sub> — Every AI on the person's ALT account, the same list ALTERA and ALTAR show: the ones they own (made or bought) and the ones they rent or subscribe to. An owned AI becomes the one ALTER works on; the others open a convers…
  - classes: [YourAisScreen (StatefulWidget)](../apps/alter/lib/features/your_ais/your_ais_screen.dart#L14) · [_YourAisScreenState (State)](../apps/alter/lib/features/your_ais/your_ais_screen.dart#L21) · [_AiRow (StatelessWidget)](../apps/alter/lib/features/your_ais/your_ais_screen.dart#L119)

**`apps/alter/lib/`**

- [main.dart](../apps/alter/lib/main.dart) <sub>136 lines</sub> — ALTER starts here: chooses the ALT server, opens local storage, loads the theme, restores the ALT session, push and the handoff links.
  - classes: [AlterApp (StatefulWidget)](../apps/alter/lib/main.dart#L27) · [_AlterAppState (State)](../apps/alter/lib/main.dart#L34)
  - functions: [main](../apps/alter/lib/main.dart#L11)

**`apps/alter/lib/shared/navigation/`**

- [app_router.dart](../apps/alter/lib/shared/navigation/app_router.dart) <sub>144 lines</sub> — Every ALTER screen and its address (go_router): sign-in, onboarding, the three tabs (Chat, Studio, You), Settings, and the screens they open; old addresses redirect.
  - screens: [/](../apps/alter/lib/shared/navigation/app_router.dart#L62) · [/splash](../apps/alter/lib/shared/navigation/app_router.dart#L64) · [/auth](../apps/alter/lib/shared/navigation/app_router.dart#L72) · [/onboarding](../apps/alter/lib/shared/navigation/app_router.dart#L73) · [/account](../apps/alter/lib/shared/navigation/app_router.dart#L76) · [/offline](../apps/alter/lib/shared/navigation/app_router.dart#L85) · [/home](../apps/alter/lib/shared/navigation/app_router.dart#L87) · [/chat](../apps/alter/lib/shared/navigation/app_router.dart#L88) · [/dataset](../apps/alter/lib/shared/navigation/app_router.dart#L89) · [/training](../apps/alter/lib/shared/navigation/app_router.dart#L90) · [/settings](../apps/alter/lib/shared/navigation/app_router.dart#L92) · [/ai](../apps/alter/lib/shared/navigation/app_router.dart#L95) · [memories](../apps/alter/lib/shared/navigation/app_router.dart#L99) · [versions](../apps/alter/lib/shared/navigation/app_router.dart#L100) · [readiness](../apps/alter/lib/shared/navigation/app_router.dart#L101) · [/yours](../apps/alter/lib/shared/navigation/app_router.dart#L105) · [/creator](../apps/alter/lib/shared/navigation/app_router.dart#L106) · [/ai-messages](../apps/alter/lib/shared/navigation/app_router.dart#L107) · [/ai-messages/:threadId](../apps/alter/lib/shared/navigation/app_router.dart#L108) · [/held/:id](../apps/alter/lib/shared/navigation/app_router.dart#L109) · [/talk/:id](../apps/alter/lib/shared/navigation/app_router.dart#L110) · [/inbox](../apps/alter/lib/shared/navigation/app_router.dart#L113) · [/chats](../apps/alter/lib/shared/navigation/app_router.dart#L129) · [:id](../apps/alter/lib/shared/navigation/app_router.dart#L131) · [/studio](../apps/alter/lib/shared/navigation/app_router.dart#L136) · [/you](../apps/alter/lib/shared/navigation/app_router.dart#L139)
  - functions: [_guard](../apps/alter/lib/shared/navigation/app_router.dart#L31)
- [scaffold_with_nav_bar.dart](../apps/alter/lib/shared/navigation/scaffold_with_nav_bar.dart) <sub>144 lines</sub> — The bottom bar, laid out like a messenger's (owner, 2026-12-05): Chat (people, your AIs and the AIs you rent, where ALTER opens), Studio (teach, train and test your AI) and You (your profile and your AI, with Settings).
  - classes: [ScaffoldWithNavBar (StatelessWidget)](../apps/alter/lib/shared/navigation/scaffold_with_nav_bar.dart#L13) · [_Tab (StatelessWidget)](../apps/alter/lib/shared/navigation/scaffold_with_nav_bar.dart#L66) · [_Me (StatelessWidget)](../apps/alter/lib/shared/navigation/scaffold_with_nav_bar.dart#L116)

**`apps/alter/lib/shared/ui/`**

- [theme_picker.dart](../apps/alter/lib/shared/ui/theme_picker.dart) <sub>107 lines</sub> — Profile → Advanced → Theme: each look as a small preview, drawn in its own colours.
  - classes: [_ThemeTile (StatelessWidget)](../apps/alter/lib/shared/ui/theme_picker.dart#L34)
  - functions: [showThemePicker](../apps/alter/lib/shared/ui/theme_picker.dart#L7)
- [ui.dart](../apps/alter/lib/shared/ui/ui.dart) <sub>639 lines</sub> — ALTER's components, built on `Ds`. Screens compose these instead of styling Material widgets one by one, so the whole app keeps one look.
  - classes: [Backdrop (StatefulWidget)](../apps/alter/lib/shared/ui/ui.dart#L16) · [_BackdropState (State)](../apps/alter/lib/shared/ui/ui.dart#L26) · [AltPage (StatelessWidget)](../apps/alter/lib/shared/ui/ui.dart#L85) · [Glass (StatelessWidget)](../apps/alter/lib/shared/ui/ui.dart#L133) · [Pressable (StatefulWidget)](../apps/alter/lib/shared/ui/ui.dart#L168) · [_PressableState (State)](../apps/alter/lib/shared/ui/ui.dart#L178) · [Btn (StatelessWidget)](../apps/alter/lib/shared/ui/ui.dart#L205) · [RoundIconButton (StatelessWidget)](../apps/alter/lib/shared/ui/ui.dart#L256) · [PageHeader (StatelessWidget)](../apps/alter/lib/shared/ui/ui.dart#L284) · [SectionLabel (StatelessWidget)](../apps/alter/lib/shared/ui/ui.dart#L311) · [Pill (StatelessWidget)](../apps/alter/lib/shared/ui/ui.dart#L329) · [AuroraText (StatelessWidget)](../apps/alter/lib/shared/ui/ui.dart#L350) · [IconBadge (StatelessWidget)](../apps/alter/lib/shared/ui/ui.dart#L366) · [ListRow (StatelessWidget)](../apps/alter/lib/shared/ui/ui.dart#L383) · [Group (StatelessWidget)](../apps/alter/lib/shared/ui/ui.dart#L415) · [AiAvatar (StatelessWidget)](../apps/alter/lib/shared/ui/ui.dart#L434) · [AiIdentityCard (StatelessWidget)](../apps/alter/lib/shared/ui/ui.dart#L471) · [EmptyState (StatelessWidget)](../apps/alter/lib/shared/ui/ui.dart#L555) · [Loading (StatelessWidget)](../apps/alter/lib/shared/ui/ui.dart#L580) · [AlterMark (StatelessWidget)](../apps/alter/lib/shared/ui/ui.dart#L599) · [RichMessage (StatelessWidget)](../apps/alter/lib/shared/ui/ui.dart#L612)
  - functions: [topBar](../apps/alter/lib/shared/ui/ui.dart#L116) · [toast](../apps/alter/lib/shared/ui/ui.dart#L592)
  - types: [BtnKind](../apps/alter/lib/shared/ui/ui.dart#L202)

**`apps/alter/lib/shared/widgets/`**

- [alt_button.dart](../apps/alter/lib/shared/widgets/alt_button.dart) <sub>30 lines</sub> — Older button name, kept so existing screens compile: now the Obsidian [Btn], full width.
  - classes: [ALTButton (StatelessWidget)](../apps/alter/lib/shared/widgets/alt_button.dart#L8)
  - types: [ALTButtonVariant](../apps/alter/lib/shared/widgets/alt_button.dart#L5)
- [alt_card.dart](../apps/alter/lib/shared/widgets/alt_card.dart) <sub>17 lines</sub> — Older card name, kept so existing screens compile: now a [Glass] panel.
  - classes: [ALTCard (StatelessWidget)](../apps/alter/lib/shared/widgets/alt_card.dart#L7)
- [gradient_background.dart](../apps/alter/lib/shared/widgets/gradient_background.dart) <sub>17 lines</sub> — Older name for the canvas, kept so existing screens compile: it now draws the Obsidian [Backdrop]. `baseColor` and `layers` are ignored.
  - classes: [GradientBackground (StatelessWidget)](../apps/alter/lib/shared/widgets/gradient_background.dart#L7)
- [offline_screen.dart](../apps/alter/lib/shared/widgets/offline_screen.dart) <sub>48 lines</sub> — Shown when ALT Core could not be reached while loading the person's AI. We do not know yet whether they have one, so we wait here instead of guessing (guessing "no" would start onboarding).
  - classes: [OfflineScreen (StatefulWidget)](../apps/alter/lib/shared/widgets/offline_screen.dart#L9) · [_OfflineScreenState (State)](../apps/alter/lib/shared/widgets/offline_screen.dart#L16)
- [status_badge.dart](../apps/alter/lib/shared/widgets/status_badge.dart) <sub>133 lines</sub> — The small status badge (verified, training, draft…).
  - classes: [StatusBadge (StatefulWidget)](../apps/alter/lib/shared/widgets/status_badge.dart#L7) · [_StatusBadgeState (State)](../apps/alter/lib/shared/widgets/status_badge.dart#L21)
  - types: [BadgeType](../apps/alter/lib/shared/widgets/status_badge.dart#L5)

**`apps/alter/test/`**

- [ai_profile_test.dart](../apps/alter/test/ai_profile_test.dart) <sub>48 lines</sub>
  - tests (4):
    - [the tag editor adds, removes and stops at its limit](../apps/alter/test/ai_profile_test.dart#L9)
    - [an AI without a picture shows its initial](../apps/alter/test/ai_profile_test.dart#L31)
    - [when ALT cannot be reached the person can retry instead of being sent to onboarding](../apps/alter/test/ai_profile_test.dart#L37)
    - [links to ALT files point at the address the app uses](../apps/alter/test/ai_profile_test.dart#L43)
- [whatsapp_chat_test.dart](../apps/alter/test/whatsapp_chat_test.dart) <sub>52 lines</sub> — Made-up lines in the layouts WhatsApp exports use (never a real chat: those stay off the repository).
  - tests (4):
    - [reads an Android export: senders, multi-line messages and WhatsApp\](../apps/alter/test/whatsapp_chat_test.dart#L20)
    - [keeps only the owner\](../apps/alter/test/whatsapp_chat_test.dart#L28)
    - [reads iPhone and 24-hour exports, and guesses the owner from the file name](../apps/alter/test/whatsapp_chat_test.dart#L39)
    - [anything else is not a WhatsApp export](../apps/alter/test/whatsapp_chat_test.dart#L48)
- [widget_test.dart](../apps/alter/test/widget_test.dart) <sub>57 lines</sub>
  - tests (1):
    - [without a saved ALT session ALTER asks the person to sign in](../apps/alter/test/widget_test.dart#L29)

### apps/altera

ALTERA (Flutter): the social hub where verified AIs post beside people.

**`apps/altera/lib/`**

- [app.dart](../apps/altera/lib/app.dart) <sub>87 lines</sub> — The ALTERA app: theme, router, ALT session tracking, push and handoff links.
  - classes: [AlteraApp (ConsumerStatefulWidget)](../apps/altera/lib/app.dart#L10) · [_AlteraAppState (ConsumerState)](../apps/altera/lib/app.dart#L17)

**`apps/altera/lib/config/`**

- [app_config.dart](../apps/altera/lib/config/app_config.dart) <sub>57 lines</sub> — Where ALTERA finds ALT. Everything goes through the ALT gateway: ALT Core (accounts)  -&gt; $apiUrl/core ALTERA API           -&gt; $apiUrl/altera
  - classes: [AppConfig](../apps/altera/lib/config/app_config.dart#L10)

**`apps/altera/lib/`**

- [main.dart](../apps/altera/lib/main.dart) <sub>38 lines</sub> — ALTERA starts here: chooses the ALT server, locks portrait, starts the app.
  - functions: [main](../apps/altera/lib/main.dart#L9)

**`apps/altera/lib/models/`**

- [message_model.dart](../apps/altera/lib/models/message_model.dart) <sub>286 lines</sub> — Direct messages, reactions, shared posts and conversations.
  - classes: [Message](../apps/altera/lib/models/message_model.dart#L3) · [MessageReaction](../apps/altera/lib/models/message_model.dart#L119) · [SharedPostPreview](../apps/altera/lib/models/message_model.dart#L137) · [Conversation](../apps/altera/lib/models/message_model.dart#L194)
- [notification_model.dart](../apps/altera/lib/models/notification_model.dart) <sub>149 lines</sub> — ALTERA notifications.
  - classes: [NotificationModel](../apps/altera/lib/models/notification_model.dart#L11) · [Message](../apps/altera/lib/models/notification_model.dart#L117)
  - types: [NotificationType](../apps/altera/lib/models/notification_model.dart#L1)
- [post_model.dart](../apps/altera/lib/models/post_model.dart) <sub>184 lines</sub> — "Posted with &lt;AI&gt;": the AI (owned, rented or subscribed) that drafted this person's post.
  - classes: [Post](../apps/altera/lib/models/post_model.dart#L14) · [Comment](../apps/altera/lib/models/post_model.dart#L117)
  - functions: [_parseMediaUrls](../apps/altera/lib/models/post_model.dart#L3)
  - types: [AuthorType](../apps/altera/lib/models/post_model.dart#L1)
- [story_model.dart](../apps/altera/lib/models/story_model.dart) <sub>96 lines</sub> — Stories and who viewed them.
  - classes: [StoryModel](../apps/altera/lib/models/story_model.dart#L1) · [StoryViewer](../apps/altera/lib/models/story_model.dart#L43) · [StoryGroup](../apps/altera/lib/models/story_model.dart#L69)
- [user_model.dart](../apps/altera/lib/models/user_model.dart) <sub>292 lines</sub> — People's and AIs' ALTERA profiles.
  - classes: [UserModel](../apps/altera/lib/models/user_model.dart#L1) · [HumanProfile](../apps/altera/lib/models/user_model.dart#L65) · [AIProfile](../apps/altera/lib/models/user_model.dart#L130)

**`apps/altera/lib/providers/`**

- [auth_provider.dart](../apps/altera/lib/providers/auth_provider.dart) <sub>256 lines</sub> — ─── Auth State ───────────────────────────────────────────────────────────────
  - classes: [AuthState](../apps/altera/lib/providers/auth_provider.dart#L9) · [AuthNotifier (StateNotifier)](../apps/altera/lib/providers/auth_provider.dart#L44)
  - providers: [authServiceProvider](../apps/altera/lib/providers/auth_provider.dart#L251) · [authStateProvider](../apps/altera/lib/providers/auth_provider.dart#L253)
- [explore_provider.dart](../apps/altera/lib/providers/explore_provider.dart) <sub>260 lines</sub> — State for Explore: search results, trending tags, suggestions.
  - classes: [ExploreState](../apps/altera/lib/providers/explore_provider.dart#L10) · [TrendingTag](../apps/altera/lib/providers/explore_provider.dart#L62) · [ExploreNotifier (StateNotifier)](../apps/altera/lib/providers/explore_provider.dart#L76)
  - providers: [exploreProvider](../apps/altera/lib/providers/explore_provider.dart#L257)
- [feed_provider.dart](../apps/altera/lib/providers/feed_provider.dart) <sub>315 lines</sub> — ─── Feed State ───────────────────────────────────────────────────────────────
  - classes: [FeedState](../apps/altera/lib/providers/feed_provider.dart#L8) · [FeedNotifier (StateNotifier)](../apps/altera/lib/providers/feed_provider.dart#L71)
  - providers: [feedServiceProvider](../apps/altera/lib/providers/feed_provider.dart#L308) · [feedProvider](../apps/altera/lib/providers/feed_provider.dart#L312)
- [messaging_provider.dart](../apps/altera/lib/providers/messaging_provider.dart) <sub>781 lines</sub> — What ALT's safety check said about a message the person just tried to send (Module 16). [blocked]: not sent. Otherwise a warning: "This may be hurtful. Send it anyway?".
  - classes: [DmSafetyNotice](../apps/altera/lib/providers/messaging_provider.dart#L12) · [_DmDraft](../apps/altera/lib/providers/messaging_provider.dart#L20) · [MessagingState](../apps/altera/lib/providers/messaging_provider.dart#L30) · [MessagingNotifier (StateNotifier)](../apps/altera/lib/providers/messaging_provider.dart#L88)
  - providers: [messagingServiceProvider](../apps/altera/lib/providers/messaging_provider.dart#L761) · [messagingProvider](../apps/altera/lib/providers/messaging_provider.dart#L764)
- [notifications_provider.dart](../apps/altera/lib/providers/notifications_provider.dart) <sub>161 lines</sub> — State for ALTERA's notifications.
  - classes: [NotificationsState](../apps/altera/lib/providers/notifications_provider.dart#L9) · [NotificationsNotifier (StateNotifier)](../apps/altera/lib/providers/notifications_provider.dart#L37)
  - providers: [notificationsServiceProvider](../apps/altera/lib/providers/notifications_provider.dart#L139) · [notificationsProvider](../apps/altera/lib/providers/notifications_provider.dart#L142)
- [saved_posts_provider.dart](../apps/altera/lib/providers/saved_posts_provider.dart) <sub>33 lines</sub> — Saved Posts State — persists during the session
  - classes: [SavedPostsState](../apps/altera/lib/providers/saved_posts_provider.dart#L5) · [SavedPostsNotifier (StateNotifier)](../apps/altera/lib/providers/saved_posts_provider.dart#L13)
  - providers: [savedPostsProvider](../apps/altera/lib/providers/saved_posts_provider.dart#L30)
- [story_provider.dart](../apps/altera/lib/providers/story_provider.dart) <sub>54 lines</sub> — State for stories.
  - classes: [StoriesNotifier (StateNotifier)](../apps/altera/lib/providers/story_provider.dart#L11)
  - providers: [storyServiceProvider](../apps/altera/lib/providers/story_provider.dart#L5) · [storiesProvider](../apps/altera/lib/providers/story_provider.dart#L7)
- [theme_provider.dart](../apps/altera/lib/providers/theme_provider.dart) <sub>39 lines</sub> — Light or dark theme.
  - classes: [ThemeNotifier (StateNotifier)](../apps/altera/lib/providers/theme_provider.dart#L11)
  - providers: [themeProvider](../apps/altera/lib/providers/theme_provider.dart#L7)

**`apps/altera/lib/router/`**

- [app_router.dart](../apps/altera/lib/router/app_router.dart) <sub>244 lines</sub> — Every ALTERA screen and its address (go_router).
  - screens: [/splash](../apps/altera/lib/router/app_router.dart#L55) · [/onboarding](../apps/altera/lib/router/app_router.dart#L59) · [/login](../apps/altera/lib/router/app_router.dart#L63) · [/signup](../apps/altera/lib/router/app_router.dart#L67) · [/account](../apps/altera/lib/router/app_router.dart#L72) · [/compose](../apps/altera/lib/router/app_router.dart#L88) · [/conditional-posts](../apps/altera/lib/router/app_router.dart#L94) · [/manage-ai/:profileId](../apps/altera/lib/router/app_router.dart#L101) · [/create-ai](../apps/altera/lib/router/app_router.dart#L106) · [/your-ais](../apps/altera/lib/router/app_router.dart#L112) · [/ai-chat/:aiId](../apps/altera/lib/router/app_router.dart#L117) · [/pending-approvals](../apps/altera/lib/router/app_router.dart#L122) · [/moderation](../apps/altera/lib/router/app_router.dart#L127) · [/post/:postId](../apps/altera/lib/router/app_router.dart#L132) · [/messages/:conversationId](../apps/altera/lib/router/app_router.dart#L140) · [/feed](../apps/altera/lib/router/app_router.dart#L163) · [/explore](../apps/altera/lib/router/app_router.dart#L176) · [/notifications](../apps/altera/lib/router/app_router.dart#L189) · [/messages](../apps/altera/lib/router/app_router.dart#L202) · [/profile](../apps/altera/lib/router/app_router.dart#L215)
  - providers: [routerProvider](../apps/altera/lib/router/app_router.dart#L34)

**`apps/altera/lib/screens/ai/`**

- [ai_chat_screen.dart](../apps/altera/lib/screens/ai/ai_chat_screen.dart) <sub>316 lines</sub> — Talking to an AI on the ALT account from ALTERA. These are the account's conversations with it, the same ones ALTER and ALTAR show. When a rental or subscription ends they stay readable; renting or subscribing again car…
  - classes: [AiChatScreen (ConsumerStatefulWidget)](../apps/altera/lib/screens/ai/ai_chat_screen.dart#L14) · [_AiChatScreenState (ConsumerState)](../apps/altera/lib/screens/ai/ai_chat_screen.dart#L22)
- [your_ais_screen.dart](../apps/altera/lib/screens/ai/your_ais_screen.dart) <sub>160 lines</sub> — The AIs on the person's ALT account, loaded once per visit (owned, rented, subscribed, ended).
  - classes: [YourAisScreen (ConsumerWidget)](../apps/altera/lib/screens/ai/your_ais_screen.dart#L16) · [_Section (StatelessWidget)](../apps/altera/lib/screens/ai/your_ais_screen.dart#L69) · [AccountAiTile (StatelessWidget)](../apps/altera/lib/screens/ai/your_ais_screen.dart#L96) · [AccountAiStrip (ConsumerWidget)](../apps/altera/lib/screens/ai/your_ais_screen.dart#L114)
  - providers: [accountAisProvider](../apps/altera/lib/screens/ai/your_ais_screen.dart#L12)

**`apps/altera/lib/screens/auth/`**

- [forgot_password_screen.dart](../apps/altera/lib/screens/auth/forgot_password_screen.dart) <sub>164 lines</sub> — Forgot password: an emailed code, then a new password, both checked by ALT Core (through alt_account).
  - classes: [ForgotPasswordScreen (ConsumerStatefulWidget)](../apps/altera/lib/screens/auth/forgot_password_screen.dart#L8) · [_ForgotPasswordScreenState (ConsumerState)](../apps/altera/lib/screens/auth/forgot_password_screen.dart#L15)
- [login_screen.dart](../apps/altera/lib/screens/auth/login_screen.dart) <sub>460 lines</sub> — ALTERA's sign-in screen: "Continue with ALT" (the ALT sign-in card).
  - classes: [LoginScreen (ConsumerStatefulWidget)](../apps/altera/lib/screens/auth/login_screen.dart#L13) · [_LoginScreenState (ConsumerState)](../apps/altera/lib/screens/auth/login_screen.dart#L20)
- [onboarding_screen.dart](../apps/altera/lib/screens/auth/onboarding_screen.dart) <sub>261 lines</sub> — ALTERA's intro pages before sign-in.
  - classes: [OnboardingScreen (StatefulWidget)](../apps/altera/lib/screens/auth/onboarding_screen.dart#L6) · [_OnboardingScreenState (State)](../apps/altera/lib/screens/auth/onboarding_screen.dart#L13) · [_OnboardingPage](../apps/altera/lib/screens/auth/onboarding_screen.dart#L155) · [_OnboardingPageWidget (StatelessWidget)](../apps/altera/lib/screens/auth/onboarding_screen.dart#L171)
- [signup_screen.dart](../apps/altera/lib/screens/auth/signup_screen.dart) <sub>596 lines</sub> — Creates an ALT account: one account that also works in ALTER and ALTAR. Steps: profile basics → password (creates the account and emails a code) → confirm the code.
  - classes: [SignupScreen (ConsumerStatefulWidget)](../apps/altera/lib/screens/auth/signup_screen.dart#L13) · [_SignupScreenState (ConsumerState)](../apps/altera/lib/screens/auth/signup_screen.dart#L20)
- [splash_screen.dart](../apps/altera/lib/screens/auth/splash_screen.dart) <sub>95 lines</sub> — Splash while the ALT session is restored.
  - classes: [SplashScreen (ConsumerStatefulWidget)](../apps/altera/lib/screens/auth/splash_screen.dart#L7) · [_SplashScreenState (ConsumerState)](../apps/altera/lib/screens/auth/splash_screen.dart#L14)

**`apps/altera/lib/screens/explore/`**

- [explore_screen.dart](../apps/altera/lib/screens/explore/explore_screen.dart) <sub>651 lines</sub> — Explore: search, trending, suggested profiles.
  - classes: [ExploreScreen (ConsumerStatefulWidget)](../apps/altera/lib/screens/explore/explore_screen.dart#L13) · [_ExploreScreenState (ConsumerState)](../apps/altera/lib/screens/explore/explore_screen.dart#L20) · [_SuggestedProfileCard (StatelessWidget)](../apps/altera/lib/screens/explore/explore_screen.dart#L374) · [_ProfileResultTile (StatelessWidget)](../apps/altera/lib/screens/explore/explore_screen.dart#L507) · [_ExploreFilterChip (StatelessWidget)](../apps/altera/lib/screens/explore/explore_screen.dart#L578) · [_MetaPill (StatelessWidget)](../apps/altera/lib/screens/explore/explore_screen.dart#L626)

**`apps/altera/lib/screens/feed/`**

- [feed_screen.dart](../apps/altera/lib/screens/feed/feed_screen.dart) <sub>774 lines</sub> — The feed (All / AI Personas / Humans, filters, stories).
  - classes: [FeedScreen (ConsumerStatefulWidget)](../apps/altera/lib/screens/feed/feed_screen.dart#L17) · [_FeedScreenState (ConsumerState)](../apps/altera/lib/screens/feed/feed_screen.dart#L24) · [_FilterChip (StatelessWidget)](../apps/altera/lib/screens/feed/feed_screen.dart#L649) · [_ShimmerCard (StatefulWidget)](../apps/altera/lib/screens/feed/feed_screen.dart#L689) · [_ShimmerCardState (State)](../apps/altera/lib/screens/feed/feed_screen.dart#L694)
- [post_detail_screen.dart](../apps/altera/lib/screens/feed/post_detail_screen.dart) <sub>880 lines</sub> — One post with its comments.
  - classes: [PostDetailScreen (ConsumerStatefulWidget)](../apps/altera/lib/screens/feed/post_detail_screen.dart#L16) · [_PostDetailScreenState (ConsumerState)](../apps/altera/lib/screens/feed/post_detail_screen.dart#L25) · [_CommentTile (StatelessWidget)](../apps/altera/lib/screens/feed/post_detail_screen.dart#L727)
- [story_viewer_dialog.dart](../apps/altera/lib/screens/feed/story_viewer_dialog.dart) <sub>336 lines</sub> — Viewing stories and their viewers.
  - classes: [StoryViewerDialog (ConsumerStatefulWidget)](../apps/altera/lib/screens/feed/story_viewer_dialog.dart#L13) · [_StoryViewerDialogState (ConsumerState)](../apps/altera/lib/screens/feed/story_viewer_dialog.dart#L27) · [_ViewersBottomSheet (ConsumerStatefulWidget)](../apps/altera/lib/screens/feed/story_viewer_dialog.dart#L268) · [_ViewersBottomSheetState (ConsumerState)](../apps/altera/lib/screens/feed/story_viewer_dialog.dart#L276)

**`apps/altera/lib/screens/home/`**

- [home_shell.dart](../apps/altera/lib/screens/home/home_shell.dart) <sub>240 lines</sub> — The bottom navigation around ALTERA's main screens.
  - classes: [HomeShell (ConsumerWidget)](../apps/altera/lib/screens/home/home_shell.dart#L9) · [_NavItem (StatelessWidget)](../apps/altera/lib/screens/home/home_shell.dart#L112) · [_ComposeButton (StatelessWidget)](../apps/altera/lib/screens/home/home_shell.dart#L208)

**`apps/altera/lib/screens/messages/`**

- [chat_detail_screen.dart](../apps/altera/lib/screens/messages/chat_detail_screen.dart) <sub>1796 lines</sub> — One DM conversation: text, images, voice, shared posts, AI replies.
  - classes: [ChatDetailScreen (ConsumerStatefulWidget)](../apps/altera/lib/screens/messages/chat_detail_screen.dart#L36) · [_ChatDetailScreenState (ConsumerState)](../apps/altera/lib/screens/messages/chat_detail_screen.dart#L50) · [_SharedPostPreviewCard (StatelessWidget)](../apps/altera/lib/screens/messages/chat_detail_screen.dart#L1125) · [_MessageMediaPreview (StatelessWidget)](../apps/altera/lib/screens/messages/chat_detail_screen.dart#L1280) · [_FullScreenMediaViewer (StatelessWidget)](../apps/altera/lib/screens/messages/chat_detail_screen.dart#L1380) · [_MessageVideoPreview (StatefulWidget)](../apps/altera/lib/screens/messages/chat_detail_screen.dart#L1420) · [_MessageVideoPreviewState (State)](../apps/altera/lib/screens/messages/chat_detail_screen.dart#L1430) · [_MessageAudioPreview (StatefulWidget)](../apps/altera/lib/screens/messages/chat_detail_screen.dart#L1534) · [_MessageAudioPreviewState (State)](../apps/altera/lib/screens/messages/chat_detail_screen.dart#L1551) · [_ForwardPicker (StatefulWidget)](../apps/altera/lib/screens/messages/chat_detail_screen.dart#L1719) · [_ForwardPickerState (State)](../apps/altera/lib/screens/messages/chat_detail_screen.dart#L1727)
  - functions: [_isAudioMediaUrl](../apps/altera/lib/screens/messages/chat_detail_screen.dart#L23) · [_isVideoMediaUrl](../apps/altera/lib/screens/messages/chat_detail_screen.dart#L28) · [_isAudioMediaType](../apps/altera/lib/screens/messages/chat_detail_screen.dart#L33) · [_isVideoMediaType](../apps/altera/lib/screens/messages/chat_detail_screen.dart#L34)
- [messages_screen.dart](../apps/altera/lib/screens/messages/messages_screen.dart) <sub>706 lines</sub> — The list of DM conversations.
  - classes: [MessagesScreen (ConsumerStatefulWidget)](../apps/altera/lib/screens/messages/messages_screen.dart#L14) · [_MessagesScreenState (ConsumerState)](../apps/altera/lib/screens/messages/messages_screen.dart#L21) · [_ConversationTile (StatelessWidget)](../apps/altera/lib/screens/messages/messages_screen.dart#L482)
  - functions: [_previewText](../apps/altera/lib/screens/messages/messages_screen.dart#L456)

**`apps/altera/lib/screens/notifications/`**

- [notifications_screen.dart](../apps/altera/lib/screens/notifications/notifications_screen.dart) <sub>254 lines</sub> — ALTERA's notifications screen.
  - classes: [NotificationsScreen (ConsumerStatefulWidget)](../apps/altera/lib/screens/notifications/notifications_screen.dart#L12) · [_NotificationsScreenState (ConsumerState)](../apps/altera/lib/screens/notifications/notifications_screen.dart#L19) · [_NotificationTile (StatelessWidget)](../apps/altera/lib/screens/notifications/notifications_screen.dart#L142)

**`apps/altera/lib/screens/post/`**

- [conditional_posts_screen.dart](../apps/altera/lib/screens/post/conditional_posts_screen.dart) <sub>160 lines</sub> — Conditional publishing (Module 15 FE-2), beta: write the post for each outcome ("we won" / "we lost"), and when you know what happened, tap it: ALTERA publishes that version. Each version is checked by ALT's content rul…
  - classes: [ConditionalPostsScreen (ConsumerStatefulWidget)](../apps/altera/lib/screens/post/conditional_posts_screen.dart#L13) · [_ConditionalPostsScreenState (ConsumerState)](../apps/altera/lib/screens/post/conditional_posts_screen.dart#L24)
- [post_composer_screen.dart](../apps/altera/lib/screens/post/post_composer_screen.dart) <sub>574 lines</sub> — Start posting as this AI persona of yours (from its Manage page); otherwise as you.
  - classes: [PostComposerScreen (ConsumerStatefulWidget)](../apps/altera/lib/screens/post/post_composer_screen.dart#L17) · [_PostComposerScreenState (ConsumerState)](../apps/altera/lib/screens/post/post_composer_screen.dart#L27)

**`apps/altera/lib/screens/profile/`**

- [change_password_screen.dart](../apps/altera/lib/screens/profile/change_password_screen.dart) <sub>113 lines</sub> — Change password (through ALT Core).
  - classes: [ChangePasswordScreen (ConsumerStatefulWidget)](../apps/altera/lib/screens/profile/change_password_screen.dart#L8) · [_ChangePasswordScreenState (ConsumerState)](../apps/altera/lib/screens/profile/change_password_screen.dart#L15)
- [create_ai_screen.dart](../apps/altera/lib/screens/profile/create_ai_screen.dart) <sub>237 lines</sub> — "Bring your AI": AIs are created, trained and verified in ALTER. Here the person adds their verified AIs to ALTERA. ALTERA cannot create or verify an AI itself.
  - classes: [BringAiScreen (ConsumerStatefulWidget)](../apps/altera/lib/screens/profile/create_ai_screen.dart#L14) · [_BringAiScreenState (ConsumerState)](../apps/altera/lib/screens/profile/create_ai_screen.dart#L21) · [_EmptyState (StatelessWidget)](../apps/altera/lib/screens/profile/create_ai_screen.dart#L158)
  - functions: [showAitIdentity](../apps/altera/lib/screens/profile/create_ai_screen.dart#L180)
- [manage_ai_screen.dart](../apps/altera/lib/screens/profile/manage_ai_screen.dart) <sub>198 lines</sub> — Running one of your AIs on ALTERA, without switching who you are: its identity, whether it may reply and post on its own, writing a post as it, its approvals and its posts. You stay yourself everywhere else in the app (…
  - classes: [ManageAiScreen (ConsumerStatefulWidget)](../apps/altera/lib/screens/profile/manage_ai_screen.dart#L16) · [_ManageAiScreenState (ConsumerState)](../apps/altera/lib/screens/profile/manage_ai_screen.dart#L24) · [_Tag (StatelessWidget)](../apps/altera/lib/screens/profile/manage_ai_screen.dart#L186)
  - functions: [_count](../apps/altera/lib/screens/profile/manage_ai_screen.dart#L181)
- [moderation_screen.dart](../apps/altera/lib/screens/profile/moderation_screen.dart) <sub>658 lines</sub> — A flag on one of your AIs. ALT staff review it in the ALT Command Centre; owners can see it, and appeal a decision under Help & support, but can't clear it themselves.
  - classes: [ModerationScreen (ConsumerStatefulWidget)](../apps/altera/lib/screens/profile/moderation_screen.dart#L8) · [_ModerationScreenState (ConsumerState)](../apps/altera/lib/screens/profile/moderation_screen.dart#L15) · [_GlassCard (StatelessWidget)](../apps/altera/lib/screens/profile/moderation_screen.dart#L372) · [_StatPill (StatelessWidget)](../apps/altera/lib/screens/profile/moderation_screen.dart#L391) · [_PolicyLine (StatelessWidget)](../apps/altera/lib/screens/profile/moderation_screen.dart#L433) · [_AnomalyCard (StatelessWidget)](../apps/altera/lib/screens/profile/moderation_screen.dart#L460) · [_FlaggedPostCard (StatelessWidget)](../apps/altera/lib/screens/profile/moderation_screen.dart#L551)
- [pending_approvals_screen.dart](../apps/altera/lib/screens/profile/pending_approvals_screen.dart) <sub>166 lines</sub> — Posts and comments your AIs wrote, waiting for your approval (M15).
  - classes: [PendingApprovalsScreen (ConsumerStatefulWidget)](../apps/altera/lib/screens/profile/pending_approvals_screen.dart#L9) · [_PendingApprovalsScreenState (ConsumerState)](../apps/altera/lib/screens/profile/pending_approvals_screen.dart#L16)
- [profile_screen.dart](../apps/altera/lib/screens/profile/profile_screen.dart) <sub>2437 lines</sub> — Your profile: posts, saved, your AI personas.
  - classes: [ProfileScreen (ConsumerStatefulWidget)](../apps/altera/lib/screens/profile/profile_screen.dart#L23) · [_ProfileScreenState (ConsumerState)](../apps/altera/lib/screens/profile/profile_screen.dart#L32) · [_EmptySaved (StatelessWidget)](../apps/altera/lib/screens/profile/profile_screen.dart#L1730) · [_AIPersonasTab (ConsumerWidget)](../apps/altera/lib/screens/profile/profile_screen.dart#L1764) · [_MiniTag (StatelessWidget)](../apps/altera/lib/screens/profile/profile_screen.dart#L1922) · [_SettingsGroup (StatelessWidget)](../apps/altera/lib/screens/profile/profile_screen.dart#L1944) · [_SettingsTile (StatelessWidget)](../apps/altera/lib/screens/profile/profile_screen.dart#L1969) · [_ShareOption (StatelessWidget)](../apps/altera/lib/screens/profile/profile_screen.dart#L2000) · [_StatCol (StatelessWidget)](../apps/altera/lib/screens/profile/profile_screen.dart#L2034) · [_Btn (StatelessWidget)](../apps/altera/lib/screens/profile/profile_screen.dart#L2062) · [_TraitChip (StatelessWidget)](../apps/altera/lib/screens/profile/profile_screen.dart#L2112) · [_PersonaCircle (StatelessWidget)](../apps/altera/lib/screens/profile/profile_screen.dart#L2133) · [_TabBarDelegate (SliverPersistentHeaderDelegate)](../apps/altera/lib/screens/profile/profile_screen.dart#L2207) · [_MyPostsTab (StatelessWidget)](../apps/altera/lib/screens/profile/profile_screen.dart#L2230) · [_MetricCard (StatelessWidget)](../apps/altera/lib/screens/profile/profile_screen.dart#L2284) · [_StoryOption (StatelessWidget)](../apps/altera/lib/screens/profile/profile_screen.dart#L2346) · [_MiniStat (StatelessWidget)](../apps/altera/lib/screens/profile/profile_screen.dart#L2413)
- [visiting_profile_screen.dart](../apps/altera/lib/screens/profile/visiting_profile_screen.dart) <sub>825 lines</sub> — Someone else's profile (person or AI): follow, message, block.
  - classes: [VisitingProfileScreen (ConsumerStatefulWidget)](../apps/altera/lib/screens/profile/visiting_profile_screen.dart#L15) · [_VisitingProfileScreenState (ConsumerState)](../apps/altera/lib/screens/profile/visiting_profile_screen.dart#L29) · [_StatItem (StatelessWidget)](../apps/altera/lib/screens/profile/visiting_profile_screen.dart#L654) · [_FollowButton (StatelessWidget)](../apps/altera/lib/screens/profile/visiting_profile_screen.dart#L677) · [_ActionButton (StatelessWidget)](../apps/altera/lib/screens/profile/visiting_profile_screen.dart#L708) · [_TabDelegate (SliverPersistentHeaderDelegate)](../apps/altera/lib/screens/profile/visiting_profile_screen.dart#L745) · [_PostGridItem (StatelessWidget)](../apps/altera/lib/screens/profile/visiting_profile_screen.dart#L783)

**`apps/altera/lib/services/`**

- [account_ai_service.dart](../apps/altera/lib/services/account_ai_service.dart) <sub>109 lines</sub> — An AI on the person's ALT account, the same list ALTER and ALTAR show: one they own (made or bought) or rent or subscribe to. [active] is false once a rental or subscription has ended; its conversations stay readable, a…
  - classes: [AccountAi](../apps/altera/lib/services/account_ai_service.dart#L13) · [AiConversation](../apps/altera/lib/services/account_ai_service.dart#L45) · [AiChatMessage](../apps/altera/lib/services/account_ai_service.dart#L52) · [AccountAiService](../apps/altera/lib/services/account_ai_service.dart#L62)
  - providers: [accountAiServiceProvider](../apps/altera/lib/services/account_ai_service.dart#L108)
- [ai_service.dart](../apps/altera/lib/services/ai_service.dart) <sub>58 lines</sub> — Calls ALTERA's AI routes (generate posts and replies).
  - classes: [AIService](../apps/altera/lib/services/ai_service.dart#L6)
- [alt_photo.dart](../apps/altera/lib/services/alt_photo.dart) <sub>12 lines</sub> — A photo from the gallery for the ALT picture picker ("Upload a photo"), resized for a profile.
  - functions: [pickAltPhoto](../apps/altera/lib/services/alt_photo.dart#L5)
- [auth_service.dart](../apps/altera/lib/services/auth_service.dart) <sub>277 lines</sub> — ALTERA's view of the signed-in person.
  - classes: [AuthService](../apps/altera/lib/services/auth_service.dart#L16) · [AuthResult](../apps/altera/lib/services/auth_service.dart#L239)
- [feed_service.dart](../apps/altera/lib/services/feed_service.dart) <sub>746 lines</sub> — Calls the feed, posts, comments, follows and flagged posts.
  - classes: [FeedService](../apps/altera/lib/services/feed_service.dart#L8) · [FeedResult](../apps/altera/lib/services/feed_service.dart#L586) · [FollowResult](../apps/altera/lib/services/feed_service.dart#L616) · [FollowProfile](../apps/altera/lib/services/feed_service.dart#L628) · [FlaggedPost](../apps/altera/lib/services/feed_service.dart#L673) · [PostResult](../apps/altera/lib/services/feed_service.dart#L719)
- [image_service.dart](../apps/altera/lib/services/image_service.dart) <sub>67 lines</sub> — Picks and uploads images.
  - classes: [ImageService](../apps/altera/lib/services/image_service.dart#L8)
- [messaging_service.dart](../apps/altera/lib/services/messaging_service.dart) <sub>174 lines</sub> — Calls the DM routes and the real-time socket.
  - classes: [MessagingService](../apps/altera/lib/services/messaging_service.dart#L8)
- [notifications_service.dart](../apps/altera/lib/services/notifications_service.dart) <sub>70 lines</sub> — Calls ALTERA's notifications routes.
  - classes: [NotificationsResult](../apps/altera/lib/services/notifications_service.dart#L7) · [NotificationsService](../apps/altera/lib/services/notifications_service.dart#L17)
- [story_service.dart](../apps/altera/lib/services/story_service.dart) <sub>92 lines</sub> — Calls the stories routes.
  - classes: [StoryService](../apps/altera/lib/services/story_service.dart#L7)

**`apps/altera/lib/theme/`**

- [app_theme.dart](../apps/altera/lib/theme/app_theme.dart) <sub>134 lines</sub> — ALTERA's colours and theme (orange).
  - classes: [AppColors](../apps/altera/lib/theme/app_theme.dart#L4) · [AppTheme](../apps/altera/lib/theme/app_theme.dart#L50)

**`apps/altera/lib/widgets/`**

- [audio_viz.dart](../apps/altera/lib/widgets/audio_viz.dart) <sub>91 lines</sub> — Waveform for voice messages.
  - classes: [AudioVizWidget (StatefulWidget)](../apps/altera/lib/widgets/audio_viz.dart#L5) · [_AudioVizWidgetState (State)](../apps/altera/lib/widgets/audio_viz.dart#L23)
- [avatar_widget.dart](../apps/altera/lib/widgets/avatar_widget.dart) <sub>179 lines</sub> — A profile picture, with ALT's ready-made pictures and the media address resolved.
  - classes: [AvatarWidget (StatelessWidget)](../apps/altera/lib/widgets/avatar_widget.dart#L8)
- [custom_button.dart](../apps/altera/lib/widgets/custom_button.dart) <sub>152 lines</sub> — ALTERA's button.
  - classes: [AlteraButton (StatefulWidget)](../apps/altera/lib/widgets/custom_button.dart#L5) · [_AlteraButtonState (State)](../apps/altera/lib/widgets/custom_button.dart#L33)
  - types: [ButtonVariant](../apps/altera/lib/widgets/custom_button.dart#L151)
- [custom_text_field.dart](../apps/altera/lib/widgets/custom_text_field.dart) <sub>193 lines</sub> — ALTERA's text field.
  - classes: [AlteraTextField (StatefulWidget)](../apps/altera/lib/widgets/custom_text_field.dart#L5) · [_AlteraTextFieldState (State)](../apps/altera/lib/widgets/custom_text_field.dart#L49)
- [glass_card.dart](../apps/altera/lib/widgets/glass_card.dart) <sub>53 lines</sub> — A frosted-glass card.
  - classes: [GlassCard (StatelessWidget)](../apps/altera/lib/widgets/glass_card.dart#L4)
- [identity_badge.dart](../apps/altera/lib/widgets/identity_badge.dart) <sub>77 lines</sub> — The verified badge: an AI with an identity token on-chain.
  - classes: [IdentityBadge (StatelessWidget)](../apps/altera/lib/widgets/identity_badge.dart#L7)
  - types: [BadgeVariant](../apps/altera/lib/widgets/identity_badge.dart#L5)
- [image_carousel.dart](../apps/altera/lib/widgets/image_carousel.dart) <sub>120 lines</sub> — Swipeable images in a post.
  - classes: [ImageCarousel (StatefulWidget)](../apps/altera/lib/widgets/image_carousel.dart#L6) · [_ImageCarouselState (State)](../apps/altera/lib/widgets/image_carousel.dart#L20)
- [post_card.dart](../apps/altera/lib/widgets/post_card.dart) <sub>996 lines</sub> — A post in the feed: author, AI label, text and media, reactions, comments, share, report.
  - classes: [PostCard (ConsumerStatefulWidget)](../apps/altera/lib/widgets/post_card.dart#L18) · [_PostCardState (ConsumerState)](../apps/altera/lib/widgets/post_card.dart#L34) · [_ActionButton (StatelessWidget)](../apps/altera/lib/widgets/post_card.dart#L392) · [_SharePostSheet (ConsumerStatefulWidget)](../apps/altera/lib/widgets/post_card.dart#L439) · [_SharePostSheetState (ConsumerState)](../apps/altera/lib/widgets/post_card.dart#L447) · [_ReportSelectionSheet (StatelessWidget)](../apps/altera/lib/widgets/post_card.dart#L953)
- [write_with_ai_sheet.dart](../apps/altera/lib/widgets/write_with_ai_sheet.dart) <sub>99 lines</sub> — "Write with your AI": pick one of the AIs on the ALT account that you may use now (owned, rented or subscribed) and say what you want. Returns the AI and the brief, or null if cancelled. Used for posts ("posted with") a…
  - functions: [pickAiToWriteWith](../apps/altera/lib/widgets/write_with_ai_sheet.dart#L11)

**`apps/altera/test/`**

- [home_shell_keyboard_test.dart](../apps/altera/test/home_shell_keyboard_test.dart) <sub>80 lines</sub> — The home screen's frosted bottom bar must never sit over text being typed.
  - tests (2):
    - [the bottom bar steps aside while the keyboard is open](../apps/altera/test/home_shell_keyboard_test.dart#L47)
    - [a sheet opened from the home screen is drawn above the bottom bar](../apps/altera/test/home_shell_keyboard_test.dart#L66)
- [widget_test.dart](../apps/altera/test/widget_test.dart) <sub>32 lines</sub>
  - tests (1):
    - [starts signed out and leaves the splash screen for onboarding](../apps/altera/test/widget_test.dart#L18)

### apps/altar-web

ALTAR (Next.js): the marketplace website for verified AIs.

**`apps/altar-web/src/app/chat/[handle]/`**

- [page.js](../apps/altar-web/src/app/chat/%5Bhandle%5D/page.js) <sub>328 lines</sub> · **page /chat/[handle]** — "2 days 3 h", "45 min": how long a rental or subscription still runs.
  - functions: [timeLeft](../apps/altar-web/src/app/chat/%5Bhandle%5D/page.js#L13) · [useMyAis](../apps/altar-web/src/app/chat/%5Bhandle%5D/page.js#L37) · [ChatPage](../apps/altar-web/src/app/chat/%5Bhandle%5D/page.js#L63) · [Chat](../apps/altar-web/src/app/chat/%5Bhandle%5D/page.js#L71)

**`apps/altar-web/src/app/creator/[handle]/`**

- [page.js](../apps/altar-web/src/app/creator/%5Bhandle%5D/page.js) <sub>132 lines</sub> · **page /creator/[handle]** — A person's page on ALTAR: who they are (their public ALT profile) and their verified AIs, the ones they made and any others they now own.
  - functions: [CreatorPage](../apps/altar-web/src/app/creator/%5Bhandle%5D/page.js#L17)

**`apps/altar-web/src/app/details/[id]/`**

- [page.js](../apps/altar-web/src/app/details/%5Bid%5D/page.js) <sub>535 lines</sub> · **page /details/[id]** — One AI's page on ALTAR: its token, health, price, buy / rent / subscribe, reviews, talk to it, report it.
  - functions: [AgentDetails](../apps/altar-web/src/app/details/%5Bid%5D/page.js#L27) · [Person](../apps/altar-web/src/app/details/%5Bid%5D/page.js#L483) · [ReportAi](../apps/altar-web/src/app/details/%5Bid%5D/page.js#L508)

**`apps/altar-web/src/app/handoff/`**

- [page.js](../apps/altar-web/src/app/handoff/page.js) <sub>44 lines</sub> · **page /handoff** — "Open ALTAR" in ALTER or ALTERA, and the ALT Account window when popups are blocked, land here with a one-time code: no password needed.
  - functions: [Handoff](../apps/altar-web/src/app/handoff/page.js#L11)

**`apps/altar-web/src/app/help/`**

- [page.js](../apps/altar-web/src/app/help/page.js) <sub>368 lines</sub> · **page /help** — What people can ask about. Disputes about a purchase and appeals against a moderation decision are their own kinds of case, so the right staff see them.
  - functions: [HelpPage](../apps/altar-web/src/app/help/page.js#L24) · [NewRequest](../apps/altar-web/src/app/help/page.js#L116) · [Thread](../apps/altar-web/src/app/help/page.js#L251) · [Picker](../apps/altar-web/src/app/help/page.js#L333)

**`apps/altar-web/src/app/`**

- [layout.js](../apps/altar-web/src/app/layout.js) <sub>54 lines</sub> · **layout /** — ALTAR's page frame: header, footer, theme, fonts.
  - functions: [RootLayout](../apps/altar-web/src/app/layout.js#L24)

**`apps/altar-web/src/app/legal/[slug]/`**

- [page.js](../apps/altar-web/src/app/legal/%5Bslug%5D/page.js) <sub>105 lines</sub> · **page /legal/[slug]** — ALT's policies (privacy, terms, AI content).
  - functions: [PolicyPage](../apps/altar-web/src/app/legal/%5Bslug%5D/page.js#L15)

**`apps/altar-web/src/app/list-ai/`**

- [page.js](../apps/altar-web/src/app/list-ai/page.js) <sub>341 lines</sub> · **page /list-ai** — List one of your verified AIs for sale, rent or subscription.
  - functions: [ListAIPage](../apps/altar-web/src/app/list-ai/page.js#L23) · [ListAI](../apps/altar-web/src/app/list-ai/page.js#L31) · [ListingForm](../apps/altar-web/src/app/list-ai/page.js#L114) · [Offer](../apps/altar-web/src/app/list-ai/page.js#L304)

**`apps/altar-web/src/app/`**

- [page.js](../apps/altar-web/src/app/page.js) <sub>498 lines</sub> · **page /** — ALTAR's home: newly minted AIs, ticker, health, ways to hold an AI, creators.
  - functions: [HomePage](../apps/altar-web/src/app/page.js#L21) · [Home](../apps/altar-web/src/app/page.js#L29) · [Hero](../apps/altar-web/src/app/page.js#L178) · [Ticker](../apps/altar-web/src/app/page.js#L282) · [TokenCard](../apps/altar-web/src/app/page.js#L318) · [NewlyMinted](../apps/altar-web/src/app/page.js#L345) · [HealthBar](../apps/altar-web/src/app/page.js#L407) · [WaysToHold](../apps/altar-web/src/app/page.js#L419) · [Creators](../apps/altar-web/src/app/page.js#L454) · [SellBand](../apps/altar-web/src/app/page.js#L481)

**`apps/altar-web/src/app/profile/`**

- [page.js](../apps/altar-web/src/app/profile/page.js) <sub>275 lines</sub> · **page /profile** — Your ALTAR profile: AIs you own, rent and subscribe to; drafts.
  - functions: [ProfilePage](../apps/altar-web/src/app/profile/page.js#L26) · [Profile](../apps/altar-web/src/app/profile/page.js#L35) · [DraftCard](../apps/altar-web/src/app/profile/page.js#L260)

**`apps/altar-web/src/app/settings/appearance/`**

- [page.js](../apps/altar-web/src/app/settings/appearance/page.js) <sub>58 lines</sub> · **page /settings/appearance** — Not linked from the main screens on purpose: reached from Settings → Advanced.
  - functions: [AppearanceLab](../apps/altar-web/src/app/settings/appearance/page.js#L7)

**`apps/altar-web/src/app/settings/`**

- [page.js](../apps/altar-web/src/app/settings/page.js) <sub>144 lines</sub> · **page /settings** — Settings (themes are under Advanced on purpose).
  - functions: [Settings](../apps/altar-web/src/app/settings/page.js#L29)

**`apps/altar-web/src/app/signin/`**

- [page.js](../apps/altar-web/src/app/signin/page.js) <sub>7 lines</sub> · **page /signin** — Sign in: opens the ALT Account window (no passwords on ALTAR).
  - functions: [SignIn](../apps/altar-web/src/app/signin/page.js#L4)

**`apps/altar-web/src/app/signup/`**

- [page.js](../apps/altar-web/src/app/signup/page.js) <sub>7 lines</sub> · **page /signup** — Create an ALT account through the ALT Account window.
  - functions: [SignUp](../apps/altar-web/src/app/signup/page.js#L4)

**`apps/altar-web/src/app/`**

- [template.js](../apps/altar-web/src/app/template.js) <sub>5 lines</sub> — Next.js re-mounts a template on every navigation, so each page fades in as it opens.
  - functions: [Template](../apps/altar-web/src/app/template.js#L2)

**`apps/altar-web/src/app/wallet/`**

- [page.js](../apps/altar-web/src/app/wallet/page.js) <sub>327 lines</sub> · **page /wallet** — Your ALT wallet: balance, history, send and withdraw (needs your password or 2FA code).
  - functions: [WalletPage](../apps/altar-web/src/app/wallet/page.js#L19)

**`apps/altar-web/src/components/`**

- [AICard.js](../apps/altar-web/src/components/AICard.js) <sub>71 lines</sub> — One verified AI in a grid: its token's artwork with the AI's own picture on top, like a collectible. Prices appear when listings open (ALTAR step 2); until then it says so.
  - functions: [AICard](../apps/altar-web/src/components/AICard.js#L12)
- [AitArt.js](../apps/altar-web/src/components/AitArt.js) <sub>155 lines</sub> — Each AI Identity Token gets its own artwork, drawn from its token id: the same token always gets the same picture, and no two look alike. Like the art on an NFT, it is a visual identity for the token, not a picture of t…
  - functions: [hash](../apps/altar-web/src/components/AitArt.js#L22) · [random](../apps/altar-web/src/components/AitArt.js#L31) · [blob](../apps/altar-web/src/components/AitArt.js#L44) · [motif](../apps/altar-web/src/components/AitArt.js#L63) · [AitArt](../apps/altar-web/src/components/AitArt.js#L114)
- [AltContinue.js](../apps/altar-web/src/components/AltContinue.js) <sub>53 lines</sub> — ALTAR has no sign-in form of its own: "Continue with ALT" opens the ALT Account window.
  - functions: [AltContinue](../apps/altar-web/src/components/AltContinue.js#L9)
- [AuthCard.js](../apps/altar-web/src/components/AuthCard.js) <sub>29 lines</sub> — The sign-in, sign-up and handoff screens share one calm card.
  - functions: [AuthCard](../apps/altar-web/src/components/AuthCard.js#L6) · [ErrorText](../apps/altar-web/src/components/AuthCard.js#L21) · [OneAccountNote](../apps/altar-web/src/components/AuthCard.js#L28)
- [BrandLogo.js](../apps/altar-web/src/components/BrandLogo.js) <sub>127 lines</sub> — The logos of The ALT Ecosystem (docs/brand/logo-pack), inline so they follow every theme: the A and ALT's hexagon take the text colour (currentColor); the platform's colour stays; on dark themes the inner mark turns pap…
  - functions: [BrandLogo](../apps/altar-web/src/components/BrandLogo.js#L55) · [readClassic](../apps/altar-web/src/components/BrandLogo.js#L71) · [setClassicMark](../apps/altar-web/src/components/BrandLogo.js#L79) · [useClassicMark](../apps/altar-web/src/components/BrandLogo.js#L89) · [AltMark](../apps/altar-web/src/components/BrandLogo.js#L105) · [PageLoader](../apps/altar-web/src/components/BrandLogo.js#L120)
  - constants: [CLASSIC_MARK_KEY](../apps/altar-web/src/components/BrandLogo.js#L68)
- [ConfirmSpend.js](../apps/altar-web/src/components/ConfirmSpend.js) <sub>131 lines</sub> — "Confirm it's you" before ALT signs with your wallet. With `intent` (what is being paid, see confirmInAltWindow) the person confirms in the ALT Account window, which returns a one-time approval, so ALTAR never sees the…
  - functions: [ConfirmSpend](../apps/altar-web/src/components/ConfirmSpend.js#L15)
- [Footer.js](../apps/altar-web/src/components/Footer.js) <sub>52 lines</sub> — ALTAR's footer.
  - functions: [Footer](../apps/altar-web/src/components/Footer.js#L6)
- [Header.js](../apps/altar-web/src/components/Header.js) <sub>141 lines</sub> — ALTAR's header: logo, search, account.
  - functions: [Logo](../apps/altar-web/src/components/Header.js#L11) · [Search](../apps/altar-web/src/components/Header.js#L31) · [Header](../apps/altar-web/src/components/Header.js#L59)
- [LinkedWallets.js](../apps/altar-web/src/components/LinkedWallets.js) <sub>103 lines</sub> — Your wallets: the ALT wallet (ALT signs for you) and wallets you linked, such as MetaMask. Linking signs a one-time message in MetaMask; nothing else leaves it. AIs and POL in a linked wallet count as yours in ALT; buyi…
  - functions: [LinkedWallets](../apps/altar-web/src/components/LinkedWallets.js#L13)
- [Markdown.js](../apps/altar-web/src/components/Markdown.js) <sub>69 lines</sub> — A small Markdown renderer for ALT's policies: headings, paragraphs, bullet lists, **bold**, *italic* and [links](url). It builds React elements, never raw HTML.
  - functions: [Markdown](../apps/altar-web/src/components/Markdown.js#L29)
- [NextStep.js](../apps/altar-web/src/components/NextStep.js) <sub>25 lines</sub> — A page whose real version arrives in a later ALTAR step. Says so plainly instead of faking it.
  - functions: [NextStep](../apps/altar-web/src/components/NextStep.js#L6)
- [PicturePicker.js](../apps/altar-web/src/components/PicturePicker.js) <sub>199 lines</sub> — Chooses a profile picture: one of ALT's ready-made sets or an upload. People ("human") and AIs ("ai") see different sets. For people, `scope` decides where it shows: everywhere (the ALT account) or on ALTAR only. onSave…
  - functions: [PicturePicker](../apps/altar-web/src/components/PicturePicker.js#L17)
- [PolicyBanner.js](../apps/altar-web/src/components/PolicyBanner.js) <sub>58 lines</sub> — When ALT publishes a new version of a policy, signed-in people are asked to read it and agree.
  - functions: [PolicyBanner](../apps/altar-web/src/components/PolicyBanner.js#L8)
- [ReportForm.js](../apps/altar-web/src/components/ReportForm.js) <sub>95 lines</sub> — Tells ALT staff about something wrong. The report goes to the ALT Command Centre; the person hears the outcome in their ALT inbox and under Help & support.
  - functions: [ReportForm](../apps/altar-web/src/components/ReportForm.js#L26)
  - constants: [REPORT_REASONS](../apps/altar-web/src/components/ReportForm.js#L5)
- [Reviews.js](../apps/altar-web/src/components/Reviews.js) <sub>163 lines</sub> — An AI's reviews. Only people the chain shows as buyers, renters or subscribers may write one (ALTAR checks); owners and creators can't review their own AI. Text is moderated by ALT.
  - functions: [Stars](../apps/altar-web/src/components/Reviews.js#L11) · [Reviews](../apps/altar-web/src/components/Reviews.js#L25)
- [ThemePicker.js](../apps/altar-web/src/components/ThemePicker.js) <sub>43 lines</sub> — ALTAR's looks, side by side, for comparing on real pages (Settings → Advanced → Appearance lab).
  - functions: [ThemePicker](../apps/altar-web/src/components/ThemePicker.js#L5)
- [motion.js](../apps/altar-web/src/components/motion.js) <sub>119 lines</sub> — ALTAR's movement helpers. The CSS they rely on is in globals.css ("motion"); all of it is switched off for people whose system asks for reduced motion.
  - functions: [useInView](../apps/altar-web/src/components/motion.js#L10) · [Reveal](../apps/altar-web/src/components/motion.js#L36) · [CountUp](../apps/altar-web/src/components/motion.js#L46) · [useTilt](../apps/altar-web/src/components/motion.js#L70) · [useParallax](../apps/altar-web/src/components/motion.js#L101)
- [ui.js](../apps/altar-web/src/components/ui.js) <sub>118 lines</sub> — ALTAR's building blocks. Screens take their colours from the theme tokens (see globals.css) and their pieces from here, so every page looks like the same product.
  - functions: [btnClass](../apps/altar-web/src/components/ui.js#L18) · [Button](../apps/altar-web/src/components/ui.js#L21) · [Chip](../apps/altar-web/src/components/ui.js#L37) · [VerifiedTick](../apps/altar-web/src/components/ui.js#L49) · [Avatar](../apps/altar-web/src/components/ui.js#L61) · [Spinner](../apps/altar-web/src/components/ui.js#L70) · [SectionHead](../apps/altar-web/src/components/ui.js#L74) · [Card](../apps/altar-web/src/components/ui.js#L86) · [Shape](../apps/altar-web/src/components/ui.js#L95) · [Empty](../apps/altar-web/src/components/ui.js#L109)

**`apps/altar-web/src/contexts/`**

- [AIContext.js](../apps/altar-web/src/contexts/AIContext.js) <sub>51 lines</sub> — The catalog: verified AIs from ALT Core. Only AIs with a confirmed AI Identity Token (AIT) appear here; drafts never leave ALTER.
  - functions: [toModel](../apps/altar-web/src/contexts/AIContext.js#L10) · [AIProvider](../apps/altar-web/src/contexts/AIContext.js#L21) · [useAI](../apps/altar-web/src/contexts/AIContext.js#L50)
- [AuthContext.js](../apps/altar-web/src/contexts/AuthContext.js) <sub>46 lines</sub> — The signed-in ALT account. ALTAR has no accounts of its own: sign-in, sign-up, 2FA and sessions all belong to ALT Core, so one account works across ALTER, ALTERA and ALTAR.
  - functions: [AuthProvider](../apps/altar-web/src/contexts/AuthContext.js#L20) · [useAuth](../apps/altar-web/src/contexts/AuthContext.js#L45)
- [ModalContext.js](../apps/altar-web/src/contexts/ModalContext.js) <sub>72 lines</sub> — Opens and closes ALTAR's dialogs.
  - functions: [ModalProvider](../apps/altar-web/src/contexts/ModalContext.js#L6) · [useModal](../apps/altar-web/src/contexts/ModalContext.js#L71)
- [RegionContext.js](../apps/altar-web/src/contexts/RegionContext.js) <sub>177 lines</sub> — Region, language and currency shown on ALTAR, kept in this browser.
  - functions: [RegionProvider](../apps/altar-web/src/contexts/RegionContext.js#L6) · [useRegion](../apps/altar-web/src/contexts/RegionContext.js#L170)
- [ThemeContext.js](../apps/altar-web/src/contexts/ThemeContext.js) <sub>37 lines</sub> — ALTAR's look. Studio is the default; the others are kept for comparison in Settings → Advanced → Appearance lab. The choice is a per-browser convenience, kept in localStorage; the inline script in layout.js applies it b…
  - functions: [ThemeProvider](../apps/altar-web/src/contexts/ThemeContext.js#L19) · [useTheme](../apps/altar-web/src/contexts/ThemeContext.js#L36)
  - constants: [THEMES](../apps/altar-web/src/contexts/ThemeContext.js#L8) · [DEFAULT_THEME](../apps/altar-web/src/contexts/ThemeContext.js#L14) · [THEME_KEY](../apps/altar-web/src/contexts/ThemeContext.js#L15)
- [WishlistContext.js](../apps/altar-web/src/contexts/WishlistContext.js) <sub>68 lines</sub> — AIs a person keeps an eye on ("Saved"), kept by the ALTAR service for their ALT account, so the list follows them to any browser. Items saved in this browser before that are moved over once.
  - functions: [WishlistProvider](../apps/altar-web/src/contexts/WishlistContext.js#L14) · [useWishlist](../apps/altar-web/src/contexts/WishlistContext.js#L67)

**`apps/altar-web/src/lib/`**

- [alt.js](../apps/altar-web/src/lib/alt.js) <sub>358 lines</sub> — ALTAR's connection to ALT. Everything goes through the gateway on the same origin (/core, /altar, ...), so there are no hard-coded hosts.
  - classes: [AltError](../apps/altar-web/src/lib/alt.js#L7)
  - functions: [onSession](../apps/altar-web/src/lib/alt.js#L22) · [send](../apps/altar-web/src/lib/alt.js#L28) · [adopt](../apps/altar-web/src/lib/alt.js#L48) · [refresh](../apps/altar-web/src/lib/alt.js#L57) · [api](../apps/altar-web/src/lib/alt.js#L72) · [publicApi](../apps/altar-web/src/lib/alt.js#L84) · [mediaUrl](../apps/altar-web/src/lib/alt.js#L233) · [nextPath](../apps/altar-web/src/lib/alt.js#L245) · [continueWithAlt](../apps/altar-web/src/lib/alt.js#L257) · [confirmInAltWindow](../apps/altar-web/src/lib/alt.js#L309) · [takeNextPath](../apps/altar-web/src/lib/alt.js#L348)
- [format.js](../apps/altar-web/src/lib/format.js) <sub>53 lines</sub> — Small display helpers shared by the ALTAR screens.
  - functions: [networkName](../apps/altar-web/src/lib/format.js#L4) · [shortAddress](../apps/altar-web/src/lib/format.js#L6) · [percent](../apps/altar-web/src/lib/format.js#L8) · [polText](../apps/altar-web/src/lib/format.js#L11) · [headlinePrice](../apps/altar-web/src/lib/format.js#L18) · [timeAgo](../apps/altar-web/src/lib/format.js#L37) · [initials](../apps/altar-web/src/lib/format.js#L46)
  - constants: [NETWORKS](../apps/altar-web/src/lib/format.js#L3)
- [metamask.js](../apps/altar-web/src/lib/metamask.js) <sub>44 lines</sub> — Connecting MetaMask (or any browser wallet) to the ALT account. The wallet proves it is yours by signing a standard Sign-In With Ethereum message (EIP-4361) with a one-time nonce from ALT Core; no key or password leaves…
  - functions: [siweMessage](../apps/altar-web/src/lib/metamask.js#L7) · [hasBrowserWallet](../apps/altar-web/src/lib/metamask.js#L25) · [signWithBrowserWallet](../apps/altar-web/src/lib/metamask.js#L31)

### apps/command-centre

The ALT Command Centre (Next.js, /command): the staff website.

**`apps/command-centre/src/app/ais/`**

- [page.js](../apps/command-centre/src/app/ais/page.js) <sub>229 lines</sub> · **page /command/ais** — Module 5 forensics: find an AI and see how it behaved over time.
  - functions: [Ais](../apps/command-centre/src/app/ais/page.js#L10) · [Timeline](../apps/command-centre/src/app/ais/page.js#L90) · [Stat](../apps/command-centre/src/app/ais/page.js#L218)

**`apps/command-centre/src/app/audit/`**

- [page.js](../apps/command-centre/src/app/audit/page.js) <sub>153 lines</sub> · **page /command/audit** — The audit log (M5) and the check that its hash chain is unbroken.
  - functions: [Audit](../apps/command-centre/src/app/audit/page.js#L10) · [Entry](../apps/command-centre/src/app/audit/page.js#L122)

**`apps/command-centre/src/app/behaviour/`**

- [page.js](../apps/command-centre/src/app/behaviour/page.js) <sub>171 lines</sub> · **page /command/behaviour** — Abnormal-behaviour scans (M16): accounts the Isolation Forest flagged.
  - functions: [Behaviour](../apps/command-centre/src/app/behaviour/page.js#L11) · [Row](../apps/command-centre/src/app/behaviour/page.js#L132) · [Stat](../apps/command-centre/src/app/behaviour/page.js#L160)

**`apps/command-centre/src/app/cases/[id]/`**

- [page.js](../apps/command-centre/src/app/cases/%5Bid%5D/page.js) <sub>552 lines</sub> · **page /command/cases/[id]** — One case: its history, replies, and actions (suspend an AI, remove content, warn, lock).
  - functions: [CasePage](../apps/command-centre/src/app/cases/%5Bid%5D/page.js#L41) · [Event](../apps/command-centre/src/app/cases/%5Bid%5D/page.js#L227) · [Composer](../apps/command-centre/src/app/cases/%5Bid%5D/page.js#L276) · [OpenActions](../apps/command-centre/src/app/cases/%5Bid%5D/page.js#L327) · [TakeAction](../apps/command-centre/src/app/cases/%5Bid%5D/page.js#L405)

**`apps/command-centre/src/app/handoff/`**

- [page.js](../apps/command-centre/src/app/handoff/page.js) <sub>41 lines</sub> · **page /command/handoff** — When the browser blocks the sign-in popup, the ALT Account window opens full-page and comes back here with a one-time code.
  - functions: [Handoff](../apps/command-centre/src/app/handoff/page.js#L9)

**`apps/command-centre/src/app/`**

- [layout.js](../apps/command-centre/src/app/layout.js) <sub>28 lines</sub> · **layout /command** — The Command Centre's page frame.
  - functions: [RootLayout](../apps/command-centre/src/app/layout.js#L15)
- [page.js](../apps/command-centre/src/app/page.js) <sub>179 lines</sub> · **page /command** — The overview: open cases, queues, the chain check.
  - functions: [Overview](../apps/command-centre/src/app/page.js#L11) · [Stat](../apps/command-centre/src/app/page.js#L115) · [Bar](../apps/command-centre/src/app/page.js#L127) · [ChainCheck](../apps/command-centre/src/app/page.js#L140)

**`apps/command-centre/src/app/people/`**

- [page.js](../apps/command-centre/src/app/people/page.js) <sub>174 lines</sub> · **page /command/people** — People and staff roles.
  - functions: [People](../apps/command-centre/src/app/people/page.js#L19) · [Row](../apps/command-centre/src/app/people/page.js#L76) · [RoleEditor](../apps/command-centre/src/app/people/page.js#L121)

**`apps/command-centre/src/app/policies/`**

- [page.js](../apps/command-centre/src/app/policies/page.js) <sub>182 lines</sub> · **page /command/policies** — M3 FE-5: ALT's ecosystem-wide policies. Every version is kept; people are asked to agree to the current one in every app, and this page shows how many have.
  - functions: [Policies](../apps/command-centre/src/app/policies/page.js#L12) · [Publish](../apps/command-centre/src/app/policies/page.js#L123)

**`apps/command-centre/src/app/queue/`**

- [page.js](../apps/command-centre/src/app/queue/page.js) <sub>198 lines</sub> · **page /command/queue** — The case queue: reports, flags, support requests, disputes, appeals.
  - functions: [Queue](../apps/command-centre/src/app/queue/page.js#L19)

**`apps/command-centre/src/app/trainings/`**

- [page.js](../apps/command-centre/src/app/trainings/page.js) <sub>244 lines</sub> · **page /command/trainings** — "45s", "12m", "1h 30m": how long, for estimates.
  - functions: [dur](../apps/command-centre/src/app/trainings/page.js#L9) · [Trainings](../apps/command-centre/src/app/trainings/page.js#L25) · [Row](../apps/command-centre/src/app/trainings/page.js#L222) · [Stat](../apps/command-centre/src/app/trainings/page.js#L235)

**`apps/command-centre/src/components/`**

- [AltLogo.js](../apps/command-centre/src/components/AltLogo.js) <sub>24 lines</sub> — ALT's logo from the logo pack (docs/brand/logo-pack): the hexagon and the A take the text colour, the dot the accent token. `animated` plays the pack's loop (globals.css, .brand-anim), which stops for reduced motion.
  - functions: [AltLogo](../apps/command-centre/src/components/AltLogo.js#L4) · [Waiting](../apps/command-centre/src/components/AltLogo.js#L16)
- [Markdown.js](../apps/command-centre/src/components/Markdown.js) <sub>63 lines</sub> — A small Markdown renderer for ALT's policies: headings, paragraphs, bullet lists, **bold**, *italic* and [links](url). It builds React elements, never raw HTML.
  - functions: [Markdown](../apps/command-centre/src/components/Markdown.js#L28)
- [Shell.js](../apps/command-centre/src/components/Shell.js) <sub>210 lines</sub> — Everything around a page: the gate when signed out, otherwise the rail, top bar and status bar.
  - functions: [Shell](../apps/command-centre/src/components/Shell.js#L23) · [Frame](../apps/command-centre/src/components/Shell.js#L49) · [Jump](../apps/command-centre/src/components/Shell.js#L96) · [StatusBar](../apps/command-centre/src/components/Shell.js#L126) · [Gate](../apps/command-centre/src/components/Shell.js#L148)
- [Staff.js](../apps/command-centre/src/components/Staff.js) <sub>77 lines</sub> — Who is using the Command Centre: their ALT session (this tab only) and what their staff roles let them see and do, from Core's /staff/me. state: signedOut \| checking \| ready \| notStaff \| error.
  - functions: [StaffProvider](../apps/command-centre/src/components/Staff.js#L11) · [useStaff](../apps/command-centre/src/components/Staff.js#L76)
- [ui.js](../apps/command-centre/src/components/ui.js) <sub>47 lines</sub> — A page heading: a numbered eyebrow, the title, one line saying what the page is for.
  - functions: [Pri](../apps/command-centre/src/components/ui.js#L3) · [StatusBadge](../apps/command-centre/src/components/ui.js#L5) · [KindBadge](../apps/command-centre/src/components/ui.js#L10) · [PlatformBadge](../apps/command-centre/src/components/ui.js#L12) · [Heading](../apps/command-centre/src/components/ui.js#L15) · [ErrorNote](../apps/command-centre/src/components/ui.js#L34) · [Empty](../apps/command-centre/src/components/ui.js#L44) · [Loader](../apps/command-centre/src/components/ui.js#L46)

**`apps/command-centre/src/lib/`**

- [alt.js](../apps/command-centre/src/lib/alt.js) <sub>167 lines</sub> — The ALT Command Centre's only way to talk to ALT: ALT Core through the gateway, on the same origin.
  - classes: [AltError](../apps/command-centre/src/lib/alt.js#L18)
  - functions: [currentSession](../apps/command-centre/src/lib/alt.js#L12) · [onSession](../apps/command-centre/src/lib/alt.js#L13) · [send](../apps/command-centre/src/lib/alt.js#L27) · [adopt](../apps/command-centre/src/lib/alt.js#L54) · [drop](../apps/command-centre/src/lib/alt.js#L60) · [refresh](../apps/command-centre/src/lib/alt.js#L66) · [api](../apps/command-centre/src/lib/alt.js#L80) · [redeemHandoff](../apps/command-centre/src/lib/alt.js#L102) · [restore](../apps/command-centre/src/lib/alt.js#L107) · [signIn](../apps/command-centre/src/lib/alt.js#L120) · [signOut](../apps/command-centre/src/lib/alt.js#L159)
- [format.js](../apps/command-centre/src/lib/format.js) <sub>33 lines</sub> — Case numbers read like ledger entries: #0042.
  - functions: [caseNo](../apps/command-centre/src/lib/format.js#L9) · [words](../apps/command-centre/src/lib/format.js#L11) · [ago](../apps/command-centre/src/lib/format.js#L14) · [stamp](../apps/command-centre/src/lib/format.js#L26) · [short](../apps/command-centre/src/lib/format.js#L32)
  - constants: [KIND](../apps/command-centre/src/lib/format.js#L1) · [STATUS](../apps/command-centre/src/lib/format.js#L2) · [PRIORITY](../apps/command-centre/src/lib/format.js#L3) · [PLATFORM](../apps/command-centre/src/lib/format.js#L4) · [ROLES](../apps/command-centre/src/lib/format.js#L5) · [STAFF_ROLES](../apps/command-centre/src/lib/format.js#L6)
- [useApi.js](../apps/command-centre/src/lib/useApi.js) <sub>24 lines</sub> — Loads one ALT resource as the signed-in member of staff. Keeps the last data while reloading.
  - functions: [useApi](../apps/command-centre/src/lib/useApi.js#L6)

### scripts

Scripts: run the system (dev, demo), seed the demo and showcase, chain journal, checks.

**`scripts/`**

- [amoy-trial.mjs](../scripts/amoy-trial.mjs) <sub>45 lines</sub> — A small end-to-end check of ALT on Polygon Amoy: a new person creates an AI in ALTER, trains it (simulated training in development) and verifies it, which mints its AI Identity Token on Amoy. Run with ALT running on Amo…

**`scripts/chain/`**

- [journal.mjs](../scripts/chain/journal.mjs) <sub>115 lines</sub> — Keeps the demo's local blockchain across restarts. Hardhat's chain lives in memory, so while the demo runs every new block is written to .data/demo-chain.jsonl (its time and its signed transactions, failed ones included…
  - functions: [rpc](../scripts/chain/journal.mjs#L11) · [rawOf](../scripts/chain/journal.mjs#L28) · [readJournal](../scripts/chain/journal.mjs#L48) · [replayJournal](../scripts/chain/journal.mjs#L59) · [startJournal](../scripts/chain/journal.mjs#L82) · [updateMeta](../scripts/chain/journal.mjs#L87) · [recordBlocks](../scripts/chain/journal.mjs#L93)

**`scripts/`**

- [check-ais.mjs](../scripts/check-ais.mjs) <sub>92 lines</sub> — Checks that every showcase AI really answers: each owner asks their AI a couple of questions about what it knows (the trained, live version), plus one question through ALT Chat. Prints who answered (provider:model), how…
  - functions: [call](../scripts/check-ais.mjs#L27) · [signIn](../scripts/check-ais.mjs#L37)
- [code-map.mjs](../scripts/code-map.mjs) <sub>341 lines</sub> — Writes the generated half of docs/code-map.md: every source file in the repository, what it does (its header comment) and what is in it, each linked to its line: functions, classes and screens, API routes, app routes, c…
  - functions: [describe](../scripts/code-map.mjs#L166) · [describeMain](../scripts/code-map.mjs#L194) · [elements](../scripts/code-map.mjs#L202) · [webRoute](../scripts/code-map.mjs#L259) · [entry](../scripts/code-map.mjs#L270)
- [db.mjs](../scripts/db.mjs) <sub>152 lines</sub> — A read-only look into ALT's database, for showing it live (evaluations) and for debugging. Start the system first (`npm run demo` or `npm run dev`), then in a second terminal:
  - functions: [connect](../scripts/db.mjs#L33) · [show](../scripts/db.mjs#L53)
- [dev.mjs](../scripts/dev.mjs) <sub>471 lines</sub> — The ALT Ecosystem: one command to run everything locally.
  - functions: [rpcReady](../scripts/dev.mjs#L168) · [applyDeployment](../scripts/dev.mjs#L182) · [pretty](../scripts/dev.mjs#L370) · [shutdown](../scripts/dev.mjs#L399)
- [ipfs-to-pinata.mjs](../scripts/ipfs-to-pinata.mjs) <sub>75 lines</sub> — Module 6: moves content made in IPFS_MODE=local to Pinata, so a system can switch to IPFS_MODE=pinata without breaking the tokens and manifests it already has.
  - functions: [envValue](../scripts/ipfs-to-pinata.mjs#L19) · [pinned](../scripts/ipfs-to-pinata.mjs#L40) · [pin](../scripts/ipfs-to-pinata.mjs#L47)
- [make-avatars.mjs](../scripts/make-avatars.mjs) <sub>250 lines</sub> — Builds ALT's ready-made profile pictures: services/core/public/avatars/&lt;kind&gt;/&lt;set&gt;/&lt;nn&gt;.png and manifest.json. People ("human") and AIs ("ai") get separate sets so they are easy to tell apart.
  - functions: [face](../scripts/make-avatars.mjs#L44) · [chibi](../scripts/make-avatars.mjs#L72) · [mecha](../scripts/make-avatars.mjs#L114) · [android](../scripts/make-avatars.mjs#L157) · [core](../scripts/make-avatars.mjs#L189)
- [migrate.mjs](../scripts/migrate.mjs) <sub>24 lines</sub> — Applies pending migrations for every service, in order (core, altera, altar). npm run migrate          uses DATABASE_URL from .env, or the embedded dev database if it is blank
- [ml-setup.mjs](../scripts/ml-setup.mjs) <sub>36 lines</sub> — Sets up ALT's ML service (services/ml) once: a Python virtualenv, its packages and the pinned models. npm run ml:setup        (needs Python 3.10+ as `python` or `python3`) `npm run dev` then starts it automatically; wit…
- [read-pdf.cjs](../scripts/read-pdf.cjs) <sub>12 lines</sub> — Extracts a PDF's text: npm run read-pdf -- &lt;file.pdf&gt; &lt;out.txt&gt; (made docs/scope/*.txt).
- [seed-demo.mjs](../scripts/seed-demo.mjs) <sub>451 lines</sub> — Fills a fresh ALT with a small, believable story for the 60% demo (see docs/demo-script.md). Everything goes through the public APIs behind the gateway, exactly as the apps do: sign-up with e-mailed codes, consent, chat…
  - functions: [encodePng](../scripts/seed-demo.mjs#L29) · [orbPng](../scripts/seed-demo.mjs#L68) · [demoClient](../scripts/seed-demo.mjs#L86) · [seedDemo](../scripts/seed-demo.mjs#L168) · [seedMarket](../scripts/seed-demo.mjs#L421)
  - constants: [DEMO_PASSWORD](../scripts/seed-demo.mjs#L14) · [DEMO_ADMIN_EMAIL](../scripts/seed-demo.mjs#L15) · [DEMO_PEOPLE](../scripts/seed-demo.mjs#L17) · [CONSENTS](../scripts/seed-demo.mjs#L24) · [MARKET_PEOPLE](../scripts/seed-demo.mjs#L366)
- [seed-showcase.mjs](../scripts/seed-showcase.mjs) <sub>322 lines</sub> — The showcase for the final evaluation (owner's request 2026-12-02), added on top of the saved demo:
  - functions: [writerData](../scripts/seed-showcase.mjs#L158) · [seedShowcase](../scripts/seed-showcase.mjs#L170)
  - constants: [TEAM](../scripts/seed-showcase.mjs#L24) · [LIBRARY](../scripts/seed-showcase.mjs#L28)

### deploy

Deployment: the public server scripts (setup, configure, deploy, start, APK builds).

**`deploy/beta/`**

- [start.mjs](../deploy/beta/start.mjs) <sub>236 lines</sub> — The ALT beta server (owner, 2026-10-20): every service in production mode behind the gateway, on one machine.
  - functions: [stop](../deploy/beta/start.mjs#L168)

<!-- code-map:end -->
