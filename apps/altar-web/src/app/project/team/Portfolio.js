"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AdminEdit, useReveal, useShowcase } from "../parts";
import s from "../project.module.css";
import Agency from "./designs/Agency";
import Console from "./designs/Console";
import Feed from "./designs/Feed";
import Paper from "./designs/Paper";
import Poster from "./designs/Poster";
import Store from "./designs/Store";
import { PEOPLE, person } from "./people";
import p from "./portfolio.module.css";
import { Sheet } from "./Sheet";

/**
 * A team member's portfolio (owner, 2026-12-21): their CV as a page in a design of its own. Each member opens in a
 * different design (people.js `design`: Wamiq Console, Soban Store, Tayyab Agency) in their own inks (data-cv); the
 * Theme button swaps the whole design, not only its colours, and remembers the choice for that member. "Print
 * résumé" prints a separate one-page sheet (Sheet.js). If an admin added the person's CV in the Command Centre
 * (showcase item `cvSlug`), its photo and PDF are used too.
 */

export const DESIGNS = [
  { id: "console", name: "Console", note: "An editor and a terminal", Page: Console },
  { id: "store", name: "Store", note: "A product page in a shop", Page: Store },
  { id: "agency", name: "Agency", note: "A dark studio site", Page: Agency },
  { id: "feed", name: "Feed", note: "A social profile", Page: Feed },
  { id: "paper", name: "Broadsheet", note: "The morning paper", Page: Paper },
  { id: "poster", name: "Poster", note: "Loud ink, big type", Page: Poster },
];

// ------------------------------------------------------------------ the chosen design, kept per member and browser

const listeners = new Set();
const keyFor = (id) => `alt-cv-design:${id}`;
const subscribe = (fn) => {
  listeners.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
};
function useDesign(me) {
  const read = () => {
    try {
      const v = localStorage.getItem(keyFor(me.id));
      return DESIGNS.some((d) => d.id === v) ? v : me.design;
    } catch {
      return me.design;
    }
  };
  return useSyncExternalStore(subscribe, read, () => me.design);
}
function setDesign(me, id) {
  try {
    if (id === me.design) localStorage.removeItem(keyFor(me.id));
    else localStorage.setItem(keyFor(me.id), id);
  } catch {
    // private mode: the choice lasts for this page only
  }
  listeners.forEach((fn) => fn());
  window.scrollTo({ top: 0 });
}

// ------------------------------------------------------------------ page

export default function Portfolio({ id }) {
  const me = person(id);
  const design = useDesign(me);
  const { items } = useShowcase();
  const root = useReveal([id, design]);
  const cv = (items ?? []).find((i) => i.slug === me.cvSlug);
  const photo = cv?.cover || null;
  const pdf = cv?.file?.type === "application/pdf" ? cv.file.url : null;
  const others = PEOPLE.filter((o) => o.id !== id);
  const { Page } = DESIGNS.find((d) => d.id === design) ?? DESIGNS[0];

  return (
    <div data-theme="showcase" data-cv={me.palette} data-cv-design={design} className={`${s.page} ${p.root}`} ref={root}>
      <div className={p.screen} key={design}>
        <Page me={me} photo={photo} pdf={pdf} others={others} />
        <div className={p.adminSpot}>
          <AdminEdit />
        </div>
      </div>
      <DesignSwitch me={me} design={design} />
      <Sheet me={me} />
    </div>
  );
}

// ------------------------------------------------------------------ the theme button

/** A little drawing of each design, for the menu. */
function Glyph({ id }) {
  const d = {
    console: "M4 7l5 5-5 5M12 17h8",
    store: "M3 7h18l-2 12H5L3 7Zm5 0a4 4 0 0 1 8 0",
    agency: "M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M9 12h6M12 9v6",
    feed: "M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 21a8 8 0 0 1 16 0",
    paper: "M4 5h13v14H6a2 2 0 0 1-2-2V5Zm13 4h3v8a2 2 0 0 1-2 2M7 9h7M7 13h7M7 16h4",
    poster: "M12 3l2.6 6.2L21 10l-5 4.3L17.5 21 12 17.6 6.5 21 8 14.3 3 10l6.4-.8L12 3Z",
  }[id];
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={p.glyph}>
      <path d={d} />
    </svg>
  );
}

function DesignSwitch({ me, design }) {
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
  // The member's own design first, then the rest in order.
  const list = [...DESIGNS.filter((d) => d.id === me.design), ...DESIGNS.filter((d) => d.id !== me.design)];
  const current = list.find((d) => d.id === design) ?? list[0];
  const next = () => setDesign(me, list[(list.indexOf(current) + 1) % list.length].id);
  return (
    <div className={p.switch} ref={box}>
      {open && (
        <div className={p.switchMenu} role="group" aria-label="Page design">
          {list.map((d) => (
            <button
              key={d.id}
              type="button"
              aria-pressed={d.id === design}
              className={p.switchItem}
              onClick={() => {
                setDesign(me, d.id);
                setOpen(false);
              }}
            >
              <Glyph id={d.id} />
              <span>
                <b>
                  {d.name}
                  {d.id === me.design && <em>{me.first}&apos;s pick</em>}
                </b>
                <small>{d.note}</small>
              </span>
            </button>
          ))}
        </div>
      )}
      <div className={p.switchBar}>
        <button type="button" className={p.switchMain} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`Theme: ${current.name}. Choose a theme`}>
          <Glyph id={current.id} />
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
