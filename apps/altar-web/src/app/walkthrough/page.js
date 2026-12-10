"use client";
import { Fragment, useMemo, useState, useSyncExternalStore } from "react";
import { Button, Card, Chip, Empty } from "../../components/ui";
import { ACCOUNTS, MODULES, PASSWORD, PLACES, PREP } from "./steps";

// The walkthrough (not in any menu): how to show every feature of the 18 modules of the Scope Document in the
// saved demo, with the app, the account, each tap, what to point out, the backend route and the test that proves
// it. Ticks are kept in this browser only (localStorage); nothing else is stored.

const DONE_KEY = "altar_walkthrough_done";
const GROUPS = ["ALT", "ALTER", "ALTERA", "ALTAR"];

// The ticks, read from localStorage as an external store (and kept in step across tabs).
const tickListeners = new Set();
function subscribeTicks(cb) {
  tickListeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    tickListeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}
const readTicks = () => localStorage.getItem(DONE_KEY) || "{}";
function writeTicks(ticks) {
  if (Object.keys(ticks).length) localStorage.setItem(DONE_KEY, JSON.stringify(ticks));
  else localStorage.removeItem(DONE_KEY);
  tickListeners.forEach((cb) => cb());
}

// Routes anyone can open without signing in, so a `code` or backend line pointing at one becomes a link.
const PUBLIC = /^\/(health$|command|core\/(docs|dev\/mail|health|rules|public\/|verify\/|ipfs\/|\.well-known\/|account\/)|altar\/(listings|activity|health)|(rules|verify|help|wallet|profile|creator-panel|list-ai|settings|details|creator|chat|legal)\b|$)/;

function linkFor(code) {
  const path = code.replace(/^http:\/\/localhost:8080/, "");
  if (/[\s<{…]/.test(path) || /\/:/.test(path) || !path.startsWith("/")) return null;
  return PUBLIC.test(path) ? path : null;
}

function Code({ text }) {
  const [copied, setCopied] = useState(false);
  const href = linkFor(text);
  const cls = "rounded-md bg-sunken px-1.5 py-0.5 font-mono text-[0.86em] text-ink [overflow-wrap:anywhere]";
  if (href) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className={`${cls} underline decoration-line underline-offset-2 hover:decoration-ink`}>
        {text}
      </a>
    );
  }
  const copy = () => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    });
  };
  return (
    <button type="button" onClick={copy} title="Copy" className={`${cls} cursor-copy text-left hover:bg-line`}>
      {copied ? "Copied" : text}
    </button>
  );
}

/** **bold** for what is on screen, `code` for what to type or open. */
function Rich({ text }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((p, i) => {
    if (p.startsWith("**") && p.endsWith("**")) return <strong key={i} className="font-semibold text-ink">{p.slice(2, -2)}</strong>;
    if (p.startsWith("`") && p.endsWith("`")) return <Code key={i} text={p.slice(1, -1)} />;
    return <Fragment key={i}>{p}</Fragment>;
  });
}

/** One backend line such as "GET /core/verify/token/1": a link when anyone can open it, else copyable. */
function Route({ text }) {
  const m = text.match(/^(GET|POST|PUT|PATCH|DELETE) (\S+)(.*)$/);
  if (!m) return <Rich text={text} />;
  const href = m[1] === "GET" ? linkFor(m[2]) : null;
  return (
    <span className="font-mono text-[0.86em]">
      <span className="font-bold text-accent-text">{m[1]}</span>{" "}
      {href ? (
        <a href={href} target="_blank" rel="noreferrer" className="text-ink underline decoration-line underline-offset-2 hover:decoration-ink">
          {m[2]}
        </a>
      ) : (
        <span className="text-ink">{m[2]}</span>
      )}
      <span className="font-sans text-ink-3">{m[3]}</span>
    </span>
  );
}

const featureId = (mod, f) => `m${mod.n}-${f.fe.toLowerCase()}`;
const stepId = (mod, f, i) => `${mod.n}:${f.fe}:${i}`;
const haystack = (mod, f) =>
  [mod.name, `module ${mod.n}`, `m${mod.n}`, f.fe, f.scope, f.as, f.point, f.honest, ...f.steps, ...(f.backend || []), f.proof].join(" ").toLowerCase();

