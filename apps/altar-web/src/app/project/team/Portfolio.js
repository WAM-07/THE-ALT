"use client";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { BrandLogo } from "../../../components/BrandLogo";
import { useParallax, useTilt } from "../../../components/motion";
import { PROJECT } from "../content";
import { AdminEdit, TopBar, useReveal, useShowcase } from "../parts";
import s from "../project.module.css";
import { PEOPLE, person } from "./people";
import { Scene } from "./Scenes";
import p from "./portfolio.module.css";

/**
 * A team member's portfolio (owner, 2026-12-21): their CV as a loud, moving page. Each person has their own inks
 * (data-cv: Wamiq greens, Soban blush, Tayyab orange) and the visitor picks how they are laid out (data-cv-look:
 * Poster, Afterglow, Riso, Flood) with the Theme button; both live in globals.css. "Print résumé" prints a separate,
 * plain one-page sheet. If an admin added the person's CV in the Command Centre (showcase item `cvSlug`), its photo
 * and PDF are used too.
 */

// ------------------------------------------------------------------ the look (theme), kept per browser

export const LOOKS = [
  { id: "poster", name: "Poster", note: "Loud ink on bright paper" },
  { id: "night", name: "Afterglow", note: "Lit up in the dark" },
  { id: "riso", name: "Riso", note: "Two inks, printed by hand" },
  { id: "flood", name: "Flood", note: "Colour from wall to wall" },
];
const LOOK_KEY = "alt-cv-look";
const lookListeners = new Set();
const readLook = () => {
  try {
    const v = localStorage.getItem(LOOK_KEY);
    return LOOKS.some((l) => l.id === v) ? v : "poster";
  } catch {
    return "poster";
  }
};
const subscribeLook = (fn) => {
  lookListeners.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    lookListeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
};
function setLook(id) {
  try {
    localStorage.setItem(LOOK_KEY, id);
  } catch {
    // private mode: the choice lasts for this page only
  }
  lookListeners.forEach((fn) => fn());
}
const useLook = () => useSyncExternalStore(subscribeLook, readLook, () => "poster");

const never = () => () => {};
const useOrigin = () => useSyncExternalStore(never, () => window.location.origin, () => "");

// ------------------------------------------------------------------ page

export default function Portfolio({ id }) {
  const me = person(id);
  const look = useLook();
  const { items } = useShowcase();
  const root = useReveal([id]);
  const cv = (items ?? []).find((i) => i.slug === me.cvSlug);
  const photo = cv?.cover || null;
  const pdf = cv?.file?.type === "application/pdf" ? cv.file.url : null;
  const others = PEOPLE.filter((o) => o.id !== id);

  return (
    <div data-theme="showcase" data-cv={me.palette} data-cv-look={look} className={`${s.page} ${p.root}`} ref={root}>
      <i className={p.progress} aria-hidden="true" />
      <div className={p.screen}>
        <TopBar />
        <Hero me={me} photo={photo} pdf={pdf} />
        <Ribbons me={me} />
        <Part me={me} />
        <Timeline id="experience" n="02" head={["Where I've", "worked"]} rows={me.experience} />
        {me.projects.length > 0 && <Projects me={me} />}
        {me.leadership && <Timeline id="leadership" n="04" head={["Beyond", "the code"]} rows={me.leadership} also={me.also} />}
        <Skills me={me} />
        <Education me={me} />
        <Team others={others} />
        <Outro me={me} />
        <div className={p.adminSpot}>
          <AdminEdit />
        </div>
      </div>
      <LookSwitch look={look} />
      <Sheet me={me} />
    </div>
  );
}

/** First name and surname: WE, SM, TA. */
const initials = (m) => `${m.first[0]}${m.name.split(/\s+/).at(-1)[0]}`.toUpperCase();

function PrintButton({ className }) {
  return (
    <button type="button" className={className} onClick={() => window.print()}>
      <svg viewBox="0 0 24 24" aria-hidden="true" className={p.btnIcon}>
        <path d="M7 9V3h10v6M7 18H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M7 14h10v7H7z" />
      </svg>
      Print résumé
    </button>
  );
}

