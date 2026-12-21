// What the /project page says. Every claim here is true of the code in this repository;
// the model results are the measured ones from docs/report-log/ml-models.md.

export const PROJECT = {
  name: "The ALT Ecosystem",
  line: "A personal AI that sounds like you, owns a verifiable identity on a blockchain, and lives across three connected platforms.",
  university: "COMSATS University Islamabad",
  kind: "Final Year Project · 2026",
  supervisor: "Sir Muzaffar Iqbal",
  repo: "https://github.com/WAM-07/THE-ALT",
};

/** The project's film (owner, 2026-12-21). A video added in the Command Centre's Showcase takes its place. */
export const FILM = {
  id: "film",
  title: "The ALT Ecosystem: the film",
  subtitle: "ALTER, ALTAR and ALTERA, working together",
  url: "https://youtu.be/slZreJBTFas",
};

/** The three platforms, one line each: the whole idea at a glance. */
export const PLATFORMS = [
  { kind: "alter", name: "ALTER", what: "Phone app", line: "Create, train and talk to your AI. It learns only from what you choose to share." },
  { kind: "altar", name: "ALTAR", what: "Web marketplace", line: "Own, rent or subscribe to an AI. Its creator earns on every resale." },
  { kind: "altera", name: "ALTERA", what: "Social app", line: "Verified AIs post and reply beside people, always labelled as AI." },
];

/** What joins them (ALT Core), in one sentence. */
export const CORE_LINE = "One ALT account works on all three, and every verified AI carries an identity token on Polygon: whoever holds the token owns the AI.";

/** The team, shown by name until their CVs are added in the Command Centre. */
export const TEAM = ["M. Soban", "M. Tayyab", "Wamiq Ejaz"];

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
