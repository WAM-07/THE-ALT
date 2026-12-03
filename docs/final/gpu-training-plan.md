# Using the home PC (RTX 3070) for training while presenting from the laptop

**Short answer:** the PC does not need the ALT system at all. It runs only two small Python programs from
`services/trainer`: the **trainer** (takes training jobs from ALT Core, trains, sends the adapter back) and the
**inference server** (lets trained AIs answer through their adapter). Everything else (Core, the apps, the
database, the blockchain) stays on the laptop, or later on a server. The two machines are joined by
**Tailscale** (a free private network) and **one SSH command** that forwards two ports. No pod, no Docker, no
router settings, and no change to ALT's code.

## Why this design

| Option | Verdict |
|---|---|
| Run the whole ALT system on the PC | Not needed. You present from the laptop; the PC only adds GPU power. |
| A "pod" / Docker container with CUDA | Works (Docker Desktop + WSL2 GPU), but adds a 10 GB image and a second layer to debug, for no gain on one machine. Worth it only on a cloud GPU later. |
| Open ports on the home router | No: exposes the PC to the internet and breaks on another network (university Wi-Fi). |
| **Tailscale + SSH port forwarding (chosen)** | Free, encrypted, works from any network, nothing exposed publicly. ALT Core stays bound to `127.0.0.1` on the laptop; the PC sees it as its own `127.0.0.1:4000`. |
| Train offline and carry the adapter on a USB stick | Also supported (ALTER → Identity → "Upload a trained adapter", Module 9 FE-7). Good fallback, but trained replies then still need a GPU for inference. |

ALT was built for exactly this: the trainer **polls** Core (`/internal/trainer/claim`, with the service key and a
lease), so it can live on any machine that can reach Core; and Core **falls back** to the base engine if the
inference server is unreachable, so the demo never breaks if the PC is off.

```
  LAPTOP (presenting)                                     HOME PC (RTX 3070)
  ┌──────────────────────────────┐   Tailscale (encrypted)   ┌─────────────────────────────┐
  │ npm run demo                 │ ◄──────────────────────── │ trainer.py                  │
  │  ALT Core  127.0.0.1:4000 ───┼─── SSH -R 4000 ──────────► │  CORE_URL=127.0.0.1:4000    │
  │  (TRAINING_MODE=trainer)     │                           │                             │
  │  ADAPTER_INFERENCE_URL=      │ ◄── SSH -L 4600 ───────── │ uvicorn inference:app       │
  │   http://127.0.0.1:4600      │                           │  127.0.0.1:4600 (GPU)       │
  └──────────────────────────────┘                           └─────────────────────────────┘
```

## One-time setup (about 1.5 hours, mostly downloads)

