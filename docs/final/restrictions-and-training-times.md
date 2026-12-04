# What I could not do in your absence, and how long fine-tuning takes (3 December 2026, updated 4 December)

This lists only what was **blocked by something missing** (hardware, an installation that needs you, an account or
a credential), not the reviews and checks that are yours by design (B3 phone check, report review). Everything
else from the plans was done (see PROGRESS.md, "Final evaluation pack").

## 1. Blocked: what is missing, and what I did instead

| # | Blocked item | Why I could not do it | What I did instead | What you do (owner guide) |
|---|---|---|---|---|
| R1 | **QLoRA on a GPU** (the real 3B training, Table 4.10 "RTX 3070") | This laptop has no NVIDIA GPU (AMD Ryzen 5 7430U, integrated Radeon, 15 GB RAM). QLoRA's 4-bit training (bitsandbytes) needs CUDA. The RTX 3070 is on the home PC, which I cannot reach | Added a **CPU mode** to the trainer (`TRAINER_DEVICE=cpu`: plain LoRA, same examples, masking and adapter format) and **trained The Bard for real** on the laptop with Qwen2.5-0.5B (measured below, Section 2; Shaheen's run: R13). Installed PyTorch (CPU), Transformers, PEFT, Accelerate into `services/trainer/.venv` | A1: driver + CUDA PyTorch on the PC, then `python trainer.py` |
| R2 | **Tailscale / SSH tunnel to the PC** | Installing Tailscale needs administrator rights and your sign-in | 4 Dec: you installed it on the laptop (100.111.227.107) and the phone; the new APKs use it | PC: install Tailscale + OpenSSH (`gpu-training-plan.md`); laptop: one firewall rule (owner guide A3) |
| R3 | ~~Phone push~~ (M2) | ✅ 4 Dec: your Firebase project; key verified | APKs rebuilt with Firebase | A3: install them and test a push |
| R4 | **Google sign-in buttons** (M1) | Needs OAuth client ids from your Google Cloud account | – | A4 |
| R5 | ~~Real IPFS pinning~~ (M6) | ✅ 4 Dec: Pinata on; the demo's 145 documents re-pinned with the same CIDs | – | – |
| R6 | **Polygon Amoy** (M17 on a public test network) | Needs funded test wallets: faucets require your login (and often a mainnet balance) | – | A6 |
| R7 | **A public server** for the final deployment | Needs a hosting account (and possibly payment) | Deployment plan is ready (`deployment-plan.md`) | A7 |
| R8 | **Rotating the old Groq key** | Only you can sign in to Groq | – | A8 |
| R9 | **Turnitin report** (Chapter 8) | Needs the university portal | – | E |
| R10 | **Five ALTER screenshots** for the report (training, readiness, health, creator panel, AI messages) | The Android emulator's GPU corrupts large titles and the software renderer is too slow (see 2 Dec). | Took the Command Centre "AIs" screenshot from the browser (filled in the report). ALTER: see the note in Section 4 | Take them on your phone (B2), or let me try ALTER in a browser |
| R11 | ~~Roman Urdu moderation~~ (M16) | ✅ 4 Dec: RUHSOLD (MIT), our model: precision 0.927 / recall 0.830 | Urdu script: no openly licensed dataset found | Only if wanted: C2 (b) |
| R12 | ~~UML diagrams regenerated~~ | ✅ 4 Dec: PlantUML 1.2026.10 downloaded with your permission; all 29 re-rendered (ERDs from the current migrations + a fifth ERD) | – | – |
| R13 | ~~Shaheen's CPU training run~~ | ✅ 4 Dec: rerun with your permission and completed (Section 2). First attempt (3 Dec): stopped at step 16 of 120 when the laptop ran low on memory (training ~3 GB plus the demo and other apps on 15 GB) while I was idle, and I may not restart it without you | The Bard's run completed and is in the report and the deck; Shaheen's dataset is ready (1,132 examples) | Run the command under Section 2, or train it on the RTX 3070 with The Bard |

Nothing else was blocked: the Python libraries, the Qwen model (no account needed), Project Gutenberg, Internet
Archive and Urdu Wikisource were all reachable.

## 2. Fine-tuning: measured on this laptop, projected for the RTX 3070

"Step" = one optimiser update of 8 examples (batch 1 x gradient accumulation 8). A full training of a writer AI
is 2,000 examples x 3 epochs / 8 = **750 steps**.

