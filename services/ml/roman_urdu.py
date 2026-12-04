"""Roman Urdu moderation (Module 16): abuse written in Urdu with Latin letters ("tu pagal hai"), which the English
toxicity model cannot read.

Data: RUHSOLD, Rizwan, Shakeel and Karim (EMNLP 2020), "Hate-Speech and Offensive Language Detection in Roman Urdu":
10,012 tweets labelled by experts, MIT licence, from github.com/haroonshakeel/roman_urdu_hate_speech at a pinned
commit (SHA-256 checked). Train 7,208 / validation 800 / test 2,002, as the authors split them.

Model: TF-IDF on character 2-5-grams (spelling varies a lot in Roman Urdu: "nahi", "nai", "nahin") and word 1-2-grams,
then logistic regression. Two models: offensive or normal (task 1), and, for offensive text, which kind (task 2:
abusive, religious hate, sexism, profane). CPU only, trains in seconds, so it is trained at setup from the pinned data
(`python models.py`) instead of being downloaded; the trained file is written by this code and never fetched.

A text is sent to this model only when it looks like Roman Urdu (`looks_roman_urdu`), so English keeps the English
model alone. Thresholds are tuned on the validation split; the test split is used once, for the reported numbers
(`docs/report-log/results/roman-urdu-eval.json`).

    python roman_urdu.py      (from services/ml, in its virtualenv): download, train, evaluate, print the tables
"""
import hashlib
import json
import pickle
import re
import time
import urllib.request
from pathlib import Path

import numpy as np

COMMIT = 'f2f66aa38f59c71254fae57649ada9aeb5d9d1bd'
RAW = 'https://raw.githubusercontent.com/haroonshakeel/roman_urdu_hate_speech/{commit}/{file}'
FILES = {
    'task_1_train.tsv': '6236116609a80aaf6b9c7fab8f8d236b148d4638c6255a178c0d79d7766aa3b4',
    'task_1_validation.tsv': 'eff8a097b0d8974bec2158b8e0512b43537cbf796c828ca64fd3841fc8dee0cb',
    'task_1_test.tsv': 'c08a90dd63e35a0eb3737c90f7bc09917b2832e56ffab8b37fff89499a419fe2',
    'task_2_train.tsv': '936bbb67990f6e19e136ecde7f313b3acf266ce50824deebb06a6513dc9341be',
    'task_2_test.tsv': '09e90a3a59dfaef64a4a4debd105254ecd1749312a1a6b275d7377c73ea5b8ca',
    'Hate_Words_RomanUrdu_Lower.txt': 'e5f4dc926eb2301dbf207e44c6ea8e57a563a25b36eea415423d074e4b3d09c4',
}
SOURCE = 'RUHSOLD Roman Urdu (Rizwan et al., EMNLP 2020; MIT), TF-IDF + logistic regression'
VERSION = 'v1'
SEED = 42

# Task 2 labels and what they mean in ALT (severe = identity-based hate, as in the English model).
KINDS = {0: ('toxic', 'insult'), 2: ('severe', 'hate'), 3: ('severe', 'hate'), 4: ('toxic', 'obscenity')}
KIND_NAMES = {0: 'abusive', 2: 'religious_hate', 3: 'sexism', 4: 'profane'}

# Common Roman Urdu words that are not English words (so "to", "in", "me", "is", "the" are left out on purpose).
MARKERS = set('''
hai hain nahi nahin nai nhi kya kyun kyu kyon kiun ka ki ke ko se sy mein mai mujhe mujhy mujh
tum tu tera teri tere tumhara tumhari tumhare aap ap apka apki apke apna apni apne mera meri mere yeh ye woh wo voh
kar karo kr krna karna karta karti karte kiya raha rahi rahe thi thay hoga hogi honge hota hoti hote hoon
bhi aur ab abhi kaise kese kaisa kuch kch sab bohat bahut bht bohot acha accha achha theek thik yaar yar bhai bhai
behen bhen jao jaa ja dekho dekh bas sirf logon kaun kon agar magar lekin phir wala wali hum
humara hamara unka uska iska inka unki uski iski liye lye sath saath kab kahan kahaan idhar udhar chalo haan
jee ji kyunke kyunki bilkul sahi galat ghalat pata pta samajh smjh baat pyar pyaar zindagi khuda
insha inshallah mashallah shukriya shukria meherbani aaj parso subah shaam raat din waqt zara thora thoda zyada
ziada kam bara bari chota choti chote larka larki larkay larkiyan aurat mard bacha bachay bache ghar kaam paisa
paise pagal ullu gadha kutta kutte kutti kamina kameena kamine harami haramkhor besharam badtameez jahil bakwas
'''.split())
# Words of the abusive list that are also English (names, ordinary words).
ENGLISH = {'randy', 'chora', 'pretty'}
TOKEN = re.compile(r"[a-z]+")
URDU_SCRIPT = re.compile(r'[؀-ۿ]')


