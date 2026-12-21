"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { BrandLogo } from "../../../../components/BrandLogo";
import { PROJECT } from "../../content";
import { bare, handle, PrintButton, slug, useActive } from "../bits";
import { Scene } from "../Scenes";
import c from "./console.module.css";

/** Console: the CV as a code editor. A file for each part of it (Markdown, a git log, a tree, JSON, YAML), and at the
 * end a terminal that really answers: help, skills, projects, print… */

const FILES = [
  { id: "readme", name: "README.md", icon: "#" },
  { id: "part", name: "alt.ts", icon: "TS" },
  { id: "career", name: "career.log", icon: "⎇" },
  { id: "projects", name: "projects/", icon: "▸" },
  { id: "beyond", name: "beyond.md", icon: "#" },
  { id: "skills", name: "skills.json", icon: "{}" },
  { id: "learned", name: "learned.yml", icon: "≡" },
  { id: "terminal", name: "terminal", icon: ">_" },
];

export default function Console({ me, photo, pdf, others }) {
  const files = FILES.filter((f) => (f.id !== "projects" || me.projects.length) && (f.id !== "beyond" || me.leadership));
  const active = useActive(files.map((f) => f.id));
  const user = me.first.toLowerCase();
  return (
    <div className={c.ide}>
      <header className={c.title}>
        <span className={c.dots} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className={c.path}>
          {user} — portfolio — <b>{files.find((f) => f.id === active)?.name}</b>
        </span>
        <Link href="/project" className={c.back}>
          <BrandLogo kind="alt" className="h-5 w-5" title="" /> {PROJECT.name}
        </Link>
      </header>

      <div className={c.body}>
        <nav className={c.files} aria-label="Sections">
          <p>Explorer</p>
          {files.map((f) => (
            <a key={f.id} href={`#${f.id}`} aria-current={active === f.id || undefined}>
              <i aria-hidden="true">{f.icon}</i>
              {f.name}
            </a>
          ))}
        </nav>

        <main className={c.main}>
          <section id="readme" className={c.hero}>
            <div className={c.readme}>
              <p className={c.comment}>{"<!-- README.md -->"}</p>
              <h1 className={c.name} aria-label={me.name}>
                <span className={c.hash} aria-hidden="true">
                  #{" "}
                </span>
                <span aria-hidden="true">
                  {[...me.name].map((ch, i) => (
                    <span key={i} style={{ "--i": i }}>
                      {ch}
                    </span>
                  ))}
                </span>
                <i className={c.caret} aria-hidden="true" />
              </h1>
              <p className={c.role}>
                {photo && <img src={photo} alt="" />}
                <span>&gt; {me.role}</span>
              </p>
              <p className={c.text}>{me.summary}</p>
              <ul className={c.stats}>
                {me.facts.map((f) => (
                  <li key={f.label}>
                    <span>- </span>
                    <b>{f.value}</b> {f.label}
                  </li>
                ))}
              </ul>
              <div className={c.cmds}>
                <PrintButton className={c.run} iconClass={c.icon} />
                {pdf && (
                  <a href={pdf} target="_blank" rel="noreferrer">
                    open cv.pdf
                  </a>
                )}
                <a href={`mailto:${me.email}`}>mail {user}</a>
                {me.links.map((l) => (
                  <a key={l.url} href={l.url} target="_blank" rel="noreferrer">
                    {l.label.toLowerCase()} ↗
                  </a>
                ))}
              </div>
            </div>
            <div className={c.preview}>
              <p className={c.tab}>
                Preview: <b>{me.scene === "core" ? "alt-core.svg" : `${me.scene}.svg`}</b>
              </p>
              <Scene kind={me.scene} />
            </div>
          </section>

          <File id="part" name="alt.ts">
            <L>
              <K>import</K> {"{ "}
              {me.part.modules.map(([code]) => code).join(", ")}
              {" }"} <K>from</K> <S>&quot;the-alt-ecosystem&quot;</S>;
            </L>
            <L />
            <L>
              <C>{`// ${me.part.title}`}</C>
            </L>
            <L>
              <K>export const</K> <P>modules</P> = {"{"}
            </L>
            {me.part.modules.map(([code, name]) => (
              <L key={code} n={1} hot>
                <P>{code}</P>: <S>&quot;{name}&quot;</S>,
              </L>
            ))}
            <L>{"};"}</L>
            <L />
            <L>
              <K>export const</K> <P>built</P> = [
            </L>
            {me.part.points.map((t) => (
              <L key={t} n={1} hot>
                <S>&quot;{t}&quot;</S>,
              </L>
            ))}
            <L>];</L>
            <L />
            <L>
              <C>{"// "}</C>
              <a href={PROJECT.repo} target="_blank" rel="noreferrer">
                {bare(PROJECT.repo)} ↗
              </a>
            </L>
            {me.part.extra && (
              <L>
                <C>{"// "}</C>
                <a href={me.part.extra.url} target="_blank" rel="noreferrer">
                  {me.part.extra.label} ↗
                </a>
              </L>
            )}
          </File>

          <Term id="career" cmd="git log --graph career">
            <ol className={c.log}>
              {me.experience.map((x, i) => (
                <li key={x.role + x.org} style={{ "--i": i }}>
                  <p>
                    <b>{x.role}</b>
                    {i === 0 && <span className={c.head}>HEAD</span>}
                  </p>
                  <p className={c.meta}>
                    {x.org}
                    {x.when && ` · ${x.when}`}
                  </p>
                  {x.points.map((t) => (
                    <p key={t}>+ {t}</p>
                  ))}
                </li>
              ))}
            </ol>
          </Term>

          {me.projects.length > 0 && (
            <Term id="projects" cmd="tree projects">
              <ul className={c.tree}>
                {me.projects.map((pr, i) => (
                  <li key={pr.name} style={{ "--i": i }}>
                    <p>
                      {pr.url ? (
                        <a href={pr.url} target="_blank" rel="noreferrer">
                          {slug(pr.name)}/ ↗
                        </a>
                      ) : (
                        <b>{slug(pr.name)}/</b>
                      )}
                    </p>
                    <p>{pr.line}</p>
                    <p className={c.meta}>{pr.tags.map((t) => `#${slug(t)}`).join("  ")}</p>
                  </li>
                ))}
              </ul>
            </Term>
          )}

          {me.leadership && (
            <File id="beyond" name="beyond.md">
              {me.leadership.map((x) => (
                <div key={x.role}>
                  <L>
                    <K>##</K> <b>{x.role}</b>
                  </L>
                  <L>
                    <C>
                      _{x.org}, {x.when}_
                    </C>
                  </L>
                  {x.points.map((t) => (
                    <L key={t} hot>
                      - {t}
                    </L>
                  ))}
                  <L />
                </div>
              ))}
              {me.also && (
                <L>
                  <C>&gt; {me.also}</C>
                </L>
              )}
            </File>
          )}

          <File id="skills" name="skills.json">
            <L>{"{"}</L>
            {me.skills.map((g, i) => (
              <L key={g.group} n={1} hot>
                <P>&quot;{g.group.toLowerCase()}&quot;</P>: [
                {g.items.map((t, j) => (
                  <span key={t}>
                    <span className={c.token} style={{ "--j": j }}>
                      &quot;{t}&quot;
                    </span>
                    {j < g.items.length - 1 && ", "}
                  </span>
                ))}
                ]{i < me.skills.length - 1 && ","}
              </L>
            ))}
            <L>{"}"}</L>
          </File>

          <File id="learned" name="learned.yml">
            <L>
              <P>education</P>:
            </L>
            {me.education.map((e) => (
              <div key={e.what}>
                <L n={1}>
                  - <P>{e.what}</P>:
                </L>
                <L n={3}>
                  <S>{[e.where, e.when, e.note].filter(Boolean).join(" · ")}</S>
                </L>
              </div>
            ))}
            {me.certs && (
              <>
                <L>
                  <P>certificates</P>:
                </L>
                {me.certs.map((x) => (
                  <L key={x.name} n={1}>
                    -{" "}
                    {x.url ? (
                      <a href={x.url} target="_blank" rel="noreferrer">
                        {x.name} ↗
                      </a>
                    ) : (
                      <S>{x.name}</S>
                    )}{" "}
                    <C># {x.when}</C>
                  </L>
                ))}
              </>
            )}
            {me.languages && (
              <L>
                <P>languages</P>: <S>{me.languages}</S>
              </L>
            )}
          </File>

          <Shell me={me} user={user} others={others} />
        </main>
      </div>

      <footer className={c.status}>
        <span>⎇ main</span>
        <span>@{handle(me)}</span>
        <span className={c.wide}>{me.place}</span>
        <span className={c.wide}>UTF-8</span>
      </footer>
    </div>
  );
}

