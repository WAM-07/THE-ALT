"use client";
import { createContext, useContext, useState } from "react";

// How ALTAR's elements look and move, separate from the theme's colours (owner, 2026-12-12: "theme means changing
// colors while design means changing elements"). Every design is kept, so a newer one that isn't good enough can be
// swapped back. The choice lives in html[data-design] (globals.css, "designs") and in localStorage, a per-browser
// convenience like the theme; the inline script in layout.js applies it before the first paint.
export const DESIGNS = [
  {
    id: "skills",
    name: "Skills",
    note: "The newest, made with the design skills. Condensed headings, tighter corners, no idle motion, and token cards with a foil sheen under the cursor.",
  },
  { id: "motion", name: "Motion", note: "Buttons spring back, a wrong code shakes, purchases get fireworks and review stars pop." },
  { id: "original", name: "Original", note: "ALTAR before the motion of 12 December: the Studio look with a plain, quick press." },
];
export const DESIGN_IDS = DESIGNS.map((d) => d.id);
export const DEFAULT_DESIGN = "skills";
export const DESIGN_KEY = "altar_design";

/** The design in use on this page (for code that runs outside React, like the motion helpers). */
export const currentDesign = () => (typeof document === "undefined" ? DEFAULT_DESIGN : document.documentElement.dataset.design || DEFAULT_DESIGN);

const DesignContext = createContext({ design: DEFAULT_DESIGN, setDesign: () => {} });

export function DesignProvider({ children }) {
  const [design, setDesignState] = useState(currentDesign);

  const setDesign = (id) => {
    setDesignState(id);
    document.documentElement.dataset.design = id;
    try {
      localStorage.setItem(DESIGN_KEY, id);
    } catch {
      // Storage can be blocked (private windows); the design still applies for this visit.
    }
  };

  return <DesignContext.Provider value={{ design, setDesign }}>{children}</DesignContext.Provider>;
}

export const useDesign = () => useContext(DesignContext);