def data_dir(root: Path) -> Path:
    return root / 'roman-urdu-data' / COMMIT[:12]


def fetch(root: Path, log=print) -> Path:
    """Downloads the dataset files once (pinned commit) and checks their SHA-256."""
    folder = data_dir(root)
    folder.mkdir(parents=True, exist_ok=True)
    for name, digest in FILES.items():
        target = folder / name
        if not (target.exists() and hashlib.sha256(target.read_bytes()).hexdigest() == digest):
            log(f'downloading RUHSOLD: {name}')
            with urllib.request.urlopen(RAW.format(commit=COMMIT, file=name), timeout=120) as r:
                body = r.read()
            if hashlib.sha256(body).hexdigest() != digest:
                raise RuntimeError(f'{name}: SHA-256 does not match the pinned file')
            target.write_bytes(body)
    return folder


def read_tsv(path: Path) -> tuple[list[str], list[int]]:
    texts, labels = [], []
    for line in path.read_text(encoding='utf8').splitlines():
        if '\t' not in line:
            continue
        text, label = line.rsplit('\t', 1)
        if label.strip().isdigit():
            texts.append(text.strip())
            labels.append(int(label))
    return texts, labels


def hate_words(folder: Path) -> set[str]:
    """Single abusive words from the authors' list (length 5+, so short ambiguous ones like "bc" are left out).

    Only its abusive part: the list goes on with identity terms and English words ("hindu", "girls", "bitch"), which
    start at "raped" in the pinned file and would send ordinary English to this model."""
    words = set()
    for line in (folder / 'Hate_Words_RomanUrdu_Lower.txt').read_text(encoding='utf8').splitlines():
        w = line.strip().lower()
        if w == 'raped':
            break
        if w and not w.startswith('_') and ' ' not in w and len(w) >= 5 and w.isalpha() and w not in ENGLISH:
            words.add(w)
    return words


def looks_roman_urdu(text: str, extra: set[str] = frozenset()) -> bool:
    """Two Roman Urdu words, or one in a short text, or one abusive word from the list. Urdu script is not Roman."""
    if URDU_SCRIPT.search(text):
        return False
    tokens = TOKEN.findall(text.lower())
    if not tokens:
        return False
    hits = sum(1 for t in tokens if t in MARKERS)
    if hits >= 2 or (hits == 1 and len(tokens) <= 4):
        return True
    return any(t in extra for t in tokens)


def _vectorizer():
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.pipeline import FeatureUnion
    return FeatureUnion([
        ('chars', TfidfVectorizer(analyzer='char_wb', ngram_range=(2, 5), min_df=2, sublinear_tf=True, lowercase=True, max_features=150_000)),
        ('words', TfidfVectorizer(analyzer='word', ngram_range=(1, 2), min_df=2, sublinear_tf=True, lowercase=True, token_pattern=r'(?u)\b\w+\b')),
    ])


def _pipeline(c: float):
    from sklearn.linear_model import LogisticRegression
    from sklearn.pipeline import Pipeline
    return Pipeline([('tfidf', _vectorizer()), ('clf', LogisticRegression(C=c, max_iter=2000, class_weight='balanced', random_state=SEED))])