export default function WalkthroughPage() {
  const raw = useSyncExternalStore(subscribeTicks, readTicks, () => "{}");
  const done = useMemo(() => {
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }, [raw]);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const [hideDone, setHideDone] = useState(false);

  const toggle = (id) => {
    const next = { ...done };
    if (next[id]) delete next[id];
    else next[id] = true;
    writeTicks(next);
  };

  const reset = () => {
    if (!confirm("Clear every tick on this page?")) return;
    writeTicks({});
  };

  const totalSteps = useMemo(() => MODULES.reduce((n, m) => n + m.features.reduce((k, f) => k + f.steps.length, 0), 0), []);
  const totalFeatures = useMemo(() => MODULES.reduce((n, m) => n + m.features.length, 0), []);
  const doneCount = Object.keys(done).length;

  const featureDone = (mod, f) => f.steps.every((_, i) => done[stepId(mod, f, i)]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MODULES.filter((m) => !group || m.group.split(", ").includes(group))
      .map((m) => ({
        ...m,
        features: m.features.filter((f) => (!q || haystack(m, f).includes(q)) && (!hideDone || !featureDone(m, f))),
      }))
      .filter((m) => m.features.length);
    // featureDone reads `done`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, group, hideDone, done]);

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-8 sm:px-6 sm:pt-12">
      <p className="text-sm font-semibold text-accent-text">The ALT Ecosystem · viva guide</p>
      <h1 className="mt-1 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">Walkthrough</h1>
      <p className="mt-3 max-w-2xl text-ink-2">
        How to show every feature of the 18 modules in the Scope Document, in the saved demo: which app, which account, each tap in order, what to do
        first, what to point out, and where it lives in the backend when there is no screen for it.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Chip tone="accent">18 modules</Chip>
        <Chip tone="accent">{totalFeatures} features</Chip>
        <Chip>
          {doneCount} of {totalSteps} steps ticked
        </Chip>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <nav aria-label="Modules" className="hidden lg:block">
          <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-2">
            <a href="#start" className="block rounded-xl px-3 py-1.5 text-sm font-semibold text-ink hover:bg-sunken">
              Before you start
            </a>
            {MODULES.map((m) => {
              const n = m.features.filter((f) => featureDone(m, f)).length;
              return (
                <a key={m.n} href={`#m${m.n}`} className="flex items-baseline gap-2 rounded-xl px-3 py-1.5 text-sm text-ink-2 hover:bg-sunken hover:text-ink">
                  <span className="w-5 shrink-0 font-mono text-xs text-ink-3">{m.n}</span>
                  <span className="min-w-0 flex-1 leading-snug">{m.name}</span>
                  <span className={`font-mono text-xs ${n === m.features.length ? "text-accent-text" : "text-ink-3"}`}>
                    {n}/{m.features.length}
                  </span>
                </a>
              );
            })}
          </div>
        </nav>

        <div className="min-w-0">
          <div className="sticky top-16 z-10 -mx-1 mb-6 flex flex-wrap items-center gap-2 bg-canvas/90 px-1 py-3 backdrop-blur">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find a feature: verify, rent, 2FA, M12…"
              aria-label="Find a feature"
              className="h-10 min-w-0 flex-1 basis-56 rounded-full border border-line bg-surface px-4 text-sm text-ink outline-none placeholder:text-ink-3 focus:border-ink/40"
            />
            {["", ...GROUPS].map((g) => (
              <button
                key={g || "all"}
                type="button"
                onClick={() => setGroup(g)}
                className={`h-9 rounded-full px-3.5 text-sm font-semibold transition ${group === g ? "bg-pop text-pop-ink" : "bg-sunken text-ink-2 hover:text-ink"}`}
              >
                {g || "All"}
              </button>
            ))}
            <label className="ml-1 flex items-center gap-2 text-sm text-ink-2">
              <input type="checkbox" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
              Hide done
            </label>
            {doneCount > 0 && (
              <Button kind="ghost" size="sm" onClick={reset}>
                Clear ticks
              </Button>
            )}
          </div>

          {!query && !group && !hideDone && <BeforeYouStart />}

          {shown.length === 0 && <Empty title="No feature matches">Try another word, or choose All.</Empty>}

          {shown.map((m) => (
            <section key={m.n} id={`m${m.n}`} className="mb-12 scroll-mt-32">
              <div className="mb-4 border-b border-line pb-3">
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-ink-3">
                  Module {m.n} · {m.group}
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">{m.name}</h2>
                <p className="mt-1 text-ink-2">
                  <Rich text={m.intro} />
                </p>
              </div>
              <div className="space-y-4">
                {m.features.map((f) => (
                  <Feature key={f.fe} mod={m} f={f} done={done} toggle={toggle} complete={featureDone(m, f)} />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

function Feature({ mod, f, done, toggle, complete }) {
  const id = featureId(mod, f);
  return (
    <Card id={id} className={`scroll-mt-32 p-5 sm:p-6 ${complete ? "border-accent/50" : ""}`}>
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <a href={`#${id}`} className="rounded-full bg-pop px-2.5 py-0.5 font-mono text-xs font-bold text-pop-ink">
          M{mod.n} {f.fe}
        </a>
        <p className="min-w-0 flex-1 basis-64 font-display text-lg font-bold leading-snug">{f.scope}</p>
        {complete && <Chip tone="accent">Shown ✓</Chip>}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-sm">
        {f.where.map((w) => (
          <Chip key={w}>{PLACES[w] || w}</Chip>
        ))}
        <span className="ml-1 text-ink-2">
          Sign in as <Rich text={f.as} />
        </span>
      </div>

      <ol className="mt-4 space-y-2">
        {f.steps.map((s, i) => {
          const sid = stepId(mod, f, i);
          return (
            <li key={i} className="flex gap-3">
              <input
                type="checkbox"
                checked={!!done[sid]}
                onChange={() => toggle(sid)}
                aria-label={`Step ${i + 1} done`}
                className="mt-1 h-4 w-4 shrink-0 accent-[var(--accent)]"
              />
              <span className="w-5 shrink-0 pt-px font-mono text-sm text-ink-3">{i + 1}.</span>
              <span className={`min-w-0 leading-relaxed ${done[sid] ? "text-ink-3 line-through decoration-line" : "text-ink-2"}`}>
                <Rich text={s} />
              </span>
            </li>
          );
        })}
      </ol>

      <div className="mt-4 rounded-2xl bg-sunken p-4 text-sm leading-relaxed">
        <p>
          <span className="font-semibold text-ink">Point out: </span>
          <span className="text-ink-2">
            <Rich text={f.point} />
          </span>
        </p>
        {f.backend?.length > 0 && (
          <div className="mt-2">
            <span className="font-semibold text-ink">Backend: </span>
            <ul className="mt-1 space-y-0.5">
              {f.backend.map((b) => (
                <li key={b}>
                  <Route text={b} />
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="mt-2">
          <span className="font-semibold text-ink">Proof: </span>
          <span className="text-ink-2">{f.proof}</span>
        </p>
        {f.honest && (
          <p className="mt-3">
            <Chip tone="warn">Be honest</Chip> <span className="text-ink-2">{f.honest}</span>
          </p>
        )}
      </div>
    </Card>
  );
}

function BeforeYouStart() {
  return (
    <section id="start" className="mb-12 scroll-mt-32">
      <Card className="p-5 sm:p-6">
        <h2 className="font-display text-2xl font-bold tracking-tight">Before you start</h2>
        <ol className="mt-4 space-y-3">
          {PREP.map((p, i) => (
            <li key={i} className="flex gap-3 leading-relaxed text-ink-2">
              <span className="w-5 shrink-0 font-mono text-sm text-ink-3">{i + 1}.</span>
              <span className="min-w-0">
                <Rich text={p} />
              </span>
            </li>
          ))}
        </ol>

        <h3 className="mt-8 font-display text-lg font-bold">Demo accounts</h3>
        <p className="mt-1 text-sm text-ink-2">
          Every one uses the password <Code text={PASSWORD} /> in the local demo. The beta server has its own password, kept out of this page.
        </p>
        <ul className="mt-3 divide-y divide-line text-sm">
          {ACCOUNTS.map(([email, who]) => (
            <li key={email} className="flex flex-col gap-1 py-2 sm:flex-row sm:gap-4">
              <span className="shrink-0 sm:w-44">
                <Code text={email} />
              </span>
              <span className="text-ink-2">{who}</span>
            </li>
          ))}
        </ul>

        <h3 className="mt-8 font-display text-lg font-bold">How to read the steps</h3>
        <ul className="mt-2 space-y-1 text-sm leading-relaxed text-ink-2">
          <li>
            <strong className="font-semibold text-ink">Bold</strong> is a button, tab or text on screen. A grey <Code text="code" /> is something to type, run or
            open: a link when it is a page anyone can open, otherwise click it to copy.
          </li>
          <li>Steps are in order; when a feature needs something done first (a purchase before its royalty, a draft AI before minting), that comes first.</li>
          <li>
            <strong className="font-semibold text-ink">Backend</strong> lists the API routes behind the feature: try them in{" "}
            <Code text="/core/docs" />. <strong className="font-semibold text-ink">Proof</strong> names the automated test that checks it (
            <Code text="npm test" />
            ).
          </li>
          <li>Tick steps as you go; ticks stay in this browser only.</li>
        </ul>
      </Card>
    </section>
  );
}