// ------------------------------------------------------------------ code, line by line

const K = ({ children }) => <span className={c.k}>{children}</span>;
const S = ({ children }) => <span className={c.s}>{children}</span>;
const P = ({ children }) => <span className={c.p}>{children}</span>;
const C = ({ children }) => <span className={c.comment}>{children}</span>;

/** One numbered line, indented `n` steps; a wrapped line keeps its indent. */
function L({ n = 0, hot = false, children }) {
  return (
    <div className={c.line} data-hot={hot || undefined} style={{ "--n": n }}>
      <span>{children}</span>
    </div>
  );
}

function File({ id, name, children }) {
  return (
    <section id={id} className={c.file} data-reveal>
      <h2 className={c.tab}>
        <b>{name}</b>
      </h2>
      <div className={c.code}>{children}</div>
    </section>
  );
}

function Term({ id, cmd, children }) {
  return (
    <section id={id} className={c.file} data-reveal>
      <h2 className={c.prompt}>
        <span>$</span> <code style={{ "--n": cmd.length }}>{cmd}</code>
      </h2>
      {children}
    </section>
  );
}

// ------------------------------------------------------------------ the terminal

const TRY = ["help", "whoami", "skills", "projects", "team", "contact", "print"];

/** What each command answers: plain lines, or links as [text, href]. */
function answer(cmd, me, others) {
  const list = (rows) => rows.map((r) => `${r.role} · ${r.org}${r.when ? ` · ${r.when}` : ""}`);
  switch (cmd) {
    case "help":
      return ["whoami, modules, career, projects, skills, education, team, contact, print, clear"];
    case "whoami":
      return [me.name, me.role, me.summary];
    case "modules":
      return me.part.modules.map(([code, name]) => `${code}  ${name}`);
    case "career":
      return list(me.experience);
    case "projects":
      return me.projects.length ? me.projects.map((x) => (x.url ? [x.name, x.url] : `${x.name}: ${x.line}`)) : [[PROJECT.name, "/project"]];
    case "skills":
      return me.skills.map((g) => `${g.group}: ${g.items.join(", ")}`);
    case "education":
      return me.education.map((e) => [e.what, e.where, e.when, e.note].filter(Boolean).join(" · "));
    case "team":
      return others.map((o) => [`${o.name} · ${o.role}`, `/project/team/${o.id}`]);
    case "contact":
      return [[me.email, `mailto:${me.email}`], ...me.links.map((l) => [bare(l.url), l.url])];
    case "print":
      return ["Opening the print window…"];
    case "sudo hire":
    case "hire":
      return [[`Permission granted. Write to ${me.email}`, `mailto:${me.email}`]];
    default:
      return [`command not found: ${cmd}. Try "help".`];
  }
}

