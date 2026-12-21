"use client";
import Link from "next/link";
import { useState } from "react";
import { BrandLogo } from "../../../../components/BrandLogo";
import { PROJECT } from "../../content";
import { bare, handle, initials, PrintButton, slug, useActive, useDialog } from "../bits";
import { Scene } from "../Scenes";
import { groupIcon, skillIcon } from "./skillIcons";
import f from "./feed.module.css";

/** Feed: the CV as a social profile. Skills are stories that play one after another, the project is a pinned thread,
 * jobs and projects are posts. Hearts are the visitor's own and are not counted anywhere. */

const TABS = [
  { id: "pinned", name: "Pinned", d: "M9 4h6l-1 6 4 3v2H6v-2l4-3-1-6ZM12 15v6" },
  { id: "work", name: "Work", d: "M4 8h16v11H4zM9 8V5h6v3" },
  { id: "learning", name: "Learning", d: "M3 9l9-4 9 4-9 4-9-4Zm4 2v5c3 3 7 3 10 0v-5" },
];

export default function Feed({ me, photo, pdf, others }) {
  const [story, setStory] = useState(-1);
  const active = useActive(TABS.map((t) => t.id));
  const by = { me, photo };
  return (
    <div className={f.app}>
      <nav className={f.rail} aria-label="Sections">
        <Link href="/project" className={f.logo} aria-label={`${PROJECT.name}: the project`}>
          <BrandLogo kind="alt" className="h-9 w-9" title="" />
        </Link>
        {TABS.map((t) => (
          <a key={t.id} href={`#${t.id}`} aria-current={active === t.id || undefined}>
            <Icon d={t.d} />
            <span>{t.name}</span>
          </a>
        ))}
        <a href={`mailto:${me.email}`} className={f.write}>
          Message
        </a>
      </nav>

      <main className={f.column}>
        <header className={f.profile}>
          <div className={f.cover} aria-hidden="true">
            <i />
            <i />
            <i />
            <b>{me.first}</b>
          </div>
          <div className={f.top}>
            <Face {...by} big />
            <div className={f.actions}>
              <PrintButton className={f.outline} iconClass={f.small}>
                Résumé
              </PrintButton>
              <a href={`mailto:${me.email}`} className={f.solid}>
                Message
              </a>
            </div>
          </div>
          <h1>{me.name}</h1>
          <p className={f.at}>@{handle(me)}</p>
          <p className={f.role}>{me.role}</p>
          <p className={f.bio}>{me.summary}</p>
          <p className={f.meta}>
            <span>{me.place}</span>
            {me.links.map((l) => (
              <a key={l.url} href={l.url} target="_blank" rel="noreferrer">
                {bare(l.url)}
              </a>
            ))}
            {pdf && (
              <a href={pdf} target="_blank" rel="noreferrer">
                CV as a PDF
              </a>
            )}
          </p>
          <ul className={f.stats}>
            {me.facts.map((x) => (
              <li key={x.label}>
                <b>{x.value}</b> {x.label}
              </li>
            ))}
          </ul>
        </header>

        <section className={f.stories} aria-label="Skills, as stories">
          {me.skills.map((g, i) => (
            <button key={g.group} type="button" onClick={() => setStory(i)}>
              <span className={f.ring}>
                <b>
                  <Glyph {...groupIcon(g.group)} />
                </b>
              </span>
              {g.group}
            </button>
          ))}
        </section>

        <section id="pinned" className={f.block}>
          <Post by={by} when="Pinned" id="alt">
            <p>
              My part of <Link href="/project">{PROJECT.name}</Link>: {me.part.title}.
            </p>
            <div className={f.media}>
              <Scene kind={me.scene} />
            </div>
            <p className={f.tags}>
              {me.part.modules.map(([code, name]) => (
                <span key={code} title={name}>
                  <b>{code}</b> {name}
                </span>
              ))}
            </p>
          </Post>
          <div className={f.thread}>
            {me.part.points.map((t, i) => (
              <Post key={t} by={by} id={`alt-${i}`} reply>
                <p>{t}</p>
              </Post>
            ))}
            {me.part.extra && (
              <Post by={by} id="alt-first" reply>
                <Preview url={me.part.extra.url} title={me.part.extra.label} />
              </Post>
            )}
          </div>
        </section>

        <section id="work" className={f.block}>
          {me.projects.map((pr) => (
            <Post key={pr.name} by={by} when="Project" id={slug(pr.name)}>
              <p>{pr.line}</p>
              <Preview url={pr.url} title={pr.name} />
              <p className={f.hash}>{pr.tags.map((t) => `#${t.replace(/[^A-Za-z0-9]/g, "")}`).join(" ")}</p>
            </Post>
          ))}
          {[...me.experience, ...(me.leadership ?? [])].map((x) => (
            <Post key={x.role + x.org} by={by} when={x.when} id={slug(`${x.role} ${x.org}`)}>
              <p className={f.job}>
                <b>{x.role}</b>
                <span>{x.org}</span>
              </p>
              {x.points.map((t) => (
                <p key={t}>{t}</p>
              ))}
            </Post>
          ))}
          {me.also && (
            <Post by={by} id="also">
              <p>{me.also}</p>
            </Post>
          )}
        </section>

        <section id="learning" className={f.block}>
          {me.education.map((e) => (
            <Post key={e.what} by={by} when={e.when} id={slug(e.what)}>
              <p className={f.job}>
                <b>{e.what}</b>
                <span>{[e.where, e.note].filter(Boolean).join(" · ")}</span>
              </p>
            </Post>
          ))}
          {me.certs?.map((x) => (
            <Post key={x.name} by={by} when={x.when} id={slug(x.name)}>
              {x.url ? <Preview url={x.url} title={x.name} /> : <p>{x.name}</p>}
            </Post>
          ))}
          {me.languages && (
            <Post by={by} id="languages">
              <p>I speak {me.languages}.</p>
            </Post>
          )}
        </section>
        <p className={f.endNote}>You&apos;re all caught up.</p>
      </main>

      <aside className={f.side}>
        <section>
          <h2>Built it together</h2>
          {others.map((o) => (
            <Link key={o.id} href={`/project/team/${o.id}`} className={f.person}>
              <Face me={o} />
              <span>
                <b>{o.name}</b>
                <small>{o.role}</small>
              </span>
              <i>View</i>
            </Link>
          ))}
        </section>
        <section>
          <h2>What {me.first} works with</h2>
          <p className={f.hash}>
            {me.ribbon.map((r) => (
              <span key={r}>#{r.replace(/[^A-Za-z0-9]/g, "")} </span>
            ))}
          </p>
        </section>
      </aside>

      {story >= 0 && <Story me={me} at={story} go={setStory} />}
    </div>
  );
}

