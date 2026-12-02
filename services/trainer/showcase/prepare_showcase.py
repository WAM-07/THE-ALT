"""Prepares the showcase AIs' training material: public-domain works from Project Gutenberg.

The owner's decision (2026-12-02): to show style replication without anyone's private data, ALT's showcase
AIs are trained on writers whose works are in the public domain. This script downloads the texts (with
Gutenberg's mirrors as fallbacks), removes Gutenberg's licence header and footer, cuts out the chosen works,
and writes them as ALT dataset files under `.data/showcase/<writer>/`:

  style.txt          ~12,000 characters of characteristic writing (uploaded as "communication style":
                     ALT's style-match model and the trainer's voice examples use it)
  NN-<work>.txt      the works, in parts of at most 190,000 characters (ALT's limit for a text item is
                     200,000), uploaded as "knowledge": the trainer turns their dialogue into
                     prompt/reply pairs and their prose into passages (services/trainer/dataset.py)
  manifest.json      sources, licence note, SHA-256 of every file

Run once (no GPU, no ML libraries):  python showcase/prepare_showcase.py
`scripts/seed-showcase.mjs` then uploads the files to the showcase AIs.
"""
from __future__ import annotations

import hashlib
import json
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / ".data" / "showcase"
MIRRORS = [
    "https://www.gutenberg.org/cache/epub/{id}/pg{id}.txt",
    "https://gutenberg.pglaf.org/cache/epub/{id}/pg{id}.txt",
    "https://aleph.gutenberg.org/cache/epub/{id}/pg{id}.txt",
]
PART = 190_000
STYLE = 12_000

# Each writer: Gutenberg book, the works to keep (titles exactly as they head the work in the file; None = the
# whole book from `start`), and where the characteristic style sample starts.
WRITERS = {
    "shakespeare": {
        "book": 100,
        "works": [
            "THE SONNETS",
            "THE TRAGEDY OF HAMLET, PRINCE OF DENMARK",
            "THE TRAGEDY OF ROMEO AND JULIET",
            "MUCH ADO ABOUT NOTHING",
            "TWELFTH NIGHT; OR, WHAT YOU WILL",
            "THE TRAGEDY OF MACBETH",
        ],
        "style_from": "THE SONNETS",
    },
    "austen": {"book": 1342, "start": "It is a truth universally acknowledged", "style_from": "It is a truth universally acknowledged"},
    "holmes": {"book": 1661, "start": "To Sherlock Holmes she is always", "style_from": "To Sherlock Holmes she is always"},
    "wilde": {"book": 844, "start": "FIRST ACT", "style_from": "FIRST ACT"},
}


def download(book: int) -> str:
    cache = OUT / "raw" / f"pg{book}.txt"
    if cache.exists() and cache.stat().st_size > 10_000:
        return cache.read_text(encoding="utf-8")
    cache.parent.mkdir(parents=True, exist_ok=True)
    last = None
    for url in MIRRORS:
        try:
            req = urllib.request.Request(url.format(id=book), headers={"User-Agent": "ALT-showcase-prep"})
            with urllib.request.urlopen(req, timeout=120) as res:
                text = res.read().decode("utf-8")
            if "*** START OF" in text:  # not a maintenance page
                cache.write_text(text, encoding="utf-8")
                return text
        except Exception as err:  # try the next mirror
            last = err
    raise SystemExit(f"Could not download Gutenberg book {book} from any mirror ({last}).")


def body(text: str) -> str:
    """The book without Gutenberg's header and licence footer."""
    start = re.search(r"\*\*\* START OF .*?\*\*\*", text)
    end = re.search(r"\*\*\* END OF .*?\*\*\*", text)
    return text[start.end() if start else 0 : end.start() if end else len(text)].replace("\r\n", "\n").strip()


def heading_index(text: str, title: str) -> int:
    """Where a work starts: its title on a line of its own, not indented (the contents list is indented)."""
    m = re.search(rf"(?m)^{re.escape(title)}\s*$", text)
    if not m:
        raise SystemExit(f"Could not find the work {title!r}.")
    return m.start()


def works_of(text: str, titles: list[str]) -> list[tuple[str, str]]:
    # Every unindented upper-case line that is also in the contents list is a work's heading.
    contents = {line.strip() for line in text[:20_000].splitlines() if line.startswith((" ", "\t")) and line.strip().isupper()}
    starts = sorted(m.start() for m in re.finditer(r"(?m)^([A-Z][A-Z ,;’'\-:]+)\s*$", text) if m.group(1).strip() in contents)
    out = []
    for title in titles:
        i = heading_index(text, title)
        later = [s for s in starts if s > i]
        out.append((title, text[i : later[0] if later else len(text)].strip()))
    return out


def parts(text: str, size: int = PART) -> list[str]:
    """Pieces of at most `size` characters, cut between paragraphs."""
    out, current = [], ""
    for para in text.split("\n\n"):
        if current and len(current) + len(para) + 2 > size:
            out.append(current)
            current = para
        else:
            current = f"{current}\n\n{para}" if current else para
    if current:
        out.append(current)
    return out


def slug(title: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:40]


def main() -> None:
    only = set(sys.argv[1:])
    for key, spec in WRITERS.items():
        if only and key not in only:
            continue
        text = body(download(spec["book"]))
        folder = OUT / key
        folder.mkdir(parents=True, exist_ok=True)
        for old in folder.glob("*.txt"):
            old.unlink()
        works = works_of(text, spec["works"]) if "works" in spec else [(f"book-{spec['book']}", text[text.index(spec["start"]) :])]
        files = {}
        n = 0
        for title, work in works:
            for k, piece in enumerate(parts(work)):
                n += 1
                name = f"{n:02d}-{slug(title)}{f'-{k + 1}' if len(work) > PART else ''}.txt"
                (folder / name).write_text(piece, encoding="utf-8")
                files[name] = piece
        style_start = text.index(spec["style_from"])
        style = text[style_start : style_start + STYLE]
        style = style[: style.rfind("\n\n")] if "\n\n" in style else style
        (folder / "style.txt").write_text(style, encoding="utf-8")
        files["style.txt"] = style
        manifest = {
            "writer": key,
            "source": f"Project Gutenberg eBook #{spec['book']} (https://www.gutenberg.org/ebooks/{spec['book']})",
            "licence": "Public domain in the USA and Pakistan (author died more than 70 years ago); Gutenberg's header, footer and trademark removed as its licence requires for redistribution of the text alone.",
            "files": {name: {"chars": len(t), "sha256": hashlib.sha256(t.encode("utf-8")).hexdigest()} for name, t in files.items()},
        }
        (folder / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
        print(f"{key}: {len(files)} files, {sum(len(t) for t in files.values()):,} characters -> {folder}")


if __name__ == "__main__":
    main()
