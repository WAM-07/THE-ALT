"""ALT's trainer: takes trainings from ALT Core, fine-tunes an adapter on the owner's data, returns it.

    python trainer.py --check        is this machine ready (GPU, CUDA, libraries)?
    python trainer.py --once         take one waiting training, if any, and train it
    python trainer.py                keep taking trainings (checks every POLL_SECONDS)

Settings (environment, this folder's .env, or the repository's .env): CORE_URL (default
http://127.0.0.1:4000), TRAINER_KEY (Core's trainer-only key; or INTERNAL_SERVICE_KEY, Core's service key),
TRAINER_NAME (keep it the same on one machine: after a restart it takes its unfinished training back), TRAINER_WORK_DIR
(where a training keeps its saved steps, default ~/.alt-trainer/jobs), TRAINER_SAVE_STEPS (default 20), TRAINER_BASE_MODEL,
TRAINER_EPOCHS, TRAINER_MAX_LENGTH (tokens per example, default 1024), TRAINER_MAX_EXAMPLES (default 2000),
TRAINER_DEVICE (cuda, or cpu for plain LoRA without a GPU), TRAINER_MAX_STEPS (cap, default none), POLL_SECONDS. ALT Core must run with TRAINING_MODE=trainer, or it simulates trainings itself.

The owner's data lives only in memory while one training runs (it is fetched again after a restart); the
training's folder holds the adapter and its saved steps, so a training interrupted (PC turned off, connection lost)
carries on from its last saved step. The folder is deleted before the trainer tells Core it is done (Core records
that the data was deleted), when the training fails, and when the training went to another trainer.
"""
from __future__ import annotations

import argparse
import os
import shutil
import sys
import time
import traceback
import urllib.error
from typing import Callable

from adapter_file import pack
from alt_client import AltError, AltTrainerClient, Claim
from dataset import build_examples
from qlora import TrainConfig, train_adapter

TrainFn = Callable[[list, str, TrainConfig, Callable[[int, int, float | None], None]], dict]


