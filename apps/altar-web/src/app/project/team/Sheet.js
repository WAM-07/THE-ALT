"use client";
import { useSyncExternalStore } from "react";
import { PROJECT } from "../content";
import { bare } from "./bits";
import r from "./sheet.module.css";

/**
 * The printed résumé: one A4 page, shown only when printing, in the person's readable inks whatever design is on
 * screen. Each member has their own layout (people.js `sheet`): classic (centred, one column), sidebar (contact,
 * skills and education in a tinted column) and banner (a coloured name band, headings down the left).
 */

const never = () => () => {};
const useOrigin = () => useSyncExternalStore(never, () => window.location.origin, () => "");

export function Sheet({ me }) {
  const origin = useOrigin();
  const layout = me.sheet || "classic";
  const links = me.links.map((l) => bare(l.url));
  const foot = (
    <p className={r.foot}>
      Portfolio: {bare(origin)}/project/team/{me.id}
    </p>
  );

  const summary = <p className={r.summary}>{me.summary}</p>;
  const education = (
    <Part title="Education">
      {me.education.map((e) => (
        <Row key={e.what} left={<><b>{e.what}</b> · {e.where}</>} right={[e.when, e.note].filter(Boolean).join(" · ")} stack={layout === "sidebar"} />
      ))}
    </Part>
  );
  const project = (
    <Part title="Final year project">
      <Row left={<><b>{PROJECT.name}</b> · {bare(PROJECT.repo)}</>} right="2026 – 2027" />
      <p className={r.note}>Modules: {me.part.modules.map(([c, n]) => `${c} ${n}`).join("; ")}.</p>
      <ul>
        {me.part.points.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </Part>
  );
  const experience = (
    <Part title={me.experience.length > 1 ? "Experience" : "Internship"}>
      {me.experience.map((x) => (
        <div key={x.role + x.org}>
          <Row left={<><b>{x.role}</b> · {x.org}</>} right={x.when} />
          <ul>
            {x.points.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      ))}
    </Part>
  );
  const projects = me.projects.length > 0 && (
    <Part title="Other projects">
      <ul>
        {me.projects.map((pr) => (
          <li key={pr.name}>
            <b>{pr.name}</b>
            {pr.url && ` (${bare(pr.url)})`}: {pr.line}
          </li>
        ))}
      </ul>
    </Part>
  );
  const leadership = me.leadership && (
    <Part title="Leadership and volunteering">
      {me.leadership.map((x) => (
        <div key={x.role}>
          <Row left={<><b>{x.role}</b> · {x.org}</>} right={x.when} />
          <ul>
            {x.points.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      ))}
      {me.also && <p className={r.note}>Also: {me.also}</p>}
    </Part>
  );
  const skills = (
    <Part title="Skills">
      {me.skills.map((g) => (
        <p key={g.group} className={r.line}>
          <b>{g.group}:</b> {g.items.join(", ")}
        </p>
      ))}
    </Part>
  );
  const certs = (me.certs || me.languages) && (
    <Part title={layout === "sidebar" ? "Certificates" : "Certificates and languages"}>
      {me.certs &&
        (layout === "sidebar" ? (
          me.certs.map((c) => (
            <p key={c.name} className={r.line}>
              {c.name} <i>({c.when})</i>
            </p>
          ))
        ) : (
          <p className={r.line}>{me.certs.map((c) => `${c.name} (${c.when})`).join("; ")}</p>
        ))}
      {me.languages && (
        <p className={r.line}>
          <b>Languages:</b> {me.languages}
        </p>
      )}
    </Part>
  );

  if (layout === "sidebar") {
    return (
      <article className={r.sheet} data-layout="sidebar" aria-hidden="true">
        <header className={r.head}>
          <h1>{me.name}</h1>
          <p className={r.role}>{me.role}</p>
        </header>
        <div className={r.cols}>
          <aside className={r.side}>
            <Part title="Contact">
              <p className={r.line}>{me.place}</p>
              <p className={r.line}>{me.email}</p>
              {links.map((l) => (
                <p key={l} className={r.line}>
                  {l}
                </p>
              ))}
            </Part>
            {skills}
            {education}
            {certs}
          </aside>
          <div className={r.main}>
            {summary}
            {project}
            {experience}
            {projects}
            {leadership}
          </div>
        </div>
        {foot}
      </article>
    );
  }

  return (
    <article className={r.sheet} data-layout={layout} aria-hidden="true">
      <header className={r.head}>
        <h1>{me.name}</h1>
        <p className={r.role}>{me.role}</p>
        <p className={r.contact}>{[me.place, me.email, ...links].join("  |  ")}</p>
      </header>
      {layout === "banner" ? <Part title="Profile">{summary}</Part> : summary}
      {education}
      {project}
      {experience}
      {projects}
      {leadership}
      {skills}
      {certs}
      {foot}
    </article>
  );
}

function Part({ title, children }) {
  return (
    <section className={r.part}>
      <h2>{title}</h2>
      <div className={r.body}>{children}</div>
    </section>
  );
}

function Row({ left, right, stack = false }) {
  return (
    <p className={r.row} data-stack={stack || undefined}>
      <span>{left}</span>
      {right && <i>{right}</i>}
    </p>
  );
}
