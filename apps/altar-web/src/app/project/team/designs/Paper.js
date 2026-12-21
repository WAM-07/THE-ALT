"use client";
import Link from "next/link";
import { PROJECT } from "../../content";
import { bare, gradYear, PrintButton } from "../bits";
import { Scene } from "../Scenes";
import n from "./paper.module.css";

const lower = (s) => s[0].toLowerCase() + s.slice(1);

/** Broadsheet: the CV as a newspaper with one spot colour. A blackletter masthead, a lead story in columns round a
 * printed plate, small ads for the skills and a crossword that spells some of them out. */
export default function Paper({ me, photo, pdf, others }) {
  const [one, two, last] = me.tagline;
  return (
    <div className={n.sheet}>
      <header className={n.mast}>
        <p className={n.folio}>
          <span>{me.place}</span>
          <Link href="/project">{PROJECT.name}</Link>
          <span>Class of {gradYear(me)}</span>
        </p>
        <p className={n.title} style={{ "--len": 10 + me.first.length }}>
          The Daily {me.first}
        </p>
        <nav className={n.sections} aria-label="Sections">
          <a href="#story">Front page</a>
          <a href="#work">Appointments</a>
          {me.projects.length > 0 && <a href="#arts">New releases</a>}
          <a href="#ads">Small ads</a>
          <a href="#notices">Notices</a>
        </nav>
      </header>

      <main>
        <section id="story" className={n.front}>
          <div className={n.lead}>
            <h1>
              <span className={n.person}>
                {me.name}, {lower(me.role)}
              </span>
              <span className={n.ink}>
                {one} {two} <em>{last}</em>
              </span>
            </h1>
            <p className={n.deck}>{me.part.title}</p>
            <div className={n.columns}>
              <p className={n.drop}>{me.summary}</p>
              {me.part.points.map((t) => (
                <p key={t}>{t}</p>
              ))}
              <p>
                <Link href="/project">The full report is on the project page</Link>, and{" "}
                <a href={PROJECT.repo} target="_blank" rel="noreferrer">
                  the source is on GitHub
                </a>
                {me.part.extra && (
                  <>
                    , beside{" "}
                    <a href={me.part.extra.url} target="_blank" rel="noreferrer">
                      {me.part.extra.label}
                    </a>
                  </>
                )}
                .
              </p>
            </div>
          </div>
          <div className={n.rightCol}>
            <figure className={n.plate} data-reveal>
              <div>
                <Scene kind={me.scene} />
              </div>
              <figcaption>{PROJECT.name}, as drawn by our own artist.</figcaption>
            </figure>
            <dl className={n.figures} data-reveal>
              {me.facts.map((x) => (
                <div key={x.label}>
                  <dt>{x.label}</dt>
                  <dd>{x.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className={n.modules} aria-label="Modules">
          {me.part.modules.map(([code, name], i) => (
            <article key={code} style={{ "--i": i }} data-reveal>
              <b>{code}</b>
              <h3>{name}</h3>
            </article>
          ))}
        </section>

        <section id="work" className={n.section}>
          <h2>Appointments</h2>
          <div className={n.jobs}>
            {[...me.experience, ...(me.leadership ?? [])].map((x, i) => (
              <article key={x.role + x.org} style={{ "--i": i % 3 }} data-reveal>
                <h3>{x.role}</h3>
                <p className={n.dateline}>{[x.org, x.when].filter(Boolean).join(", ")}</p>
                {x.points.map((t) => (
                  <p key={t}>{t}</p>
                ))}
              </article>
            ))}
            {me.also && (
              <article data-reveal>
                <h3>Also</h3>
                <p>{me.also}</p>
              </article>
            )}
          </div>
        </section>

        {me.projects.length > 0 && (
          <section id="arts" className={n.section}>
            <h2>New releases</h2>
            <div className={n.arts}>
              {me.projects.map((pr, i) => (
                <article key={pr.name} style={{ "--i": i }} data-reveal>
                  <h3>{pr.name}</h3>
                  <p>{pr.line}</p>
                  <p className={n.dateline}>{pr.tags.join(", ")}</p>
                  {pr.url && (
                    <a href={pr.url} target="_blank" rel="noreferrer">
                      Now showing at {bare(pr.url)}
                    </a>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}

        <section id="ads" className={n.section}>
          <h2>Small ads</h2>
          <div className={n.adsGrid}>
            <div className={n.ads}>
              {me.skills.map((g, i) => (
                <article key={g.group} data-kind={i % 4} data-reveal>
                  <h3>{g.group}</h3>
                  <p>{g.items.join(", ")}.</p>
                </article>
              ))}
            </div>
            <Crossword me={me} />
          </div>
        </section>

        <section id="notices" className={n.section}>
          <h2>Notices</h2>
          <div className={n.jobs}>
            {me.education.map((e, i) => (
              <article key={e.what} style={{ "--i": i }} data-reveal>
                <h3>{e.what}</h3>
                <p className={n.dateline}>{e.where}</p>
                <p>{[e.when, e.note].filter(Boolean).join(". ")}</p>
              </article>
            ))}
            {me.certs && (
              <article data-reveal>
                <h3>Certificates</h3>
                {me.certs.map((x) => (
                  <p key={x.name}>
                    {x.url ? (
                      <a href={x.url} target="_blank" rel="noreferrer">
                        {x.name}
                      </a>
                    ) : (
                      x.name
                    )}
                    , {x.when}
                  </p>
                ))}
              </article>
            )}
            {me.languages && (
              <article data-reveal>
                <h3>Languages</h3>
                <p>{me.languages}</p>
              </article>
            )}
          </div>
        </section>

        <section className={n.letters}>
          <div data-reveal>
            <h2>Letters to {me.first}</h2>
            {photo && <img src={photo} alt="" />}
            <a href={`mailto:${me.email}`} className={n.mail}>
              {me.email}
            </a>
            <p className={n.buttons}>
              <PrintButton iconClass={n.icon} />
              {pdf && (
                <a href={pdf} target="_blank" rel="noreferrer">
                  CV as a PDF
                </a>
              )}
              {me.links.map((l) => (
                <a key={l.url} href={l.url} target="_blank" rel="noreferrer">
                  {l.label}
                </a>
              ))}
            </p>
          </div>
          <div data-reveal>
            <h2>Our other papers</h2>
            {others.map((o) => (
              <Link key={o.id} href={`/project/team/${o.id}`} className={n.other}>
                <b>The Daily {o.first}</b>
                <span>
                  {o.name}, {lower(o.role)}
                </span>
              </Link>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

/** A small crossword of their own skills: one word down, each other word crossing it on a shared letter. */
function build(me) {
  const words = [...new Set(me.skills.flatMap((g) => g.items).map((w) => w.replace(/\.js$/i, "").toUpperCase()))].filter((w) => /^[A-Z]{3,10}$/.test(w));
  const down = [...words].sort((a, b) => b.length - a.length)[0];
  const across = [];
  for (let r = 0; r < down.length; r += 2) {
    const w = words.find((x) => x !== down && x.includes(down[r]) && !across.some((y) => y.w === x));
    if (w) across.push({ w, r, at: w.indexOf(down[r]) });
  }
  const left = Math.max(...across.map((x) => x.at));
  const width = left + Math.max(...across.map((x) => x.w.length - x.at));
  const cells = new Map();
  [...down].forEach((ch, r) => cells.set(`${r},${left}`, { ch, r, c: left }));
  across.forEach((x) => [...x.w].forEach((ch, i) => cells.set(`${x.r},${left - x.at + i}`, { ch, r: x.r, c: left - x.at + i })));
  return { cells: [...cells.values()], width, height: down.length };
}

function Crossword({ me }) {
  const { cells, width, height } = build(me);
  return (
    <figure className={n.cross} data-reveal>
      <svg viewBox={`-0.1 -0.1 ${width + 0.2} ${height + 0.2}`} role="img" aria-label="A crossword of skills, solved">
        {cells.map(({ ch, r, c }) => (
          <g key={`${r},${c}`} style={{ "--i": r + c }}>
            <rect x={c} y={r} width="1" height="1" />
            <text x={c + 0.5} y={r + 0.74} textAnchor="middle">
              {ch}
            </text>
          </g>
        ))}
      </svg>
      <figcaption>Yesterday&apos;s solution.</figcaption>
    </figure>
  );
}