function Shell({ me, user, others }) {
  const [rows, setRows] = useState([{ cmd: "contact", out: answer("contact", me, others) }]);
  const [text, setText] = useState("");
  const screen = useRef(null);
  const run = (raw) => {
    const cmd = raw.trim().toLowerCase().replace(/\s+/g, " ");
    setText("");
    if (!cmd) return;
    if (cmd === "clear") return setRows([]);
    setRows((r) => [...r, { cmd, out: answer(cmd, me, others) }].slice(-20));
    if (cmd === "print") setTimeout(() => window.print(), 300);
    requestAnimationFrame(() => screen.current?.scrollTo({ top: screen.current.scrollHeight }));
  };
  return (
    <section id="terminal" className={`${c.file} ${c.shell}`} data-reveal>
      <h2 className={c.tab}>
        <b>terminal</b> it answers: type, or tap a command
      </h2>
      <div className={c.screen} ref={screen} role="log" aria-label="Terminal output" tabIndex={0}>
        {rows.map((r, i) => (
          <div key={i}>
            <p>
              <span className={c.k}>{user}@alt</span> $ {r.cmd}
            </p>
            {r.out.map((o, j) =>
              Array.isArray(o) ? (
                <p key={j}>
                  <a href={o[1]}>{o[0]} →</a>
                </p>
              ) : (
                <p key={j} className={c.out}>
                  {o}
                </p>
              ),
            )}
          </div>
        ))}
      </div>
      <form
        className={c.entry}
        onSubmit={(e) => {
          e.preventDefault();
          run(text);
        }}
      >
        <label htmlFor="cv-shell">
          <span className={c.k}>{user}@alt</span> $
        </label>
        <input id="cv-shell" value={text} onChange={(e) => setText(e.target.value)} placeholder="help" autoComplete="off" autoCapitalize="none" spellCheck={false} />
      </form>
      <div className={c.tries}>
        {TRY.map((t) => (
          <button key={t} type="button" onClick={() => run(t)}>
            {t}
          </button>
        ))}
      </div>
    </section>
  );
}
