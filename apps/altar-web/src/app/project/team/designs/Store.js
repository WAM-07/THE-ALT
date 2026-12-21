"use client";
import Link from "next/link";
import { useState } from "react";
import { BrandLogo } from "../../../../components/BrandLogo";
import { useTilt } from "../../../../components/motion";
import { PROJECT } from "../../content";
import { bare, Count, gradYear, initials, PrintButton, useDialog } from "../bits";
import { Scene } from "../Scenes";
import t from "./store.module.css";

/** Store: the CV as a shop. The person is a boxed collectable figure with their tools as accessories; the modules,
 * jobs, projects and skills are the shelf, the order history, the range and the spec sheet. "Add to team" puts them
 * on a shortlist whose checkout is an email. No prices, ratings or reviews: nothing here is invented. */
export default function Store({ me, photo, pdf, others }) {
  const [picked, setPicked] = useState(false);
  const [open, setOpen] = useState(false);
  const add = () => {
    setPicked(true);
    setOpen(true);
  };
  return (
    <div className={t.shop}>
      <div className={t.promo} aria-hidden="true">
        <div>
          {Array.from({ length: 8 }, (_, i) => (
            <span key={i}>
              {me.role} <i>★</i> {PROJECT.name} <i>★</i> Class of {gradYear(me)} <i>★</i>
            </span>
          ))}
        </div>
      </div>
      <header className={t.bar}>
        <Link href="/project" className={t.brand}>
          <BrandLogo kind="alt" className="h-7 w-7" title="" />
          <span>{PROJECT.name}</span>
        </Link>
        <nav aria-label="Sections">
          <a href="#shelf">Modules</a>
          {me.projects.length > 0 && <a href="#range">Projects</a>}
          <a href="#orders">Experience</a>
          <a href="#specs">Skills</a>
        </nav>
        <button type="button" className={t.bag} onClick={() => setOpen(true)} aria-label={`Shortlist: ${picked ? 1 : 0}`}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 8h14l-1 12H6L5 8Zm4 0V7a3 3 0 0 1 6 0v1" />
          </svg>
          <b key={picked ? 1 : 0} data-full={picked || undefined}>
            {picked ? 1 : 0}
          </b>
        </button>
      </header>

      <Product me={me} photo={photo} pdf={pdf} picked={picked} add={add} />

      <section id="shelf" className={t.section}>
        <Head title="Built into The ALT Ecosystem" note={me.part.title} />
        <div className={t.shelf}>
          {me.part.modules.map(([code, name], i) => (
            <article key={code} style={{ "--i": i }} data-reveal>
              <span className={t.jar}>
                <b>{code}</b>
              </span>
              <h3>{name}</h3>
            </article>
          ))}
        </div>
        <div className={t.demo} data-reveal>
          <Scene kind={me.scene} />
          <ul>
            {me.part.points.map((x) => (
              <li key={x}>{x}</li>
            ))}
            <li className={t.more}>
              <Link href="/project">The whole project →</Link>
              {me.part.extra && (
                <a href={me.part.extra.url} target="_blank" rel="noreferrer">
                  {me.part.extra.label} ↗
                </a>
              )}
            </li>
          </ul>
        </div>
      </section>

      {me.projects.length > 0 && (
        <section id="range" className={t.section}>
          <Head title="Also in the range" />
          <div className={t.range}>
            {me.projects.map((pr, i) => {
              const Tag = pr.url ? "a" : "article";
              const link = pr.url ? { href: pr.url, target: "_blank", rel: "noreferrer" } : {};
              return (
                <Tag key={pr.name} className={t.item} style={{ "--i": i }} data-reveal {...link}>
                  <span className={t.cover} aria-hidden="true">
                    <b>{pr.name.split(" ")[0]}</b>
                  </span>
                  <div className={t.itemText}>
                    <h3>{pr.name}</h3>
                    <p>{pr.line}</p>
                    <small>{pr.tags.join(" · ")}</small>
                    {pr.url && <em>{bare(pr.url)} ↗</em>}
                  </div>
                </Tag>
              );
            })}
          </div>
        </section>
      )}

      <section id="orders" className={t.section}>
        <Head title="Order history" note="Where the work was delivered" />
        <div className={t.orders} data-reveal>
          {[...me.experience, ...(me.leadership ?? [])].map((x, i) => (
            <details key={x.role + x.org} open={i === 0}>
              <summary>
                <span>
                  <b>{x.role}</b>
                  <small>{x.org}</small>
                </span>
                {x.when && <time>{x.when}</time>}
                <i aria-hidden="true" />
              </summary>
              <ul>
                {x.points.map((y) => (
                  <li key={y}>{y}</li>
                ))}
              </ul>
            </details>
          ))}
        </div>
        {me.also && <p className={t.also}>Also: {me.also}</p>}
      </section>

      <section id="specs" className={t.section}>
        <Head title="Read the label" />
        <div className={t.label} data-reveal>
          <p className={t.labelTitle}>Skill facts</p>
          <p className={t.serving}>
            <span>Based in</span>
            <b>{me.place}</b>
          </p>
          {me.skills.map((g) => (
            <Spec key={g.group} name={g.group}>
              {g.items.join(", ")}
            </Spec>
          ))}
          <Spec name="Education" thick>
            {me.education.map((e) => (
              <span key={e.what}>
                <strong>{e.what}</strong>, {[e.where, e.when, e.note].filter(Boolean).join(", ")}
              </span>
            ))}
          </Spec>
          {me.certs && (
            <Spec name="Certified">
              {me.certs.map((x) => (
                <span key={x.name}>
                  {x.url ? (
                    <a href={x.url} target="_blank" rel="noreferrer">
                      {x.name} ↗
                    </a>
                  ) : (
                    x.name
                  )}
                  , {x.when}
                </span>
              ))}
            </Spec>
          )}
          {me.languages && <Spec name="Speaks">{me.languages}</Spec>}
        </div>
      </section>

      <section className={t.section}>
        <Head title="Collect the set" note="The other two who built it" />
        <div className={t.set}>
          {others.map((o, i) => (
            <Link key={o.id} href={`/project/team/${o.id}`} className={t.mini} data-cv={o.palette} style={{ "--i": i }} data-reveal>
              <Figure me={o} small />
              <b>{o.name}</b>
              <small>{o.role}</small>
            </Link>
          ))}
        </div>
      </section>

      <footer className={t.foot}>
        <p>
          <b>{me.name}</b>
          <a href={`mailto:${me.email}`}>{me.email}</a>
        </p>
        <PrintButton className={t.ghost} iconClass={t.icon} />
      </footer>

      {open && <Bag me={me} picked={picked} add={() => setPicked(true)} drop={() => setPicked(false)} close={() => setOpen(false)} />}
    </div>
  );
}