const Icon = ({ d, className }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
    <path d={d} />
  </svg>
);

/** A logo is a filled mark; a drawing is lines. */
const Glyph = ({ d, line = false }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={line ? f.line : f.mark}>
    <path d={d} />
  </svg>
);

const Face = ({ me, photo, big = false }) => (
  <span className={big ? f.faceBig : f.face} aria-hidden="true">
    {photo ? <img src={photo} alt="" /> : initials(me)}
  </span>
);

function Preview({ url, title }) {
  const Tag = url ? "a" : "div";
  const link = url ? { href: url, target: "_blank", rel: "noreferrer" } : {};
  return (
    <Tag className={f.preview} {...link}>
      <b>{title}</b>
      {url && <small>{bare(url).split("/")[0]} ↗</small>}
    </Tag>
  );
}

/** One post. The heart bursts when it is given and is only remembered while the page is open; Share copies a link. */
function Post({ by, when, id, reply = false, children }) {
  const [liked, setLiked] = useState(false);
  const [copied, setCopied] = useState(false);
  const share = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}#${id}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // no clipboard: nothing to say
    }
  };
  return (
    <article id={id} className={f.post} data-reply={reply || undefined} data-reveal>
      <Face {...by} />
      <div>
        <p className={f.byline}>
          <b>{by.me.first}</b> <span>@{handle(by.me)}</span>
          {when && <time>{when}</time>}
        </p>
        <div className={f.words}>{children}</div>
        <p className={f.bar}>
          <button type="button" aria-pressed={liked} aria-label="Like" className={f.heart} onClick={() => setLiked((l) => !l)}>
            <Icon d="M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11Z" />
            {liked && <i aria-hidden="true" />}
          </button>
          <button type="button" onClick={share}>
            <Icon d="M12 15V4M8 8l4-4 4 4M5 13v6h14v-6" />
            {copied ? "Link copied" : "Share"}
          </button>
        </p>
      </div>
    </article>
  );
}

/** The icons that circle a story's drawing: one of each, so a logo two skills share shows once. */
const marks = (g) => {
  const own = groupIcon(g.group).d;
  return [...new Map(g.items.map((t) => [skillIcon(t).d, skillIcon(t)])).values()].filter((m) => m.d !== own).slice(0, 8);
};

/** The skills, played like stories: tap the right side for the next, the left for the one before. */
function Story({ me, at, go }) {
  const box = useDialog(() => go(-1));
  const total = me.skills.length;
  const g = me.skills[at];
  const step = (n) => go(at + n >= total || at + n < 0 ? -1 : at + n);
  return (
    <div
      className={f.veil}
      role="dialog"
      aria-modal="true"
      aria-label={`Skills: ${g.group}`}
      tabIndex={-1}
      ref={box}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") step(1);
        if (e.key === "ArrowLeft") step(-1);
      }}
    >
      <div className={f.story} data-tone={at % 4}>
        <p className={f.ticks} aria-hidden="true">
          {me.skills.map((x, i) => (
            <i key={x.group} data-state={i < at ? "done" : i === at ? "now" : undefined}>
              <span key={at} onAnimationEnd={() => i === at && step(1)} />
            </i>
          ))}
        </p>
        <p className={f.storyBy}>
          <Face me={me} /> <b>{me.first}</b>
        </p>
        <div className={f.art} key={`${g.group}-art`} aria-hidden="true">
          <div>
            <b>
              <Glyph {...groupIcon(g.group)} />
            </b>
            {marks(g).map((m, i, all) => (
              <i key={m.d} style={{ "--i": i, "--a": `${(i / all.length) * 360 - 90}deg` }}>
                <Glyph {...m} />
              </i>
            ))}
          </div>
        </div>
        <h2 key={g.group}>{g.group}</h2>
        <ul key={`${g.group}-list`}>
          {g.items.map((t, i) => (
            <li key={t} style={{ "--i": i }}>
              <Glyph {...skillIcon(t)} />
              {t}
            </li>
          ))}
        </ul>
        <button type="button" className={f.prev} onClick={() => step(-1)} aria-label="Previous" />
        <button type="button" className={f.next} onClick={() => step(1)} aria-label="Next" />
        <button type="button" className={f.shut} onClick={() => go(-1)} aria-label="Close">
          ×
        </button>
      </div>
    </div>
  );
}
