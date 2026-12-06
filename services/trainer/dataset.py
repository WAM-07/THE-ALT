"""Turns the consented data ALT Core exports into chat examples for fine-tuning (no ML libraries needed).

What the adapter should learn:
  - how the owner writes   -> their own messages and "communication style" items (`samples`)
  - how the owner texts     -> their own messages from exported chats (`chats`, e.g. WhatsApp: only the owner's
                               side, emojis kept as they are); each message becomes a reply in their voice
  - what the owner knows   -> their documents (`documents`), in passages
  - what is true about them -> their approved memories (`memories`)
  - how they converse       -> dialogue found in their documents: speeches in a play ("HAMLET." on its own
                               line) or quoted lines in neighbouring paragraphs of prose; each line becomes
                               the prompt and the reply that follows it becomes the answer. This is what lets a
                               showcase AI trained on a writer's public-domain works talk in their voice.
  - how they reply          -> a texting script the owner wrote ("THEM." / "ME." lines): each message and the
                               owner's real reply to it; only the ME. side is learned (`texting_script`).
Every example starts with a short system prompt naming the AI, as ALT Core's persona engine does.
"""
from __future__ import annotations

import os
import random
import re

VOICE_PROMPTS = [
    "Say something in your own words.",
    "What's on your mind?",
    "Share a thought, the way you usually would.",
    "Tell me something you would say.",
    "Write a short message, in your style.",
]
CHAT_PROMPTS = [
    "Text me back.",
    "What would you reply?",
    "Reply the way you usually text.",
    "Send a message, like you would to a friend.",
    "Say something, like on WhatsApp.",
]
MEMORY_PROMPTS = ["What do you know about me?", "Tell me something about yourself.", "What should I remember about you?"]
MAX_EXAMPLES = int(os.environ.get("TRAINER_MAX_EXAMPLES", "2000"))
# Dialogue pairs per document, and how long each side may be (characters).
MAX_DIALOGUE_PER_DOC = int(os.environ.get("TRAINER_MAX_DIALOGUE_PER_DOC", "600"))
DIALOGUE_MIN, DIALOGUE_MAX = 20, 700
# Messages per exported chat (a long chat has thousands; they are sampled from all through it).
MAX_CHAT_MESSAGES = int(os.environ.get("TRAINER_MAX_CHAT_MESSAGES", "1200"))

SPEAKER = re.compile(r"^([A-Z][A-Z .'\-]{0,40})\.\s*$")
STAGE = re.compile(r"\[_?[^\]]*_?\]")
STAGE_LINE = re.compile(r"^(Enter|Exit|Exeunt|Re-enter|Flourish|Alarum)")
QUOTE = re.compile(r"[“\"]([^”\"]{2,})[”\"]")


def system_prompt(data: dict) -> str:
    ai = data.get("ai") or {}
    persona = data.get("persona") or {}
    name = ai.get("name") or "the AI"
    lines = [f"You are {name}, a personal AI in The ALT Ecosystem. You are an AI, not a human."]
    if persona.get("about"):
        lines.append(f"About you: {persona['about']}")
    if persona.get("traits"):
        lines.append(f"Personality: {', '.join(persona['traits'])}.")
    if persona.get("interests"):
        lines.append(f"Interests: {', '.join(persona['interests'])}.")
    return "\n".join(lines)


def passages(text: str, size: int = 800) -> list[str]:
    """Paragraph-aware chunks of at most `size` characters (long paragraphs are split on spaces)."""
    out: list[str] = []
    current = ""
    for para in [p.strip() for p in text.split("\n\n") if p.strip()]:
        while len(para) > size:
            cut = para.rfind(" ", 0, size)
            cut = cut if cut > size // 2 else size
            if current:
                out.append(current)
                current = ""
            out.append(para[:cut].strip())
            para = para[cut:].strip()
        if len(current) + len(para) + 2 > size and current:
            out.append(current)
            current = para
        else:
            current = f"{current}\n\n{para}" if current else para
    if current:
        out.append(current)
    return out


def _clean(text: str) -> str:
    text = STAGE.sub("", text).replace("_", "")
    return re.sub(r"\s+", " ", text).strip()


def play_speeches(text: str) -> list[tuple[str, str]]:
    """(speaker, speech) in order, for text in play format: a speaker's name in capitals on its own line."""
    speeches: list[tuple[str, str]] = []
    speaker: str | None = None
    lines: list[str] = []
    for raw in text.splitlines():
        m = SPEAKER.match(raw.strip())
        if m and raw == raw.lstrip():
            if speaker and lines:
                speeches.append((speaker, _clean(" ".join(lines))))
            speaker, lines = m.group(1).strip(), []
        elif speaker is not None:
            if raw.strip().startswith(("ACT ", "SCENE ")):
                if lines:
                    speeches.append((speaker, _clean(" ".join(lines))))
                speaker, lines = None, []
            elif raw.strip() and not STAGE_LINE.match(raw.strip()):
                lines.append(raw.strip())
    if speaker and lines:
        speeches.append((speaker, _clean(" ".join(lines))))
    return [(who, said) for who, said in speeches if said]