function Head({ title, note }) {
  return (
    <header className={t.head} data-reveal>
      <h2>{title}</h2>
      {note && <p>{note}</p>}
    </header>
  );
}

const Spec = ({ name, thick, children }) => (
  <div className={t.spec} data-thick={thick}>
    <b>{name}</b>
    <span>{children}</span>
  </div>
);

/** A small plastic developer, their initials on the shirt: drawn, so it needs no photo. */
function Figure({ me, small = false }) {
  return (
    <svg viewBox="0 0 200 300" className={small ? t.figureSmall : t.figure} aria-hidden="true">
      <ellipse cx="100" cy="286" rx="62" ry="10" className={t.fShade} />
      <path d="M72 200h24v78H66zM104 200h24l6 78h-30z" className={t.fLegs} />
      <path d="M62 274h36v14H58zM102 274h36l4 14h-40z" className={t.fShoe} />
      <g className={t.fArm}>
        <path d="M138 122c18 4 24 22 26 44l-16 4c-3-16-8-24-18-28z" className={t.fShirt} />
        <circle cx="157" cy="178" r="11" className={t.fSkin} />
      </g>
      <path d="M62 122c-18 4-24 22-26 44l16 4c3-16 8-24 18-28z" className={t.fShirt} />
      <circle cx="43" cy="178" r="11" className={t.fSkin} />
      <path d="M66 116q34-14 68 0l4 90H62z" className={t.fShirt} />
      <path d="M86 111l14 16 14-16" className={t.fLine} />
      <text x="100" y="170" textAnchor="middle" className={t.fText}>
        {initials(me)}
      </text>
      <rect x="90" y="96" width="20" height="18" rx="6" className={t.fSkin} />
      <rect x="62" y="28" width="76" height="76" rx="30" className={t.fSkin} />
      <path d="M58 62C54 20 82 12 102 14c26 0 44 18 40 48-8-4-10-12-12-18-20 8-44 6-58 0-4 6-6 14-14 18z" className={t.fHair} />
      <g className={t.fEyes}>
        <circle cx="86" cy="68" r="4.5" />
        <circle cx="114" cy="68" r="4.5" />
      </g>
      <path d="M90 84q10 8 20 0" className={t.fLine} />
      <path d="M60 64v-8a40 40 0 0 1 80 0v8" className={t.fBand} />
      <rect x="52" y="58" width="14" height="26" rx="6" className={t.fPhone} />
      <rect x="134" y="58" width="14" height="26" rx="6" className={t.fPhone} />
    </svg>
  );
}

const Tool = ({ d, label }) => (
  <span className={t.tool}>
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path d={d} />
    </svg>
    {label}
  </span>
);