def train(root: Path, log=print) -> dict:
    """Trains both models, tunes the thresholds on the validation split, evaluates once on the test split."""
    from sklearn.metrics import f1_score, precision_recall_fscore_support
    folder = fetch(root, log)
    x1, y1 = read_tsv(folder / 'task_1_train.tsv')
    xv, yv = read_tsv(folder / 'task_1_validation.tsv')
    xt, yt = read_tsv(folder / 'task_1_test.tsv')
    off = lambda ys: np.array([1 if y == 0 else 0 for y in ys])  # task 1: 0 = abusive/offensive, 1 = normal
    t0 = time.time()

    # 1. Offensive or not: choose C on validation (macro F1 at 0.5).
    best = None
    for c in (1.0, 3.0, 10.0):
        m = _pipeline(c).fit(x1, off(y1))
        f1 = f1_score(off(yv), (m.predict_proba(xv)[:, 1] >= 0.5).astype(int), average='macro')
        log(f'  C={c}: validation macro F1 {f1:.3f}')
        if best is None or f1 > best[0]:
            best = (f1, c, m)
    _, c, coarse = best
    pv = coarse.predict_proba(xv)[:, 1]
    # "toxic" blocks a post, so it needs high precision: the lowest threshold with precision >= 0.93 on validation.
    toxic_at = 0.8
    for t in np.arange(0.5, 0.96, 0.01):
        p, r, _, _ = precision_recall_fscore_support(off(yv), (pv >= t).astype(int), average='binary', zero_division=0)
        if p >= 0.93:
            toxic_at = round(float(t), 2)
            break
    # "mild" only asks a private sender to confirm, so it starts lower.
    mild_at = round(max(0.3, toxic_at - 0.15), 2)

    # 2. Which kind (only offensive tweets of task 2).
    x2, y2 = read_tsv(folder / 'task_2_train.tsv')
    keep = [i for i, y in enumerate(y2) if y != 1]
    fine = _pipeline(c).fit([x2[i] for i in keep], [y2[i] for i in keep])

    bundle = {'coarse': coarse, 'fine': fine, 'toxic_at': toxic_at, 'mild_at': mild_at, 'c': c, 'commit': COMMIT}

    # 3. The test split, once.
    pt = coarse.predict_proba(xt)[:, 1]
    yt_off = off(yt)
    report = {'source': SOURCE, 'commit': COMMIT, 'train': len(x1), 'validation': len(xv), 'test': len(xt), 'C': c,
              'thresholds': {'toxic': toxic_at, 'mild': mild_at}, 'seconds': round(time.time() - t0, 1)}
    for name, t in (('at_0.5', 0.5), ('block_at_toxic', toxic_at), ('warn_at_mild', mild_at)):
        pred = (pt >= t).astype(int)
        p, r, f, _ = precision_recall_fscore_support(yt_off, pred, average='binary', zero_division=0)
        report[name] = {'threshold': t, 'precision': round(float(p), 3), 'recall': round(float(r), 3), 'f1': round(float(f), 3),
                        'macro_f1': round(float(f1_score(yt_off, pred, average='macro')), 3),
                        'accuracy': round(float((pred == yt_off).mean()), 3)}
    x2t, y2t = read_tsv(folder / 'task_2_test.tsv')
    keep_t = [i for i, y in enumerate(y2t) if y != 1]
    pred_kind = fine.predict([x2t[i] for i in keep_t])
    true_kind = [y2t[i] for i in keep_t]
    per = precision_recall_fscore_support(true_kind, pred_kind, labels=[0, 2, 3, 4], zero_division=0)
    report['kind'] = {'macro_f1': round(float(f1_score(true_kind, pred_kind, average='macro')), 3),
                      'per_label': {KIND_NAMES[l]: {'precision': round(float(per[0][i]), 3), 'recall': round(float(per[1][i]), 3),
                                                    'f1': round(float(per[2][i]), 3), 'support': int(per[3][i])}
                                    for i, l in enumerate([0, 2, 3, 4])}}
    # 4. The language gate: how much Roman Urdu it lets through (the test tweets).
    words = hate_words(folder)
    gate = np.array([looks_roman_urdu(t, words) for t in xt])
    report['gate_test_tweets'] = round(float(gate.mean()), 3)
    # End to end, as ALT runs it: an abusive test tweet is caught only if the gate passes it and the model blocks it.
    caught = gate & (pt >= toxic_at)
    report['end_to_end'] = {'abusive_caught': round(float(caught[yt_off == 1].mean()), 3),
                            'normal_blocked': round(float(caught[yt_off == 0].mean()), 3)}
    bundle['hate_words'] = sorted(words)
    bundle['report'] = report
    return bundle


