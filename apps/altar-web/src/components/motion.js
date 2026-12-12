"use client";
import { useCallback, useEffect, useRef, useState } from "react";

// ALTAR's movement helpers. The CSS they rely on is in globals.css ("motion"); all of it is
// switched off for people whose system asks for reduced motion.

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// The design chosen in the Appearance lab (DesignContext). Original is ALTAR before the motion of 12 Dec: no pops,
// shakes or fireworks. Skills and Calm keep them, shorter and without overshoot.
const design = () => (typeof document === "undefined" ? "skills" : document.documentElement.dataset.design || "skills");
const crisp = () => design() === "skills" || design() === "calm";
const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";

/** Calls `onShow` once, the first time the element scrolls into view. */
function useInView(onShow, rootMargin = "0px 0px -8% 0px") {
  const ref = useRef(null);
  const shown = useRef(onShow);
  useEffect(() => {
    shown.current = onShow;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") return shown.current(el);
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          shown.current(el);
          io.disconnect();
        }
      },
      { rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [rootMargin]);
  return ref;
}

/** Fades its content up when it scrolls into view. `delay` (ms) staggers neighbours. */
export function Reveal({ as: Tag = "div", delay = 0, className = "", style, children, ...rest }) {
  const ref = useInView((el) => el.setAttribute("data-shown", ""));
  return (
    <Tag ref={ref} className={`reveal ${className}`} style={{ transitionDelay: delay ? `${delay}ms` : undefined, ...style }} {...rest}>
      {children}
    </Tag>
  );
}

