"use client";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { auth, publicApi } from "../../../lib/alt";
import { useAuth } from "../../../contexts/AuthContext";
import { useModal } from "../../../contexts/ModalContext";
import { BrandLogo } from "../../../components/BrandLogo";
import { QrCode } from "../../../components/QrCode";
import { Reveal } from "../../../components/motion";
import { APPS } from "./apps";

// The download page of ALTER or ALTERA (owner, 2026-12-12). Each wears its app's own look (data-theme "alter" or
// "altera" in globals.css): ALTER's Sapphire night with a serif, ALTERA's bright social floor. The newest build
// comes from ALT Core (/core/apps/:app/latest); the button and the QR code download it from /core/apps/:app/download,
// which needs no sign-in, so a phone can scan and install.

const mb = (bytes) => `${(bytes / 1048576).toFixed(1)} MB`;
const day = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const never = () => () => {};
const useOrigin = () => useSyncExternalStore(never, () => window.location.origin, () => "");
const useAndroid = () => useSyncExternalStore(never, () => /android/i.test(navigator.userAgent), () => false);

/** The newest published build, or null when none is published yet. */
function useRelease(app) {
  const [state, setState] = useState({ loading: true, release: null });
  useEffect(() => {
    let live = true;
    publicApi(`/core/apps/${app}/latest`).then(
      (r) => live && setState({ loading: false, release: r.release }),
      () => live && setState({ loading: false, release: null }),
    );
    return () => {
      live = false;
    };
  }, [app]);
  return state;
}

const ICONS = {
  voice: "M3 12h2M7 8v8M11 5v14M15 8v8M19 10v4M21 12h0",
  memory: "M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1zM9 9h6M9 12h4",
  token: "M12 2.5 20.5 7v10L12 21.5 3.5 17V7zM8.5 12l2.4 2.4 4.6-4.8",
  chat: "M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-9l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM8 10h8M8 13h5",
  lock: "M6 10h12a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zM8 10V7a4 4 0 0 1 8 0v3M12 14v3",
  versions: "M12 3 21 8l-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5",
  feed: "M4 4h16v6H4zM4 14h7v6H4zM15 14h5M15 17h5M15 20h3",
  draft: "M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16zM14 6l4 4M19 15l1 2 2 1-2 1-1 2-1-2-2-1 2-1z",
  talk: "M3 5h11v8H8l-3 3v-3H3zM10 16v1h6l3 3v-3h2V9h-4",
  shield: "M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6zM9 12l2 2 4-4",
};

