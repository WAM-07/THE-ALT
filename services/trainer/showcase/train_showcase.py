"""Trains one showcase writer's adapter outside ALT Core and measures it: the trainer's own code end to end.

    python showcase/train_showcase.py shakespeare [--steps 60] [--base Qwen/Qwen2.5-0.5B-Instruct]

What it does, with the same code ALT's trainer runs for a real AI (dataset.build_examples, qlora.train_adapter):
  1. builds the examples from `.data/showcase/<writer>/` as ALT Core would export them (the works as documents,
     the style sample as the owner's writing), and keeps 5% of the dialogue pairs aside, never trained on;
  2. measures the base model on that held-out set (mean loss on the reply tokens, and perplexity) and its
     answers to a few fixed questions;
  3. trains the adapter (QLoRA on an NVIDIA GPU; plain LoRA on the processor with TRAINER_DEVICE=cpu);
  4. measures the trained adapter on the same held-out set and questions.
A lower held-out loss means the adapter predicts the writer's unseen lines better: it has learned their
language, not memorised the training lines. Results go to `.data/showcase/runs/<writer>-<time>/` (report.json,
report.md and the adapter itself).
"""
from __future__ import annotations

import argparse
import json
import math
import os
import random
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))

from dataset import build_examples, dialogue_pairs  # noqa: E402
from qlora import TrainConfig, train_adapter  # noqa: E402

ROOT = HERE.parents[2]
SHOWCASE = ROOT / ".data" / "showcase"

PERSONAS = {
    "shakespeare": ("The Bard", "An AI trained on the plays and sonnets of William Shakespeare. It is an AI, not Shakespeare."),
    "iqbal": ("Shaheen", "An AI trained on the works of Allama Muhammad Iqbal: Urdu poems, The Secrets of the Self and his lectures. It is an AI, not Iqbal."),
    "austen": ("Miss Austen", "An AI trained on Jane Austen's Pride and Prejudice. It is an AI, not Jane Austen."),
    "holmes": ("221B", "An AI trained on The Adventures of Sherlock Holmes. It is an AI, not a real detective."),
    "wilde": ("Wilde Wit", "An AI trained on Oscar Wilde's The Importance of Being Earnest. It is an AI, not Oscar Wilde."),
}
QUESTIONS = {
    "shakespeare": ["Good morrow! Who art thou?", "Should I study tonight or sleep?", "Describe a smartphone, as you would."],
    "iqbal": ["What is Khudi?", "Mujhe exams ka darr hai, kya karun?", "Give a message to the youth."],
}
DEFAULT_QUESTIONS = ["Who are you?", "Give me advice about hard work.", "Describe the city at night."]


def export(writer: str) -> dict:
    """The training data as ALT Core's trainer socket would send it for this AI."""
    folder = SHOWCASE / writer
    if not folder.exists():
        raise SystemExit(f"Missing {folder}: run `python showcase/prepare_showcase.py {writer}` first.")
    name, about = PERSONAS[writer]
    docs = []
    for f in sorted(folder.glob("*.txt")):
        if f.name != "style.txt":
            docs.append({"title": f.stem.split("-", 1)[1].replace("-", " "), "text": f.read_text(encoding="utf-8")})
    style = (folder / "style.txt").read_text(encoding="utf-8")
    samples = [p.strip() for p in style.split("\n\n") if len(p.strip()) > 40]
    return {"ai": {"name": name, "handle": writer}, "persona": {"about": about}, "documents": docs, "memories": [], "samples": samples}


def split_held_out(data: dict, examples: list, share: float = 0.05, seed: int = 11):
    """Dialogue pairs (and, for writers without dialogue, passages) kept aside: never trained on."""
    pairs = {(q, a) for d in data["documents"] for q, a in dialogue_pairs(d["text"])}
    candidates = [e for e in examples if (e[1]["content"], e[2]["content"]) in pairs]
    if len(candidates) < 20:  # a writer with (almost) no dialogue, e.g. poetry and lectures: hold out passages
        candidates = [e for e in examples if e[1]["content"].startswith("What do your notes")]
    rnd = random.Random(seed)
    held = rnd.sample(candidates, max(8, min(60, int(len(candidates) * share)))) if candidates else []
    ids = {id(e) for e in held}
    return [e for e in examples if id(e) not in ids], held


def reply_loss(model, tok, examples: list, max_length: int) -> float:
    """Mean cross-entropy on the reply tokens only (as in training), over the held-out examples."""
    import torch

    total, count = 0.0, 0
    model.eval()
    with torch.no_grad():
        for messages in examples:
            full = tok.apply_chat_template(messages, tokenize=True, add_generation_prompt=False)[:max_length]
            prompt = tok.apply_chat_template(messages[:-1], tokenize=True, add_generation_prompt=True)
            labels = [-100] * min(len(prompt), len(full)) + full[len(prompt):]
            n = sum(1 for x in labels if x != -100)
            if not n:
                continue
            out = model(input_ids=torch.tensor([full], device=model.device), labels=torch.tensor([labels], device=model.device))
            total += float(out.loss) * n
            count += n
    return total / max(count, 1)