function Product({ me, photo, pdf, picked, add }) {
  const tilt = useTilt(9);
  const words = me.name.split(" ");
  const [view, setView] = useState("front");
  const data = me.skills.find((g) => /data/i.test(g.group)) ?? me.skills[0];
  return (
    <section className={t.product}>
      <div className={t.stand}>
        <div className={`${t.pack} tilt`} data-view={view} {...tilt}>
          <div className={t.front}>
            <i className={t.hook} />
            <p className={t.packTop}>ALT collectables, {me.part.modules.length} modules inside</p>
            <p className={t.packName} aria-hidden="true">
              {me.first}
            </p>
            <div className={t.blister}>
              <Figure me={me} />
              <div className={t.tools}>
                <Tool d="M10 10h28v20H10zM5 36h38" label={me.ribbon[1]} />
                <Tool d="M10 13c0-7 28-7 28 0v22c0 7-28 7-28 0zM10 13c0 7 28 7 28 0M10 24c0 7 28 7 28 0" label={data.items[0]} />
                <Tool d="M9 13a5 5 0 1 0 10 0 5 5 0 1 0-10 0M9 36a5 5 0 1 0 10 0 5 5 0 1 0-10 0M29 17a5 5 0 1 0 10 0 5 5 0 1 0-10 0M14 18v13M34 22c0 8-14 5-19 10" label="Git" />
              </div>
              <i className={t.gloss} />
            </div>
            <p className={t.packRole}>{me.role}</p>
            <span className={t.burst}>
              <b>{gradYear(me)}</b> edition
            </span>
            <span className="tilt-shine" aria-hidden="true" />
          </div>
          <div className={t.backside}>
            <p className={t.packName}>{me.first}</p>
            {photo && <img src={photo} alt="" />}
            <b>In the box</b>
            <ul>
              {me.part.modules.map(([code, name]) => (
                <li key={code}>
                  {code}: {name}
                </li>
              ))}
            </ul>
            <b>Works with</b>
            <p>{me.ribbon.join(", ")}</p>
            <p className={t.bars} aria-hidden="true" />
          </div>
        </div>
        <button type="button" className={t.flip} onClick={() => setView((v) => (v === "front" ? "back" : "front"))}>
          {view === "front" ? "Turn the box round" : "Back to the front"}
        </button>
      </div>

      <div className={t.info}>
        <p className={t.crumbs}>
          <Link href="/project">Project</Link> / <Link href="/project#team">Team</Link> / {me.first}
        </p>
        <h1>
          {words.slice(0, -1).join(" ")} <span>{words.at(-1)}</span>
        </h1>
        <p className={t.sub}>{me.role}</p>
        <p className={t.text}>{me.summary}</p>
        <ul className={t.facts}>
          {me.facts.map((f) => (
            <li key={f.label}>
              <Count value={f.value} />
              <span>{f.label}</span>
            </li>
          ))}
        </ul>
        <div className={t.buy}>
          <button type="button" className={t.add} data-done={picked || undefined} onClick={add}>
            {picked ? "On your shortlist ✓" : "Add to team"}
          </button>
          <PrintButton className={t.ghost} iconClass={t.icon} />
        </div>
        <p className={t.links}>
          <a href={`mailto:${me.email}`}>Email</a>
          {pdf && (
            <a href={pdf} target="_blank" rel="noreferrer">
              CV as a PDF
            </a>
          )}
          {me.links.map((l) => (
            <a key={l.url} href={l.url} target="_blank" rel="noreferrer">
              {l.label} ↗
            </a>
          ))}
        </p>
      </div>
    </section>
  );
}

/** The shortlist: a receipt that prints itself in a drawer. */
function Bag({ me, picked, add, drop, close }) {
  const box = useDialog(close);
  return (
    <div className={t.veil} onClick={(e) => e.target === e.currentTarget && close()}>
      <div className={t.drawer} role="dialog" aria-modal="true" aria-label="Your shortlist" tabIndex={-1} ref={box}>
        <button type="button" className={t.close} onClick={close} aria-label="Close">
          ×
        </button>
        <div className={t.receipt}>
          <p className={t.rTitle}>Your team</p>
          {picked ? (
            <>
              <p className={t.rRow}>
                <b>1 × {me.name}</b>
              </p>
              {me.part.modules.map(([code, name]) => (
                <p key={code} className={t.rRow}>
                  <span>{name}</span>
                  <span>{code}</span>
                </p>
              ))}
              <p className={`${t.rRow} ${t.rTotal}`}>
                <b>Total</b>
                <b>one email</b>
              </p>
              <p className={t.bars} aria-hidden="true" />
            </>
          ) : (
            <p className={t.rRow}>Nobody here yet.</p>
          )}
        </div>
        {picked ? (
          <>
            <a href={`mailto:${me.email}?subject=${encodeURIComponent(`Joining our team, ${me.first}?`)}`} className={t.add}>
              Check out by email
            </a>
            <button type="button" className={t.remove} onClick={drop}>
              Remove
            </button>
          </>
        ) : (
          <button type="button" className={t.add} onClick={add}>
            Add {me.first}
          </button>
        )}
      </div>
    </div>
  );
}
