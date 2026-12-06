"""ALT's inference server for trained adapters (the inference socket; an NVIDIA GPU, or the processor for small models).

ALT Core calls POST /v1/adapter-chat when a version trained by ALT's trainer (or uploaded by its owner)
speaks, if ADAPTER_INFERENCE_URL points here. The base model is loaded once in 4-bit; each adapter is
fetched from Core once (checked against its SHA-256), cached on disk, and switched in per request.

    uvicorn inference:app --host 127.0.0.1 --port 4600
    (then ALT Core: ADAPTER_INFERENCE_URL=http://127.0.0.1:4600)

On the beta's training PC (owner, 2026-12-06) windows/run-trainer.ps1 runs it and the SSH tunnel makes it reachable
from the server; the PC holds only the trainer key (TRAINER_KEY), which Core then sends. After INFERENCE_IDLE_MINUTES
(default 15) without a request the model leaves the GPU, so a training gets its memory.
"""
from __future__ import annotations

import hashlib
import hmac
import os
import threading
import time

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel

from adapter_file import unpack
from alt_client import AltTrainerClient
from trainer import load_env_file

load_env_file()
SERVICE_KEY = os.environ.get("INTERNAL_SERVICE_KEY", "") or os.environ.get("TRAINER_KEY", "")
# Keys Core may call with: its service key on the same machine, the trainer key on a training PC.
CALLER_KEYS = [k for k in (os.environ.get("INTERNAL_SERVICE_KEY", ""), os.environ.get("TRAINER_KEY", "")) if k]
IDLE_SECONDS = float(os.environ.get("INFERENCE_IDLE_MINUTES", "15")) * 60
CACHE = os.environ.get("ADAPTER_CACHE", os.path.join(os.path.dirname(os.path.abspath(__file__)), ".adapters"))
core = AltTrainerClient(os.environ.get("CORE_URL", "http://127.0.0.1:4000"), SERVICE_KEY, "alt-inference")
app = FastAPI(title="ALT adapter inference")
lock = threading.Lock()  # one generation at a time on one GPU
state: dict = {"base": None, "model": None, "tok": None, "loaded": set(), "used": 0.0}


def unload_when_idle() -> None:
    """Frees the GPU after IDLE_SECONDS without a request (the next request loads the model again, ~30 s)."""
    while True:
        time.sleep(30)
        with lock:
            if state["model"] is not None and time.time() - state["used"] > IDLE_SECONDS:
                import gc

                import torch

                state.update(base=None, model=None, tok=None, loaded=set())
                gc.collect()
                if torch.cuda.is_available():
                    torch.cuda.empty_cache()


threading.Thread(target=unload_when_idle, daemon=True).start()


class Message(BaseModel):
    role: str
    content: str


class ChatIn(BaseModel):
    baseModel: str
    adapterUri: str
    adapterSha256: str
    messages: list[Message]
    temperature: float = 0.7
    maxTokens: int = 450


def adapter_dir(uri: str, sha: str) -> str:
    """Fetches alt://adapters/<sha>.<format> from Core once, checks it, and unpacks it for PEFT."""
    name = uri.removeprefix("alt://adapters/")
    if name != f"{sha}.safetensors":
        raise HTTPException(400, "Only adapters packed by the ALT trainer (.safetensors) can be served here.")
    folder = os.path.join(CACHE, sha)
    if not os.path.exists(os.path.join(folder, "adapter_config.json")):
        raw = core.download_adapter(name)
        if hashlib.sha256(raw).hexdigest() != sha:
            raise HTTPException(502, "The adapter Core sent does not match its fingerprint.")
        os.makedirs(CACHE, exist_ok=True)
        packed = os.path.join(CACHE, name)
        with open(packed, "wb") as f:
            f.write(raw)
        unpack(packed, folder)
    return folder


def model_for(base: str, sha: str, folder: str):
    import torch
    from peft import PeftModel
    from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig

    if state["base"] != base:
        if torch.cuda.is_available():
            quant = BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_quant_type="nf4", bnb_4bit_compute_dtype=torch.float16)
            base_model = AutoModelForCausalLM.from_pretrained(base, quantization_config=quant, device_map="auto")
        else:  # no GPU: full precision on the processor (slow; for small base models such as Qwen2.5-0.5B)
            base_model = AutoModelForCausalLM.from_pretrained(base, torch_dtype=torch.float32)
        state.update(base=base, tok=AutoTokenizer.from_pretrained(base), model=PeftModel.from_pretrained(base_model, folder, adapter_name=sha), loaded={sha})
    elif sha not in state["loaded"]:
        state["model"].load_adapter(folder, adapter_name=sha)
        state["loaded"].add(sha)
    state["model"].set_adapter(sha)
    return state["model"], state["tok"]


@app.get("/health")
def health():
    return {"ok": True, "base": state["base"], "adapters": len(state["loaded"]), "keys": len(CALLER_KEYS)}


@app.post("/v1/adapter-chat")
def adapter_chat(body: ChatIn, x_alt_service_key: str = Header(default="")):
    if not any(hmac.compare_digest(x_alt_service_key, k) for k in CALLER_KEYS):
        raise HTTPException(401, "Service credentials required.")
    import torch

    folder = adapter_dir(body.adapterUri, body.adapterSha256)
    with lock:
        state["used"] = time.time()
        model, tok = model_for(body.baseModel, body.adapterSha256, folder)
        ids = tok.apply_chat_template([m.model_dump() for m in body.messages], add_generation_prompt=True, return_tensors="pt").to(model.device)
        with torch.no_grad():
            out = model.generate(
                ids,
                max_new_tokens=max(16, min(body.maxTokens, 1024)),
                do_sample=body.temperature > 0,
                temperature=max(body.temperature, 0.05),
                top_p=0.9,
                pad_token_id=tok.pad_token_id or tok.eos_token_id,
            )
        state["used"] = time.time()
    new = out[0][ids.shape[1]:]
    return {"text": tok.decode(new, skip_special_tokens=True).strip(), "tokensIn": int(ids.shape[1]), "tokensOut": int(new.shape[0])}
