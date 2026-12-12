"use client";
import { DESIGNS, useDesign } from "../contexts/DesignContext";

// ALTAR's designs side by side (Settings → Advanced → Appearance lab). Each preview draws a card, a chip and a button
// in that design's shapes; the colours stay the theme's.
const PREVIEW = {
  skills: { card: "rounded-[10px]", chip: "rounded-[4px]", button: "rounded-full", head: "tracking-[-0.02em] [font-stretch:78%]", lean: "[transform:perspective(320px)_rotateY(-16deg)_rotateX(8deg)]" },
  calm: { card: "rounded-[10px]", chip: "rounded-[4px]", button: "rounded-full", head: "tracking-[-0.02em] [font-stretch:78%]" },
  motion: { card: "rounded-2xl", chip: "rounded-full", button: "rounded-full", head: "" },
  original: { card: "rounded-2xl", chip: "rounded-full", button: "rounded-full", head: "" },
};

export default function DesignPicker() {
  const { design, setDesign } = useDesign();
  return (
    <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Design">
      {DESIGNS.map((d, i) => {
        const active = design === d.id;
        const p = PREVIEW[d.id];
        return (
          <button
            key={d.id}
            role="radio"
            aria-checked={active}
            onClick={() => setDesign(d.id)}
            className={`press rounded-3xl border-2 bg-surface p-2 text-left ${active ? "border-accent" : "border-line hover:border-ink/30"}`}
          >
            <span className="block rounded-[18px] bg-sunken p-3" aria-hidden="true">
              <span className={`flex items-center gap-2 bg-surface p-2.5 ${p.card} ${p.lean ?? ""}`}>
                <span className={`h-8 w-8 bg-accent ${p.card}`} />
                <span className="flex-1">
                  <span className={`block font-display text-sm font-bold leading-tight ${p.head}`}>Nova</span>
                  <span className={`mt-1 inline-block bg-ink/10 px-1.5 text-[10px] font-semibold text-ink-2 ${p.chip}`}>AIT #12</span>
                </span>
              </span>
              <span className={`mt-2 block h-6 w-20 bg-pop ${p.button}`} />
            </span>
            <span className="block px-2 pb-2 pt-3">
              <span className="flex flex-wrap items-center gap-x-2 font-semibold">
                {d.name}
                {i === 0 && <span className="text-xs font-semibold text-accent-text">Newest</span>}
                {active && <span className="text-xs font-semibold text-ink-3">In use</span>}
              </span>
              <span className="mt-0.5 block text-sm text-ink-3">{d.note}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
