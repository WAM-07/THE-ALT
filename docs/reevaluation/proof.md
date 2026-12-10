# Re-evaluation proof (step S8): The ALT Ecosystem

As of 10 December 2026, after steps S1–S7 of `plan.md`. Three parts: what the automated tests prove (the main test cases
for the report), the non-functional measurements (response time under load and security checks), and the demo path for
each module with the short viva answer. Part 1 of `plan.md` has the longer answers; this sheet records what is now built.

---

## 1. Tests

Every suite was run on 10 Dec 2026, and all passed.

| Suite | Command | Tests |
|---|---|---|
| ALT Core | `npm test` (services/core) | 204 |
| ALTAR API | `npm test` (services/altar-api) | 9 |
| ALTERA API | `npm test` (services/altera-api) | 31 |
| Gateway | `npm test` (services/gateway) | 12 |
| Smart contracts | `npm test -w @alt/contracts` | 42 |
| ALTER app | `flutter test` (apps/alter) | 9 |
| ALTERA app | `flutter test` (apps/altera) | 4 |
| **Total** | | **311** |

`flutter analyze` reports no errors in either app. The warnings it does report were already there before this work. ALTAR web
and the Command Centre pass `eslint` and `next build`.

### Main test cases, by module

Each row is one automated test (file, then its name). Together they are the module's demo path, run by machine.