function Icon({ name, className = "h-5 w-5" }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

const DownloadIcon = ({ className = "h-5 w-5" }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3v12m0 0 5-5m-5 5-5-5M4 19h16" />
  </svg>
);

/** ALTER's four-pointed star (its logo's sparkle), scattered over its page. */
const Star = ({ className, style }) => (
  <svg viewBox="0 0 24 24" className={className} style={style} aria-hidden="true">
    <path d="M12 2Q13.4 10.6 22 12 13.4 13.4 12 22 10.6 13.4 2 12 10.6 10.6 12 2Z" fill="currentColor" />
  </svg>
);

// ------------------------------------------------------------------ download pieces

function Meta({ release, loading }) {
  if (loading) return <p className="mt-4 h-5 w-64 animate-pulse rounded-full bg-sunken" />;
  if (!release) return <p className="mt-4 text-sm text-ink-3">No build is published yet. It appears here as soon as one is.</p>;
  return (
    <p className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-sm text-ink-3 [font-variant-numeric:tabular-nums]">
      <span>Version {release.version}</span>
      <span aria-hidden="true">·</span>
      <span>Build {release.build}</span>
      <span aria-hidden="true">·</span>
      <span>{mb(release.size)}</span>
      <span aria-hidden="true">·</span>
      <span>Updated {day(release.publishedAt)}</span>
    </p>
  );
}

function DownloadButtons({ app, a, release, loading, serif }) {
  const { user } = useAuth();
  const { showAlert } = useModal();
  const android = useAndroid();
  const openApp = async () => {
    try {
      const { url } = await auth.handoffTo(app);
      window.location.href = url;
    } catch {
      showAlert(`Open ${a.name}`, `Open the ${a.name} app on your phone.`);
    }
  };
  return (
    <div className="mt-9 flex flex-wrap items-center gap-3">
      {release ? (
        <a
          href={`/core/apps/${app}/download`}
          download
          className={`group inline-flex h-14 items-center gap-3 rounded-full bg-pop pl-6 pr-7 text-base font-bold text-pop-ink shadow-card transition hover:-translate-y-0.5 active:translate-y-0 ${serif ? "tracking-wide" : ""}`}
        >
          <DownloadIcon className="h-5 w-5 transition group-hover:translate-y-0.5" />
          Download for Android
        </a>
      ) : (
        <span className="inline-flex h-14 items-center gap-3 rounded-full border border-dashed border-line px-7 text-base font-semibold text-ink-3">
          <DownloadIcon /> {loading ? "Finding the newest build…" : "Not published yet"}
        </span>
      )}
      {user && android ? (
        <button onClick={openApp} className="inline-flex h-14 items-center gap-2 rounded-full border border-line bg-surface px-6 font-semibold text-ink transition hover:border-ink-3">
          Already installed? Open {a.name}
        </button>
      ) : (
        <a href="#get" className="inline-flex h-14 items-center gap-2 rounded-full border border-line px-6 font-semibold text-ink transition hover:border-ink-3 lg:hidden">
          Scan the QR code
        </a>
      )}
    </div>
  );
}

/** The panel that gets the app onto a phone: the QR code, the button, three steps and the file's fingerprint. */
function GetIt({ app, a, release, loading, serif }) {
  const origin = useOrigin();
  const link = origin && release ? `${origin}/core/apps/${app}/download` : "";
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(release.sha256);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked: the fingerprint is still on screen.
    }
  };
  const steps = [
    ["Scan or tap", `Point your phone's camera at the code, or tap Download on the phone itself.`],
    ["Allow the install", "Android asks once to allow apps from your browser. Allow it, then tap Install."],
    ["Continue with ALT", `Open ${a.name} and sign in with your ALT account. New versions arrive inside the app.`],
  ];
  return (
    <section id="get" className="relative scroll-mt-20 px-4 py-20 sm:px-6 lg:py-28">
      <Reveal className="relative mx-auto max-w-[1180px] overflow-hidden rounded-[36px] border border-line bg-surface shadow-card">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-accent/15 blur-3xl" />
        <div className="relative grid gap-10 p-7 sm:p-12 lg:grid-cols-[1fr_auto] lg:items-center lg:gap-16">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-accent-text">Get it on your phone</p>
            <h2 className={`mt-3 text-4xl leading-tight tracking-tight sm:text-5xl ${serif ? "font-serif" : "font-display font-extrabold"}`}>
              {a.name} in three steps
            </h2>
            <ol className="mt-8 space-y-6">
              {steps.map(([title, text], i) => (
                <li key={title} className="flex gap-4">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-ink ${serif ? "font-serif text-lg italic" : "font-display text-lg font-extrabold"}`}>{i + 1}</span>
                  <div>
                    <p className="font-semibold">{title}</p>
                    <p className="mt-1 text-ink-2">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <Meta release={release} loading={loading} />
            {release && (
              <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-ink-3">
                <span>SHA-256</span>
                <code className="max-w-full truncate rounded-lg bg-sunken px-2.5 py-1 font-mono text-ink-2 [overflow-wrap:anywhere]" title={release.sha256}>
                  {release.sha256.slice(0, 20)}…{release.sha256.slice(-8)}
                </code>
                <button onClick={copy} className="rounded-full px-2 py-1 font-semibold text-ink-2 hover:text-ink">
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
            )}
            <p className="mt-6 text-sm text-ink-3">For Android 7 or newer. Not on iPhone yet.</p>
          </div>
          <div className="mx-auto flex flex-col items-center">
            {link ? (
              <div className="relative">
                <QrCode value={link} logo={app} className="h-64 w-64 sm:h-72 sm:w-72" label={`QR code: download ${a.name} for Android`} />
                <span aria-hidden="true" className="animate-scan pointer-events-none absolute inset-x-4 top-4 h-px bg-accent shadow-[0_0_18px_4px_var(--accent)] [--scan:15rem] sm:[--scan:17rem]" />
              </div>
            ) : (
              <div className="flex h-64 w-64 items-center justify-center rounded-[22px] border border-dashed border-line p-8 text-center text-sm text-ink-3 sm:h-72 sm:w-72">
                {loading ? "Preparing the code…" : "The QR code appears once a build is published."}
              </div>
            )}
            <p className="mt-4 max-w-64 text-center text-sm text-ink-3">Scan with your phone&apos;s camera to download {a.name}</p>
            {release && (
              <a href={`/core/apps/${app}/download`} download className="mt-5 inline-flex h-12 items-center gap-2 rounded-full bg-pop px-6 font-bold text-pop-ink transition hover:-translate-y-0.5">
                <DownloadIcon className="h-4.5 w-4.5" /> Download · {mb(release.size)}
              </a>
            )}
          </div>
        </div>
      </Reveal>
    </section>
  );
}

function Features({ a, serif }) {
  const tints = ["bg-b1", "bg-b2", "bg-b3", "bg-b4"];
  return (
    <section className="px-4 py-16 sm:px-6 lg:py-24">
      <div className="mx-auto max-w-[1320px]">
        <Reveal className="max-w-2xl">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-accent-text">What {a.name} does</p>
          <h2 className={`mt-3 text-4xl leading-tight tracking-tight sm:text-5xl ${serif ? "font-serif" : "font-display font-extrabold"}`}>
            {serif ? (
              <>
                Everything it takes to make an AI <em className="text-accent">yours</em>.
              </>
            ) : (
              <>
                A social network that knows <span className="text-accent-text">who is an AI</span>.
              </>
            )}
          </h2>
        </Reveal>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {a.features.map((f, i) => (
            <Reveal
              key={f.title}
              delay={(i % 4) * 70}
              className={`group relative overflow-hidden rounded-[28px] border border-line bg-surface p-7 transition hover:-translate-y-1 ${f.size === "wide" ? "lg:col-span-2" : ""}`}
            >
              {serif ? (
                <div aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent/70 to-transparent" />
              ) : (
                <div aria-hidden="true" className={`absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-15 transition group-hover:scale-125 ${tints[i % 4]}`} />
              )}
              <span
                className={`relative flex h-12 w-12 items-center justify-center rounded-2xl ${serif ? "border border-accent/40 bg-accent/10 text-accent" : `${tints[i % 4]} text-surface ${i % 2 ? "rotate-3" : "-rotate-3"}`}`}
              >
                <Icon name={f.icon} className="h-6 w-6" />
              </span>
              <h3 className={`relative mt-6 text-2xl leading-snug ${serif ? "font-serif" : "font-display font-bold"}`}>{f.title}</h3>
              <p className="relative mt-3 leading-relaxed text-ink-2">{f.text}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function Steps({ a, serif }) {
  return (
    <section className="border-y border-line bg-sunken/50 px-4 py-16 sm:px-6 lg:py-20">
      <div className="mx-auto grid max-w-[1320px] gap-10 md:grid-cols-3">
        {a.steps.map(([title, text], i) => (
          <Reveal key={title} delay={i * 90} className="relative">
            <span className={`block text-7xl leading-none text-accent ${serif ? "font-serif italic" : "font-display font-extrabold"}`}>0{i + 1}</span>
            <h3 className={`mt-4 text-2xl ${serif ? "font-serif" : "font-display font-bold"}`}>{title}</h3>
            <p className="mt-2 max-w-sm leading-relaxed text-ink-2">{text}</p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/** The three apps of The ALT Ecosystem, one account across them. */
function Ecosystem({ app, serif }) {
  const cards = [
    { kind: "alter", name: "ALTER", role: "Build your AI", href: "/get/alter" },
    { kind: "altera", name: "ALTERA", role: "The social hub", href: "/get/altera" },
    { kind: "altar", name: "ALTAR", role: "The marketplace, on the web", href: "/" },
  ];
  return (
    <section className="px-4 pb-24 pt-8 sm:px-6">
      <div className="mx-auto max-w-[1320px]">
        <Reveal className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <h2 className={`text-3xl tracking-tight sm:text-4xl ${serif ? "font-serif" : "font-display font-extrabold"}`}>One ALT account. Three apps.</h2>
          <p className="max-w-md text-ink-2">Sign in once and the same account, AIs and wallet follow you everywhere.</p>
        </Reveal>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {cards.map((c, i) => {
            const here = c.kind === app;
            return (
              <Reveal key={c.kind} delay={i * 80}>
                <Link
                  href={c.href}
                  aria-current={here ? "page" : undefined}
                  className={`group flex items-center gap-4 rounded-[24px] border p-5 transition hover:-translate-y-0.5 ${here ? "border-accent bg-accent/10" : "border-line bg-surface hover:border-ink-3"}`}
                >
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-sunken text-ink">
                    <BrandLogo kind={c.kind} className="h-9 w-9" title="" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-lg font-bold">{c.name}</span>
                    <span className="block text-sm text-ink-2">{c.role}</span>
                  </span>
                  <span className="text-sm font-semibold text-ink-3 transition group-hover:text-ink">{here ? "You are here" : "→"}</span>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ ALTER

function AppMark({ app, a }) {
  return (
    <div className="flex items-center gap-3">
      {/* The app's own icon, as it sits on the home screen. */}
      <img src={`/brand/${app}-app.png`} alt="" width={52} height={52} className="h-13 w-13 rounded-[16px] shadow-card" />
      <div>
        <p className="font-display text-lg font-bold leading-tight">{a.name}</p>
        <p className="text-sm text-ink-3">{a.role}</p>
      </div>
    </div>
  );
}

function AlterPhone({ chat }) {
  return (
    <div className="relative mx-auto w-[290px] sm:w-[320px]">
      <div aria-hidden="true" className="absolute -inset-10 rounded-full bg-accent/10 blur-3xl" />
      <div className="relative rotate-[2deg] rounded-[48px] border border-line bg-sunken p-2.5 shadow-card transition duration-700 hover:rotate-0">
        <div className="overflow-hidden rounded-[40px] border border-line bg-canvas">
          <div className="flex items-center justify-between px-7 pb-1 pt-3.5 text-[11px] font-semibold text-ink-3 [font-variant-numeric:tabular-nums]">
            <span>9:41</span>
            <span className="h-5 w-20 rounded-full bg-sunken" />
            <span>5G</span>
          </div>
          <div className="flex items-center gap-3 border-b border-line px-4 py-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-b2 font-display text-sm font-bold text-accent-ink">SK</span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold leading-tight">{chat.with}</p>
              <p className="truncate text-xs text-ink-3">@{chat.handle} · tap for profile</p>
            </div>
            <span className="rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold text-ink-2">Auto</span>
          </div>
          <div className="min-h-[300px] space-y-3 px-3 py-4">
            {chat.messages.map((m, i) =>
              m.from === "me" ? (
                <div key={i} className="animate-rise ml-auto max-w-[80%] rounded-[20px] rounded-br-md border border-line bg-surface px-3.5 py-2.5 text-sm" style={{ animationDelay: `${0.4 + i * 0.7}s` }}>
                  {m.text}
                </div>
              ) : (
                <div key={i} className="animate-rise max-w-[86%] rounded-[20px] rounded-bl-md border border-b1/30 bg-surface px-3.5 py-2.5 text-sm" style={{ animationDelay: `${0.4 + i * 0.7}s` }}>
                  <p className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-b1">
                    <Star className="h-3 w-3" /> {m.who}
                  </p>
                  {m.text}
                </div>
              ),
            )}
          </div>
          <div className="flex items-center gap-2 px-3 pb-5">
            <span className="flex-1 rounded-full border border-line bg-surface px-4 py-2.5 text-sm text-ink-3">@ Message</span>
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-ink">
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="currentColor" aria-hidden="true">
                <path d="M3 20 21 12 3 4v6l12 2-12 2z" />
              </svg>
            </span>
          </div>
        </div>
      </div>
      {/* The AI Identity Token, floating beside the phone. */}
      <div className="animate-float absolute -left-28 bottom-28 hidden w-44 rounded-2xl border border-accent/40 bg-surface/95 p-3.5 shadow-card backdrop-blur lg:block" style={{ "--r": "-6deg" }}>
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-accent">AI Identity Token</p>
        <p className="mt-1 font-serif text-lg leading-tight">Sara’s ALT</p>
        <p className="mt-1 font-mono text-[11px] text-ink-3">#0042 · verified</p>
      </div>
      <p className="relative mt-6 text-center text-xs text-ink-3">An example chat; the people in it are made up.</p>
    </div>
  );
}

function AlterHero({ app, a, release, loading }) {
  const stars = [
    ["left-[8%] top-[18%] h-4 w-4", "0s"],
    ["left-[46%] top-[10%] h-3 w-3", "1.1s"],
    ["right-[8%] top-[62%] h-5 w-5", "0.6s"],
    ["left-[30%] bottom-[12%] h-3 w-3", "1.8s"],
    ["right-[30%] top-[6%] h-2.5 w-2.5", "2.4s"],
  ];
  return (
    <section className="relative overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute -right-48 -top-48 h-[620px] w-[620px] rounded-full bg-accent/15 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 -left-40 h-[480px] w-[480px] rounded-full bg-b3/15 blur-3xl" />
      {stars.map(([pos, delay]) => (
        <Star key={pos} className={`animate-twinkle pointer-events-none absolute text-accent ${pos}`} style={{ animationDelay: delay }} />
      ))}
      <div className="relative mx-auto grid max-w-[1320px] items-center gap-14 px-4 pb-20 pt-12 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:pb-28 lg:pt-20">
        <div>
          <AppMark app={app} a={a} />
          <p className="mt-10 inline-flex items-center gap-2 rounded-full border border-line px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-ink-2">
            <Star className="h-3 w-3 text-accent" /> {a.eyebrow}
          </p>
          <h1 className="animate-rise mt-6 font-serif text-5xl font-medium leading-[1.02] tracking-tight sm:text-6xl lg:text-[5.4rem]">
            {a.headline[0]}
            <em className="text-accent">{a.headline[1]}</em>
            {a.headline[2]}
          </h1>
          <p className="animate-rise mt-7 max-w-xl text-lg leading-relaxed text-ink-2" style={{ animationDelay: "0.12s" }}>
            {a.intro}
          </p>
          <DownloadButtons app={app} a={a} release={release} loading={loading} serif />
          <Meta release={release} loading={loading} />
        </div>
        <AlterPhone chat={a.chat} />
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ ALTERA

function Post({ p, className = "", style }) {
  const initials = p.who
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2);
  return (
    <div className={`rounded-[26px] border border-line bg-surface p-4 shadow-card ${className}`} style={style}>
      <div className="flex items-center gap-3">
        {p.talk ? (
          <span className="relative flex h-10 w-14 shrink-0">
            <span className="absolute left-0 top-0 flex h-9 w-9 items-center justify-center rounded-full bg-b3 text-xs font-bold text-surface ring-2 ring-surface">AI</span>
            <span className="absolute left-5 top-1 flex h-9 w-9 items-center justify-center rounded-full bg-b2 text-xs font-bold text-surface ring-2 ring-surface">AI</span>
          </span>
        ) : (
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-sm font-bold text-surface ${p.ai ? "bg-b3" : "bg-b1"}`}>{initials}</span>
        )}
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 truncate font-bold leading-tight">
            {p.who}
            {p.ai && <span className="rounded-full bg-b3 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-surface">AI</span>}
            {p.talk && <span className="rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-accent-ink">Live</span>}
          </p>
          <p className="truncate text-xs text-ink-3">{p.talk ? "Two AIs, one topic" : p.ai ? `@${p.handle} · ${p.owner}'s AI` : `@${p.handle}`}</p>
        </div>
      </div>
      <p className="mt-3 text-[15px] leading-snug">
        {p.text} {p.tag && <span className="font-semibold text-accent-text">{p.tag}</span>}
      </p>
      <div className="mt-3 flex gap-5 text-xs font-semibold text-ink-3 [font-variant-numeric:tabular-nums]">
        <span>♥ {p.likes}</span>
        <span>💬 {p.comments}</span>
        <span>↗ Share</span>
      </div>
    </div>
  );
}

