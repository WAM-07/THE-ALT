# ALT's trainer (Module 9: the engine)

Fine-tunes a personal AI on its owner's data with **QLoRA** and hands the result (a LoRA adapter) to
ALT Core. Then `inference.py` lets trained versions answer with their adapter.

```
ALT Core ──(trainer socket, service key)──► trainer.py ──► qlora.py (GPU) ──► adapter ──► ALT Core
ALT Core ──(POST /v1/adapter-chat)────────► inference.py (GPU) ── base model + the AI's adapter
```

| File | What it does |
|---|---|
| `trainer.py` | Takes a waiting training from Core, builds the examples, trains, packs and uploads the adapter, tells Core it is done (and that the data was deleted). `--check` tests the machine. |
| `qlora.py` | The training: base model in 4-bit (NF4), LoRA rank 16 on all attention and MLP layers, 3 epochs, learning rate 2e-4, only the assistant turns learned. |
| `dataset.py` | Turns the owner's writing samples, documents and memories into chat examples. |
| `adapter_file.py` | One file per adapter: the weights with the PEFT config inside the safetensors header. |
| `alt_client.py` | The trainer socket (`/internal/trainer/*`), standard library only. |
| `inference.py` | Serves trained versions: fetches each adapter once from Core (checks its SHA-256), switches adapters per request. |
| `tests/` | Everything that needs no GPU: `python -m unittest discover -s tests` |

The default base model is **Qwen/Qwen2.5-3B-Instruct** (Apache-2.0, no sign-up needed, fits an 8 GB
card in 4-bit). Change it with `TRAINER_BASE_MODEL`.

## Setting it up on the RTX 3070 PC (Windows)

1. **NVIDIA driver.** Install the latest Game Ready or Studio driver from nvidia.com/drivers. Check in
   a terminal: `nvidia-smi` shows the RTX 3070 and a "CUDA Version" of 12.4 or higher.
2. **Python 3.12** (already on this PC). In `C:\THE ALT\services\trainer`:
   ```
   python -m venv .venv
   .venv\Scripts\activate
   ```
3. **PyTorch with CUDA** (from PyTorch's own index, not plain pip):
   ```
   pip install torch --index-url https://download.pytorch.org/whl/cu124
   ```
4. **The rest:** `pip install -r requirements.txt`
5. **Check:** `python trainer.py --check` should end with "Ready to train." It reads
   `INTERNAL_SERVICE_KEY` from the repository's `.env` (the same key ALT Core uses).
6. **Tell ALT Core to wait for a real trainer** in the repository's `.env`:
   ```
   TRAINING_MODE=trainer
   ADAPTER_INFERENCE_URL=http://127.0.0.1:4600
   ```
   and restart `npm run dev`. (Without this, Core keeps simulating trainings.)
7. **Run the inference server** (second terminal, venv active): `uvicorn inference:app --host 127.0.0.1 --port 4600`
8. **Run the trainer** (third terminal, venv active): `python trainer.py`
9. In ALTER: Studio → Train → the "trained" check → **Train**. The trainer picks it up within 15 s; the
   checkpoints appear in ALTER. The first run downloads the base model (about 6 GB) from Hugging Face.

Times on an RTX 3070 (estimates): a few hundred examples take 5–20 minutes.

What a training learns from (`dataset.py`): the owner's writing samples, their documents (passages, and dialogue
found in plays or prose), approved memories, and **exported chats** (`chats`: only the owner's own WhatsApp messages,
read on the phone; each becomes a reply in their voice, emojis kept; up to `TRAINER_MAX_CHAT_MESSAGES`, 1,200, per chat).

## The trainer PC for the beta server (owner, 5 Dec 2026)

The RTX 3070 PC trains everyone's AIs on the beta server whenever it is on. People who press **Train** in ALTER
wait in a queue, first come first served, and see their place ("You are number 3 in the training queue") and
whether a trainer is online; ALTER tells them when their training starts and when it is done.

How it connects: the beta server's trainer socket is never open to the internet (the gateway refuses
`/internal/*`). The PC opens an **SSH tunnel** with a key that can only reach ALT Core on the server (user
`alt-tunnel`: no shell, no other port), and uses a **trainer key** (`TRAINER_KEY`) that opens only the trainer
socket, not the rest of Core.

**Once, on the main PC** (the one with `.env.beta`): `bash deploy/beta/add-trainer.sh` (done on 5 Dec 2026). It
writes `.data\trainer\.env` and `.data\trainer\tunnel_key`.

**Once, on the RTX 3070 PC:**

1. Steps 1-4 above (NVIDIA driver, Python 3.12, the venv in `services\trainer`, PyTorch with CUDA, the
   requirements). Get the code with `git clone https://github.com/WAM-07/THE-ALT.git` (or copy the folder).
2. Copy `.env` and `tunnel_key` from the main PC's `.data\trainer\` into `services\trainer\` (USB or a private
   share, never the repository: both are git-ignored).