/** A number that counts up from zero once it is in view (and again if the number changes). Non-numbers are shown as they are. */
export function CountUp({ value, duration = 1200 }) {
  const numeric = typeof value === "number" && Number.isFinite(value);
  const [seen, setSeen] = useState(false);
  const [shown, setShown] = useState(0);
  const ref = useInView(() => setSeen(true));
  useEffect(() => {
    if (!numeric || !seen) return;
    let raf;
    const start = performance.now();
    const step = (now) => {
      const t = reducedMotion() ? 1 : Math.min(1, (now - start) / duration);
      setShown(Math.round(value * (1 - (1 - t) ** 3)));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [numeric, seen, value, duration]);
  return <span ref={ref}>{numeric ? shown : value}</span>;
}

/**
 * Makes an element lean towards the mouse. Spread the returned props onto an element with the
 * `tilt` class; a child with `tilt-shine` lights up where the cursor is. Touch screens are left alone.
 */
export function useTilt(max = 8) {
  const frame = useRef(0);
  const onPointerMove = useCallback(
    (e) => {
      if (e.pointerType !== "mouse" || reducedMotion()) return;
      const el = e.currentTarget;
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() => {
        el.setAttribute("data-tilting", "");
        el.style.setProperty("--ry", `${(x - 0.5) * 2 * max}deg`);
        el.style.setProperty("--rx", `${(0.5 - y) * 2 * max}deg`);
        el.style.setProperty("--mx", `${x * 100}%`);
        el.style.setProperty("--my", `${y * 100}%`);
      });
    },
    [max],
  );
  const onPointerLeave = useCallback((e) => {
    cancelAnimationFrame(frame.current);
    const el = e.currentTarget;
    el.removeAttribute("data-tilting");
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
  }, []);
  return { onPointerMove, onPointerLeave };
}

/** Pointer position over an element as --px / --py (-1 to 1), for parallax layers inside it. */
export function useParallax() {
  const frame = useRef(0);
  const onPointerMove = useCallback((e) => {
    if (e.pointerType !== "mouse" || reducedMotion()) return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      el.style.setProperty("--px", (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
      el.style.setProperty("--py", (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
    });
  }, []);
  const onPointerLeave = useCallback((e) => {
    e.currentTarget.style.setProperty("--px", "0");
    e.currentTarget.style.setProperty("--py", "0");
  }, []);
  return { onPointerMove, onPointerLeave };
}

/** Pops an element: it shrinks, overshoots and settles (a star chosen, a reaction landing). */
export function popIn(el, delay = 0) {
  if (!el?.animate || reducedMotion() || design() === "original") return;
  if (crisp()) {
    el.animate([{ scale: "0.7" }, { scale: "1" }], { duration: 240, delay, easing: EASE_OUT, fill: "backwards" });
    return;
  }
  el.animate([{ scale: "0.5" }, { scale: "1.3", offset: 0.55 }, { scale: "1" }], { duration: 450, delay, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "backwards" });
}

/** Shakes an element side to side (a wrong password or code). */
export function shake(el) {
  if (!el?.animate || reducedMotion() || design() === "original") return;
  if (crisp()) {
    el.animate([{ translate: "0" }, { translate: "-6px" }, { translate: "5px" }, { translate: "-3px" }, { translate: "0" }], { duration: 320, easing: EASE_OUT });
    return;
  }
  el.animate(
    [{ translate: "0" }, { translate: "-10px" }, { translate: "9px" }, { translate: "-6px" }, { translate: "4px" }, { translate: "-2px" }, { translate: "0" }],
    { duration: 460, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
  );
}

/**
 * Fireworks and a check for something that deserves it: a purchase, a rental, a subscription, a sale
 * (owner, 2026-12-12; not for everyday saves). Call celebrate({ title, message }) from anywhere; the
 * <Celebrations /> in the layout shows it, closes itself after a few seconds, or on a click or Escape.
 */
export function celebrate(detail) {
  // Original had no celebrations: the page's own message says it.
  if (typeof window !== "undefined" && design() !== "original") window.dispatchEvent(new CustomEvent("altar:celebrate", { detail }));
}

export function Celebrations() {
  const [shown, setShown] = useState(null);
  const canvas = useRef(null);

  useEffect(() => {
    const on = (e) => setShown({ ...e.detail, key: Date.now() });
    window.addEventListener("altar:celebrate", on);
    return () => window.removeEventListener("altar:celebrate", on);
  }, []);

  useEffect(() => {
    if (!shown) return;
    const close = setTimeout(() => setShown(null), shown.hold ?? 3200);
    const esc = (e) => e.key === "Escape" && setShown(null);
    document.addEventListener("keydown", esc);
    const stop = reducedMotion() ? () => {} : fireworks(canvas.current);
    return () => {
      clearTimeout(close);
      document.removeEventListener("keydown", esc);
      stop();
    };
  }, [shown]);

  if (!shown) return null;
  return (
    <div key={shown.key} className="fixed inset-0 z-[120] flex items-center justify-center p-6" role="status" aria-live="polite" onClick={() => setShown(null)}>
      <div className="animate-fade-in absolute inset-0 bg-black/45" />
      <canvas ref={canvas} className="pointer-events-none absolute inset-0 h-full w-full" />
      <div className="animate-celebrate relative w-full max-w-sm rounded-[28px] border border-line bg-surface px-7 pb-7 pt-8 text-center shadow-card">
        <svg viewBox="0 0 80 80" className="mx-auto h-20 w-20 text-accent" aria-hidden="true">
          <circle cx="40" cy="40" r="36" className="fill-accent/15" />
          <circle cx="40" cy="40" r="36" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" pathLength="1" className="draw-ring" />
          <path d="M25 41 l10 10 l20 -22" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" pathLength="1" className="draw-check" />
        </svg>
        <h2 className="mt-4 font-display text-2xl font-bold">{shown.title}</h2>
        {shown.message && <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{shown.message}</p>}
      </div>
    </div>
  );
}

/** Rockets climb and burst into sparks in the theme's colours. Returns a function that stops it. */
function fireworks(el) {
  if (!el) return () => {};
  const ctx = el.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  const w = (el.width = el.clientWidth * dpr);
  const h = (el.height = el.clientHeight * dpr);
  const css = getComputedStyle(document.documentElement);
  const palette = ["--accent", "--b1", "--b2", "--b3", "--b4"].map((v) => css.getPropertyValue(v).trim()).filter(Boolean);
  const colors = palette.length ? [...palette, "#ffc857", "#ff6b8a"] : ["#ffc857", "#ff6b8a", "#7ce0b6", "#8ab4ff"];
  const ease = (t) => 1 - (1 - t) ** 3;
  const bursts = Array.from({ length: 7 }, (_, i) => ({
    x: w * (0.15 + Math.random() * 0.7),
    y: h * (0.12 + Math.random() * 0.36),
    from: w * (0.3 + Math.random() * 0.4),
    at: i * 260,
    color: colors[i % colors.length],
    other: colors[(i + 2) % colors.length],
    sparks: Array.from({ length: 44 }, (_, k) => ({ a: (k / 44) * Math.PI * 2 + Math.random() * 0.12, v: 0.7 + Math.random() * 0.3 })),
    reach: Math.min(w, h) * (0.15 + Math.random() * 0.08),
  }));
  const start = performance.now();
  let raf;
  const frame = (now) => {
    const t = now - start;
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = "round";
    let alive = false;
    for (const b of bursts) {
      const age = t - b.at;
      if (age < 0) {
        alive = true;
        continue;
      }
      if (age < 420) {
        // The rocket, slowing as it climbs.
        const p = ease(age / 420);
        const q = ease(Math.max(0, age / 420 - 0.12));
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 2.6 * dpr;
        ctx.beginPath();
        ctx.moveTo(b.from + (b.x - b.from) * q, h + (b.y - h) * q);
        ctx.lineTo(b.from + (b.x - b.from) * p, h + (b.y - h) * p);
        ctx.stroke();
        alive = true;
        continue;
      }
      const life = (age - 420) / 1300;
      if (life > 1) continue;
      alive = true;
      const spread = ease(life);
      const fall = life * life * b.reach * 0.35;
      ctx.globalAlpha = 1 - life * life;
      ctx.lineWidth = 2.2 * dpr;
      b.sparks.forEach((s, k) => {
        const r1 = b.reach * spread * s.v;
        const r0 = b.reach * Math.max(0, spread - 0.14) * s.v;
        ctx.strokeStyle = k % 2 ? b.other : b.color;
        ctx.beginPath();
        ctx.moveTo(b.x + Math.cos(s.a) * r0, b.y + Math.sin(s.a) * r0 + fall * 0.8);
        ctx.lineTo(b.x + Math.cos(s.a) * r1, b.y + Math.sin(s.a) * r1 + fall);
        ctx.stroke();
      });
      if (life < 0.12) {
        ctx.fillStyle = "white";
        ctx.globalAlpha = 0.5 * (1 - life / 0.12);
        ctx.beginPath();
        ctx.arc(b.x, b.y, 24 * dpr * (1 - life / 0.12), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    if (alive) raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
