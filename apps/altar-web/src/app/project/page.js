"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { BrandLogo } from "../../components/BrandLogo";
import { CORE_LINE, FILM, MODELS, NUMBERS, PLATFORMS, PROJECT, TEAM } from "./content";
import {
  AdminEdit,
  CvCard,
  FileBlock,
  ItemActions,
  TopBar,
  useGaze,
  useReveal,
  useShowcase,
  VideoBlock,
} from "./parts";
import Face from "./Face";
import { PEOPLE } from "./team/people";
import { TECH } from "./tech";
import s from "./project.module.css";

// three.js comes after the page itself, and only in the browser.
const FloatScene = dynamic(() => import("../../components/skills/FloatScene"), { ssr: false });

/**
 * The project showcase (owner, 2026-12-20): what the banner's QR code opens. Recruiters give it a glance, so it is
 * short and light: the idea and the way in on the first screen, then the three platforms, the film, the team, the
 * tools and the links. What the team shares (CVs, film, poster, links) comes from ALT Core's showcase, which admins
 * edit in the Command Centre; the words are in content.js.
 */
export default function ProjectPage() {
  const { items } = useShowcase();
  const root = useReveal([items]);
  useGaze();
  const all = items ?? [];
  const team = all.filter((i) => i.kind === "cv");
  const shared = all.filter((i) => i.kind === "video");
  const videos = shared.length ? shared : [FILM];
  const media = all.filter((i) => i.kind === "poster" || i.kind === "document");
  const more = all.filter((i) => i.kind === "folder" || i.kind === "link");

  return (
    <div data-theme="showcase" className={s.page} ref={root}>
      <FloatScene className={s.floats} />
      <TopBar home film />
      <Hero />
      <Platforms />

      <section id="film" className={s.section}>
        <Head kicker="Watch" title="See it working." float="film" />
        <div className={media.length ? s.filmGrid : undefined} data-reveal>
          {videos.map((v) => (
            <figure key={v.id} className={s.filmMain}>
              <VideoBlock item={v} />
              <figcaption>
                <b>{v.title}</b>
                {v.subtitle && <span>{v.subtitle}</span>}
              </figcaption>
            </figure>
          ))}
          {media.map((m) => (
            <figure key={m.id} className={s.filmSide}>
              <FileBlock item={m} />
              <figcaption>
                <Link href={`/project/${m.slug}`}>
                  <b>{m.title}</b>
                </Link>
                <ItemActions item={m} />
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section id="team" className={s.section}>
        <Head kicker="The team" title="The people who built it." />
        <div className={s.team} data-reveal>
          {items === null
            ? TEAM.map((n) => <div key={n} className={`${s.cv} ${s.skeleton}`} />)
            : team.length
              ? team.map((item) => <CvCard key={item.id} item={item} {...pageOf(item.slug)} />)
              : PEOPLE.map((m) => <CvCard key={m.id} item={{ title: m.name, subtitle: m.role, slug: null, links: [] }} {...pageOf(m.cvSlug)} />)}
        </div>
        <p className={s.mentor} data-reveal>
          <img src="/project/comsats.png" alt="" width={36} height={36} />
          <span>
            Supervised by <b>{PROJECT.supervisor}</b> · {PROJECT.university}
          </span>
        </p>
      </section>

      <Built />
      <Ending more={more} />
      <AdminEdit />
    </div>
  );
}

/** The portfolio page and face of the person whose CV this showcase item is (cv-wamiq, cv-soban, cv-tayyab). */
const pageOf = (slug) => {
  const m = PEOPLE.find((p) => p.cvSlug === slug);
  return m ? { portfolio: `/project/team/${m.id}`, face: { id: m.id, look: m.look } } : {};
};

function Head({ kicker, title, float }) {
  return (
    <header className={s.head} data-float={float} data-reveal>
      <p className={s.kicker}>{kicker}</p>
      <h2>{title}</h2>
    </header>
  );
}

/** The first screen: everything a glance needs, and the way in. */
function Hero() {
  return (
    <section className={s.hero}>
      <div className={s.heroText}>
        <p className={s.badge}>
          <img src="/project/comsats.png" alt="" width={22} height={22} />
          {PROJECT.university} · {PROJECT.kind}
        </p>
        <h1>{PROJECT.name}</h1>
        <p className={s.lede}>{PROJECT.line}</p>
        <div className={s.ctas}>
          <a href="#film" className={s.btnPrimary}>
            Watch the film
          </a>
          <a href="#team" className={s.btnGhost}>
            Meet the team
          </a>
          <Link href="/" className={s.btnGhost}>
            Try it live ↗
          </Link>
        </div>
        <ul className={s.facts} data-float="facts">
          {NUMBERS.filter((n) => ["apps", "automated", "smart"].some((k) => n.label.includes(k))).map((n) => (
            <li key={n.label}>
              <b>
                {n.value}
                {n.suffix}
              </b>{" "}
              {n.label.split(":")[0]}
            </li>
          ))}
        </ul>
      </div>
      <Heads />
    </section>
  );
}

/** The team on the first screen (owner, 2026-12-22): faces in a column, each opening that person's page. */
function Heads() {
  return (
    <ul className={s.heads}>
      {PEOPLE.map((m, n) => (
        <li key={m.id} style={{ "--n": n }}>
          <Link href={`/project/team/${m.id}`} className={s.person}>
            <span className={s.icon}>
              <Face id={m.id} look={m.look} n={n} />
            </span>
            <span>
              <b>{m.name}</b>
              <small>{m.role}</small>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** ALT at the centre, its three platforms going round it: plain SVG and CSS, no 3D library. */
function Orbit() {
  return (
    <div className={s.orbit} aria-hidden="true" data-float="orbit" data-reveal>
      <i className={s.ring} />
      <i className={`${s.ring} ${s.ring2}`} />
      <div className={s.core}>
        <BrandLogo kind="alt" className="h-full w-full" title="" />
      </div>
      <div className={s.spin}>
        {PLATFORMS.map((p, n) => (
          <span key={p.kind} className={s.moon} style={{ "--a": `${n * 120 - 90}deg`, "--c": `var(--${p.kind})` }}>
            <span>
              <BrandLogo kind={p.kind} className="h-full w-full" title="" />
              <small>{p.name}</small>
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** The three platforms, what joins them, and the orbit beside them. */
function Platforms() {
  return (
    <section id="how" className={s.section}>
      <div className={s.how}>
        <Head kicker="How it works" title="One AI. Three places to live." />
        <Orbit />
        <div className={s.platforms}>
          {PLATFORMS.map((p, n) => (
            <article key={p.kind} className={s.platform} style={{ "--c": `var(--${p.kind})`, "--i": n }} data-reveal>
              <BrandLogo kind={p.kind} className="h-11 w-11" title="" />
              <h3>
                {p.name} <small>{p.what}</small>
              </h3>
              <p>{p.line}</p>
            </article>
          ))}
        </div>
      </div>
      <p className={s.coreLine} data-reveal>
        <BrandLogo kind="alt" className="h-6 w-6" title="" />
        <span>
          <b>ALT Core</b> {CORE_LINE}
        </span>
      </p>
    </section>
  );
}

// The tools most people will recognise; the rest open on request.
const TOP = ["Flutter", "Next.js", "React", "Node.js", "TypeScript", "PostgreSQL", "Solidity", "Polygon", "IPFS", "Python", "PyTorch", "Hugging Face", "FastAPI", "Gemini", "GitHub", "AWS EC2"];

function Logo({ t }) {
  return (
    <span className={s.logo} style={{ "--brand": t.hex ?? "var(--ink)" }} title={t.name}>
      {t.d ? (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d={t.d} />
        </svg>
      ) : (
        <i className={s.mark} aria-hidden="true">
          {t.mark}
        </i>
      )}
      {t.name}
    </span>
  );
}

/** The numbers, three measured results, and the tools: short by default, every tool one click away. */
function Built() {
  const [open, setOpen] = useState(false);
  const all = [...new Map(TECH.flatMap((g) => g.items).map((t) => [t.name, t])).values()];
  const top = TOP.map((n) => all.find((t) => t.name === n)).filter(Boolean);
  const picked = MODELS.filter((m) => !m.metric.includes("simulated")).slice(0, 3);
  return (
    <section id="built" className={s.section}>
      <Head kicker="Built and measured" title="Real software, tested and measured." />
      <ul className={s.numbers} data-reveal>
        {NUMBERS.map((n) => (
          <li key={n.label}>
            <b>
              {n.value}
              {n.suffix}
            </b>
            <span>{n.label.split(":")[0]}</span>
          </li>
        ))}
      </ul>
      <p className={s.metrics} data-reveal>
        {picked.map((m) => (
          <span key={m.name}>
            {m.name} <b>{m.value.toFixed(3)}</b> <small>{m.metric}</small>
          </span>
        ))}
      </p>
      <div className={s.tools} data-reveal>
        {open ? (
          TECH.map((g) => (
            <div key={g.title} className={s.toolGroup}>
              <p>{g.title}</p>
              <div>
                {g.items.map((t) => (
                  <Logo key={t.name} t={t} />
                ))}
              </div>
            </div>
          ))
        ) : (
          <div className={s.toolRow}>
            {top.map((t) => (
              <Logo key={t.name} t={t} />
            ))}
          </div>
        )}
        <button type="button" className={s.more} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? "Show fewer" : `See all ${all.length} tools`}
        </button>
      </div>
    </section>
  );
}

/** The way out: the live apps, the code, and anything else the team shared. */
function Ending({ more }) {
  const links = [
    { href: "/", kind: "altar", title: "Open ALTAR", sub: "The marketplace, live" },
    { href: "/get/alter", kind: "alter", title: "Get ALTER", sub: "Android app" },
    { href: "/get/altera", kind: "altera", title: "Get ALTERA", sub: "Android app" },
  ];
  return (
    <footer className={s.ending}>
      <div className={s.endingInner}>
        <h2>Try it yourself.</h2>
        <div className={s.endLinks}>
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={s.endLink}>
              <BrandLogo kind={l.kind} className="h-8 w-8" title="" />
              <span>
                <b>{l.title}</b>
                <small>{l.sub}</small>
              </span>
            </Link>
          ))}
          <a href={PROJECT.repo} target="_blank" rel="noreferrer" className={s.endLink}>
            <svg viewBox="0 0 24 24" aria-hidden="true" className={s.gh}>
              <path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 0-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.2.5-2.3 1.3-3.1-.2-.4-.6-1.6 0-3.2 0 0 1-.3 3.4 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.6.2 2.8 0 3.2.9.8 1.3 1.9 1.3 3.2 0 4.6-2.8 5.6-5.5 5.9.5.4.9 1 .9 2.2v3.3c0 .3.1.7.8.6A12 12 0 0 0 12 .3" />
            </svg>
            <span>
              <b>The source code</b>
              <small>On GitHub</small>
            </span>
          </a>
          {more.map((m) => (
            <a key={m.id} href={m.url || `/project/${m.slug}`} target="_blank" rel="noreferrer" className={s.endLink}>
              <span>
                <b>{m.title}</b>
                {m.subtitle && <small>{m.subtitle}</small>}
              </span>
            </a>
          ))}
        </div>
        <p className={s.fine}>
          {PROJECT.name} · {PROJECT.university} · {PROJECT.kind} · The faces are drawings, not portraits.
        </p>
      </div>
    </footer>
  );
}
