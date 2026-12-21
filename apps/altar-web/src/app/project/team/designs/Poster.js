"use client";
import Link from "next/link";
import { BrandLogo } from "../../../../components/BrandLogo";
import { useParallax, useTilt } from "../../../../components/motion";
import { PROJECT } from "../../content";
import { TopBar } from "../../parts";
import { Count, initials, PrintButton as Print } from "../bits";
import p from "../portfolio.module.css";
import { Scene } from "../Scenes";

/** Poster: the CV as a loud poster. The hero in the person's loudest ink, thick outlines and hard shadows, shouting
 * headlines answered by one italic word, crossing ribbons of skills and tiles that tilt under the pointer. */
export default function Poster({ me, photo, pdf, others }) {
  return (
    <>
      <i className={p.progress} aria-hidden="true" />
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
    </>
  );
}

function PrintButton({ className }) {
  return <Print className={className} iconClass={p.btnIcon} />;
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