| Where | Model and method | Per step | 120 steps (today's runs) | Full run (750 steps) |
|---|---|---|---|---|
| **This laptop, measured** (Ryzen 5 7430U, 12 threads, no GPU) | Qwen2.5-0.5B, plain LoRA in fp32, 384 tokens | **37 s** | **74 min** (The Bard) | ~7.5-8 h per AI: not practical |
| RTX 3070 (8 GB), expected | Qwen2.5-3B, QLoRA 4-bit (the real setting), up to 1,024 tokens | 5-8 s | 10-16 min | **~1-1.5 h per AI** |
| RTX 3070, expected | Qwen2.5-1.5B, QLoRA (if memory is short) | 3-4 s | 6-8 min | ~35-50 min per AI |

Add once, on the PC: the first run downloads the 3B base model (about 6 GB, ~10 min on 100 Mbps).

**What today's laptop runs showed (real, with the trainer's own code):**

| | The Bard (Shakespeare) | Shaheen (Iqbal) |
|---|---|---|
| Examples built / held out (never trained on) | 2,000 / 60 dialogue pairs | 1,132 / 56 passages |
| Training | 120 steps x 8 = 960 examples, **74 min** (37 s/step) | 120 steps x 8 = 960 examples, **101 min** (51 s/step; 4 Dec) |
| Held-out perplexity, base -> adapter | **87.3 -> 45.0 (48% lower)** | **32.1 -> 18.3 (43% lower)** |
| "Good morrow! Who art thou?" | base: "I am a digital being created by ..."; adapter: **"I am your servant, sir; I have been sent to thee by my lord."** | "Give a message to the youth.": answers in verse ("The world has no power over us, ..."); "Mujhe exams ka darr hai": answers in Urdu script. Form learned, meaning not yet (it defines khudi wrongly): the 3B run is needed |
| Adapter file | 33.6 MB | 33.6 MB |

Files: `.data/showcase/runs/shakespeare-20261203-1246/` and `.data/showcase/runs/iqbal-20261204-0938/` (report.md,
report.json with the loss curve, the adapter). Both are in the report (Section 4.2.1) and the deck. To rerun one on the
laptop (close other programs first, never with `npm run demo` running): `cd services\trainer` then
`.venv\Scripts\python showcase\train_showcase.py iqbal --steps 120`.

**What to run before the evaluation (7-11 December), on the RTX 3070, in this order:**

| Order | What | Steps | Expected time on the RTX 3070 |
|---|---|---|---|
| 1 | Your own AI (smoke test, proves the GPU path) | ~40-110 | 5-15 min |
| 2 | **The Bard** (full) | 750 | ~1-1.5 h |
| 3 | **Shaheen** (full) | 750 | ~1-1.5 h |
| 4 | Soban's and Tayyab's AIs | ~40-200 | 10-30 min each |
| 5 | Miss Austen, 221B, Wilde Wit: 1 epoch each (`TRAINER_EPOCHS=1`) | 250 each | ~20-35 min each |

All together about **5-6 hours**: start it in the evening and it finishes overnight (jobs queue and the trainer
takes them one at a time). If time is short, do 1-3 only (about 3 hours): those are the two AIs in the demo.

If the PC cannot be used at all: the CPU adapters from today are real (Section 2) and can be shown as the pipeline's
evidence; the live demo then answers through the persona engine (base model + persona + retrieval), and the
versions say "simulated training".

## 3. Datasets downloaded today

| AI | Sources | Size | Notes |
|---|---|---|---|
| The Bard | Project Gutenberg #100 (Sonnets, Hamlet, Romeo and Juliet, Much Ado, Twelfth Night, Macbeth) | 772,992 characters, 3,309 dialogue pairs | already prepared on 2 Dec |
| **Shaheen** (Allama Iqbal) | Gutenberg #57317, *The Secrets of the Self* (Nicholson's 1920 translation); Internet Archive `dli.ministry.19661`, *The Reconstruction of Religious Thought in Islam* (Oxford, 1934); Urdu Wikisource, his Urdu poems marked {{PD-Pakistan}} | 671,319 characters (78k poem, 380k lectures, 213k Urdu poems) | Prepared by `prepare_showcase.py iqbal`; licence notes and SHA-256 in `.data/showcase/iqbal/manifest.json`. Poetry and lectures have almost no dialogue (3 pairs), so Shaheen learns from passages and the style sample |

## 4. Note on the ALTER screenshots

The report still needs five ALTER screenshots (training, readiness, Health Score, creator panel, AI messages).
On the emulator the GPU garbles large titles, and driving Flutter's canvas UI in a headless browser through the
ALT sign-in card would be fragile, so they are best taken on your phone during B3 (about 10 minutes; exact file
names in owner guide B3). The Command Centre "AIs" screenshot was taken in the browser and is in the report.