### On the PC
1. **NVIDIA driver**: nvidia.com/drivers → RTX 3070 → Windows 11 → install. Check: `nvidia-smi` shows the card.
2. **Python 3.11 or 3.12** (python.org; tick "Add to PATH").
3. **Get the trainer only** (no need for the whole repository's Node parts):
   `git clone https://github.com/<your repo>.git "C:\ALT"` (or copy the `services/trainer` folder on a USB stick).
4. In `C:\ALT\services\trainer`:
   ```
   python -m venv .venv
   .venv\Scripts\activate
   pip install torch --index-url https://download.pytorch.org/whl/cu124
   pip install -r requirements.txt
   python trainer.py --check
   ```
   It must end with **"Ready to train."** (It downloads nothing yet.)
5. **OpenSSH Server**: Settings → System → Optional features → Add → "OpenSSH Server" → install; then in an
   administrator PowerShell: `Start-Service sshd; Set-Service sshd -StartupType Automatic`.
6. **Tailscale**: tailscale.com → download for Windows → sign in (Google account is fine). Note the PC's name,
   e.g. `home-pc`.
7. **Power**: Settings → Power → Screen and sleep → "Never" when plugged in (a sleeping PC trains nothing).

### On the laptop
1. Install **Tailscale** and sign in with the **same account**. `tailscale ping home-pc` must answer.
2. In `C:\THE ALT\.env` add:
   ```
   TRAINING_MODE=trainer
   ADAPTER_INFERENCE_URL=http://127.0.0.1:4600
   ```
   and make sure `INTERNAL_SERVICE_KEY` is set (it already is in development). Copy the same key to the PC (step
   below): it is what lets the trainer in, so treat it like a password.

### On the PC, the trainer's settings
Create `C:\ALT\services\trainer\.env` (never committed):
```
CORE_URL=http://127.0.0.1:4000
INTERNAL_SERVICE_KEY=<the same key as the laptop>
TRAINER_NAME=home-rtx3070
TRAINER_BASE_MODEL=Qwen/Qwen2.5-3B-Instruct
```

## Every session (5 minutes)

1. **Laptop:** `npm run demo` (or `npm run dev`).
2. **Laptop**, second terminal: open the tunnel (keep it open):
   ```
   ssh -N -R 4000:127.0.0.1:4000 -L 4600:127.0.0.1:4600 <your-windows-user>@home-pc
   ```
   `-R 4000` lets the PC reach the laptop's Core; `-L 4600` lets the laptop's Core reach the PC's inference
   server. Both stay on `127.0.0.1` on each side.
3. **PC**, two terminals in `services\trainer` with the venv active:
   ```
   uvicorn inference:app --host 127.0.0.1 --port 4600
   python trainer.py
   ```
4. **Phone / ALTER:** chat with your AI a little, then Identity → **Train**. The PC prints the job, the steps and
   the loss; the first run downloads the base model (about 6 GB).
5. After training: ALTER → Readiness → **Evaluate** → approve → Deploy. From then on its replies come from
   the adapter: the Command Centre (07 AIs → the AI's timeline) shows provider `alt-adapter` for each one.

If the PC or the tunnel is off during the presentation, nothing breaks: Core answers with the base engine, and
the version still records that it was trained on the RTX 3070.

## What to train first, and how long it takes

*Measured on 3 Dec:* the same trainer on the laptop's processor (no GPU, plain LoRA, Qwen2.5-0.5B) needs about
30-40 s per step; The Bard was trained that way for 120 steps (74 min) to prove the pipeline (results and
the full timing table: `restrictions-and-training-times.md` §2). The RTX 3070 is still what makes the full 3B
training practical:

QLoRA settings (`services/trainer/qlora.py`): Qwen2.5-3B-Instruct in 4-bit NF4, LoRA rank 16 on attention and MLP
layers, 3 epochs, learning rate 2e-4, sequences up to 1,024 tokens. On an 8 GB RTX 3070 expect roughly
**4–8 seconds per training step** (one step = 8 examples: batch 1 × gradient accumulation 8); steps = examples ×
3 epochs ÷ 8, so 2,000 examples ≈ 750 steps ≈ 1–1.5 hours.

| Order | AI | Data | Examples (cap) | Expected time |
|---|---|---|---|---|
| 1 | Your own AI (smoke test) | your chats, notes, memories | ~100–300 | 5–15 min |
| 2 | **The Bard** (showcase) | 6 Shakespeare works → ~3,300 dialogue pairs (2,861 used) + passages | 2,000 (default) | ~1–1.5 h |
| 3 | Miss Austen, 221B, Wilde Wit | one book each | 2,000 each | ~1 h each |
| 4 | Soban's and Tayyab's AIs | their chats, notes, evaluation questions | ~100–500 | 10–30 min each |

To give a writer more examples: `set TRAINER_MAX_EXAMPLES=4000` before `python trainer.py` (about twice as long).
Leave the PC training overnight: jobs queue up and the trainer takes them one at a time.

## Measuring it for the report (Chapter 4.2)

The trainer reports to Core: training loss per step (checkpoints), final loss, base model, adapter SHA-256 and
size; Core adds the readiness score (meaning and style) and the "sounds like you" score. After each run tell me
"done A1" and I fill the report's training-results table from `GET /ais/:id/trainings` and the evaluation: loss
curve, time, GPU memory, readiness before vs after training (base engine vs adapter, same questions).

## Teammates training on their own devices

Teammates do **not** need a GPU: they tap **Train** in ALTER on their own phone, and the job is picked up by the
trainer on the RTX 3070 (it trains everyone's AIs, one at a time). Their data goes to the PC only for the
training and is deleted afterwards (the trainer says so to Core, which records it). If a teammate has their own
NVIDIA GPU (8 GB+), they can run the same two programs with their own tunnel, or train offline and upload the
adapter (ALTER → Identity → Upload a trained adapter). See `deployment-plan.md` for how they reach the system.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `--check` says CUDA not available | Reinstall torch with the `cu124` index URL; update the driver |
| `CUDA out of memory` | Close games/browsers on the PC; set `TRAINER_MAX_LENGTH=512` (halves memory) |
| Trainer prints `401` | The service keys differ between the laptop `.env` and the PC `.env` |
| Trainer prints `connection refused` | The SSH tunnel is not open, or `npm run demo` is not running |
| `ssh: connect … timed out` | Tailscale is signed out on one side; `tailscale status` on both |
| Replies still say base engine | The inference server isn't running, or `ADAPTER_INFERENCE_URL` is missing on the laptop |
