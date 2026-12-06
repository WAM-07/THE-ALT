"""QLoRA fine-tuning of an open base model on one owner's examples (needs an NVIDIA GPU).

Without a GPU, `TRAINER_DEVICE=cpu` trains a plain LoRA adapter on the processor instead (full-precision base
model, no 4-bit): the same examples, masking and adapter format, only much slower, so it suits a small base model
(Qwen/Qwen2.5-0.5B-Instruct) and a capped number of steps (`TRAINER_MAX_STEPS`). The result says which method
was used ("qlora" or "lora-cpu").

The base model is loaded in 4-bit (bitsandbytes NF4) and only small LoRA matrices are trained, so a
3-4B model fits an 8 GB card such as the RTX 3070. Only the assistant turns are learned (the system
prompt and the question are masked out). The result is a LoRA adapter, saved with PEFT.
ML libraries are imported inside the function, so the rest of the trainer runs without them.
"""
from __future__ import annotations

import gc
import os
import re
import shutil
import time
from dataclasses import dataclass
from typing import Callable

# Free GPU memory a training needs (GB): a 3B model in 4-bit with LoRA, 1,024 tokens. Less, and the model would be
# split onto the processor, which fails or crawls (seen on 5 Dec 2026: 80 s a step instead of 7).
MIN_FREE_GB = float(os.environ.get("TRAINER_MIN_FREE_GB", "4.5"))


class GpuBusy(Exception):
    """The GPU stayed too full to train (another program is using it)."""


def last_good_checkpoint(work_dir: str) -> str | None:
    """The newest complete save in the Trainer's folder. A save cut short (the PC turned off or the trainer stopped
    while saving) has no trainer_state.json, the last file the Trainer writes: it is deleted, never resumed from."""
    if not os.path.isdir(work_dir):
        return None
    saves = sorted(
        (d for d in os.listdir(work_dir) if re.fullmatch(r"checkpoint-\d+", d) and os.path.isdir(os.path.join(work_dir, d))),
        key=lambda d: int(d.split("-")[1]),
        reverse=True,
    )
    good = None
    for d in saves:
        path = os.path.join(work_dir, d)
        if good is None and os.path.isfile(os.path.join(path, "trainer_state.json")):
            good = path
        elif good is None:
            shutil.rmtree(path, ignore_errors=True)
    return good


def wait_for_gpu(cfg: "TrainConfig", report: Callable[[str], None], wait_minutes: float = 60, pause_s: float = 60) -> None:
    """Waits (reporting to Core, which keeps the claim) until the GPU has room for the training."""
    if cfg.device == "cpu":
        return
    try:
        import torch
    except ImportError:
        return
    if not torch.cuda.is_available():
        return
    deadline = time.time() + wait_minutes * 60
    while True:
        free = torch.cuda.mem_get_info()[0] / 1e9
        if free >= MIN_FREE_GB:
            return
        if time.time() >= deadline:
            raise GpuBusy(f"The GPU has {free:.1f} GB free; a training needs {MIN_FREE_GB:.1f} GB. Close other programs using it.")
        report(f"waiting for the GPU ({free:.1f} GB free, {MIN_FREE_GB:.1f} GB needed)")
        time.sleep(pause_s)


@dataclass
class TrainConfig:
    base_model: str = "Qwen/Qwen2.5-3B-Instruct"
    epochs: float = 3.0
    learning_rate: float = 2e-4
    rank: int = 16
    max_length: int = 1024
    batch_size: int = 1
    grad_accum: int = 8
    device: str = "cuda"  # "cpu": plain LoRA on the processor when there is no GPU (slow; for small models)
    max_steps: int = -1  # cap on optimiser steps (-1: the whole `epochs`)
    save_steps: int = 20  # steps between saves, so an interrupted training carries on from the last one


