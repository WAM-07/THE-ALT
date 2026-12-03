"""Prepares the showcase AIs' training material: public-domain works from Project Gutenberg (and, for Iqbal,
the Internet Archive and Urdu Wikisource).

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

Run once (no GPU, no ML libraries):  python showcase/prepare_showcase.py [writer ...]   (e.g. iqbal)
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
    # Allama Muhammad Iqbal (1877-1938): his own prose in English, his Persian poem in Nicholson's 1920
    # translation, and his Urdu poems as published on Urdu Wikisource. Built by `iqbal_works()`.
    "iqbal": {"custom": True},
}

ARCHIVE = "https://archive.org/download/{id}/{file}"
RECONSTRUCTION = ("dli.ministry.19661", "E01934_The_Reconstruction_of_Religious_Thought_In_Islam_djvu.txt")
WIKISOURCE = "https://ur.wikisource.org/w/api.php"
URDU_POEMS = 400  # at most this many poems (the search finds Iqbal's poems by the author field of their header)


def fetch(url: str, cache_name: str) -> str:
    cache = OUT / "raw" / cache_name
    if cache.exists() and cache.stat().st_size > 1_000:
        return cache.read_text(encoding="utf-8")
    cache.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers={"User-Agent": "ALT-showcase-prep"})
    with urllib.request.urlopen(req, timeout=120) as res:
        text = res.read().decode("utf-8")
    cache.write_text(text, encoding="utf-8")
    return text


def reconstruction() -> str:
    """Iqbal's six lectures (Oxford University Press, 1934), from the Digital Library of India scan's OCR:
    running page headers and page numbers removed, words split across lines joined, then paragraphs of a few
    sentences (the scan's text has no paragraph marks)."""
    raw = fetch(ARCHIVE.format(id=RECONSTRUCTION[0], file=RECONSTRUCTION[1]), "iqbal-reconstruction-1934.txt")
    raw = raw.replace("\r\n", "\n")
    text = raw[raw.index("PREFACE") : raw.rindex("INDEX")]
    header = re.compile(r"^\s*(\d+\s+)?[A-Z][\w ,.'—-]{3,60}?(\s+\d+)?\s*$")
    keep = []
    for line in text.split("\n"):
        s = line.strip()
        if not s or re.fullmatch(r"[\d\s.]+", s):
            continue
        # A running header is a short line with a page number before or after it, and no full stop inside.
        if header.match(s) and re.search(r"(^\d+\s)|(\s\d+$)", s) and len(s) < 70:
            continue
        keep.append(s)
    flat = re.sub(r"(\w)- (\w)", r"\1\2", " ".join(keep))
    flat = re.sub(r"\s+", " ", flat)
    sentences = re.split(r"(?<=[.?!])\s+(?=[A-Z‘“])", flat)
    paras, current = [], ""
    for sent in sentences:
        if current and len(current) + len(sent) > 650:
            paras.append(current)
            current = sent
        else:
            current = f"{current} {sent}".strip()
    if current:
        paras.append(current)
    return "\n\n".join(paras)


def secrets_of_the_self() -> str:
    """Asrar-i Khudi (1915) in R. A. Nicholson's translation (Gutenberg #57317): the poem itself, from the
    Prologue to the end, without the translator's introduction, line numbers or footnotes."""
    text = body(download(57317))
    text = text[heading_index(text, "PROLOGUE") : heading_index(text, "THE END")]
    out, footnote = [], False
    for line in text.split("\n"):
        if re.match(r"^\[\d+\]", line):
            footnote = True
        if footnote:
            footnote = bool(line.strip())
            continue
        line = re.sub(r"\[\d+\]", "", line)
        line = re.sub(r"\s{2,}\d+\s*$", "", line).rstrip()
        if line.startswith("      ") and out and out[-1].strip():  # a long verse line continued
            out[-1] += " " + line.strip()
        else:
            out.append(line.strip())
    return re.sub(r"\n{3,}", "\n\n", "\n".join(out)).strip()


def urdu_poems() -> str:
    """Iqbal's Urdu poems on Urdu Wikisource (marked {{PD-Pakistan}}): each poem with its title."""
    import json as _json
    import urllib.parse

    titles: list[str] = []
    offset = 0
    while len(titles) < URDU_POEMS:
        q = urllib.parse.urlencode({"action": "query", "list": "search", "srsearch": 'insource:"محمد اقبال"', "srlimit": 50, "sroffset": offset, "format": "json"})
        page = _json.loads(fetch(f"{WIKISOURCE}?{q}", f"iqbal-wikisource-search-{offset}.json"))
        titles += [p["title"] for p in page["query"]["search"]]
        if "continue" not in page:
            break
        offset = page["continue"]["sroffset"]
    poems = []
    for i in range(0, min(len(titles), URDU_POEMS), 50):
        batch = titles[i : i + 50]
        q = urllib.parse.urlencode({"action": "query", "titles": "|".join(batch), "prop": "revisions", "rvprop": "content", "rvslots": "main", "format": "json"})
        pages = _json.loads(fetch(f"{WIKISOURCE}?{q}", f"iqbal-wikisource-pages-{i}.json"))["query"]["pages"]
        for p in sorted(pages.values(), key=lambda p: batch.index(p["title"]) if p["title"] in batch else 0):
            src = (p.get("revisions") or [{}])[0].get("slots", {}).get("main", {}).get("*", "")
            if not re.search(r"author\s*=\s*محمد اقبال", src) or "PD-Pakistan" not in src:
                continue
            for verse in re.findall(r"<poem[^>]*>(.*?)</poem>", src, flags=re.S):
                lines = [re.sub(r"<[^>]+>|\{\{[^}]*\}\}|'''|''", "", l).strip() for l in verse.strip().split("\n")]
                poem = "\n".join(l for l in lines if l)
                if len(poem) > 40:
                    poems.append(f"{re.sub(r' *\(محمد اقبال\)', '', p['title'])}\n\n{poem}")
    return "\n\n\n".join(poems)


def iqbal_works() -> list[tuple[str, str]]:
    return [
        ("secrets-of-the-self", secrets_of_the_self()),
        ("reconstruction-of-religious-thought", reconstruction()),
        ("urdu-poems", urdu_poems()),
    ]


SOURCES = {
    "iqbal": (
        "Project Gutenberg eBook #57317 (The Secrets of the Self, tr. R. A. Nicholson, 1920); Internet Archive "
        f"{RECONSTRUCTION[0]} (The Reconstruction of Religious Thought in Islam, Oxford University Press, 1934); "
        "Urdu Wikisource (ur.wikisource.org), poems with author 'محمد اقبال' marked {{PD-Pakistan}}",
        "Iqbal died in 1938 and Nicholson in 1945: their works are in the public domain in Pakistan (life + 50 years) and "
        "in life + 70 countries; the 1920 translation is public domain in the USA. The 1934 lectures are used for this "
        "academic showcase from the Digital Library of India scan.",
    ),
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
        folder = OUT / key
        folder.mkdir(parents=True, exist_ok=True)
        for old in folder.glob("*.txt"):
            old.unlink()
        if spec.get("custom"):
            works = iqbal_works()
            text = works[0][1]
            spec = {**spec, "style_from": works[0][1][:40]}
        else:
            text = body(download(spec["book"]))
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
        source, licence = SOURCES.get(key) or (
            f"Project Gutenberg eBook #{spec['book']} (https://www.gutenberg.org/ebooks/{spec['book']})",
            "Public domain in the USA and Pakistan (author died more than 70 years ago); Gutenberg's header, footer and trademark removed as its licence requires for redistribution of the text alone.",
        )
        manifest = {
            "writer": key,
            "source": source,
            "licence": licence,
            "files": {name: {"chars": len(t), "sha256": hashlib.sha256(t.encode("utf-8")).hexdigest()} for name, t in files.items()},
        }
        (folder / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
        print(f"{key}: {len(files)} files, {sum(len(t) for t in files.values()):,} characters -> {folder}")


if __name__ == "__main__":
    main()
