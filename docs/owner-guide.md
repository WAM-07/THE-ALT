# The owner's guide: what only you can do, and exactly how

Everything here needs you (an account, a key, a phone, a decision or your own writing). Everything else
is already built; its status is in `PROGRESS.md` → "Road to 100%". When you finish an item, tell me
"done A3" (for example) and I do the part that follows it.

**Golden rule for keys:** put them only in `C:\THE ALT\.env` (never in chat, never in a commit;
`.env` is git-ignored). After changing `.env`, stop `npm run dev` (Ctrl+C) and start it again.

| # | Task | Unblocks | Time | Cost |
|---|---|---|---|---|
| A1 | Set up the RTX 3070 for training | S3: the real trainer (the heart of ALT) | 1–2 h | free |
| A2 | Hugging Face token (optional) | faster model downloads on the PC | 5 min | free |
| A3 | Firebase ✅ done 4 Dec (push received on your phone) | – | – | – |
| A4 | Google sign-in client ids (reviewed 4 Dec: safe for single sign-on) | the Google button (M1) | 30 min | free |
| A5 | Pinata ✅ done 4 Dec | – | – | – |
| A6 | Polygon Amoy ✅ done 4 Dec (deployed, a real mint verified) | – | – | – |
| A7 | Server access (scripts ready) | the public deployment (S11) | IP + SSH user, then 30 min with me | free–low |
| A8 | Rotate the Groq key (it is public on GitHub) | security | 5 min | free |
| B1–B3 | Checks on your phone | the keyboard fix, the new ALTER screens, ALT Chat and the showcase | 45 min | – |
| C1 | Evaluation questions (each member) | real readiness scores (M9) | 30 min each | – |
| C2 | Urdu / Roman Urdu data | moderation in Urdu (M16) | a decision, or 2–3 h | – |
| D1–D4 | Decisions | defaults, auctions, the saved demo, company AIs | 15 min | – |
| E | The report | S12 | – | – |

**Suggested order:** A8 → B3 → B1/B2 → C1 → A1 → D1 → A5 → A3 → A4 → A6 → D2/D3 → A7.

