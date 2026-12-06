"""ALT's trainer: takes trainings from ALT Core, fine-tunes an adapter on the owner's data, returns it.

    python trainer.py --check        is this machine ready (GPU, CUDA, libraries)?
    python trainer.py --once         take one waiting training, if any, and train it
    python trainer.py                keep taking trainings (checks every POLL_SECONDS)

Settings (environment, this folder's .env, or the repository's .env): CORE_URL (default
http://127.0.0.1:4000), TRAINER_KEY (Core's trainer-only key; or INTERNAL_SERVICE_KEY, Core's service key),
TRAINER_NAME (keep it the same on one machine: after a restart it takes its unfinished training back), TRAINER_WORK_DIR
(where a training keeps its saved steps, default ~/.alt-trainer/jobs), TRAINER_SAVE_STEPS (default 20), TRAINER_BASE_MODEL,
TRAINER_EPOCHS, TRAINER_MAX_LENGTH (tokens per example, default 1024), TRAINER_MAX_EXAMPLES (default 2000),
TRAINER_DEVICE (cuda, or cpu for plain LoRA without a GPU), TRAINER_MAX_STEPS (cap, default none), POLL_SECONDS,
TRAINER_MIN_FREE_GB (free GPU memory to wait for, default 4.5), TRAINER_LOCK_PORT (one trainer per PC, default 47130). ALT Core must run with TRAINING_MODE=trainer, or it simulates trainings itself.

The owner's data lives only in memory while one training runs (it is fetched again after a restart); the
training's folder holds the adapter and its saved steps, so a training interrupted (PC turned off, connection lost)
carries on from its last saved step. The folder is deleted before the trainer tells Core it is done (Core records
that the data was deleted), when the training fails, and when the training went to another trainer.
"""
from __future__ import annotations

import argparse
import os
import shutil
import socket
import sys
import time
import traceback
import urllib.error
from typing import Callable

from adapter_file import pack
from alt_client import AltError, AltTrainerClient, Claim
from dataset import build_examples
from qlora import GpuBusy, TrainConfig, train_adapter, wait_for_gpu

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


class Stopped(Exception):
    """ALT staff paused or cancelled the training in the ALT Command Centre (Core said so on a checkpoint)."""

    def __init__(self, kind: str):
        super().__init__(f"{kind} by ALT")
        self.kind = kind


# Saved steps of another training are kept this long (it may have been paused and come back), then deleted.
STALE_DAYS = 3


def run_once(
    client: AltTrainerClient,
    cfg: TrainConfig,
    train: TrainFn = train_adapter,
    log=print,
    root: str | None = None,
    wait_gpu: Callable = wait_for_gpu,
) -> str | None:
    """Takes one training (first its own unfinished one) and sees it through. Returns its id, or None when nothing
    was waiting. Raises Interrupted, keeping the training's folder, when Core cannot be reached during it."""
    claim: Claim | None = client.claim()
    if claim is None:
        return None
    root = root or work_root()
    os.makedirs(root, exist_ok=True)
    # Folders of other trainings (one paused, or taken over by another trainer) go once they are a few days old.
    for name in os.listdir(root):
        path = os.path.join(root, name)
        if name != claim.id and time.time() - os.path.getmtime(path) > STALE_DAYS * 86400:
            shutil.rmtree(path, ignore_errors=True)
    work = os.path.join(root, claim.id)
    resuming = os.path.isdir(work)
    os.makedirs(work, exist_ok=True)
    log(f"{'resuming' if resuming else 'training'} {claim.id} (AI {claim.ai_id})")
    finished = False

    def report(stage: str, pct: int, step: int | None = None, loss: float | None = None):
        stop = client.checkpoint(claim, stage, pct, step, loss)
        if stop in ("pause", "cancel"):
            raise Stopped(stop)

    try:
        report("preparing your data", 2)
        examples = build_examples(client.data(claim))
        log(f"  {len(examples)} examples, base model {cfg.base_model}")
        wait_gpu(cfg, lambda stage: report(stage, 4))
        report(f"loading {cfg.base_model}", 5)

        last = {"t": 0.0}

        def progress(step: int, total: int, loss: float | None):
            # At most one checkpoint every 10 s (each also renews the claim).
            if time.time() - last["t"] >= 10 or step >= total:
                last["t"] = time.time()
                report(f"training: step {step} of {total}", 5 + int(85 * step / max(total, 1)), step, loss)

        scores = train(examples, os.path.join(work, "adapter"), cfg, progress)
        report("saving the adapter", 92)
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
    except Stopped as stop:
        # Paused: the saved steps stay for when it comes back. Cancelled: Core already closed it; the data goes.
        finished = stop.kind == "cancel"
        log(f"  {'cancelled' if finished else 'paused'} by ALT")
        return claim.id
    except GpuBusy as err:
        log(f"  {err}")
        raise Interrupted(str(err)) from err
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
    # One trainer per PC: two would train the same training in the same folder and spoil each other's saves.
    lock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        lock.bind(("127.0.0.1", int(os.environ.get("TRAINER_LOCK_PORT", "47130"))))
    except OSError:
        print("Another ALT trainer is already running on this PC; this one stops.")
        return 0
    while True:
        try:
            done = run_once(client, cfg)
        except (AltError, OSError, Interrupted) as err:
            print(f"ALT Core not reachable or refused, or the GPU is busy: {err}")
            done = None
        if args.once:
            return 0
        if done is None:
            time.sleep(poll)


if __name__ == "__main__":
    sys.exit(main())