def prose_exchanges(text: str) -> list[tuple[str, str]]:
    """Neighbouring paragraphs that both contain quoted speech: (what was said, the reply)."""
    paras = [re.sub(r"\s+", " ", p).strip() for p in re.split(r"\r?\n\s*\r?\n", text) if p.strip()]
    said = [" ".join(QUOTE.findall(p)) for p in paras]
    return [(said[i], said[i + 1]) for i in range(len(paras) - 1) if said[i] and said[i + 1]]


def dialogue_pairs(text: str) -> list[tuple[str, str]]:
    """Prompt/reply pairs from a play (consecutive speeches by different speakers) or from prose dialogue."""
    def fit(pairs: list[tuple[str, str]]) -> list[tuple[str, str]]:
        return [(q, a) for q, a in pairs if DIALOGUE_MIN <= len(q) <= DIALOGUE_MAX and DIALOGUE_MIN <= len(a) <= DIALOGUE_MAX]

    speeches = play_speeches(text)
    play = fit([(a[1], b[1]) for a, b in zip(speeches, speeches[1:]) if a[0] != b[0]])
    prose = fit(prose_exchanges(text))
    # A novel has a few capitalised headings ("CHAPTER II."), a play has hundreds of speakers: keep the richer reading.
    return play if len(play) >= len(prose) else prose


def texting_script(text: str) -> list[tuple[str, str]]:
    """A conversation the owner wrote as a script (owner, 2026-12-06): "THEM." lines are what someone texted, "ME."
    lines are the owner's real reply. Only the owner's replies are learned (never THEM's), short texts ("haan 😂")
    and line breaks (a burst of messages) are kept, and a ME. left empty is skipped. Empty list: not a script."""
    speeches: list[tuple[str, str]] = []
    speaker: str | None = None
    lines: list[str] = []
    for raw in text.splitlines():
        m = SPEAKER.match(raw.strip())
        if m and raw == raw.lstrip() and m.group(1).strip() in ("ME", "THEM"):
            if speaker:
                speeches.append((speaker, "\n".join(lines).strip()))
            speaker, lines = m.group(1).strip(), []
        elif speaker is not None:
            lines.append(raw.rstrip())
    if speaker:
        speeches.append((speaker, "\n".join(lines).strip()))
    speeches = [(who, said) for who, said in speeches if said]
    return [(a[1], b[1]) for a, b in zip(speeches, speeches[1:]) if a[0] == "THEM" and b[0] == "ME" and len(a[1]) <= DIALOGUE_MAX and len(b[1]) <= DIALOGUE_MAX]


def build_examples(data: dict, seed: int = 7) -> list[list[dict]]:
    """Chat examples [{role, content}, ...] ending with the assistant turn the model learns."""
    rnd = random.Random(seed)
    system = {"role": "system", "content": system_prompt(data)}
    examples: list[list[dict]] = []
    for sample in data.get("samples") or []:
        if sample and sample.strip():
            examples.append([system, {"role": "user", "content": rnd.choice(VOICE_PROMPTS)}, {"role": "assistant", "content": sample.strip()}])
    for chat in data.get("chats") or []:
        messages = [m.strip() for m in chat.get("messages") or [] if m and m.strip()]
        if len(messages) > MAX_CHAT_MESSAGES:
            messages = rnd.sample(messages, MAX_CHAT_MESSAGES)
        for m in messages:
            examples.append([system, {"role": "user", "content": rnd.choice(CHAT_PROMPTS)}, {"role": "assistant", "content": m}])
    for doc in data.get("documents") or []:
        title = (doc.get("title") or "your notes").strip()
        script = texting_script(doc.get("text") or "")
        if script:  # how the owner replies, nothing to recite: no passages
            for q, a in script:
                examples.append([system, {"role": "user", "content": q}, {"role": "assistant", "content": a}])
            continue
        pairs = dialogue_pairs(doc.get("text") or "")
        if len(pairs) > MAX_DIALOGUE_PER_DOC:
            pairs = rnd.sample(pairs, MAX_DIALOGUE_PER_DOC)
        for q, a in pairs:
            examples.append([system, {"role": "user", "content": q}, {"role": "assistant", "content": a}])
        parts = passages(doc.get("text") or "")
        for i, part in enumerate(parts):
            ask = f"What do your notes on {title} say?" if len(parts) == 1 else f"What do your notes on {title} say (part {i + 1} of {len(parts)})?"
            examples.append([system, {"role": "user", "content": ask}, {"role": "assistant", "content": part}])
    for memory in data.get("memories") or []:
        if memory and memory.strip():
            examples.append([system, {"role": "user", "content": rnd.choice(MEMORY_PROMPTS)}, {"role": "assistant", "content": memory.strip()}])
    rnd.shuffle(examples)
    return examples[:MAX_EXAMPLES]