/** A number that runs up to its value when it first comes into view ("3.65", "500+", "92%"). */
function Count({ value }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    const m = String(value).match(/^(\D*)(\d+(?:\.\d+)?)(.*)$/);
    if (!el || !m || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const [, pre, num, post] = m;
    const target = Number(num);
    const places = (num.split(".")[1] || "").length;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const tick = (t) => {
        const k = Math.min(1, (t - t0) / 1400);
        el.textContent = pre + (target * (1 - (1 - k) ** 3)).toFixed(places) + post;
        if (k < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value]);
  return <b ref={ref}>{value}</b>;
}

/** Big words that rise out of a slot, one after another. */
function Rise({ text, start = 0 }) {
  return text.split(" ").map((w, i) => (
    <span key={i} className={p.slot}>
      <span style={{ "--d": start + i }}>{w}</span>{" "}
    </span>
  ));
}

// ------------------------------------------------------------------ hero

/** Shapes that drift behind the hero and lean with the mouse (--px, --py from useParallax). */
function Shapes() {
  return (
    <div className={p.shapes} aria-hidden="true">
      <svg viewBox="0 0 100 100" className={`${p.shape} ${p.sStar}`}>
        <path d="M50 0Q56 44 100 50 56 56 50 100 44 56 0 50 44 44 50 0Z" />
      </svg>
      <i className={`${p.shape} ${p.sRing}`} />
      <i className={`${p.shape} ${p.sDot}`} />
      <svg viewBox="0 0 120 40" className={`${p.shape} ${p.sWave}`}>
        <path d="M2 20q14-18 29 0t29 0 29 0 29 0" />
      </svg>
      <i className={`${p.shape} ${p.sPill}`} />
      <svg viewBox="0 0 100 100" className={`${p.shape} ${p.sStar2}`}>
        <path d="M50 0Q56 44 100 50 56 56 50 100 44 56 0 50 44 44 50 0Z" />
      </svg>
    </div>
  );
}

/** The sticker on the picture's corner: words turning round a star. */
function Sticker() {
  return (
    <span className={p.sticker} aria-hidden="true">
      <svg viewBox="0 0 120 120">
        <defs>
          <path id="cv-circle" d="M60 60m-44 0a44 44 0 1 1 88 0a44 44 0 1 1-88 0" />
        </defs>
        <g className={p.stickerSpin}>
          <text>
            <textPath href="#cv-circle">THE ALT ECOSYSTEM ✦ FINAL YEAR PROJECT ✦ 2026 ✦</textPath>
          </text>
        </g>
        <path d="M60 38Q62.8 57.2 82 60 62.8 62.8 60 82 57.2 62.8 38 60 57.2 57.2 60 38Z" className={p.stickerStar} />
      </svg>
    </span>
  );
}

function Hero({ me, photo, pdf }) {
  const parallax = useParallax();
  const words = me.name.split(" ");
  const last = words.pop();
  return (
    <section className={p.hero} {...parallax}>
      <Shapes />
      <div className={p.heroInner}>
        <div className={p.heroText}>
          <div className={p.who}>
            <span className={p.avatar}>
              <i className={p.avatarRing} aria-hidden="true" />
              {photo ? <img src={photo} alt="" /> : <b aria-hidden="true">{initials(me)}</b>}
            </span>
            <p className={p.badge}>
              <i className={p.live} aria-hidden="true" />
              {PROJECT.name} · team
            </p>
          </div>
          <h1 className={`${p.name} ${me.name.length > 16 ? p.nameLong : ""}`} aria-label={me.name}>
            <span aria-hidden="true">
              <Rise text={words.join(" ")} />
              <span className={`${p.slot} ${p.nameLast}`}>
                <span style={{ "--d": words.length }}>{last}</span>
              </span>
            </span>
          </h1>
          <p className={p.role}>
            <mark>{me.role}</mark>
          </p>
          <p className={p.summary}>{me.summary}</p>
          <div className={p.ctas}>
            <PrintButton className={p.btnLoud} />
            {pdf && (
              <a href={pdf} target="_blank" rel="noreferrer" className={p.btnLine}>
                The CV as a PDF
              </a>
            )}
            <a href={`mailto:${me.email}`} className={p.btnLine}>
              Email {me.first}
            </a>
            {me.links.map((l) => (
              <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className={p.btnLine}>
                {l.label} ↗
              </a>
            ))}
          </div>
        </div>
        <div className={p.stage}>
          <Scene kind={me.scene} />
          <Sticker />
        </div>
      </div>
      <ul className={p.facts}>
        {me.facts.map((f, i) => (
          <li key={f.label} style={{ "--i": i }} data-ink={["deep", "spark", "paper"][i % 3]}>
            <Count value={f.value} />
            <span>{f.label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Two bands of words crossing each other, rolling in opposite directions. */
function Ribbons({ me }) {
  const a = [me.role, ...me.ribbon];
  const b = me.skills.flatMap((g) => g.items).slice(0, 14);
  const band = (words) =>
    [...words, ...words].map((w, i) => (
      <span key={i}>
        {w}
        <i>✦</i>
      </span>
    ));
  return (
    <div className={p.ribbons} aria-hidden="true">
      <div className={`${p.band} ${p.bandA}`}>
        <div className={p.track}>{band(a)}</div>
      </div>
      <div className={`${p.band} ${p.bandB}`}>
        <div className={`${p.track} ${p.trackBack}`}>{band(b)}</div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ sections

/** A section's title: a number, then shouting capitals answered by one word in italic serif. */
function Head({ n, head: [loud, soft], lead }) {
  return (
    <header className={p.head} data-reveal>
      <p className={p.kicker}>
        <span>/{n}</span>
      </p>
      <h2>
        <Rise text={loud} />
        <span className={p.slot}>
          <em style={{ "--d": loud.split(" ").length }}>{soft}</em>
        </span>
      </h2>
      {lead && <p className={p.lead}>{lead}</p>}
    </header>
  );
}

/** Their part of The ALT Ecosystem: the modules as big tiles, and what they built. */
function Part({ me }) {
  const tilt = useTilt(6);
  return (
    <section id="part" className={p.section}>
      <Head n="01" head={["My part in", "the project"]} lead={me.part.title} />
      <div className={p.bento}>
        {me.part.modules.map(([code, name], i) => (
          <article key={code} className={`${p.tile} tilt`} data-ink={["shout", "deep", "spark", "paper"][i % 4]} style={{ "--i": i }} data-reveal {...tilt}>
            <span className="tilt-shine" aria-hidden="true" />
            <b className={p.tileCode}>{code}</b>
            <span>{name}</span>
          </article>
        ))}
        <div className={p.partText} data-reveal>
          <ul className={p.points}>
            {me.part.points.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <div className={p.partLinks}>
            <Link href="/project" className={p.btnLine}>
              The whole project
            </Link>
            <a href={PROJECT.repo} target="_blank" rel="noreferrer" className={p.btnLine}>
              Source code ↗
            </a>
            {me.part.extra && (
              <a href={me.part.extra.url} target="_blank" rel="noreferrer" className={p.btnLine}>
                {me.part.extra.label} ↗
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Jobs or leadership: a line that draws itself down the page, a beating dot for each row. */
function Timeline({ id, n, head, rows, also }) {
  return (
    <section id={id} className={p.section}>
      <Head n={n} head={head} />
      <ol className={p.timeline} data-reveal>
        {rows.map((r, i) => (
          <li key={r.role + r.org} style={{ "--i": i }}>
            <div className={p.tlHead}>
              <h3>
                {r.role} <span>· {r.org}</span>
              </h3>
              {r.when && <time>{r.when}</time>}
            </div>
            <ul>
              {r.points.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      {also && (
        <p className={p.also} data-reveal>
          <b>Also:</b> {also}
        </p>
      )}
    </section>
  );
}

function Projects({ me }) {
  const tilt = useTilt(7);
  return (
    <section id="projects" className={p.section}>
      <Head n="03" head={["Things I've", "built"]} />
      <div className={p.projects}>
        {me.projects.map((pr, i) => {
          const Tag = pr.url ? "a" : "article";
          const link = pr.url ? { href: pr.url, target: "_blank", rel: "noreferrer" } : {};
          return (
            <Tag key={pr.name} className={`${p.project} tilt`} style={{ "--i": i }} data-reveal {...link} {...tilt}>
              <span className="tilt-shine" aria-hidden="true" />
              <span className={p.projectNo}>{String(i + 1).padStart(2, "0")}</span>
              <h3>
                {pr.name} {pr.url && <i aria-hidden="true">↗</i>}
              </h3>
              {pr.url && <p className={p.projectUrl}>{pr.url.replace(/^https?:\/\//, "").replace(/\/$/, "")}</p>}
              <p>{pr.line}</p>
              <div className={p.tags}>
                {pr.tags.map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </div>
            </Tag>
          );
        })}
      </div>
    </section>
  );
}

function Skills({ me }) {
  return (
    <section id="skills" className={p.section}>
      <Head n="05" head={["What I", "work with"]} />
      <div className={p.skillGroups}>
        {me.skills.map((g, i) => (
          <div key={g.group} className={p.skillGroup} style={{ "--i": i }} data-reveal>
            <p>{g.group}</p>
            <div>
              {g.items.map((t, j) => (
                <span key={t} style={{ "--j": j }}>
                  {t}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Education({ me }) {
  return (
    <section id="education" className={p.section}>
      <Head n="06" head={["Where I", "learned"]} />
      <div className={p.eduGrid}>
        {me.education.map((e, i) => (
          <article key={e.what} className={p.edu} style={{ "--i": i }} data-reveal>
            {i === 0 && <img src="/project/comsats.png" alt="" width={34} height={34} />}
            <h3>{e.what}</h3>
            <p>{e.where}</p>
            <p className={p.eduMeta}>{[e.when, e.note].filter(Boolean).join(" · ")}</p>
          </article>
        ))}
      </div>
      {me.certs && (
        <ul className={p.certs} data-reveal>
          {me.certs.map((c) => (
            <li key={c.name}>
              {c.url ? (
                <a href={c.url} target="_blank" rel="noreferrer">
                  {c.name} ↗
                </a>
              ) : (
                <span>{c.name}</span>
              )}
              <time>{c.when}</time>
            </li>
          ))}
        </ul>
      )}
      {me.languages && (
        <p className={p.also} data-reveal>
          <b>Languages:</b> {me.languages}
        </p>
      )}
    </section>
  );
}

/** The other two, each in their own colours. */
function Team({ others }) {
  return (
    <section className={p.section}>
      <Head n="07" head={["Built", "together"]} />
      <div className={p.team}>
        {others.map((o, i) => (
          <Link key={o.id} href={`/project/team/${o.id}`} className={p.mate} data-cv={o.palette} style={{ "--i": i }} data-reveal>
            <span className={p.mateInitials} aria-hidden="true">
              {initials(o)}
            </span>
            <span className={p.mateText}>
              <b>{o.name}</b>
              <small>{o.role}</small>
            </span>
            <i aria-hidden="true">→</i>
          </Link>
        ))}
      </div>
    </section>
  );
}

/** The way out: say hello, in letters as big as the page allows. */
function Outro({ me }) {
  return (
    <footer className={p.outro}>
      <div className={p.outroBand} aria-hidden="true">
        <div className={p.track}>
          {Array.from({ length: 10 }, (_, i) => (
            <span key={i}>
              Say hello <i>✦</i>
            </span>
          ))}
        </div>
      </div>
      <div className={p.outroInner} data-reveal>
        <p className={p.kicker}>
          <span>/08</span>
        </p>
        <h2 className={p.outroTitle}>
          <Rise text="Let's talk" />
          <span className={p.slot}>
            <em style={{ "--d": 2 }}>with {me.first}</em>
          </span>
        </h2>
        <a href={`mailto:${me.email}`} className={p.mail}>
          <span>{me.email}</span>
          <i aria-hidden="true">↗</i>
        </a>
        <div className={p.ctas}>
          <PrintButton className={p.btnLoud} />
          {me.links.map((l) => (
            <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className={p.btnLine}>
              {l.label} ↗
            </a>
          ))}
          <Link href="/project" className={p.btnLine}>
            The project
          </Link>
        </div>
        <p className={p.outroMark}>
          <BrandLogo kind="alt" animated className="h-9 w-9" title="" />
          <span>
            <b>{PROJECT.name}</b> · {PROJECT.university} · {PROJECT.kind}
          </span>
        </p>
      </div>
    </footer>
  );
}

// ------------------------------------------------------------------ the theme button

function LookSwitch({ look }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return;
    const away = (e) => !box.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  const current = LOOKS.find((l) => l.id === look) ?? LOOKS[0];
  const next = () => setLook(LOOKS[(LOOKS.indexOf(current) + 1) % LOOKS.length].id);
  return (
    <div className={p.switch} ref={box}>
      {open && (
        <div className={p.switchMenu} role="group" aria-label="Page theme">
          {LOOKS.map((l) => (
            <button
              key={l.id}
              type="button"
              aria-pressed={l.id === look}
              className={p.switchItem}
              onClick={() => {
                setLook(l.id);
                setOpen(false);
              }}
            >
              <span className={p.swatch} data-look={l.id} aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span>
                <b>{l.name}</b>
                <small>{l.note}</small>
              </span>
            </button>
          ))}
        </div>
      )}
      <div className={p.switchBar}>
        <button type="button" className={p.switchMain} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`Theme: ${current.name}. Choose a theme`}>
          <span className={p.swatch} data-look={current.id} aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span>
            <small>Theme</small>
            <b>{current.name}</b>
          </span>
        </button>
        <button type="button" className={p.switchNext} onClick={next} aria-label="Next theme" title="Next theme">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5" />
          </svg>
        </button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ the printed résumé

/** One A4 page, plain ink on white, shown only when printing. */
function Sheet({ me }) {
  const origin = useOrigin();
  const contact = [me.place, me.email, ...me.links.map((l) => l.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""))];
  return (
    <article className={p.sheet} aria-hidden="true">
      <header className={p.sheetHead}>
        <h1>{me.name}</h1>
        <p className={p.sheetRole}>{me.role}</p>
        <p className={p.sheetContact}>{contact.join("  |  ")}</p>
      </header>
      <p className={p.sheetSummary}>{me.summary}</p>

      <SheetPart title="Education">
        {me.education.map((e) => (
          <SheetRow key={e.what} left={<><b>{e.what}</b> · {e.where}</>} right={[e.when, e.note].filter(Boolean).join(" · ")} />
        ))}
      </SheetPart>

      <SheetPart title="Final year project">
        <SheetRow left={<><b>{PROJECT.name}</b> · {PROJECT.repo.replace("https://", "")}</>} right="2026 – 2027" />
        <p className={p.sheetNote}>Modules: {me.part.modules.map(([c, n]) => `${c} ${n}`).join("; ")}.</p>
        <ul>
          {me.part.points.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </SheetPart>

      <SheetPart title={me.experience.length > 1 ? "Experience" : "Internship"}>
        {me.experience.map((r) => (
          <div key={r.role + r.org}>
            <SheetRow left={<><b>{r.role}</b> · {r.org}</>} right={r.when} />
            <ul>
              {r.points.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        ))}
      </SheetPart>

      {me.projects.length > 0 && (
        <SheetPart title="Other projects">
          <ul>
            {me.projects.map((pr) => (
              <li key={pr.name}>
                <b>{pr.name}</b>
                {pr.url && ` (${pr.url.replace(/^https?:\/\//, "").replace(/\/$/, "")})`}: {pr.line}
              </li>
            ))}
          </ul>
        </SheetPart>
      )}

      {me.leadership && (
        <SheetPart title="Leadership and volunteering">
          {me.leadership.map((r) => (
            <div key={r.role}>
              <SheetRow left={<><b>{r.role}</b> · {r.org}</>} right={r.when} />
              <ul>
                {r.points.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          ))}
          {me.also && <p className={p.sheetNote}>Also: {me.also}</p>}
        </SheetPart>
      )}

      <SheetPart title="Skills">
        {me.skills.map((g) => (
          <p key={g.group} className={p.sheetSkill}>
            <b>{g.group}:</b> {g.items.join(", ")}
          </p>
        ))}
      </SheetPart>

      {(me.certs || me.languages) && (
        <SheetPart title="Certificates and languages">
          {me.certs && <p className={p.sheetSkill}>{me.certs.map((c) => `${c.name} (${c.when})`).join("; ")}</p>}
          {me.languages && (
            <p className={p.sheetSkill}>
              <b>Languages:</b> {me.languages}
            </p>
          )}
        </SheetPart>
      )}

      <p className={p.sheetFoot}>
        Portfolio: {origin.replace(/^https?:\/\//, "")}/project/team/{me.id}
      </p>
    </article>
  );
}

function SheetPart({ title, children }) {
  return (
    <section className={p.sheetPart}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function SheetRow({ left, right }) {
  return (
    <p className={p.sheetRow}>
      <span>{left}</span>
      {right && <i>{right}</i>}
    </p>
  );
}
