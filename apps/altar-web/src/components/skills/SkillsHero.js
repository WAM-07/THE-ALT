"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Chip } from "../ui";
import { CountUp } from "../motion";
import { useTheme } from "../../contexts/ThemeContext";
import { networkName } from "../../lib/format";

// three.js loads only here, only in the Skills design, and only in the browser.
const TokenScene = dynamic(() => import("./TokenScene"), { ssr: false });

/**
 * The Skills design's home hero: the headline rises in letter by letter beside a live 3D ring of the newest tokens.
 * On wide screens the hero holds still for a while as the page scrolls (the ring spins on and the words lift away),
 * then the page carries on. Without WebGL it shows `fallback` (the Motion hero) instead.
 */
export default function SkillsHero({ models, ready, count, creators, network, fallback }) {
  const router = useRouter();
  const { theme } = useTheme();
  const section = useRef(null);
  const progress = useRef(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      const span = Math.max(1, r.height - window.innerHeight);
      const p = Math.min(1, Math.max(0, -r.top / span));
      progress.current = p;
      el.style.setProperty("--p", p.toFixed(4));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [failed]);

  if (failed) return fallback;

  let n = 0;
  const letters = (text) =>
    text.split(" ").map((word, w, all) => (
      <span key={w}>
        <span className="sk-word">
          {[...word].map((ch, i) => (
            <span key={i} className="sk-char" style={{ "--d": `${0.15 + n++ * 0.028}s` }}>
              {ch}
            </span>
          ))}
        </span>
        {w < all.length - 1 ? " " : ""}
      </span>
    ));

  return (
    <section ref={section} className="sk-hero relative lg:h-[175svh]">
      <div className="relative overflow-x-clip lg:sticky lg:top-16 lg:h-[calc(100svh-4rem)]">
        <div className="sk-hero-glow pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-[1320px] items-center px-4 sm:px-6 lg:h-full lg:grid-cols-[1.1fr_1fr]">
          <div className="sk-hero-copy relative z-10 pt-10 lg:pt-0">
            <div className="sk-rise mb-7" style={{ "--d": "0.05s" }}>
              <Chip className="border border-line bg-surface/80 py-1 text-ink-2 backdrop-blur">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
                </span>
                Every AI here holds an AI Identity Token
              </Chip>
            </div>
            <h1 className="sk-title font-display font-extrabold">
              <span className="sr-only">Personal AIs, owned on-chain.</span>
              <span aria-hidden="true">
                <span className="block">{letters("Personal AIs,")}</span>
                <span className="block">
                  <span className="relative inline-block">
                    <span className="sk-mark absolute inset-x-[-0.08em] bottom-[0.04em] top-[0.18em] -rotate-1 rounded-[0.2em] bg-accent" />
                    <span className="relative text-accent-ink">{letters("owned")}</span>
                  </span>{" "}
                  {letters("on-chain.")}
                </span>
              </span>
            </h1>
            <p className="sk-rise mt-7 max-w-lg text-lg leading-relaxed text-ink-2" style={{ "--d": "0.7s" }}>
              An AIT is like an NFT for an AI: it proves who made it and who owns it. On ALTAR you can own an AI outright, rent it for a few days, or subscribe monthly.
            </p>
            <div className="sk-rise mt-8 flex flex-wrap gap-3" style={{ "--d": "0.8s" }}>
              <Button href="#explore" size="lg" data-magnetic="">
                Explore AIs
              </Button>
              <Button href="/list-ai" kind="outline" size="lg" data-magnetic="">
                Sell your AI
              </Button>
            </div>
            <dl className="ui-stats sk-rise mt-10 grid max-w-md grid-cols-3 gap-4" style={{ "--d": "0.9s" }}>
              <Stat value={count} label={count === 1 ? "Verified AI" : "Verified AIs"} />
              <Stat value={creators} label={creators === 1 ? "Creator" : "Creators"} />
              <Stat value="≤10%" label="Creator royalty" />
            </dl>
            {network && (
              <p className="sk-rise mt-4 text-sm text-ink-3" style={{ "--d": "1s" }}>
                Tokens live on {networkName(network)}. <span className="hidden lg:inline">Drag the ring, or pick a token to meet its AI.</span>
              </p>
            )}
          </div>
        </div>
        <div className="relative h-[420px] w-full sm:h-[500px] lg:absolute lg:inset-0 lg:h-full">
          {ready && <TokenScene className="absolute inset-0" models={models} theme={theme} progress={progress} onSelect={(card) => router.push(`/details/${card.handle}`)} onFail={() => setFailed(true)} />}
        </div>
      </div>
    </section>
  );
}

const Stat = ({ value, label }) => (
  <div>
    <dd className="font-display text-3xl font-bold tracking-tight">
      <CountUp value={value} />
    </dd>
    <dt className="mt-0.5 text-sm text-ink-3">{label}</dt>
  </div>
);
