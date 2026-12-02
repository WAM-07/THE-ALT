# Deploying ALT for testing, and letting the team train their AIs

Goal: a copy of The ALT Ecosystem that the team (and later testers or evaluators) can use from their own phones
and browsers, on any network, while each member trains their own personal AI. Three options, from the one that
needs nothing new to the full public test deployment. **Recommended: B now, C before the final evaluation.**

| | A. Laptop + tunnel | **B. Laptop + Tailscale (recommended now)** | **C. Cloud server (recommended for the evaluation)** |
|---|---|---|---|
| Who can use it | anyone with the link | the team (invited to the tailnet) | anyone with the link |
| Cost | free | free | free (Oracle Always Free) or a few dollars a month |
| Laptop must stay on | yes | yes | no |
| Setup time | 15 min | 20 min | 1–2 h (scripts already written: `deploy/beta`) |
| Phone apps | rebuilt for the tunnel's address | rebuilt for the laptop's Tailscale name | rebuilt for the server's address |
| Risk | the public internet reaches your laptop | none outside the team | a server to keep updated |

## A. Laptop + a quick public tunnel (for a one-off test)

`cloudflared tunnel --url http://localhost:8080` (free, no account) prints an `https://….trycloudflare.com`
address that forwards to the gateway. Build the apps with that address
(`--dart-define=ALT_API_URL=https://….trycloudflare.com`). The address changes every time, so the apps must be
rebuilt each session: fine for one afternoon of testing, not for a week.

## B. Laptop + Tailscale (team testing now)

Tailscale puts the team's laptops and phones on one private, encrypted network that works across home, mobile
data and university Wi-Fi.

1. **Wamiq's laptop:** install Tailscale, sign in. Admin console → **DNS → MagicDNS on**; note the laptop's name,
   e.g. `wamiq-laptop`, and **HTTPS certificates on**.
2. Expose the gateway to the tailnet only: `tailscale serve --bg 8080` → it prints
   `https://wamiq-laptop.<tailnet>.ts.net` (HTTPS, valid certificate, reachable only by the team).
3. **Invite Soban and Tayyab:** admin console → Users → Invite (their Gmail). They install Tailscale on their
   **phones** (Play Store) and laptops and sign in.
4. **Build the apps once** for that address (I do this; it is one command per app):
   `flutter build apk --release --dart-define=ALT_API_URL=https://wamiq-laptop.<tailnet>.ts.net`, then share the
   two APKs (Google Drive or WhatsApp). The address never changes, so this is done once.
5. ALTAR and the Command Centre open in any browser on the tailnet at the same address (`/` and `/command`).
6. During testing the laptop runs `npm run demo` (or `npm run dev` for a clean copy), plugged in, sleep off.

What each member does: install Tailscale + the two APKs → sign up in ALTER (their own e-mail; codes are read at
`/core/dev/mail` in development, or real e-mail once SMTP is set) → create their AI → consent → Studio (their own
notes, writing samples) → chat with it → **Readiness**: 20–30 questions answered in their own words (owner guide
§C1) → **Train**.

## C. A cloud server (public test deployment for the evaluation)

The kit from the October beta is ready and was used once (`deploy/beta/README.md`): Ubuntu 24.04, Caddy for HTTPS
(free certificate via `sslip.io`), systemd, PostgreSQL, the ML service, nightly-safe restarts.

1. **Server** (owner guide §A7): Oracle Cloud **Always Free** (Ampere A1, 4 OCPU / 24 GB, free forever) is the best
   fit; or AWS/any VPS with 2 vCPU, 4 GB, 30 GB. Open ports 22, 80, 443.
2. `bash setup.sh <ip-with-dashes>.sslip.io` on the server, then from the laptop `configure.sh` and
   `deploy.sh --seed`; I run these with the SSH key.
3. `build-apks.ps1` builds ALTER-beta.apk and ALTERA-beta.apk for the server's address.
4. **Blockchain**: the server runs its own private test chain (as the beta did). With the Amoy wallets (§A6) it can
   use the public **Polygon Amoy** test network instead, so every token is visible on amoy.polygonscan.com: the
   strongest proof of Module 17 for evaluators.
5. **IPFS**: with the Pinata JWT (§A5) manifests are pinned for real.

## How the team trains their AIs (any option)

Training needs an NVIDIA GPU; phones and the team's laptops do not need one. **One trainer serves everyone:** the
RTX 3070 at Wamiq's home runs `trainer.py`, which takes queued trainings from ALT Core one at a time (with a
lease, so a crash never loses a job). A member just taps **Train** in ALTER; the job waits in the queue, the PC
trains it, Core receives the adapter and records that the data was deleted, and the member gets a notification.

- With **B (laptop)**: the PC reaches the laptop's Core through the SSH tunnel described in
  `gpu-training-plan.md` (Tailscale + one `ssh -R/-L` command).
- With **C (server)**: the same tunnel, to the server instead of the laptop:
  `ssh -N -R 4600:127.0.0.1:4600 -L 4000:127.0.0.1:4000 ubuntu@<server>` run **on the PC** (outbound only, so the
  home router needs no change). The server's `.env` gets `TRAINING_MODE=trainer` and
  `ADAPTER_INFERENCE_URL=http://127.0.0.1:4600`.
- A member **with their own NVIDIA GPU** may run their own trainer the same way, or train offline and upload the
  adapter in ALTER (Identity → Upload a trained adapter; ALT checks the file, hashes it and labels the version
  "trained locally").
- **No GPU anywhere** (e.g. the PC is off): Google Colab's free T4 GPU can run the same `trainer.py` with the same
  tunnel through `cloudflared access`; slower to set up, so keep it as a backup.

Privacy rule for the team's own AIs: the trainer keeps the data only in memory and a temporary folder during one
training and deletes it before reporting back. For the showcase, the writer AIs use only public-domain books.

## Checklist before the evaluation (C)

- [ ] Server up, `https://<ip>.sslip.io` opens ALTAR; `/command` opens the Command Centre
- [ ] APKs installed on the three phones; sign-in works with real e-mail codes (Gmail SMTP)
- [ ] Each member's AI trained on the RTX 3070, readiness ≥ 50%, verified
- [ ] Writer AIs (The Bard first) trained for real; one evaluation run saved for the report
- [ ] Amoy contracts deployed; one token opened on polygonscan
- [ ] A backup of the database and `/var/lib/alt` taken after the dress rehearsal