def model_path(root: Path) -> Path:
    return root / 'roman-urdu' / f'{COMMIT[:12]}-{VERSION}' / 'model.pkl'


def ensure(root: Path, log=print) -> Path:
    """Trains once (seconds) from the pinned data and keeps the result under MODEL_DIR."""
    path = model_path(root)
    if not path.exists():
        log('training the Roman Urdu moderation model (RUHSOLD)…')
        bundle = train(root, log)
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix('.part')
        with open(tmp, 'wb') as f:
            pickle.dump(bundle, f)
        tmp.replace(path)
        (path.parent / 'report.json').write_text(json.dumps(bundle['report'], indent=2))
    return path


class RomanUrdu:
    """The trained models, loaded once by the ML service."""

    def __init__(self, root: Path):
        # Our own file, written by ensure() above on this machine; never downloaded.
        with open(ensure(root), 'rb') as f:
            b = pickle.load(f)
        self.coarse, self.fine = b['coarse'], b['fine']
        self.toxic_at, self.mild_at = b['toxic_at'], b['mild_at']
        self.words = set(b['hate_words'])
        self.report = b['report']

    def applies(self, text: str) -> bool:
        return looks_roman_urdu(text, self.words)

    def classify(self, texts: list[str]) -> list[dict]:
        """Per text: level (none | mild | toxic | severe), categories and scores, like the English model."""
        p = self.coarse.predict_proba(texts)[:, 1]
        kinds = self.fine.predict_proba(texts)
        labels = list(self.fine.classes_)
        out = []
        for prob, row in zip(p, kinds):
            kind = labels[int(np.argmax(row))]
            scores = {'roman_urdu_offensive': round(float(prob), 4)}
            scores.update({f'roman_urdu_{KIND_NAMES[l]}': round(float(row[i] * prob), 4) for i, l in enumerate(labels)})
            if prob >= self.toxic_at:
                level, category = KINDS[kind]
                out.append({'level': level, 'categories': [category], 'scores': scores})
            elif prob >= self.mild_at:
                out.append({'level': 'mild', 'categories': ['toxicity'], 'scores': scores})
            else:
                out.append({'level': 'none', 'categories': [], 'scores': scores})
        return out


if __name__ == '__main__':
    import models
    root = models.model_dir()
    path = model_path(root)
    if path.exists():
        path.unlink()
    ensure(root)
    rep = json.loads((path.parent / 'report.json').read_text())
    try:  # English tweets (Davidson et al. 2017, the English model's evaluation set): how often English is mistaken for Roman Urdu
        import evaluate_toxicity
        rows = evaluate_toxicity.load()
        ru = RomanUrdu(root)
        gated = [r for r in rows if ru.applies(r['tweet'])]
        normal = [r['tweet'] for r in rows if r['class'] == 2]
        normal_gated = [t for t in normal if ru.applies(t)]
        flagged = [x for x in ru.classify(normal_gated) if x['level'] in ('toxic', 'severe')] if normal_gated else []
        rep['english_tweets'] = {'tweets': len(rows), 'sent_to_roman_urdu_model': len(gated),
                                 'rate': round(len(gated) / len(rows), 4), 'normal_tweets': len(normal),
                                 'normal_blocked_by_roman_urdu_model': len(flagged),
                                 'normal_block_rate': round(len(flagged) / len(normal), 4),
                                 'source': f'{evaluate_toxicity.REPO}@{evaluate_toxicity.REV[:12]}'}
        (path.parent / 'report.json').write_text(json.dumps(rep, indent=2))
    except ImportError:
        print('(pyarrow not installed: English check skipped; pip install -r requirements-eval.txt)')
    print(json.dumps(rep, indent=2))
    out = Path(__file__).resolve().parents[2] / 'docs' / 'report-log' / 'results' / 'roman-urdu-eval.json'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(rep, indent=2))
    print('written', out)