def train_adapter(examples: list[list[dict]], out_dir: str, cfg: TrainConfig, on_progress: Callable[[int, int, float | None], None]) -> dict:
    import torch
    from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training
    from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig, Trainer, TrainerCallback, TrainingArguments

    gpu = torch.cuda.is_available()
    if not gpu and cfg.device != "cpu":
        raise RuntimeError("No CUDA GPU found. Run `python trainer.py --check` for what is missing (or TRAINER_DEVICE=cpu for a small model).")

    tok = AutoTokenizer.from_pretrained(cfg.base_model)
    if tok.pad_token is None:
        tok.pad_token = tok.eos_token

    rows = []
    for messages in examples:
        full = tok.apply_chat_template(messages, tokenize=True, add_generation_prompt=False)[: cfg.max_length]
        prompt = tok.apply_chat_template(messages[:-1], tokenize=True, add_generation_prompt=True)
        labels = [-100] * min(len(prompt), len(full)) + full[len(prompt):]
        if any(x != -100 for x in labels):
            rows.append({"input_ids": full, "labels": labels[: len(full)]})
    if not rows:
        raise ValueError("Nothing to learn from: add writing, documents or memories to the AI first.")

    class Rows(torch.utils.data.Dataset):
        def __len__(self):
            return len(rows)

        def __getitem__(self, i):
            return rows[i]

    def collate(batch):
        n = max(len(b["input_ids"]) for b in batch)
        pad = tok.pad_token_id
        return {
            "input_ids": torch.tensor([b["input_ids"] + [pad] * (n - len(b["input_ids"])) for b in batch]),
            "labels": torch.tensor([b["labels"] + [-100] * (n - len(b["labels"])) for b in batch]),
            "attention_mask": torch.tensor([[1] * len(b["input_ids"]) + [0] * (n - len(b["input_ids"])) for b in batch]),
        }

    if gpu:
        quant = BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_quant_type="nf4", bnb_4bit_compute_dtype=torch.float16, bnb_4bit_use_double_quant=True)
        # All on the GPU: never split onto the processor (wait_for_gpu made sure there is room).
        model = AutoModelForCausalLM.from_pretrained(cfg.base_model, quantization_config=quant, device_map={"": 0})
        model = prepare_model_for_kbit_training(model, use_gradient_checkpointing=True)
    else:
        model = AutoModelForCausalLM.from_pretrained(cfg.base_model, torch_dtype=torch.float32)
    model = get_peft_model(
        model,
        LoraConfig(
            r=cfg.rank,
            lora_alpha=cfg.rank * 2,
            lora_dropout=0.05,
            bias="none",
            task_type="CAUSAL_LM",
            target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],
        ),
    )

    class Progress(TrainerCallback):
        def on_log(self, args, state, control, logs=None, **kwargs):
            on_progress(state.global_step, state.max_steps or 1, (logs or {}).get("loss"))

    args = TrainingArguments(
        output_dir=f"{out_dir}/_work",
        per_device_train_batch_size=cfg.batch_size,
        gradient_accumulation_steps=cfg.grad_accum,
        num_train_epochs=cfg.epochs,
        learning_rate=cfg.learning_rate,
        lr_scheduler_type="cosine",
        warmup_ratio=0.03,
        fp16=gpu,
        optim="paged_adamw_8bit" if gpu else "adamw_torch",
        use_cpu=not gpu,
        max_steps=cfg.max_steps,
        logging_steps=1,
        # Saved every few steps (only the last kept): a training stopped half-way (the PC turned off) carries on
        # from there. The examples come in the same order each time (dataset.py shuffles with a fixed seed).
        save_strategy="steps",
        save_steps=cfg.save_steps,
        save_total_limit=1,
        seed=42,
        report_to=[],
    )
    trainer = Trainer(model=model, args=args, train_dataset=Rows(), data_collator=collate, callbacks=[Progress()])
    try:
        result = trainer.train(resume_from_checkpoint=last_good_checkpoint(args.output_dir))
        model.save_pretrained(out_dir, safe_serialization=True)
    finally:
        # The next training in this process needs the GPU memory back (it once found the card still full).
        del trainer, model
        gc.collect()
        if gpu:
            torch.cuda.empty_cache()
    return {
        "loss": float(result.training_loss),
        "examples": len(rows),
        "steps": int(result.global_step),
        "method": "qlora" if gpu else "lora-cpu",
        "seconds": round(float(result.metrics.get("train_runtime", 0.0)), 1),
    }