**4 Dec evening update:** Amoy is done (your MetaMask wallets; contracts deployed, token #1 minted on Amoy), push
works on your phone, and the **demo was rebuilt fresh** with every AI tested (14/14, see "Before the evaluation: check
every AI" in B4). One thing to know: Gemini's free tier gives only **20 replies a day**, so Groq answers most replies
(fast, 1.8 s median). If you want Gemini for the whole demo, see A9.

**4 Dec update:** Firebase and Pinata are configured (A3, A5), the Google sign-in review is in A4, Amoy step by step
in A6, the server is ready for access (A7), and why the Groq key must be rotated is in A8. Roman Urdu moderation was
built with a public dataset (RUHSOLD), so C2 is done for Roman Urdu. The UML diagrams were re-rendered with PlantUML.
**Suggested order now:** A8 → A3 (phone test) → B3 → C1 → A1 (PC: driver, Tailscale, trainer) → A6 → A4 → A7.

**3 Dec update:** what was blocked while you were away (installations, credentials, the GPU) and the measured and expected
fine-tuning times are in `docs/final/restrictions-and-training-times.md`; the evaluation deck is in
`docs/100% completion/The ALT Ecosystem - Final Evaluation.pptx`.

**Final evaluation pack (2026-12-02):** `docs/final/` (status in two views, deployment plan, RTX 3070 plan, showcase
and chat demo) and, in `docs/fyp/reports/SDS 100%/`, the report's submission draft and the viva preparation guide.
In the report, everything still to be measured or attached is highlighted in yellow and marked "TO FILL".

---

## A. Accounts and keys

### A1. The RTX 3070 for training (most important)
How the home PC works with the laptop (Tailscale + one SSH command; the PC runs only the trainer) is in
`docs/final/gpu-training-plan.md`. The full steps, with a troubleshooting table, are in `services/trainer/README.md`. In short:
1. Update the NVIDIA driver (nvidia.com/drivers → GeForce → RTX 30 Series → RTX 3070 → Windows 11 → Download). Then in a terminal, `nvidia-smi` must show the RTX 3070.
2. In `C:\THE ALT\services\trainer`: `python -m venv .venv` then `.venv\Scripts\activate`.
3. `pip install torch --index-url https://download.pytorch.org/whl/cu124`
4. `pip install -r requirements.txt`
5. `python trainer.py --check` → it must end with **"Ready to train."** If not, send me its output.
6. In `C:\THE ALT\.env` add two lines: `TRAINING_MODE=trainer` and `ADAPTER_INFERENCE_URL=http://127.0.0.1:4600`, then restart `npm run dev`.
7. Second terminal (venv active, in `services/trainer`): `uvicorn inference:app --host 127.0.0.1 --port 4600`
8. Third terminal (same): `python trainer.py`
9. In ALTER: chat with your AI a little (your own messages teach it your style), then Identity → **Train**. The first run downloads the base model (about 6 GB).
10. Tell me "done A1" with what the trainer printed; I then measure the training for the report.

To go back to the simulated training (for the demo), remove the two `.env` lines and restart.

### A2. Hugging Face: nothing to do now
The models ALT uses (Qwen2.5 for training, toxic-bert, bge-small) are **open**: they download without an account,
and the Roman Urdu dataset comes from GitHub. Your account is useful in only two cases:
- **Faster, more reliable downloads on the PC** (anonymous downloads are rate-limited): huggingface.co → your
  picture → **Settings → Access Tokens → Create new token** → type **Read**, name "ALT trainer" → Create → copy it.
  On the PC, in the trainer's terminal before `python trainer.py`: `set HF_TOKEN=hf_...` (never in chat or a commit).
- **A gated model** (Llama, Gemma): open the model page → "Agree and access", then the token as above and
  `TRAINER_BASE_MODEL=<model id>` in the PC's trainer `.env`.

### A3. Firebase (push notifications) ✅ done 4 Dec
**4 Dec evening (Claude Code, over USB):** fixed. ALTER on your Redmi now gets its push token, registers for whoever
signs in, and a message from Hamza to Wamiq arrived as a notification with ALTER closed. Nothing left to do. (The
steps below are kept for reference; the earlier `SERVICE_NOT_AVAILABLE` cleared after the fixes listed under
"4 Dec result".) For a quick test without Tailscale: USB cable, `adb reverse tcp:8080 tcp:8080`, and the `-usb`
APKs in `deploy\beta\apk\`.

Done: your project `alt-ecosystem`, both `google-services.json` files, the service-account key in `.data`, and
`FCM_SERVICE_ACCOUNT` in `.env` (I checked it: Google issues a messaging token with the key). New APKs with Firebase
inside are in `deploy\beta\apk\` (`ALTER-tailscale.apk`, `ALTERA-tailscale.apk`); they talk to the laptop over
**Tailscale** (`http://100.111.227.107:8080`), so they work on Wi-Fi or mobile data as long as Tailscale is on.
1. **Once, let the phone reach the laptop through Tailscale.** Windows allows Node only on "Public" networks and
   Tailscale is "Private". Start → type PowerShell → right-click → **Run as administrator**, then:
   `New-NetFirewallRule -DisplayName "ALT gateway over Tailscale" -Direction Inbound -Protocol TCP -LocalPort 8080 -InterfaceAlias Tailscale -Action Allow`
2. Laptop: `npm run demo`. Phone: Tailscale app → **Connected**. In the phone's browser open
   `http://100.111.227.107:8080/health`: it must show the gateway's status (JSON).
3. Copy the two APKs to the phone (USB or Drive), install them (allow "install unknown apps"; uninstall the old
   ALTER/ALTERA first if Android refuses because the signature differs).
4. Open ALTER → sign in as `soban@demo.alt` → **allow notifications** → close the app (swipe it away).
5. Sign in as `wamiq@demo.alt` in ALTER on the emulator (or a second phone) → **Messages** → the chat with Soban →
   send a message → Soban's phone shows a notification within seconds. Tell me "A3 OK".
   (Test messages are in the demo: afterwards I restore the clean showcase backup.)

**4 Dec result (Claude Code, over USB):** the `-usb` ALTER build (`deploy\beta\apk\ALTER-usb.apk`, run with
`adb reverse tcp:8080 tcp:8080`, no firewall rule needed) signs in fine on your Redmi, but the phone's Firebase
answers `SERVICE_NOT_AVAILABLE` when ALTER asks for a push token, every time, within 0.3 s. That is the phone's
Google Play services refusing, not ALT. Try, in this order, then reopen ALTER (swipe it away first):
1. **Tailscale app → disconnect** (a VPN can stop Play services from registering), reopen ALTER.
2. **Settings → Apps → Google Play services → Battery saver: No restrictions; Autostart on**; Play Store →
   update Google Play services; restart the phone.
3. **console.cloud.google.com** → project `alt-ecosystem` → APIs & Services → Library → search
   **"Firebase Cloud Messaging API"** and **"FCM Registration API"** → both must say **Enabled** (click Enable if not).
Tell me which one fixed it ("push token OK") and I finish the test (a message → notification) and restore the demo.

### A4. Google sign-in: review (it does NOT replace or weaken the single ALT account)
**How it works in ALT (already built in Core, `POST /core/auth/google`):** Google is only another way to *prove who
you are*, like the password. The app gets an ID token from Google, sends it to ALT Core, Core checks Google's
signature and that the client id is ours, and then Core issues the normal **ALT session**. Every platform still sees
one ALT account (`core.users`), so single sign-on is unchanged:
- First time with a Google address that already has an ALT account → the same account (linked in
  `core.auth_identities`), not a new one. If that ALT account had never verified its email, its password is removed
  and its sessions ended (Google proved the real owner), so nobody can pre-register your address.
- A new Google address → a new ALT account (picture and name from Google), then it works in ALTER, ALTERA, ALTAR
  and the Command Centre like any other.
- **2FA is still asked** if the account has it on (checked in `completeSignIn`); staff still need 2FA.
- Where the button goes: **inside the ALT sign-in card** (both apps, `alt_account`) and the ALT Account window,
  never as an app's own login (rule 3). It stays hidden until the client ids exist.
- Cost: none; risk: low. Benefit for the evaluation: M1 lists Google sign-in, so it completes M1.
If you want it: steps 1–4 below, then tell me "done A4" with the **web** client id; I add the `google_sign_in`
plugin and the button to the card and the Account window, with tests (about 2 hours).
1. console.cloud.google.com → project **alt-ecosystem** (the Firebase one) → **APIs & Services → OAuth consent
   screen** → External → app name "The ALT Ecosystem", your email → add the team's Gmail addresses as test users → Save.
2. **Credentials → Create credentials → OAuth client ID → Web application**, name "ALT web" → Create → copy the
   client ID (ends in `.apps.googleusercontent.com`).
3. Again: **Android**, package `com.altecosystem.alter` and the SHA-1 of the signing key: `cd "C:\THE ALT\apps\alter\android"`
   then `.\gradlew signingReport` → copy SHA1 under "Variant: release" (and "debug"). Repeat for ALTERA
   (`com.alteraapp.altera_app`, in `apps\altera\android`).
4. In `.env`: `GOOGLE_CLIENT_IDS=<web id>,<alter android id>,<altera android id>`.

### A5. Pinata (real IPFS) ✅ done 4 Dec
Your JWT works. `.env` had both `IPFS_MODE=local` and `IPFS_MODE=pinata`; ALT keeps the **first** value of a key, so
Pinata was still off. I removed the `local` line and copied the saved demo's 145 IPFS documents to Pinata with
`node scripts/ipfs-to-pinata.mjs`: Pinata gave each the **same CID**, so every token's metadata link still works.
Nothing else to do. (Keep in mind: with Pinata the demo needs internet to mint, like the persona engine already does.)

### A6. Polygon Amoy (the public test network) ✅ done 4 Dec
Your `metamask.txt` values are in `.env` (`CHAIN_RPC_URL`, `RELAYER_PRIVATE_KEY`, `GOVERNOR_PRIVATE_KEY`, plus
`CHAIN_LOG_RANGE=10` for Alchemy's free plan). `metamask.txt` is excluded from git on this PC only: keep it out of
any upload, or delete it now that `.env` has the values. Contracts (see them on amoy.polygonscan.com):
- AITRegistry `0xB4D0B5B2b27FB1Fe2bF85aF52a67ae01DdcED11f`, ALTMarketplace `0x8FC0013Bc8EF394eB63cd0B6e31a3f1CD176f35b`
  (block 54564945; treasury = your deployer wallet, 2.5% fee; the relayer can mint).
- First real mint: token #1, in 4 s: `https://amoy.polygonscan.com/tx/0x110175829adbf8ada6ec5e430765a8fa4eecb3e7d69a830a50d8510b3ca240df`.
- To show it live: `CHAIN_MODE=amoy npm run dev` (Git Bash; uses the development database, not the demo), then
  `node scripts/amoy-trial.mjs` creates and verifies one AI on Amoy and prints its explorer link. Each mint costs
  about 0.01 test POL from the relayer; top it up from the faucet if it runs low.
- The saved demo stays on ALT's own chain (`npm run demo`), as before.

The original steps, for reference:

**Complete beginner version (Chrome profile, installing MetaMask, every click): `docs/final/amoy-setup-guide.md`.** The summary below is for reference.
What it gives: the AI Identity Tokens on a public network anyone can inspect on amoy.polygonscan.com. It costs
nothing (test POL has no value). About 45 minutes. **Your saved demo stays on ALT's own chain**: `npm run demo` now
refuses to start when `.env` says `CHAIN_MODE=amoy` (it would otherwise drop the demo), so Amoy is used with
`npm run dev` and on the server.
1. **Wallets.** In Chrome, a new profile used only for this → install **MetaMask** → create a new wallet (write the
   recovery phrase on paper). Create **two accounts**: "ALT deployer" (it also suspends abusive AIs and receives
   the platform fee) and "ALT relayer" (it pays the gas for everyone's mints). Never use a wallet with real money.
2. **The Amoy network in MetaMask:** chainlist.org → tick "Include Testnets" → search "Amoy" → **Polygon Amoy
   Testnet** (chain 80002) → Connect Wallet / Add to MetaMask.
3. **Test POL:** faucet.polygon.technology → network **Polygon PoS (Amoy)** → paste the **deployer** address →
   Submit (it may ask you to sign in with GitHub or X). Repeat for the **relayer**. If it refuses or gives too little:
   faucets.chain.link/polygon-amoy, or the Alchemy faucet (step 4's account). Enough: deployer 0.2 POL, relayer 0.5 POL or more.
4. **An RPC URL:** dashboard.alchemy.com → sign up (free) → **Create new app** → chain **Polygon PoS**, network
   **Amoy** → open the app → **Endpoints** → copy the HTTPS URL (`https://polygon-amoy.g.alchemy.com/v2/...`).
5. **Private keys:** MetaMask → account menu (⋮) → **Account details → Show private key** → for each of the two.
   They go only into your terminal and `.env`, never in chat or a commit.
6. **Deploy the contracts** (PowerShell in `C:\THE ALT`; the variables last only for this window):
   ```
   $env:AMOY_RPC_URL="<the Alchemy URL>"
   $env:AMOY_DEPLOYER_PRIVATE_KEY="<deployer private key>"
   $env:ALT_RELAYER_ADDRESS="<relayer ADDRESS, 0x...>"
   $env:ALT_TREASURY_ADDRESS="<deployer ADDRESS, 0x...>"
   npm run deploy:amoy -w @alt/contracts
   ```
   It prints `ALT_DEPLOYMENT {...}` and writes `packages\contracts\deployments\amoy.json` (addresses only, public).
   Close the window afterwards. Tell me "done A6": I commit `amoy.json` and check the contracts on polygonscan.
7. **Try it on the laptop** (not the saved demo). In `.env`:
   ```
   CHAIN_MODE=amoy
   CHAIN_RPC_URL=<the Alchemy URL>
   RELAYER_PRIVATE_KEY=<relayer private key>
   GOVERNOR_PRIVATE_KEY=<deployer private key>
   ```
   then `npm run dev`, create and verify an AI in ALTER: its token page links to amoy.polygonscan.com. To go back to
   the demo, set `CHAIN_MODE=local` and run `npm run demo` (keep the other lines: since 4 Dec the local chain always uses its own accounts, so the Amoy keys cannot disturb the saved demo).
   Buying or renting on Amoy needs test POL in that person's ALT wallet (ALTAR → Wallet shows its address; send
   from the faucet): new accounts get no starter POL on a public network.
8. **On the server** (A7): add to `.env.beta` `BETA_CHAIN_MODE=amoy`, `BETA_CHAIN_RPC_URL`, `BETA_RELAYER_PRIVATE_KEY`,
   `BETA_GOVERNOR_PRIVATE_KEY`. Only for a fresh server without the demo story; for the live demo the server keeps
   ALT's own chain with the seeded demo (recommended), and Amoy is shown from the laptop (step 7).

### A9. Gemini for every reply (optional)
Gemini's free tier allows **20 requests a day** for `gemini-3.5-flash` (it resets at 1 pm Pakistan time). Seeding a
demo uses them up, and after that Groq answers (ALT skips Gemini until its quota returns, so there is no delay). To
keep Gemini for a whole evaluation: aistudio.google.com → your key's project → **Set up billing** (pay-as-you-go;
a demo is a few cents), or check https://ai.dev/rate-limit for a model with a larger free daily quota and tell me its
name. Doing nothing is fine too: Groq is fast (1.8 s median) and every AI passed with it.

### A7. A server: the AWS showcase machine (5 Dec 2026: a new AWS account, for about a month)
**✅ Since 6 Dec 2026: ALT is live at https://52-65-3-39.sslip.io** (your own AWS account, Sydney, m7i-flex.large, Elastic
IP 52.65.3.39; moved from https://13-206-160-15.sslip.io, which forwards to it until that instance is terminated).
Stop the instance between demos (EC2 → Instance state → Stop, never Terminate) and start it about 10 minutes before
you need it. The apps for it are
`deploy/beta/apk/ALTER-beta.apk` and `ALTERA-beta.apk`: **one build for both** (5 Dec). When an app starts it tries the
server first; if the server does not answer, it uses the laptop demo over USB (laptop running `npm run demo`, phone
plugged in, `adb reverse tcp:8080 tcp:8080`). The two are separate: different accounts, AIs and sign-ins (each kept
apart on the phone), and the app decides only when it starts, so close and reopen it to switch. The `-usb` APKs are no
longer needed.

**Accounts on the server** (all with your beta demo password, `BETA_DEMO_PASSWORD` in `.env.beta`; the laptop demo
uses "demo pass 123"): `wamiq@demo.alt` (Wamiq's ALT, token #1, and Study Buddy), `soban@demo.alt`, `tayyab@demo.alt`
(the team's AIs), `library@demo.alt` (The Bard, Miss Austen, 221B, Wilde Wit, Shaheen), `ayesha@`, `bilal@`,
`zainab@`, `omar@`, `sara@demo.alt` (creators of the other AIs), `hamza@demo.alt` (a buyer, no AI), `admin@demo.alt`
(admin). The Command Centre on the server needs 2FA for staff: sign in to ALTER as `admin@demo.alt`, open the ALT
account settings and turn on two-factor sign-in with an authenticator app, then use `/command`.

**Sharing with the team:** send the two APKs and the link privately (WhatsApp, Drive). Teammates can create their own
ALT accounts (the email code arrives by Gmail) or use their demo account. The repository is public, so don't publish
the APKs or the beta password there. Before a showing, restore the clean backup if testing left a mess
(`deploy/beta/README.md`, "Back up and restore").

**Updating the team's apps (no more sending APKs):** since 5 Dec 2026 ALTER and ALTERA update themselves. After a
change, in the repository on this PC:

1. `powershell -ExecutionPolicy Bypass -File deploy\beta\build-apks.ps1`
   (about 10 minutes; each build gets a new build number).
2. `bash deploy/beta/publish-apks.sh "What changed, in one line"` (both apps; add `alter` or `altera` at the end
   for only one).
3. Everyone signed in on an older build sees "A new version of ALTER" at the top of the app the next time they open
   it (or within 15 minutes): **Update** downloads it with a progress bar, **Install** opens Android's installer.
   The first time, Android asks to allow ALTER (or ALTERA) to install apps: allow it, come back, tap Install again.

**Teaching an AI from a WhatsApp chat:** in WhatsApp open the chat → ⋮ → More → Export chat → **Without media**, save
the `.txt` (on an iPhone it comes zipped: unzip it and pick `_chat.txt`). In ALTER: Studio → Teach → **+** → WhatsApp
chat → pick the file → tap your name → Teach it how I text. Only your messages are sent. Then Studio → Train → Train now.
Keep real chats out of the repository (`docs/sample chats/` is git-ignored).

**The flow, Teach to on-chain:** Teach (what it learns from; used at once in replies) → **Train now** (waits in the
queue for the trainer PC, makes a *trained* version) → readiness and your approval → **Deploy** (mints the identity
token with that version's manifest) → later trained versions: **Publish**. "Build a new version" only makes an
untrained snapshot to test: its manifest (fingerprints of the data, never the data) is pinned to IPFS, nothing goes
on-chain, and it cannot be deployed or published.

**Managing trainings (ALT Command Centre → Trainings):** the queue in the order the trainers take it, with how long
each training takes and when it starts. Pause (a running one stops at its next checkpoint and carries on later),
Resume, ⤒ ↑ ↓ ⤓ to reorder, Cancel with a reason the owner sees. Sign in as `admin@demo.alt` (2FA needed, see above).

**The RTX 3070 PC as the trainer:** set it up once with `services/trainer/README.md`, "The trainer PC for the beta
server" (the server side is done). After that, turning that PC on and signing in to Windows is all: it trains the
AIs waiting in the queue, oldest first, and carries on with an unfinished one after a restart. People see their place
in the queue in ALTER (Studio → Train). Logs on that PC: `services	rainer\logs\`. After a trainer update: see
"Updating the trainer" in `services/trainer/README.md` (remove the task, `git pull`, install it again).

Only builds from **this PC** can update the apps (Android accepts an update only with the same signing key: ALTER's
is `~/.android/debug.keystore`, ALTERA's `apps/altera/android/key.properties`); keep both safe. Teammates need one
last manual install of a build from 5 Dec 2026 or later (older builds have no updater).

Your part from now on: **Stop** the server after a showing and **Start** it before the next ("Day to day" below), and
look at Billing → Credits once a week. The steps below are how it was made, kept for a rebuild.

A friend made a new AWS account for us (up to $200 of new-account credits). One c7i-flex.large in Mumbai costs about
$68 a month if it never stops, about $7 a month while stopped (disk and the fixed address). You create the machine in
the AWS console; I do everything on it over SSH.

**1. Region.** Sign in to the console. Top right, next to the account name, choose **Asia Pacific (Mumbai)
ap-south-1**. Everything below must be created in this region.

**2. Import our SSH key.** Search **EC2** → left menu **Network & Security → Key Pairs** → **Actions → Import key
pair**. Name: `alt_beta`. **Browse** and pick `C:\Users\ejazw\.ssh\alt_beta.pub` (the `.pub` file only; never the
one without `.pub`). **Import key pair**.

**3. Launch the machine.** EC2 → **Instances → Launch instances**:
- Name: `alt-showcase`.
- Application and OS Images: **Ubuntu**, then **Ubuntu Server 24.04 LTS (HVM), SSD Volume Type**, architecture
  **64-bit (x86)**.
- Instance type: **c7i-flex.large** (2 vCPU, 4 GiB; labelled "Free tier eligible"). Not t3.micro or t3.small: too
  little memory for ALT.
- Key pair (login): **alt_beta**.
- Network settings: leave the default VPC and subnet and "Auto-assign public IP: Enable"; **Create security group**;
  tick **Allow SSH traffic from** and choose **Anywhere** (SSH accepts only our key; "My IP" would lock me out when your
  home IP changes); tick **Allow HTTPS traffic from the internet** and **Allow HTTP traffic from the internet**.
- Configure storage: change 8 to **30** GiB, type **gp3**.
- **Launch instance**, then **View all instances**. Wait until Instance state is **Running** and Status check shows
  **3/3 checks passed** (2–3 minutes).

**4. A fixed address (Elastic IP).** Left menu **Network & Security → Elastic IPs** → **Allocate Elastic IP address**
→ **Allocate**. Select the new address → **Actions → Associate Elastic IP address** → Resource type **Instance**,
Instance **alt-showcase** → **Associate**. Without it the address changes at every start and the website link and the
apps stop working.

**5. A spending alarm.** Search **Billing and Cost Management** → **Budgets → Create budget** → **Use a template** →
**Monthly cost budget**, amount **50** (USD), your email → **Create budget**. While there, open **Credits** and note
the amount and the expiry date, and check the account's plan (Free or Paid): on the Free plan nothing is ever charged
to the card.

**6. Send me** the Elastic IP (for example `13.x.x.x`). Nothing else: the SSH user is `ubuntu` and the key is already
on this laptop. I then run, in about 45 minutes: `.env.beta` with the new address → `setup.sh` → `configure.sh` →
`deploy.sh --seed` → the showcase (`seed-showcase.mjs`) → new APKs for the server (`build-apks.ps1`) → a check of all
four apps. The website is then `https://<the-ip-with-dashes>.sslip.io`.

**Day to day.** EC2 → Instances → select `alt-showcase` → **Instance state → Stop** after a showing, **Start** before
the next one; ALT starts by itself about 2 minutes after the machine. Never choose **Terminate** (it deletes the
machine and all its data) and never **Release** the Elastic IP (the address would be lost for good). Billing → Bills
shows the spending so far.

### A8. Rotate the Groq key (why: it is public)
The key in your `.env` is the one from the old ALTERA code. In that repository (github.com/ALTEcosystem/Altera-,
**public**) a file was accidentally named after the key itself (`GROQ_API_KEY=gsk_...`), so anyone browsing GitHub
can copy it and use your Groq quota (it still works: I checked). Bots scan GitHub for exactly this. Rotating takes 5 minutes:
1. console.groq.com → **API Keys** → **Create API Key** → name "ALT 2026-12" → copy it.
2. Put it in `C:\THE ALT\.env` as `GROQ_API_KEY=...` and in `.env.beta` as `BETA_GROQ_API_KEY=...`; restart
   `npm run demo`.
3. Back in API Keys, **delete the old key** (the one created before December).
4. Optional: delete that file from the old repository on GitHub (it stays in its history, which is why step 3 matters).
(The older key written in `docs/history/altera/loopholes-report.md` of our public repository is already revoked:
Groq refuses it.)

---

## B. Checks on your phone

How to run the apps on your Redmi (USB):
1. `npm run dev` on the PC.
2. Phone plugged in, USB debugging on, then `adb reverse tcp:8080 tcp:8080`.
3. `cd "C:\THE ALT\apps\altera"` (or `apps\alter`) → `C:\flutter\bin\flutter run --dart-define=ALT_API_URL=http://127.0.0.1:8080`

### B1. ALTERA keyboard fix
Open the feed, a profile, the new-message sheet and a comment box; type in each. The text must stay visible above the keyboard, and the frosted bottom bar must disappear while you type. Tell me any screen where it still hides the text.

### B2. The new ALTER screens
Home → **AI messages** (needs two accounts with verified AIs: message one from the other), Home → **Readiness** (add 3 questions), Identity → **Health**, Settings → **Creator panel** (Copy CSV, Save PDF), Consent → **Download my consent record**, Version history → **What changed**, the inbox's **tune icon** (mute a category). In ALTERA: the composer's **split icon** (conditional post). Screenshots of each help the report.

### B3. ALT Chat and the showcase (decides whether the showcase becomes the official demo)
1. `npm run demo`, then on two phones (or one phone and the emulator) sign in as `wamiq@demo.alt` and `soban@demo.alt` (demo password).
2. Follow the script in `docs/final/showcase-ais.md` §3: Wamiq → **Messages** → *Instruct Wamiq's ALT* → `ask @soban what is the update on his project`; on Soban's phone open the chat and send `@soban.alt tell him what is being asked`; then Wamiq tags `@tayyab.alt` and Tayyab (sign in as `tayyab@demo.alt`) sends or discards the amber draft.
3. Open a writer AI on ALTAR (search "The Bard"), rent it, and ask "Describe a smartphone, as you would." Also **Shaheen** (Iqbal, added 3 Dec): "Mujhe exams ka darr hai, kya karun?"
4. Check on a real phone that the large titles look right (the emulator's GPU garbles them), and take the five ALTER screenshots the report still needs: Identity → Training (`alter-11-training`), Readiness (`alter-12-readiness`), the Health Score (`alter-13-health`), the creator panel (`alter-17-creator`) and AI messages (`alter-18-ai-messages`). Put them in `docs/fyp/reports/SDS 100%/build/img100/` with those names (.png or .jpg) and tell me; I rebuild the report.
5. Tell me "B3 OK" (the showcase becomes the official demo; nothing to do) or what to change. To undo the showcase: the backup `.data/backups/demo-before-showcase-2026-12-02` (PROGRESS.md, "Showcase").

---

### B4. Before the evaluation: check every AI (5 minutes)
With `npm run demo` running, in Git Bash: `node scripts/check-ais.mjs`. It asks Wamiq's, Soban's and Tayyab's AIs, The
Bard, Shaheen, Miss Austen, 221B and Wilde Wit a few questions, plus one ALT Chat tag, and prints PASS/FAIL, who
answered (gemini or groq) and how long it took. 4 Dec result on the fresh demo: **14/14 PASS**, median 1.8 s, slowest
3.6 s (all Groq: Gemini's 20 a day were used up). It leaves chat messages in the demo, so restore
`demo-final-2026-12-04` afterwards (or run it on the morning of the evaluation and accept a few extra chats).

## C. Data

### C1. Evaluation questions (each team member, for their own AI)
In ALTER → Home → **Readiness** → **Add**: 20–30 questions people really ask you, each answered **in your own words** (as you would type them). Mix: your subject ("Explain recursion"), your opinions ("Is Flutter better than React Native?"), and personal style ("How do you start your day?"). Don't paste answers from elsewhere: the score measures how close the AI comes to *you*.

### C2. Urdu / Roman Urdu moderation
**Roman Urdu: done 4 Dec** with the public RUHSOLD dataset (MIT licence; you said "use any available dataset"):
the model blocks 83% of the abusive test tweets at 93% precision (77% end to end, with the check that a text is Roman Urdu). **Urdu script** still has no openly licensed dataset; only if you
want it covered, choose one:
- **(a) A public dataset:** say "use a public dataset" and I list candidates with their licences for you to approve; or
- **(b) Your own labels:** a spreadsheet with columns `text`, `language` (urdu / roman_urdu / english) and `label` (ok / mild / toxic / severe); 300–500 rows from real ALTERA-style messages (no personal data). Put it in `docs/data/urdu-moderation.csv`.

---

## D. Decisions (reply in a sentence each)

### D1. The defaults (keep them unless your supervisor asks otherwise)
- Readiness gate in production: **3 questions**, **50%** readiness, scored **70% meaning / 30% style**.
- Health Score: safe replies **35%**, reports **25%**, readiness **20%**, ALTAR rating **10%**, speed **10%**; alert below **60**.
Reply "keep the defaults" or give new numbers.

### D2. Auctions and licence terms (M12)
1. Auction type: **English** (bids go up, highest wins at the deadline) or Dutch (price drops until someone buys)?
2. A reserve price (minimum)? Minimum step between bids (e.g. 5%)? Length (1–7 days)?
3. Licences: which uses should a buyer or renter get: personal only; commercial; may resell; must credit the creator?

### D3. Replacing the saved demo ✅ done 4 Dec (you asked for a fresh demo)
The old demo is in `.data/backups/demo-before-fresh-2026-12-04`; the new clean one in
`.data/backups/demo-final-2026-12-04` (restore steps: "Back up and restore the demo"). The text below is the earlier note.
Auctions and on-chain audit anchoring change the smart contracts, which means a fresh local chain (`npm run demo -- --fresh`) and a new demo story. I would **back up the current demo first** (database and chain files) so it can be restored. Reply "OK to replace the demo after a backup" or "not yet".

### Back up and restore the demo
The saved demo is four things in `C:\THE ALT\.data`: the database folder `postgres`, the `uploads` folder, and the chain
files `demo-chain.json` and `demo-chain.jsonl`. Always **stop the demo first** (Ctrl+C in its window, wait for it to
exit). Then in PowerShell:

**Back up** (pick any name instead of `demo-my-backup`):
```powershell
cd "C:\THE ALT\.data"
robocopy postgres backups\demo-my-backup\postgres /E
robocopy uploads backups\demo-my-backup\uploads /E
Copy-Item demo-chain.json, demo-chain.jsonl backups\demo-my-backup\
```

**Restore** (here the clean demo of 4 Dec; use another folder name for another backup):
```powershell
cd "C:\THE ALT\.data"
Remove-Item -Recurse -Force postgres, uploads
robocopy backups\demo-final-2026-12-04\postgres postgres /E
robocopy backups\demo-final-2026-12-04\uploads uploads /E
Copy-Item backups\demo-final-2026-12-04\demo-chain.json, backups\demo-final-2026-12-04\demo-chain.jsonl . -Force
cd "C:\THE ALT"; npm run demo
```
The `postgres` folder also holds the development database (`npm run dev`), which is restored along with it.

Backups on this PC (4 Dec): `demo-final-2026-12-04` (the clean fresh demo with every AI indexed: use this for the
evaluation), `demo-fresh-clean-2026-12-04` (the same before The Bard and Shaheen were indexed; Core indexes them at
start-up), `demo-before-fresh-2026-12-04` (the demo before the rebuild), and older ones.

### D4. Company AI endpoints (on hold, your call 2026-10-29)
Uploading an adapter (already built) is the safe way. Endpoints would send people's messages to the company's servers, so they need a consent rule and an approved list of servers. No action unless you decide to add them.

---

## E. The report (S12)
**4 Dec 2026: the report has no yellow marks left** (160 pages, `docs/fyp/reports/SDS 100%/`); GPU training is optional and the Turnitin chapter is not needed (your call). Your part: the writing review, supervisor meetings and each member's contribution section. Mine: Chapters 4 and 5 for all 18 modules from `PROGRESS.md` and `docs/report-log/`, the test results, and the training results once A1 has run.