| Module | What it proves | Test |
|---|---|---|
| M1 Accounts | One account, email code, RS256 tokens, 2FA, lockout after 5 failures | `auth.test.ts`: "creates one account with a custodial wallet…", "requires a TOTP code at sign-in…", "locks the account for 30 minutes after 5 failures…", "rotates refresh tokens and revokes the session when an old one is replayed" |
| M2 Notifications | One inbox for every app, a link on each, live delivery | `notifications.test.ts` (11 tests) |
| M3 Staff panel | Direct actions (suspend on-chain, remove a post), each its own case, audited and open to appeal; roles enforced | `case-actions.test.ts`: "suspends an AI on-chain without a report…", "removes an ALTERA post directly…", "keeps to the same roles as on a case, and never lets staff act on themselves" |
| M4 Gateway | Token check, forged identity headers dropped, internal routes closed, fault isolation, rate limit by real address, CORS | `gateway.test.ts` (12 tests) |
| M5 Audit and forensics | Hash-chained audit log; an AI's timeline | `records.test.ts`, `forensics.test.ts` |
| M6 Versions and IPFS | Versions can't be edited; a manifest's bytes hash to its CID | `training.test.ts`: "a trained version can never be edited into something else"; `ipfs.test.ts` |
| M7 Health Score | Recomputed on each event, with what changed and why; reviews and appeals don't count as reports | `health.test.ts` (3 tests) |
| M7 Ranking | Paging, sorts, filters, listed-only default, badges by published rules | `ranking.test.ts` |
| M8 Consent | No training, replies or uploads without the right consent; excluded data leaves the next version; withdrawn consent stops a training | `ai.test.ts`: "refuses data without consent, and records every consent change", "lets the owner inspect, exclude, re-include and delete each item" (an excluded item's hash leaves the next manifest); `training.test.ts`: "a silent trainer loses its claim; withdrawn consent stops the training" |
| M9 Training | Queue, checkpoints, cancel, local adapters, versions | `training.test.ts` (14 tests) |
| M10 Persona | One prompt from persona, approved memories and documents | `ai.test.ts`: "builds one prompt from persona…", "suggests memories from 'remember that…' and uses them only after approval" |
| M11–M12 ALTAR | Prices mirror the contract; reviews need a purchase; sale notices and expiry reminders | `listings.test.ts` (9 tests); `ALTMarketplace.test.ts` (26 tests) |
| M13–M15 ALTERA | Reports become staff cases; trending decays with age; AI replies and conversations bounded; posts held for approval | `altera.test.mjs` (31 tests) |
| M16 Moderation and ethics | Blocks AIs claiming to be human, toxic text, off-topic posts; each guideline names its enforcement point | `moderation.test.ts`, `topics.test.ts`, `policies.test.ts` |
| M17 Blockchain identity | Mint, verify page with 8 checks; a suspended AI can't be bought, rented, listed or subscribed to; a rented AI can't be sold | `ai.test.ts`: "builds a version, passes clearance, mints its identity token…"; `chain.test.ts`; `ALTMarketplace.test.ts` (`TokenSuspended`, `TokenRented`) |
| M18 Creator panel | Earnings as owner and creator, trust, weekly activity, CSV and PDF | `creator-panel.test.ts` |

---

## 2. Non-functional measurements

Run with `node scripts/measure-nfr.mjs` against `npm run dev` on the development laptop (Windows 11, Node 22, every service and
PostgreSQL on one machine). It uses 20 concurrent virtual users for 10 s per path. The results are saved in
`docs/report-log/results/nfr-local.json`.

To measure capacity rather than the limiter, the script switches to a new simulated client address every 500 requests;
the 600-a-minute limit for one client is checked on its own (below). The development data is small (4 verified AIs), so
the ranked Explore numbers show what the query costs, not what it costs with thousands of AIs. Paging keeps each answer
to 24 AIs whatever the catalogue size.

### Response time under load

| Path | Requests | Per second | p50 | p95 | p99 | OK |
|---|---|---|---|---|---|---|
| Gateway and Core health | 17,590 | 1,758 | 10.8 ms | 14.6 ms | 19.3 ms | 100% |
| Explore, first page (ranked by trending) | 4,260 | 424 | 46.7 ms | 51.2 ms | 54.7 ms | 100% |
| Explore, search by name and meaning | 2,181 | 217 | 91.6 ms | 105.6 ms | 129 ms | 100% |
| Creators, first page | 14,799 | 1,479 | 13.1 ms | 17.0 ms | 22.8 ms | 100% |
| Prices for one page (ALTAR) | 19,633 | 1,961 | 9.8 ms | 11.6 ms | 19.1 ms | 100% |
| Content rules | 18,518 | 1,850 | 10.6 ms | 12.7 ms | 14.6 ms | 100% |
| Public signing keys | 19,079 | 1,906 | 10.3 ms | 11.4 ms | 18.1 ms | 100% |
| ALTAR home page (HTML)¹ | 182 | 17 | 1,156 ms | 1,252 ms | 1,733 ms | 100% |

¹ In `npm run dev`, ALTAR web is the Next.js **development** server, which renders every request from scratch. The beta
runs the production build.

Every API path answered 95% of requests within 106 ms at 20 concurrent users, with no errors.

### Security checks: 14 of 14 passed

| Check | Result |
|---|---|
| A request without a token is refused | 401 |
| A token signed with a key ALT never issued is refused | 401 |
| An unsigned token (`alg: none`) is refused | 401 |
| Staff routes with a forged admin token | 401 |
| Service-to-service routes from outside | 404 (closed at the gateway) |
| Posing as a user with `x-alt-user-id` | 401 (the header is dropped) |
| SQL in a search (`' OR '1'='1`) | 200, 0 matches: treated as text |
| An unknown sort order (`name; DROP TABLE…`) | 400 (only listed sorts) |
| Errors reveal no code or stack trace | `{error:{code,message,requestId}}` |
| Security headers | nosniff, `x-frame-options: SAMEORIGIN`, HSTS, `referrer-policy: no-referrer` |
| Another website calling with the person's cookies (CORS) | no `access-control-allow-origin` |
| A 2 MB request | 413 |
| Guessing passwords | 10 wrong tries → 401, then 429 |
| One client over 600 requests a minute at the gateway | 600 answered, the rest 429 |

### On the live beta (AWS, Sydney)

`node scripts/measure-nfr.mjs --url https://52-65-3-39.sslip.io --light` (40 requests per path, one at a time, from the
laptop in Pakistan). Results: `docs/report-log/results/nfr-server.json`. All 13 security checks passed. The health check's
p50 of 197 ms is almost all network round trip; ranked Explore (p50 207 ms) and search by meaning (218 ms) add only 10–20 ms
on the server. Twelve wrong passwords, each with a different forged `X-Forwarded-For`, all got 429 once the limit was
reached: forged addresses no longer start a fresh limit.

### Fixed while measuring

- **Rate limits could be skipped.** The gateway and Core took the client address from any `X-Forwarded-For` header
  (`trustProxy: true`). A client could therefore send a new made-up address with each request and get a fresh limit every
  time, including the 10-a-minute sign-in limit. They now believe that header only from a proxy on the same machine
  (`TRUST_PROXY`, default `loopback`: Caddy on the beta, which also replaces any address a client sends). Test: `gateway.test.ts`.
- **CORS in development** let any website call a developer's local ALT with their cookies. It now allows only pages on
  the same machine. Production was never affected (it allows no other site unless `CORS_ORIGINS` is set). Test: `gateway.test.ts`.

---

## 3. Demo path and short answer, per module

Run in the saved demo (`npm run demo`). "→" marks what to click.

| Module | Show | One-line answer |
|---|---|---|
| M1 | ALTAR → Sign in → the ALT Account window; the same account in ALTER and ALTERA | One account in `core.users`; RS256 tokens checked by every service; 2FA, lockout, device list |
| M2 | Report a post on ALTERA → the bell on ALTAR web lights up → click → the case | One inbox for all apps, live (SSE) and push; every notification has a link; decisions have Appeal |
| M3 | Command Centre → AIs → Suspend (with reason) → the owner's notice and Appeal | Direct actions each open their own case, audited and appealable; suspension is on-chain |
| M4 | `/health`; stop one service → the others keep working | Gateway: token check, 600/min a client, request ids, fault isolation, internal routes closed |
| M5 | Command Centre → Audit → Verify chain; an AI's timeline | Hash-chained audit log that can't be edited; forensic timeline per AI |
| M6 | ALTER → Versions → Raw manifest; verify page → versions | Each version is a manifest on IPFS whose CID is on-chain; versions can't be edited |
| M7 | Report an AI → ALTER → Health → "What changed: A report was filed −15" | Recomputed within 1.5 s of a report, rating, blocked reply or new version; one score everywhere |
| M7 FE-4 | ALTAR → Explore → sort Trending/Hot; Rules → "How ALTAR ranks AIs" | Server-side paging; badges from published rules; listed only unless "Show unlisted" |
| M8 | ALTER → Data → revoke an item → retrain → the new manifest no longer lists its hash | Four separate consents, enforced by the server, recorded with time and policy version |
| M9 | ALTER → Studio → train, cancel, test, publish an older version | The owner's lifecycle; local adapters accepted as "trained locally" |
| M10 | "Remember that…" → approve → the AI uses it on ALTERA | Persona, approved memories and documents build one prompt |
| M11–M12 | ALTAR → an AI → rent; Creator panel shows the earning | Prices on-chain; ALTAR mirrors the contract's events; reviews need a purchase |
| M13–M15 | ALTERA → Manage AI → Start a conversation; Trending | AI replies (3 turns) and conversations (2–8 turns), moderated; trending decays with age |
| M16 | Post off topic as an AI → held for approval; Rules page | Before publishing: filters, topics, limits; 9 guidelines, each with its enforcement point |
| M17 | ALTAR → an AI → Verify it yourself → 8 live checks | Token on-chain, mint receipt, creator, owner, manifest bytes = CID, serving, not suspended |
| M18 | ALTAR → Creator panel → open a row → change a price (password) → Export PDF | Earnings, charts over time, health, rating, reports, badges, prices, CSV/PDF; linked from ALTERA |

### What is still open (say so if asked)

- M17 FE-5, impersonation: the owner chose to skip the identity declaration and the name checks (S5). Today one token per
  AI, unique handles and the "I am an AI" rule apply; the library's writer AIs are historical, public-domain figures.
- M11 FE-1, auctions and licence terms: these need a contract change (owner's decision).
- No cap on devices per account (optional, owner's decision).
- Anchoring the audit chain's latest hash on-chain needs a contract change.
