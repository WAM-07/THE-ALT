"use client";
import { createContext, useContext, useSyncExternalStore } from "react";

// How ALTAR's elements look and move, separate from the theme's colours (owner, 2026-12-12: "theme means changing
// colors while design means changing elements"). Every design is kept, so a newer one that isn't good enough can be
// swapped back. The choice lives in html[data-design] (globals.css, "designs") and in localStorage, a per-browser
// convenience like the theme; the inline script in layout.js applies it before the first paint.
export const DESIGNS = [
  {
    id: "skills",
    name: "Skills",
    note: "The newest. A live 3D scene of tokens on the home page, sections that build in 3D as you scroll, tokens you can turn over, and cards that catch the light.",
  },
  { id: "calm", name: "Calm", note: "The first Skills version: condensed headings, tighter corners and no idle motion." },
  { id: "motion", name: "Motion", note: "Buttons spring back, a wrong code shakes, purchases get fireworks and review stars pop." },
  { id: "original", name: "Original", note: "ALTAR before the motion of 12 December: the Studio look with a plain, quick press." },
];
export const DESIGN_IDS = DESIGNS.map((d) => d.id);
export const DEFAULT_DESIGN = "skills";
export const DESIGN_KEY = "altar_design";

/** The design in use on this page (for code that runs outside React, like the motion helpers). */
export const currentDesign = () => (typeof document === "undefined" ? DEFAULT_DESIGN : document.documentElement.dataset.design || DEFAULT_DESIGN);

// The page's attribute is the one source of truth; components follow it through this store, and hydrate with the
// default first so the server's HTML and the first client render agree.
const CHANGED = "altar:design";
const subscribe = (fn) => {
  window.addEventListener(CHANGED, fn);
  return () => window.removeEventListener(CHANGED, fn);
};

export function setDesign(id) {
  if (!DESIGN_IDS.includes(id)) return;
  document.documentElement.dataset.design = id;
  try {
    localStorage.setItem(DESIGN_KEY, id);
  } catch {
    // Storage can be blocked (private windows); the design still applies for this visit.
  }
  window.dispatchEvent(new Event(CHANGED));
}

const DesignContext = createContext({ design: DEFAULT_DESIGN, setDesign });

export function DesignProvider({ children }) {
  const design = useSyncExternalStore(subscribe, currentDesign, () => DEFAULT_DESIGN);
  return <DesignContext.Provider value={{ design, setDesign }}>{children}</DesignContext.Provider>;
}

export const useDesign = () => useContext(DesignContext);
