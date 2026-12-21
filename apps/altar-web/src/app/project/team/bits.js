"use client";
import { useEffect, useRef, useState } from "react";

// Small pieces every portfolio design shares.

/** First name and surname: WE, SM, TA. */
export const initials = (m) => `${m.first[0]}${m.name.split(/\s+/).at(-1)[0]}`.toUpperCase();

/** A link without its scheme or trailing slash, for showing. */
export const bare = (url) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

/** Their GitHub name, used as a handle ("@WAM-07"). */
export const handle = (m) => {
  const gh = m.links.find((l) => l.label === "GitHub");
  return gh ? gh.url.replace(/\/$/, "").split("/").pop() : m.first.toLowerCase();
};

/** The year their degree ends, from the CV ("Expected Jan 2027", "2023 – 2027"). */
export const gradYear = (m) => (m.education[0]?.when?.match(/(\d{4})(?!.*\d{4})/) || [])[1] || null;

/** A short, stable name for a section in a code-like design ("Full Stack Developer Intern" → "full-stack-developer-intern"). */
export const slug = (s) =>
  s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export function PrintIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
      <path d="M7 9V3h10v6M7 18H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M7 14h10v7H7z" />
    </svg>
  );
}

/** Opens the browser's print dialogue, which prints the résumé sheet (Sheet.js) and nothing else. */
export function PrintButton({ className, iconClass, children = "Print résumé" }) {
  return (
    <button type="button" className={className} onClick={() => window.print()}>
      <PrintIcon className={iconClass} />
      {children}
    </button>
  );
}

/** A number that runs up to its value when it first comes into view ("3.65", "500+", "92%"). */
export function Count({ value, as: Tag = "b", className }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    const m = String(value).match(/^(\D*)(\d+(?:\.\d+)?)(.*)$/);
    if (!el || !m || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const [, pre, num, post] = m;
    const target = Number(num);
    const places = (num.split(".")[1] || "").length;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const tick = (t) => {
        const k = Math.min(1, (t - t0) / 1400);
        el.textContent = pre + (target * (1 - (1 - k) ** 3)).toFixed(places) + post;
        if (k < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value]);
  return (
    <Tag ref={ref} className={className}>
      {value}
    </Tag>
  );
}

/** Sets --mx/--my (0–100%) on the element as the pointer moves over it, for lights that follow the mouse. */
export function usePointerLight() {
  return {
    onPointerMove: (e) => {
      const r = e.currentTarget.getBoundingClientRect();
      e.currentTarget.style.setProperty("--mx", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
      e.currentTarget.style.setProperty("--my", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
    },
  };
}

/** The id of the section being read, for a design's navigation. */
export function useActive(ids) {
  const [active, setActive] = useState(ids[0]);
  const key = ids.join(" ");
  useEffect(() => {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)), { rootMargin: "-25% 0px -65% 0px" });
    key.split(" ").forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [key]);
  return active;
}

/** For something that covers the page: takes the focus, closes on Escape, holds the page still, gives the focus back. */
export function useDialog(close) {
  const box = useRef(null);
  const shut = useRef(close);
  useEffect(() => {
    shut.current = close;
  });
  useEffect(() => {
    const before = document.activeElement;
    const page = document.documentElement;
    const overflow = page.style.overflow;
    page.style.overflow = "hidden";
    box.current?.focus();
    const esc = (e) => e.key === "Escape" && shut.current();
    document.addEventListener("keydown", esc);
    return () => {
      page.style.overflow = overflow;
      document.removeEventListener("keydown", esc);
      before?.focus?.();
    };
  }, []);
  return box;
}