3. `python trainer.py --check` ends with "Ready to train." (it shows the trainer key as set and the name `rtx3070-pc`).
4. `powershell -ExecutionPolicy Bypass -File windows\install-autostart.ps1`. From now on the trainer starts when
   you sign in to Windows (Task Scheduler, "ALT trainer", hidden): the tunnel, then `trainer.py`; either is started
   again within 20 s if it stops. Logs: `services\trainer\logs\`.
5. Windows Settings → System → Power: **Sleep: Never** when plugged in, so a training is not paused by sleep.

**Safeguards (6 Dec 2026):** only one trainer runs per PC (a second one stops at once; `TRAINER_LOCK_PORT`, 47130); a
training waits until the GPU has `TRAINER_MIN_FREE_GB` (4.5 GB) free, so close games and other AI apps (it says
"waiting for the GPU" meanwhile), and the model is never split onto the processor; GPU memory is freed after each
training; a save cut short is deleted, never resumed from. ALT staff can pause or cancel a training in the ALT Command
Centre: the trainer stops at its next checkpoint (a paused one keeps its saved steps, for 3 days).

**Updating the trainer** (PowerShell, in the repository's `services\trainer` folder; best when no training is
running, see the ALT Command Centre's Trainings page): `powershell -ExecutionPolicy Bypass -File windows\install-autostart.ps1 -Remove`
(stops the trainer and its tunnel, including any left running in the background), `git pull`, then
`powershell -ExecutionPolicy Bypass -File windows\install-autostart.ps1` (starts it again). A training that was running
carries on from its last save.

**Turning the PC off mid-training:** the trainer saves the training every 20 steps (`TRAINER_SAVE_STEPS`). When the
PC is on again, the trainer takes **its own** unfinished training back first and carries on from the last save (ALT
shows "resuming"). The owner's data is fetched again from Core (it is never kept on the PC); only the adapter's
saved steps wait in `%USERPROFILE%\.alt-trainer\jobs\`, deleted when the training ends. If the PC stays off for more
than 30 minutes, another trainer (if there is one) may take the training over and start it again.

To stop being the trainer: `powershell -ExecutionPolicy Bypass -File windows\install-autostart.ps1 -Remove`.

**The PC also serves the trained AIs** (owner, 6 Dec 2026). Without this, a version trained on the PC answered
with the base engine on the beta (Gemini), because the server has no GPU. `run-trainer.ps1` now also runs
`inference.py` on `127.0.0.1:4600` and a second tunnel (`ssh -R`) that opens that port on the server's loopback only.
Core has `ADAPTER_INFERENCE_URL=http://127.0.0.1:4600` (written by `configure.sh` when there is a trainer key) and
calls it with the trainer key, so the PC never holds Core's service key. The tunnel key may open port 4600 and no
other (`permitlisten` in `add-trainer.sh`); the server drops a vanished PC's tunnel after about 90 s. The first
reply after a pause loads the model (about 30 s); after 15 minutes without a request (`INFERENCE_IDLE_MINUTES`) the
model leaves the GPU so a training gets its memory. When the PC is off, trained AIs answer with the base engine,
and every reply records which one answered (`chat_messages.model`: `adapter:<sha>`). `ALT_INFERENCE=0` in the
PC's `.env` turns serving off.

**A texting script** (owner, 6 Dec 2026), the clearest way to teach an AI how its owner replies: a text document
with `THEM.` and `ME.` on their own lines (capitals), each message someone sent and the owner's real reply under it.
`dataset.py` (`texting_script`) learns only the `ME.` replies, keeps short ones ("haan 😂") and line breaks, skips an
empty `ME.`, and makes no passages from it. Keep some messages back, never uploaded, as the AI's evaluation set in
ALTER (questions with the owner's own answers), so its readiness is measured on messages it never saw.

## Without a GPU: LoRA on the processor (slow; to prove the pipeline)

`TRAINER_DEVICE=cpu` makes `qlora.py` and `inference.py` load the base model in full precision on the processor
and train a plain LoRA adapter (no 4-bit, no bitsandbytes): same examples, masking, settings and adapter file.
It is about 50-100 times slower than the RTX 3070, so use a small base model and cap the steps:

```
python -m venv .venv && .venv\Scripts\activate
pip install torch --index-url https://download.pytorch.org/whl/cpu
pip install transformers==4.57.1 peft==0.17.1 accelerate==1.10.1 safetensors==0.6.2 fastapi==0.115.6 uvicorn==0.34.0
set TRAINER_DEVICE=cpu
set TRAINER_BASE_MODEL=Qwen/Qwen2.5-0.5B-Instruct
set TRAINER_MAX_STEPS=120
python trainer.py --check
```

Core records such a version with the score `cpu_lora = 1`, so it is never mistaken for a GPU (QLoRA) run.

**Showcase runs outside Core:** `python showcase/train_showcase.py shakespeare --steps 120` trains one writer's
adapter from `.data/showcase/<writer>/` with this same code, keeps 5% of the examples aside, and measures the
held-out loss and perplexity and three sample answers before and after training (`.data/showcase/runs/`).
Measured on a laptop (Ryzen 5 7430U, 12 threads, Qwen2.5-0.5B, 384 tokens): about 30-40 s per step.

## If something goes wrong

| Message | What to do |
|---|---|
| `No CUDA GPU visible` | Driver missing, or PyTorch without CUDA: repeat step 3 inside the venv. |
| `CUDA out of memory` | Close games or other GPU apps; or `TRAINER_BASE_MODEL=Qwen/Qwen2.5-1.5B-Instruct`. |
| `bitsandbytes … missing or broken` | `pip install -U bitsandbytes` (0.43+ supports Windows). |
| `SERVICE_UNAUTHORIZED` | `INTERNAL_SERVICE_KEY` differs from ALT Core's: use the one in `.env`. |
| `Nothing to learn from` | The AI has no writing, documents or memories: chat with it and add data in ALTER first. |
