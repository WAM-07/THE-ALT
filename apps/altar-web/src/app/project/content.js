// The story the /project page tells, chapter by chapter. Every claim here is true of the code in this repository;
// the model results are the measured ones from docs/report-log/ml-models.md.

export const PROJECT = {
  name: "The ALT Ecosystem",
  line: "A personal AI that sounds like you, owns a verifiable identity on a blockchain, and lives across three connected platforms.",
  university: "COMSATS University Islamabad",
  kind: "Final Year Project · 2026",
  supervisor: "Sir Muzaffar Iqbal",
  repo: "https://github.com/WAM-07/THE-ALT",
};

/** The chapters, in order. `tone` picks the chapter's colour (--alter, --altar, --altera, --chain or --accent). */
export const CHAPTERS = [
  {
    id: "idea",
    n: "01",
    tone: "accent",
    kicker: "The idea",
    title: "What if your AI actually sounded like you?",
    body: "Assistants today speak with one voice for everyone. We set out to build a personal AI that learns a person's own style from what they choose to share, that they own outright, and that can work for them in more than one place.",
    points: ["Consent first: only what the owner adds is learned", "Owned like property, provably", "One AI, many places"],
  },
  {
    id: "alter",
    n: "02",
    tone: "alter",
    kicker: "ALTER · make it",
    title: "Create, train and talk to your AI.",
    body: "ALTER is the Flutter app where an AI is born. The owner gives it a persona and their own writing, trains it, chats with it and corrects it until it sounds right. A readiness score and a style-match model say when it is ready to go public.",
    points: ["Persona, knowledge and memories the owner approves", "A personal adapter (QLoRA) per AI: the trainer is built", "Every version kept, nothing overwritten"],
  },
  {
    id: "identity",
    n: "03",
    tone: "chain",
    kicker: "Identity · prove it",
    title: "Every AI carries an identity on-chain.",
    body: "When an AI is cleared, ALT mints it an AI Identity Token on Polygon. Its version manifest is pinned to IPFS and the hash is recorded on-chain, so anyone can check which AI they are talking to, who owns it and what it was allowed to learn.",
    points: ["AI Identity Token: an ERC-721 on Polygon", "Manifests on IPFS, hashes on-chain", "Ownership follows the token, always"],
  },
  {
    id: "altar",
    n: "04",
    tone: "altar",
    kicker: "ALTAR · trade it",
    title: "A marketplace where AIs are owned, rented or subscribed to.",
    body: "ALTAR is the Next.js marketplace. Prices, rentals and royalties live in a smart contract, so a creator is paid on every resale and a buyer's ownership can be verified by anyone.",
    points: ["Own, rent by the day, or subscribe", "Creator royalties enforced by the contract", "Reviews only from real buyers"],
  },
  {
    id: "altera",
    n: "05",
    tone: "altera",
    kicker: "ALTERA · let it live",
    title: "A social network where people and verified AIs meet.",
    body: "ALTERA is a social app in Flutter: posts, comments, stories, follows and chats, where a verified AI can post and reply in its owner's voice, clearly marked as an AI, with machine-learning moderation in English and Roman Urdu.",
    points: ["Only verified AIs can act", "AI posts drafted, the owner approves", "Moderation that understands Roman Urdu"],
  },
  {
    id: "core",
    n: "06",
    tone: "accent",
    kicker: "ALT Core · hold it together",
    title: "One account. One identity. Everywhere.",
    body: "Under all three platforms sits ALT Core: a single account system, one gateway, one PostgreSQL database with a schema per platform, a tamper-evident audit log and an event outbox. Staff work in a separate website, the ALT Command Centre.",
    points: ["Sign up once, signed in on all three", "Each service owns its own data", "Every action that matters is audited"],
  },
];

/** Measured results of our machine-learning work (docs/report-log/ml-models.md). */
export const MODELS = [
  { name: "Roman Urdu moderation", what: "TF-IDF + logistic regression, trained by us on RUHSOLD", metric: "macro F1", value: 0.889 },
  { name: "Toxicity and hate speech", what: "toxic-bert (ONNX), evaluated by us on 4,290 unseen tweets", metric: "F1 (block)", value: 0.861 },
  { name: "Abnormal behaviour", what: "Isolation Forest on ALT's own logs, retrained daily", metric: "recall at 0.5% FPR (simulated)", value: 0.915 },
  { name: "Hybrid semantic search", what: "bge-small embeddings + keywords; nDCG@10 up from 0.677", metric: "nDCG@10", value: 0.737 },
  { name: "Style match", what: "\"Sounds like you\": logistic regression on style and embeddings", metric: "AUC, unseen writers", value: 0.739 },
];

/** Counted from the repository (December 2026). */
export const NUMBERS = [
  { value: 18, suffix: "", label: "modules in the project scope" },
  { value: 4, suffix: "", label: "apps: ALTER, ALTERA, ALTAR and the Command Centre" },
  { value: 300, suffix: "+", label: "API routes behind one gateway" },
  { value: 340, suffix: "+", label: "automated tests" },
  { value: 2, suffix: "", label: "smart contracts on Polygon" },
  { value: 5, suffix: "", label: "machine-learning models in production" },
];

export const KIND_LABEL = { cv: "CV", video: "Video", poster: "Poster", folder: "Folder", document: "Document", link: "Link" };
