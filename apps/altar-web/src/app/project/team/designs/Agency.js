"use client";
import Link from "next/link";
import { useState } from "react";
import { BrandLogo } from "../../../../components/BrandLogo";
import { PROJECT } from "../../content";
import { bare, Count, initials, PrintButton, usePointerLight } from "../bits";
import { Scene } from "../Scenes";
import a from "./agency.module.css";

/** Agency: a dark studio site lit by one warm lamp that follows the mouse (idea: the sample page the owner shared).
 * A lit stage with a glass card, light wide capitals ending in an italic word, cream and glowing cards, and a list
 * of work that opens row by row. */
export default function Agency({ me, photo, pdf, others }) {
  const light = usePointerLight();
  const [one, two, last] = me.tagline;
  const tools = me.skills.flatMap((g) => g.items);
  const words = me.part.title.split(" ");
  const cut = Math.ceil(words.length / 2);
  return (
    <div className={a.site}>
      <section className={a.stage} {...light}>
        <i className={a.lamp} aria-hidden="true" />
        <i className={a.disc} aria-hidden="true" />
        <header className={a.nav}>
          <Link href="/project" className={a.brand} aria-label={`${PROJECT.name}: the project`}>
            <BrandLogo kind="alt" className="h-7 w-7" title="" /> {me.first.toLowerCase()}
          </Link>
          <nav aria-label="Sections">
            <a href="#part">Project</a>
            <a href="#work">Work</a>
            <a href="#skills">Skills</a>
            <a href="#team">Team</a>
          </nav>
          <Go href={`mailto:${me.email}`} loud>
            Let&apos;s talk
          </Go>
        </header>

        <div className={a.lead}>
          <div>
            <h1 className={a.name}>
              {photo && <img src={photo} alt="" />}
              {me.name} <span>{me.role}</span>
            </h1>
            <p className={a.big} aria-label={me.tagline.join(" ")}>
              {[one, two].map((t, i) => (
                <span key={t} className={a.mask} aria-hidden="true">
                  <span style={{ "--i": i }}>{t}</span>
                </span>
              ))}
              <span className={a.mask} aria-hidden="true">
                <em style={{ "--i": 2 }}>{last}</em>
              </span>
            </p>
          </div>
          <div className={a.glass}>
            <Scene kind={me.scene} />
            <Go href={`mailto:${me.email}`} loud wide>
              Get in touch
            </Go>
          </div>
        </div>

        <div className={a.under}>
          <ul>
            {me.facts.map((f) => (
              <li key={f.label}>
                <Count value={f.value} />
                <span>{f.label}</span>
              </li>
            ))}
          </ul>
          <div className={a.pitch}>
            <p>{me.summary}</p>
            <div>
              <PrintButton className={a.print} iconClass={a.icon} />
              {pdf && <Go href={pdf}>CV as a PDF</Go>}
              {me.links.map((l) => (
                <Go key={l.url} href={l.url}>
                  {l.label}
                </Go>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className={a.strip} aria-hidden="true">
        <div>
          {[...tools, ...tools].map((t, i) => (
            <span key={i}>{t}</span>
          ))}
        </div>
      </div>

      <section id="part" className={a.section}>
        <h2 data-reveal>
          {words.slice(0, cut).join(" ")} <b>{words.slice(cut).join(" ")}</b>
        </h2>
        <div className={a.cards}>
          {me.part.modules.map(([code, name], i) => (
            <article key={code} style={{ "--i": i }} data-reveal>
              <h3>{name}</h3>
              <b>{code}</b>
            </article>
          ))}
        </div>
        <div className={a.says}>
          {me.part.points.map((t, i) => (
            <p key={t} style={{ "--i": i }} data-reveal>
              {t}
            </p>
          ))}
        </div>
        <div className={a.row}>
          <Go href="/project">The whole project</Go>
          <Go href={PROJECT.repo}>Source code</Go>
          {me.part.extra && <Go href={me.part.extra.url}>{me.part.extra.label}</Go>}
        </div>
      </section>

      {me.projects.length > 0 && (
        <section className={a.section}>
          <h2 data-reveal>
            Selected <b>projects</b>
          </h2>
          <div className={a.shots}>
            {me.projects.map((pr, i) => (
              <article key={pr.name} style={{ "--i": i }} data-reveal {...light}>
                <h3>{pr.name}</h3>
                <p>{pr.line}</p>
                <small>{pr.tags.join(" / ")}</small>
                {pr.url && <Go href={pr.url}>{bare(pr.url)}</Go>}
              </article>
            ))}
          </div>
        </section>
      )}

      <Work me={me} />

      <section id="skills" className={a.section}>
        <h2 data-reveal>
          The <b>toolkit</b>
        </h2>
        <dl className={a.kit}>
          {me.skills.map((g, i) => (
            <div key={g.group} style={{ "--i": i }} data-reveal>
              <dt>{g.group}</dt>
              <dd>
                {g.items.map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={a.section}>
        <div className={a.school}>
          {me.education.map((e, i) => (
            <article key={e.what} style={{ "--i": i }} data-reveal>
              <h3>{e.what}</h3>
              <p>{e.where}</p>
              <b>{[e.when, e.note].filter(Boolean).join(" · ")}</b>
            </article>
          ))}
        </div>
        {(me.certs || me.languages) && (
          <ul className={a.certs} data-reveal>
            {me.certs?.map((x) => (
              <li key={x.name}>
                {x.url ? (
                  <a href={x.url} target="_blank" rel="noreferrer">
                    {x.name} ↗
                  </a>
                ) : (
                  x.name
                )}
                <time>{x.when}</time>
              </li>
            ))}
            {me.languages && <li>{me.languages}</li>}
          </ul>
        )}
      </section>

      <section id="team" className={a.section}>
        <h2 data-reveal>
          Made <b>with</b>
        </h2>
        <div className={a.mates}>
          {others.map((o, i) => (
            <Link key={o.id} href={`/project/team/${o.id}`} style={{ "--i": i }} data-reveal>
              <span aria-hidden="true">{initials(o)}</span>
              <b>{o.name}</b>
              <small>{o.role}</small>
              <Arrow />
            </Link>
          ))}
        </div>
      </section>

      <footer className={a.end} {...light}>
        <i className={a.lamp} aria-hidden="true" />
        <p className={a.big}>
          <span>Say</span> <em>hello</em>
        </p>
        <a href={`mailto:${me.email}`} className={a.mail}>
          {me.email}
        </a>
        <p className={a.fine}>
          {PROJECT.name}, {PROJECT.university}
        </p>
      </footer>
    </div>
  );
}

const Arrow = () => (
  <i className={a.arrow} aria-hidden="true">
    <svg viewBox="0 0 24 24">
      <path d="M7 17 17 7M9 7h8v8" />
    </svg>
  </i>
);

/** A pill with a round arrow at its end. */
function Go({ href, loud = false, wide = false, children }) {
  const cls = [a.go, loud && a.loud, wide && a.wide].filter(Boolean).join(" ");
  const inside = (
    <>
      <span>{children}</span>
      <Arrow />
    </>
  );
  if (href.startsWith("/project")) return <Link href={href} className={cls}>{inside}</Link>;
  const out = href.startsWith("mailto:") ? {} : { target: "_blank", rel: "noreferrer" };
  return (
    <a href={href} className={cls} {...out}>
      {inside}
    </a>
  );
}

/** Jobs and leadership: big quiet rows; the open one lights up. */
function Work({ me }) {
  const rows = [...me.experience, ...(me.leadership ?? [])];
  const [open, setOpen] = useState(0);
  return (
    <section id="work" className={a.section}>
      <h2 data-reveal>
        Where I&apos;ve <b>worked</b>
      </h2>
      <ol className={a.work}>
        {rows.map((x, i) => (
          <li key={x.role + x.org} data-open={open === i || undefined} style={{ "--i": i }} data-reveal>
            <button type="button" onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}>
              <span>
                <b>{x.role}</b>
                <small>{x.org}</small>
              </span>
              {x.when && <time>{x.when}</time>}
              <Arrow />
            </button>
            <div className={a.fold}>
              <div>
                {x.points.map((t) => (
                  <p key={t}>{t}</p>
                ))}
              </div>
            </div>
          </li>
        ))}
      </ol>
      {me.also && <p className={a.also}>Also: {me.also}</p>}
    </section>
  );
}