def load_env_file() -> None:
    """Reads the trainer's own .env (for a machine that has only this folder, e.g. a home GPU PC), then the
    repository's .env (two folders up), for anything not already set."""
    here = os.path.dirname(os.path.abspath(__file__))
    for path in (os.path.join(here, ".env"), os.path.join(here, "..", "..", ".env")):
        if not os.path.exists(path):
            continue
        with open(path, encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    key, value = line.split("=", 1)
                    os.environ.setdefault(key.strip(), value.strip().strip('"'))


def work_root() -> str:
    return os.environ.get("TRAINER_WORK_DIR") or os.path.join(os.path.expanduser("~"), ".alt-trainer", "jobs")


class Interrupted(Exception):
    """ALT Core could not be reached mid-training: keep the saved steps and carry on once it answers again."""


def _unreachable(err: BaseException) -> bool:
    return isinstance(err, (urllib.error.URLError, ConnectionError, TimeoutError)) and not isinstance(err, urllib.error.HTTPError)


def run_once(client: AltTrainerClient, cfg: TrainConfig, train: TrainFn = train_adapter, log=print, root: str | None = None) -> str | None:
    """Takes one training (first its own unfinished one) and sees it through. Returns its id, or None when nothing
    was waiting. Raises Interrupted, keeping the training's folder, when Core cannot be reached during it."""
    claim: Claim | None = client.claim()
    if claim is None:
        return None
    root = root or work_root()
    os.makedirs(root, exist_ok=True)
    # Folders of other trainings are left over from one that went to another trainer or was stopped: gone.
    for name in os.listdir(root):
        if name != claim.id:
            shutil.rmtree(os.path.join(root, name), ignore_errors=True)
    work = os.path.join(root, claim.id)
    resuming = os.path.isdir(work)
    os.makedirs(work, exist_ok=True)
    log(f"{'resuming' if resuming else 'training'} {claim.id} (AI {claim.ai_id})")
    finished = False
    try:
        client.checkpoint(claim, "preparing your data", 2)
        examples = build_examples(client.data(claim))
        log(f"  {len(examples)} examples, base model {cfg.base_model}")
        client.checkpoint(claim, f"loading {cfg.base_model}", 5)

        last = {"t": 0.0}

        def progress(step: int, total: int, loss: float | None):
            # At most one checkpoint every 10 s (each also renews the claim).
            if time.time() - last["t"] >= 10 or step >= total:
                last["t"] = time.time()
                client.checkpoint(claim, f"training: step {step} of {total}", 5 + int(85 * step / max(total, 1)), step, loss)

        scores = train(examples, os.path.join(work, "adapter"), cfg, progress)
        client.checkpoint(claim, "saving the adapter", 92)
        file_path = os.path.join(work, "adapter.safetensors")
        pack(os.path.join(work, "adapter"), file_path)
        stored = client.upload_adapter(claim, file_path)
        # The owner's data and the work folder go before Core is told the data was deleted.
        del examples
        shutil.rmtree(work, ignore_errors=True)
        # Core keeps numbers only; the method becomes a flag (cpu_lora = 1 when trained without a GPU).
        numbers = {k: float(v) for k, v in scores.items() if isinstance(v, (int, float)) and not isinstance(v, bool)}
        if scores.get("method") == "lora-cpu":
            numbers["cpu_lora"] = 1.0
        client.complete(claim, stored["adapterSha256"], stored["adapterUri"], cfg.base_model, numbers)
        finished = True
        log(f"  done: adapter {stored['adapterSha256'][:12]}…, loss {scores.get('loss')}, {scores.get('method', 'qlora')}")
        return claim.id
    except Exception as err:  # noqa: BLE001 - report every failure to Core
        if _unreachable(err):
            log(f"  ALT Core unreachable ({err}); the saved steps are kept and the training carries on later")
            raise Interrupted(str(err)) from err
        finished = True
        log(f"  failed: {err}")
        traceback.print_exc()
        try:
            client.fail(claim, getattr(err, "code", None) or type(err).__name__.upper()[:60], str(err)[:500])
        except AltError:
            pass
        return claim.id
    finally:
        if finished:
            shutil.rmtree(work, ignore_errors=True)


def check() -> int:
    """What this machine has, and what is missing for training."""
    ok = True
    print(f"Python {sys.version.split()[0]}")
    try:
        import torch

        print(f"PyTorch {torch.__version__}, CUDA build {torch.version.cuda}")
        if torch.cuda.is_available():
            p = torch.cuda.get_device_properties(0)
            print(f"GPU: {p.name}, {p.total_memory / 2**30:.1f} GB")
            if p.total_memory < 7.5 * 2**30:
                print("  Warning: under 8 GB; use a smaller base model (TRAINER_BASE_MODEL=Qwen/Qwen2.5-1.5B-Instruct).")
        elif os.environ.get("TRAINER_DEVICE") == "cpu":
            print(f"No CUDA GPU: TRAINER_DEVICE=cpu, plain LoRA on the processor ({os.cpu_count()} threads); slow, use a small base model.")
        else:
            ok = False
            print("No CUDA GPU visible. Install the NVIDIA driver and PyTorch with CUDA (see services/trainer/README.md).")
    except ImportError:
        ok = False
        print("PyTorch is not installed (see services/trainer/README.md, step 3).")
    libs = ("transformers", "peft", "accelerate") if os.environ.get("TRAINER_DEVICE") == "cpu" else ("transformers", "peft", "bitsandbytes", "accelerate")
    for lib in libs:
        try:
            mod = __import__(lib)
            print(f"{lib} {getattr(mod, '__version__', '?')}")
        except Exception as err:  # noqa: BLE001
            ok = False
            print(f"{lib}: missing or broken ({err})")
    key = os.environ.get("TRAINER_KEY") or os.environ.get("INTERNAL_SERVICE_KEY")
    print(f"CORE_URL {os.environ.get('CORE_URL', 'http://127.0.0.1:4000')}, trainer key {'set' if key else 'MISSING'}, name {os.environ.get('TRAINER_NAME', 'alt-trainer')}")
    ok = ok and bool(key)
    print("Ready to train." if ok else "Not ready yet.")
    return 0 if ok else 1


def main() -> int:
    load_env_file()
    parser = argparse.ArgumentParser(description="ALT's trainer")
    parser.add_argument("--check", action="store_true", help="check this machine and stop")
    parser.add_argument("--once", action="store_true", help="take one waiting training and stop")
    args = parser.parse_args()
    if args.check:
        return check()
    key = os.environ.get("TRAINER_KEY") or os.environ.get("INTERNAL_SERVICE_KEY")
    if not key:
        print("TRAINER_KEY is not set (Core's trainer key; or INTERNAL_SERVICE_KEY on the same machine as Core).")
        return 1
    client = AltTrainerClient(os.environ.get("CORE_URL", "http://127.0.0.1:4000"), key, os.environ.get("TRAINER_NAME", "alt-trainer"))
    cfg = TrainConfig(
        base_model=os.environ.get("TRAINER_BASE_MODEL", TrainConfig.base_model),
        epochs=float(os.environ.get("TRAINER_EPOCHS", TrainConfig.epochs)),
        max_length=int(os.environ.get("TRAINER_MAX_LENGTH", TrainConfig.max_length)),
        device=os.environ.get("TRAINER_DEVICE", TrainConfig.device),
        max_steps=int(os.environ.get("TRAINER_MAX_STEPS", TrainConfig.max_steps)),
        save_steps=int(os.environ.get("TRAINER_SAVE_STEPS", TrainConfig.save_steps)),
    )
    poll = float(os.environ.get("POLL_SECONDS", "15"))
    while True:
        try:
            done = run_once(client, cfg)
        except (AltError, OSError, Interrupted) as err:
            print(f"ALT Core not reachable or refused: {err}")
            done = None
        if args.once:
            return 0
        if done is None:
            time.sleep(poll)


if __name__ == "__main__":
    sys.exit(main())
