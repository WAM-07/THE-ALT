"use client";
import { useEffect, useRef } from "react";
import { useDesign } from "../../contexts/DesignContext";

/**
 * Site-wide touches of the Skills design, all off in the other designs, on touch screens and with reduced motion:
 * - a ring that trails the mouse and opens up over anything clickable (the real cursor stays);
 * - [data-magnetic] elements lean a few pixels towards the mouse;
 * - [data-skew] elements lean with the speed of scrolling (the home page's ribbon of mints).
 */
export default function SkillsFX() {
  const { design } = useDesign();
  const ring = useRef(null);

  useEffect(() => {
    if (design !== "skills") return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const fine = window.matchMedia("(pointer: fine)").matches;
    const el = ring.current;
    let x = -100;
    let y = -100;
    let tx = -100;
    let ty = -100;
    let frame = 0;
    let magnet = null;
    let skew = 0;
    let lastY = window.scrollY;
    let lastT = performance.now();

    const tick = () => {
      frame = 0;
      x += (tx - x) * 0.22;
      y += (ty - y) * 0.22;
      if (el) el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      skew *= 0.88;
      for (const s of document.querySelectorAll("[data-skew]")) s.style.setProperty("--skew", `${skew.toFixed(2)}deg`);
      if (Math.abs(tx - x) > 0.2 || Math.abs(ty - y) > 0.2 || Math.abs(skew) > 0.05) frame = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };

    const release = () => {
      if (magnet) magnet.style.translate = "";
      magnet = null;
    };
    const onMove = (e) => {
      if (e.pointerType !== "mouse") return;
      tx = e.clientX;
      ty = e.clientY;
      if (el && !el.hasAttribute("data-on")) {
        x = tx;
        y = ty;
        el.setAttribute("data-on", "");
      }
      const target = e.target instanceof Element ? e.target : null;
      el?.toggleAttribute("data-big", Boolean(target?.closest("a, button, [role=button], select, summary, label, input[type=checkbox], input[type=radio], canvas")));
      const m = target?.closest("[data-magnetic]");
      if (m !== magnet) release();
      if (m) {
        magnet = m;
        // Measure from where it sits at rest, not where it has already leant to.
        const r = m.getBoundingClientRect();
        const [ox = 0, oy = 0] = (m.style.translate || "").split(" ").map((v) => parseFloat(v) || 0);
        const cx = r.left - ox + r.width / 2;
        const cy = r.top - oy + r.height / 2;
        m.style.translate = `${((tx - cx) * 0.22).toFixed(1)}px ${((ty - cy) * 0.3).toFixed(1)}px`;
      }
      wake();
    };
    const onLeave = () => {
      el?.removeAttribute("data-on");
      release();
    };
    const onScroll = () => {
      const now = performance.now();
      const v = (window.scrollY - lastY) / Math.max(1, now - lastT);
      lastY = window.scrollY;
      lastT = now;
      skew = Math.max(-7, Math.min(7, skew + v * -2.2));
      wake();
    };

    if (fine) {
      document.addEventListener("pointermove", onMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      release();
      document.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("scroll", onScroll);
      for (const s of document.querySelectorAll("[data-skew]")) s.style.removeProperty("--skew");
    };
  }, [design]);

  if (design !== "skills") return null;
  return (
    <div ref={ring} className="sk-cursor" aria-hidden="true">
      <span />
    </div>
  );
}
