"use client";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { BrandLogo } from "../../../components/BrandLogo";
import { PROJECT } from "../content";
import { AdminEdit, TopBar, useReveal, useShowcase } from "../parts";
import s from "../project.module.css";
import { PEOPLE, person } from "./people";
import { Scene } from "./Scenes";
import p from "./portfolio.module.css";

/**
 * A team member's portfolio (owner, 2026-12-21): their CV as a page, in the project's light showcase theme, with a
 * moving picture of their part of The ALT Ecosystem (like the ALTER and ALTERA download pages) and a "Print résumé"
 * button. The printed résumé is a separate one-page sheet (print-only), so the screen can stay playful.
 * If an admin added the person's CV in the Command Centre (showcase item `cvSlug`), its photo and PDF are used too.
 */
export default function Portfolio({ id }) {
  const me = person(id);
  const { items } = useShowcase();
  const root = useReveal([id]);
  const cv = (items ?? []).find((i) => i.slug === me.cvSlug);
  const photo = cv?.cover || null;
  const pdf = cv?.file?.type === "application/pdf" ? cv.file.url : null;
  const others = PEOPLE.filter((o) => o.id !== id);

  return (
    <div data-theme="showcase" className={`${s.page} ${p.root}`} style={{ "--me": me.accent }} ref={root}>
      <div className={p.screen}>
        <TopBar />
        <Hero me={me} photo={photo} pdf={pdf} />
        <Part me={me} />
        <Timeline id="experience" kicker="Experience" title="Where I have worked." rows={me.experience} />
        {me.projects.length > 0 && <Projects me={me} />}
        {me.leadership && <Timeline id="leadership" kicker="Leadership and volunteering" title="Beyond the code." rows={me.leadership} also={me.also} />}
        <Skills me={me} />
        <Education me={me} />
        <Team others={others} />
        <footer className={s.footer}>
          <div className={s.footerMark}>
            <BrandLogo kind="alt" animated className="h-12 w-12" title="" />
            <p>
              <b>{PROJECT.name}</b>
              <span>
                {PROJECT.university} · {PROJECT.kind}
              </span>
            </p>
          </div>
        </footer>
        <AdminEdit />
      </div>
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

function Hero({ me, photo, pdf }) {
  return (
    <section className={p.hero}>
      <div className={p.heroText}>
        <div className={p.who}>
          <span className={p.avatar}>
            <i className={p.avatarRing} aria-hidden="true" />
            {photo ? <img src={photo} alt="" /> : <b aria-hidden="true">{initials(me)}</b>}
          </span>
          <p className={p.badge}>
            <BrandLogo kind="alt" className="h-5 w-5" title="" />
            {PROJECT.name} · team
          </p>
        </div>
        <h1 className={`${p.name} ${me.name.length > 18 ? p.nameLong : ""}`}>
          {me.name.split(" ").map((w, i) => (
            <span key={i} style={{ "--i": i }}>
              {w}
            </span>
          ))}
        </h1>
        <p className={p.role}>{me.role}</p>
        <p className={p.summary}>{me.summary}</p>
        <div className={p.ctas}>
          <PrintButton className={s.btnPrimary} />
          {pdf && (
            <a href={pdf} target="_blank" rel="noreferrer" className={s.btnGhost}>
              The CV as a PDF
            </a>
          )}
          <a href={`mailto:${me.email}`} className={s.btnGhost}>
            Email {me.first}
          </a>
          {me.links.map((l) => (
            <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className={s.btnGhost}>
              {l.label} ↗
            </a>
          ))}
        </div>
        <ul className={p.facts}>
          {me.facts.map((f, i) => (
            <li key={f.label} style={{ "--i": i }}>
              <b>{f.value}</b>
              <span>{f.label}</span>
            </li>
          ))}
        </ul>
      </div>
      <Scene kind={me.scene} />
    </section>
  );
}

function Head({ kicker, title }) {
  return (
    <header className={s.head} data-reveal>
      <p className={`${s.kicker} ${p.kicker}`}>{kicker}</p>
      <h2>{title}</h2>
    </header>
  );
}

/** Their part of The ALT Ecosystem: the modules they answered for, and what they built. */
function Part({ me }) {
  return (
    <section id="part" className={s.section}>
      <Head kicker="My part in The ALT Ecosystem" title={me.part.title} />
      <div className={p.partGrid}>
        <ol className={p.modules}>
          {me.part.modules.map(([code, name], i) => (
            <li key={code} style={{ "--i": i }} data-reveal>
              <span className={p.code}>{code}</span>
              <span>{name}</span>
            </li>
          ))}
        </ol>
        <div className={p.partText} data-reveal>
          <ul className={p.points}>
            {me.part.points.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <div className={p.partLinks}>
            <Link href="/project" className={s.btnGhost}>
              The whole project
            </Link>
            <a href={PROJECT.repo} target="_blank" rel="noreferrer" className={s.btnGhost}>
              Source code ↗
            </a>
            {me.part.extra && (
              <a href={me.part.extra.url} target="_blank" rel="noreferrer" className={s.btnGhost}>
                {me.part.extra.label} ↗
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Jobs or leadership: a line that draws itself down the page, a dot for each row. */
function Timeline({ id, kicker, title, rows, also }) {
  return (
    <section id={id} className={s.section}>
      <Head kicker={kicker} title={title} />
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
  return (
    <section id="projects" className={s.section}>
      <Head kicker="Projects" title="Other things I have built." />
      <div className={p.projects}>
        {me.projects.map((pr, i) => {
          const Tag = pr.url ? "a" : "article";
          const link = pr.url ? { href: pr.url, target: "_blank", rel: "noreferrer" } : {};
          return (
            <Tag key={pr.name} className={p.project} style={{ "--i": i }} data-reveal {...link}>
              <span className={p.projectGlow} aria-hidden="true" />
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

/** Every skill rolling by on a ribbon, then the same skills in their groups. */
function Skills({ me }) {
  const all = me.skills.flatMap((g) => g.items);
  return (
    <section id="skills" className={s.section}>
      <Head kicker="Skills" title="What I work with." />
      <div className={p.ribbon} aria-hidden="true">
        <div className={p.ribbonTrack}>
          {[...all, ...all].map((t, i) => (
            <span key={i}>
              {t}
              <i>✦</i>
            </span>
          ))}
        </div>
      </div>
      <div className={p.skillGroups}>
        {me.skills.map((g, i) => (
          <div key={g.group} className={p.skillGroup} style={{ "--i": i }} data-reveal>
            <p>{g.group}</p>
            <div>
              {g.items.map((t) => (
                <span key={t}>{t}</span>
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
    <section id="education" className={s.section}>
      <Head kicker="Education" title={me.certs ? "Education and certificates." : "Education."} />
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

/** The other two, one tap away. */
function Team({ others }) {
  return (
    <section className={s.section} style={{ paddingBottom: "clamp(48px, 8vw, 88px)" }}>
      <Head kicker="The team" title="Built together." />
      <div className={p.team}>
        {others.map((o, i) => (
          <Link key={o.id} href={`/project/team/${o.id}`} className={p.mate} style={{ "--i": i, "--mate": o.accent }} data-reveal>
            <span className={p.mateInitials} aria-hidden="true">
              {initials(o)}
            </span>
            <span>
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

// ------------------------------------------------------------------ the printed résumé

/** One A4 page, ink on white, shown only when printing. */
const never = () => () => {};

function Sheet({ me }) {
  const origin = useSyncExternalStore(never, () => window.location.origin, () => "");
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