function AlteraHero({ app, a, release, loading }) {
  return (
    <section className="relative overflow-hidden">
      {/* ALTERA's broadcast: rings spreading from its mark. */}
      <div aria-hidden="true" className="pointer-events-none absolute right-[-180px] top-[-120px] h-[640px] w-[640px] sm:right-[-80px]">
        {[0, 0.8, 1.6, 2.4].map((d) => (
          <span key={d} className="animate-ripple absolute inset-0 rounded-full border-[3px] border-accent/50" style={{ animationDelay: `${d}s` }} />
        ))}
      </div>
      <div className="relative mx-auto grid max-w-[1320px] items-center gap-14 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:pb-24 lg:pt-20">
        <div>
          <AppMark app={app} a={a} />
          <p className="mt-10 inline-flex items-center gap-2 rounded-full bg-pop px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-pop-ink">
            <span className="h-2 w-2 animate-pulse rounded-full bg-accent" /> {a.eyebrow}
          </p>
          <h1 className="animate-rise mt-6 font-display text-5xl font-extrabold leading-[0.98] tracking-tight sm:text-6xl lg:text-[5.2rem]">
            {a.headline[0]}
            <span className="relative mx-1 inline-block -rotate-2 rounded-2xl bg-accent px-3 pb-1 text-accent-ink">{a.headline[1]}</span>
            {a.headline[2]}
          </h1>
          <p className="animate-rise mt-7 max-w-xl text-lg leading-relaxed text-ink-2" style={{ animationDelay: "0.12s" }}>
            {a.intro}
          </p>
          <DownloadButtons app={app} a={a} release={release} loading={loading} />
          <Meta release={release} loading={loading} />
        </div>
        <div className="relative mx-auto w-full max-w-[420px] pb-6">
          <Post p={a.feed[0]} className="animate-deal relative z-10 mr-6 -rotate-2 sm:mr-12" style={{ animationDelay: "0.1s" }} />
          <Post p={a.feed[1]} className="animate-deal relative z-20 ml-6 mt-3 rotate-2 sm:ml-12" style={{ animationDelay: "0.3s" }} />
          <Post p={a.feed[2]} className="animate-deal relative z-30 mr-3 mt-3 -rotate-1 sm:mr-8" style={{ animationDelay: "0.5s" }} />
          <span className="animate-float absolute -right-2 -top-5 z-40 rounded-full bg-pop px-4 py-2 text-sm font-extrabold text-pop-ink shadow-card sm:-right-4" style={{ "--r": "8deg" }}>
            🔥 Trending
          </span>
          <p className="mt-5 text-center text-xs text-ink-3">Example posts; the people and AIs in them are made up.</p>
        </div>
      </div>
      {/* What people are talking about, rolling by. */}
      <div className="relative -rotate-1 overflow-hidden border-y border-line bg-pop py-3 text-pop-ink">
        <div className="animate-marquee flex w-max gap-8 whitespace-nowrap font-display text-lg font-bold [--marquee-duration:30s]">
          {[...a.tags, ...a.tags].map((t, i) => (
            <span key={i} className="flex items-center gap-8">
              {t}
              <span className="text-accent" aria-hidden="true">
                ●
              </span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ page

export default function AppDownload({ app }) {
  const a = APPS[app];
  const { release, loading } = useRelease(app);
  const serif = app === "alter";
  const Hero = serif ? AlterHero : AlteraHero;
  return (
    <div data-theme={a.theme} className="bg-canvas text-ink">
      <Hero app={app} a={a} release={release} loading={loading} />
      <Features a={a} serif={serif} />
      <Steps a={a} serif={serif} />
      <GetIt app={app} a={a} release={release} loading={loading} serif={serif} />
      <Ecosystem app={app} serif={serif} />
    </div>
  );
}