def answers(model, tok, system: str, questions: list[str], max_new: int = 90) -> list[dict]:
    import torch

    out = []
    for q in questions:
        ids = tok.apply_chat_template([{"role": "system", "content": system}, {"role": "user", "content": q}], add_generation_prompt=True, return_tensors="pt").to(model.device)
        t = time.time()
        with torch.no_grad():
            gen = model.generate(ids, max_new_tokens=max_new, do_sample=False, repetition_penalty=1.15, pad_token_id=tok.pad_token_id or tok.eos_token_id)
        text = tok.decode(gen[0][ids.shape[1]:], skip_special_tokens=True).strip()
        out.append({"question": q, "answer": text, "seconds": round(time.time() - t, 1), "tokens": int(gen.shape[1] - ids.shape[1])})
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("writer", choices=sorted(PERSONAS))
    ap.add_argument("--base", default=os.environ.get("TRAINER_BASE_MODEL", "Qwen/Qwen2.5-0.5B-Instruct"))
    ap.add_argument("--steps", type=int, default=int(os.environ.get("TRAINER_MAX_STEPS", "60")))
    ap.add_argument("--max-length", type=int, default=int(os.environ.get("TRAINER_MAX_LENGTH", "384")))
    ap.add_argument("--grad-accum", type=int, default=8)
    args = ap.parse_args()

    import torch
    from peft import PeftModel
    from transformers import AutoModelForCausalLM, AutoTokenizer

    gpu = torch.cuda.is_available()
    device = "cuda" if gpu else "cpu"
    run = SHOWCASE / "runs" / f"{args.writer}-{time.strftime('%Y%m%d-%H%M')}"
    run.mkdir(parents=True, exist_ok=True)
    data = export(args.writer)
    examples = build_examples(data)
    train, held = split_held_out(data, examples)
    system = examples[0][0]["content"]
    questions = QUESTIONS.get(args.writer, DEFAULT_QUESTIONS)
    print(f"{args.writer}: {len(examples)} examples ({len(train)} to train, {len(held)} held out); base {args.base} on {device}")

    tok = AutoTokenizer.from_pretrained(args.base)
    t = time.time()
    base = AutoModelForCausalLM.from_pretrained(args.base, torch_dtype=torch.float32 if not gpu else torch.float16).to(device)
    load_s = time.time() - t
    before_loss = reply_loss(base, tok, held, args.max_length)
    before = answers(base, tok, system, questions)
    print(f"before: held-out loss {before_loss:.3f} (perplexity {math.exp(before_loss):.1f})")
    del base

    cfg = TrainConfig(base_model=args.base, max_length=args.max_length, device="cpu" if not gpu else "cuda", max_steps=args.steps, grad_accum=args.grad_accum)
    steps_seen: list[tuple[int, float | None, float]] = []
    t0 = time.time()

    def progress(step, total, loss):
        steps_seen.append((step, loss, time.time() - t0))
        if loss is not None:
            print(f"  step {step}/{total}  loss {loss:.3f}  {time.time() - t0:.0f} s", flush=True)

    result = train_adapter(train, str(run / "adapter"), cfg, progress)
    train_s = time.time() - t0

    base = AutoModelForCausalLM.from_pretrained(args.base, torch_dtype=torch.float32 if not gpu else torch.float16).to(device)
    tuned = PeftModel.from_pretrained(base, str(run / "adapter"))
    after_loss = reply_loss(tuned, tok, held, args.max_length)
    after = answers(tuned, tok, system, questions)
    print(f"after:  held-out loss {after_loss:.3f} (perplexity {math.exp(after_loss):.1f})")

    adapter_mb = sum(f.stat().st_size for f in (run / "adapter").glob("*.safetensors")) / 2**20
    report = {
        "writer": args.writer,
        "base_model": args.base,
        "device": torch.cuda.get_device_name(0) if gpu else f"CPU ({os.cpu_count()} threads)",
        "method": result.get("method"),
        "examples_total": len(examples),
        "examples_trained_pool": len(train),
        "held_out": len(held),
        "steps": result["steps"],
        "examples_seen": result["steps"] * cfg.batch_size * cfg.grad_accum,
        "max_length": args.max_length,
        "train_loss": round(result["loss"], 4),
        "train_seconds": round(train_s, 1),
        "seconds_per_step": round(train_s / max(result["steps"], 1), 2),
        "base_load_seconds": round(load_s, 1),
        "held_out_loss_before": round(before_loss, 4),
        "held_out_loss_after": round(after_loss, 4),
        "perplexity_before": round(math.exp(before_loss), 2),
        "perplexity_after": round(math.exp(after_loss), 2),
        "adapter_mb": round(adapter_mb, 1),
        "loss_curve": [(s, round(l, 4), round(t, 1)) for s, l, t in steps_seen if l is not None],
        "answers_before": before,
        "answers_after": after,
    }
    (run / "report.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    lines = [
        f"# {PERSONAS[args.writer][0]} ({args.writer}): adapter training run",
        "",
        f"- Base model: {args.base} · device: {report['device']} · method: {report['method']}",
        f"- Examples: {len(examples)} built, {len(held)} held out (never trained on); {report['steps']} optimiser steps x {cfg.grad_accum} = {report['examples_seen']} examples seen, max {args.max_length} tokens",
        f"- Training: {report['train_seconds']} s ({report['seconds_per_step']} s per step), final training loss {report['train_loss']}",
        f"- Held-out reply loss: {report['held_out_loss_before']} -> {report['held_out_loss_after']} (perplexity {report['perplexity_before']} -> {report['perplexity_after']})",
        f"- Adapter size: {report['adapter_mb']} MB",
        "",
        "| Question | Base model | With the adapter |",
        "|---|---|---|",
    ]
    for b, a in zip(before, after):
        clean = lambda s: s.replace("\n", " / ").replace("|", "/")  # noqa: E731
        lines.append(f"| {b['question']} | {clean(b['answer'])} | {clean(a['answer'])} |")
    (run / "report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"report: {run / 'report.md'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
