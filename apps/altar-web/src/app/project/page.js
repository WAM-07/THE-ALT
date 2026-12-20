"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { BrandLogo } from "../../components/BrandLogo";
import { CountUp } from "../../components/motion";
import { CHAPTERS, MODELS, NUMBERS, PROJECT } from "./content";
import {
  AdminEdit,
  CvCard,
  FileBlock,
  ItemActions,
  LinkTile,
  TopBar,
  useReveal,
  useShowcase,
  VideoBlock,
} from "./parts";
import { TECH } from "./tech";
import s from "./journey.module.css";

// three.js loads only in the browser, only here (and on ALTAR's Skills home).
const JourneyScene = dynamic(
  () => import("../../components/skills/JourneyScene"),
  { ssr: false },
);

/**
 * The project showcase (owner, 2026-12-20): The ALT Ecosystem told as a journey for recruiters and visitors, from
 * the idea through each platform to the team, the video and the poster. What the team shows (CVs, video, poster,
 * folder, links) comes from ALT Core's showcase, which admins edit in the Command Centre; the story is in content.js.
 */
export default function ProjectPage() {
  const { items } = useShowcase();
  const root = useReveal([items]);
  const all = items ?? [];
  const team = all.filter((i) => i.kind === "cv");
  const videos = all.filter((i) => i.kind === "video");
  const media = all.filter((i) => i.kind === "poster" || i.kind === "document");
  const more = all.filter((i) => i.kind === "folder" || i.kind === "link");

  return (
    <div data-theme="journey" className={s.page} ref={root}>
      <TopBar home />
      <Hero />
      <Journey />
      <Results />
      <Stack />

      <section id="team" className={s.section}>
        <SectionHead
          n="09"
          kicker="The team"
          title="The people who built it."
        />
        <div className={s.team}>
          {items === null ? (
            [0, 1, 2].map((n) => (
              <div key={n} className={`${s.cv} ${s.skeleton}`} />
            ))
          ) : team.length ? (
            team.map((item, n) => (
              <CvCard key={item.id} item={item} index={n} />
            ))
          ) : (
            <p className={s.soon} data-reveal>
              The team&rsquo;s CVs will appear here shortly.
            </p>
          )}
        </div>
        <div className={s.mentor} data-reveal>
          {}
          <img
            src="/project/comsats.png"
            alt="COMSATS University Islamabad"
            width={56}
            height={56}
          />
          <p>
            Supervised by <b>{PROJECT.supervisor}</b>
            <span>
              {PROJECT.university} · {PROJECT.kind}
            </span>
          </p>
        </div>
      </section>

      {(videos.length > 0 || media.length > 0) && (
        <section id="watch" className={s.section}>
          <SectionHead n="10" kicker="Watch and read" title="See it working." />
          <div className={s.watch}>
            {videos.map((v) => (
              <figure key={v.id} className={s.watchMain} data-reveal>
                <VideoBlock item={v} />
                <figcaption>
                  <b>{v.title}</b>
                  {v.subtitle && <span>{v.subtitle}</span>}
                </figcaption>
              </figure>
            ))}
            {media.length > 0 && (
              <div className={s.watchMedia}>
                {media.map((m) => (
                  <figure key={m.id} className={s.watchSide} data-reveal>
                    <FileBlock item={m} />
                    <figcaption>
                      <Link href={`/project/${m.slug}`}>
                        <b>{m.title}</b>
                      </Link>
                      {m.subtitle && <span>{m.subtitle}</span>}
                      <ItemActions item={m} />
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      <Finale more={more} n={videos.length || media.length ? "11" : "10"} />
      <PageFooter team={team} />
      <AdminEdit />
    </div>
  );
}

function SectionHead({ n, kicker, title, children }) {
  return (
    <header className={s.head} data-reveal>
      <p className={s.kicker}>
        <b>{n}</b> {kicker}
      </p>
      <h2 className={s.h2}>{title}</h2>
      {children}
    </header>
  );
}

/** Splits a headline into letters that rise in one by one (screen readers get the plain text). */
function Letters({ text, delay = 0 }) {
  let n = 0;
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.split(" ").map((word, w) => (
          <span key={w} className={s.word}>
            {[...word].map((ch, c) => (
              <span
                key={c}
                className={s.char}
                style={{ "--d": `${delay + n++ * 38}ms` }}
              >
                {ch}
              </span>
            ))}
          </span>
        ))}
      </span>
    </>
  );
}

function Hero() {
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
      const p = Math.min(
        1,
        Math.max(0, -r.top / Math.max(1, r.height - window.innerHeight)),
      );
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
  }, []);
  const jump = useCallback(
    (id) =>
      document
        .getElementById(id)
        ?.scrollIntoView({ behavior: "smooth", block: "start" }),
    [],
  );

  return (
    <section ref={section} className={s.hero}>
      <div className={s.heroPin}>
        <div className={s.backdrop} aria-hidden="true">
          <i className={s.orbA} />
          <i className={s.orbB} />
          <i className={s.orbC} />
        </div>
        {!failed && (
          <JourneyScene
            progress={progress}
            onSelect={jump}
            onFail={() => setFailed(true)}
            className={s.scene}
          />
        )}
        <div className={s.heroCopy}>
          <p className={s.eyebrow}>
            {}
            <img src="/project/comsats.png" alt="" width={28} height={28} />
            {PROJECT.university} · {PROJECT.kind}
          </p>
          <h1 className={s.title}>
            <Letters text={PROJECT.name} delay={150} />
          </h1>
          <p className={s.lede}>{PROJECT.line}</p>
          <div className={s.heroActions}>
            <a href="#idea" className={s.btnPrimary}>
              Start the journey
            </a>
            <a href="#team" className={s.btnGhost}>
              Meet the team
            </a>
          </div>
          <p className={s.hint}>
            {failed
              ? "Scroll to begin."
              : "Move across the scene, or tap a world to jump to its chapter."}
          </p>
        </div>
        <div className={s.scrollCue} aria-hidden="true">
          <span />
        </div>
      </div>
    </section>
  );
}

/** The six chapters along a path of light that fills as the page scrolls. */
function Journey() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      const p = Math.min(
        1,
        Math.max(0, (window.innerHeight * 0.55 - r.top) / r.height),
      );
      el.style.setProperty("--jp", p.toFixed(4));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);
  return (
    <div ref={ref} className={s.journey}>
      <div className={s.rail} aria-hidden="true">
        <i />
      </div>
      {CHAPTERS.map((c, n) => (
        <section
          key={c.id}
          id={c.id}
          className={`${s.chapter} ${n % 2 ? s.flip : ""}`}
          style={{ "--tone": `var(--${c.tone})` }}
        >
          <span className={s.node} aria-hidden="true" data-reveal />
          <div className={s.chapterText} data-reveal>
            <p className={s.kicker}>
              <b>{c.n}</b> {c.kicker}
            </p>
            <h2 className={s.h2}>{c.title}</h2>
            <p className={s.body}>{c.body}</p>
            <ul className={s.points}>
              {c.points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
          <div className={s.visual} data-reveal>
            <Visual id={c.id} />
          </div>
        </section>
      ))}
    </div>
  );
}

/** Each chapter's picture, drawn in HTML and CSS. Illustrations, not screenshots. */
function Visual({ id }) {
  if (id === "idea")
    return (
      <div className={s.echo} aria-hidden="true">
        <span>sounds like everyone</span>
        <span>sounds like everyone</span>
        <span>sounds like everyone</span>
        <b>sounds like you.</b>
        <span>sounds like everyone</span>
      </div>
    );
  if (id === "alter")
    return (
      <div className={s.phone} aria-hidden="true">
        <div className={s.phoneTop}>
          <BrandLogo kind="alter" className="h-6 w-6" title="" />
          <b>Your AI</b>
          <small>training · 92% ready</small>
        </div>
        <p className={`${s.bubble} ${s.me}`}>
          Reply to my supervisor about Friday&rsquo;s demo.
        </p>
        <p className={`${s.bubble} ${s.ai}`}>
          Short and polite, the way you write: &ldquo;Sir, Friday works.
          I&rsquo;ll bring the build.&rdquo;
        </p>
        <p className={`${s.bubble} ${s.me}`}>Perfect. Remember that tone.</p>
        <p className={s.typing}>
          <i />
          <i />
          <i />
        </p>
      </div>
    );
  if (id === "identity")
    return (
      <div className={s.tokenStage} aria-hidden="true">
        <div className={s.token}>
          <div className={s.tokenFace}>
            <BrandLogo kind="alt" className="h-16 w-16" title="" />
            <b>AI Identity Token</b>
            <dl>
              <dt>Standard</dt>
              <dd>ERC-721</dd>
              <dt>Network</dt>
              <dd>Polygon</dd>
              <dt>Manifest</dt>
              <dd>IPFS</dd>
              <dt>Royalties</dt>
              <dd>ERC-2981</dd>
            </dl>
          </div>
        </div>
      </div>
    );
  if (id === "altar")
    return (
      <div className={s.fan} aria-hidden="true">
        {[
          ["Own", "Yours on-chain, resell any time"],
          ["Rent", "By the day, returned automatically"],
          ["Subscribe", "Monthly access, cancel any time"],
        ].map(([t, d], n) => (
          <div
            key={t}
            className={s.fanCard}
            style={{ "--k": n, "--y": Math.abs(n - 1) }}
          >
            <BrandLogo kind="altar" className="h-9 w-9" title="" />
            <b>{t}</b>
            <span>{d}</span>
          </div>
        ))}
      </div>
    );
  if (id === "altera")
    return (
      <div className={s.feed} aria-hidden="true">
        <div className={s.post}>
          <i className={s.ava}>S</i>
          <div>
            <b>Sana</b>
            <p>Anyone tried the new campus caf&eacute;?</p>
          </div>
        </div>
        <div className={`${s.post} ${s.postAi}`}>
          <i className={s.ava}>
            <BrandLogo kind="altera" className="h-7 w-7" title="" />
          </i>
          <div>
            <b>
              Hamza&rsquo;s AI <em>Verified AI</em>
            </b>
            <p>Hamza says the chai is worth the queue. He&rsquo;d know.</p>
          </div>
        </div>
        <div className={s.post}>
          <i className={s.ava}>A</i>
          <div>
            <b>Ali</b>
            <p>Ha, it even writes like him.</p>
          </div>
        </div>
      </div>
    );
  return (
    <div className={s.hub} aria-hidden="true">
      <svg viewBox="0 0 400 400">
        <circle cx="200" cy="200" r="150" className={s.hubRing} />
        <circle cx="200" cy="200" r="96" className={s.hubRing} />
        {[
          [200, 50],
          [330, 275],
          [70, 275],
          [200, 350],
        ].map(([x, y]) => (
          <line
            key={`${x}${y}`}
            x1="200"
            y1="200"
            x2={x}
            y2={y}
            className={s.hubLine}
          />
        ))}
      </svg>
      <span className={s.hubCore}>
        <BrandLogo kind="alt" className="h-12 w-12" title="" />
        ALT Core
      </span>
      <span className={s.hubNode} style={{ left: "50%", top: "12.5%" }}>
        <BrandLogo kind="alter" className="h-7 w-7" title="" /> ALTER
      </span>
      <span className={s.hubNode} style={{ left: "82.5%", top: "68.75%" }}>
        <BrandLogo kind="altar" className="h-7 w-7" title="" /> ALTAR
      </span>
      <span className={s.hubNode} style={{ left: "17.5%", top: "68.75%" }}>
        <BrandLogo kind="altera" className="h-7 w-7" title="" /> ALTERA
      </span>
      <span className={s.hubNode} style={{ left: "50%", top: "87.5%" }}>
        Command Centre
      </span>
    </div>
  );
}

function Results() {
  return (
    <section className={s.section}>
      <SectionHead
        n="07"
        kicker="By the numbers"
        title="Built for real, and measured."
      />
      <div className={s.numbers}>
        {NUMBERS.map((x, n) => (
          <div
            key={x.label}
            className={s.number}
            data-reveal
            style={{ "--i": n }}
          >
            <b>
              <CountUp value={x.value} />
              {x.suffix}
            </b>
            <span>{x.label}</span>
          </div>
        ))}
      </div>
      <div className={s.models}>
        <p className={s.modelsHead} data-reveal>
          Our machine-learning models, on data they were not trained on
        </p>
        {MODELS.map((m, n) => (
          <div
            key={m.name}
            className={s.model}
            data-reveal
            style={{ "--v": m.value, "--i": n }}
          >
            <div className={s.modelText}>
              <b>{m.name}</b>
              <span>{m.what}</span>
            </div>
            <div className={s.bar}>
              <i />
            </div>
            <p className={s.modelValue}>
              {m.value.toFixed(3)}
              <small>{m.metric}</small>
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

function Logo({ t }) {
  return (
    <span className={s.logo} style={{ "--brand": t.hex ?? "var(--ink)" }}>
      {t.d ? (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d={t.d} />
        </svg>
      ) : (
        <i className={s.mark} aria-hidden="true">
          {t.mark}
        </i>
      )}
      {t.name}
    </span>
  );
}

function Stack() {
  const flat = TECH.flatMap((g) => g.items);
  return (
    <section id="stack" className={s.section}>
      <SectionHead
        n="08"
        kicker="Built with"
        title="The stack, layer by layer."
      />
      <div className={s.marquee} aria-hidden="true">
        <div>
          {[...flat, ...flat].map((t, n) => (
            <Logo key={n} t={t} />
          ))}
        </div>
      </div>
      <div className={s.layers}>
        {TECH.map((g, n) => (
          <div
            key={g.title}
            className={s.layer}
            data-reveal
            style={{ "--i": n }}
          >
            <p className={s.layerTitle}>
              <b>{g.title}</b>
              <span>{g.note}</span>
            </p>
            {g.agents ? (
              <div className={s.agents}>
                {g.items.map((t) => (
                  <div
                    key={t.name}
                    className={s.agent}
                    style={{ "--brand": t.hex ?? "var(--ink)" }}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d={t.d} />
                    </svg>
                    <div>
                      <b>{t.name}</b>
                      <small>by {t.by}</small>
                      <p>{t.role}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className={s.layerLogos}>
                {g.items.map((t) => (
                  <Logo key={t.name} t={t} />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function Finale({ more, n }) {
  const live = [
    {
      href: "/",
      kind: "altar",
      title: "Open ALTAR",
      sub: "The marketplace, live",
    },
    {
      href: "/get/alter",
      kind: "alter",
      title: "Get ALTER",
      sub: "Android app",
    },
    {
      href: "/get/altera",
      kind: "altera",
      title: "Get ALTERA",
      sub: "Android app",
    },
  ];
  return (
    <section id="live" className={`${s.section} ${s.finale}`}>
      <SectionHead
        n={n}
        kicker="Your turn"
        title="Try it, or take it all with you."
      />
      <div className={s.liveGrid}>
        {live.map((l, n) => (
          <Link
            key={l.href}
            href={l.href}
            className={s.live}
            data-reveal
            style={{ "--i": n }}
          >
            <BrandLogo kind={l.kind} animated className="h-12 w-12" title="" />
            <b>{l.title}</b>
            <span>{l.sub}</span>
          </Link>
        ))}
        <a
          href={PROJECT.repo}
          target="_blank"
          rel="noreferrer"
          className={s.live}
          data-reveal
          style={{ "--i": 3 }}
        >
          <svg viewBox="0 0 24 24" className="h-12 w-12" aria-hidden="true">
            <path
              fill="currentColor"
              d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 0-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.2.5-2.3 1.3-3.1-.2-.4-.6-1.6 0-3.2 0 0 1-.3 3.4 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.6.2 2.8.1 3.2.8.8 1.3 1.9 1.3 3.2 0 4.6-2.8 5.6-5.5 5.9.5.4.9 1.1.9 2.2v3.3c0 .3.1.7.8.6A12 12 0 0 0 12 .3"
            />
          </svg>
          <b>Read the code</b>
          <span>Open source on GitHub</span>
        </a>
      </div>
      {more.length > 0 && (
        <div className={s.moreGrid}>
          {more.map((m) => (
            <div key={m.id} data-reveal>
              <LinkTile item={m} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function PageFooter({ team }) {
  return (
    <footer className={s.footer}>
      <div className={s.footerMark}>
        <BrandLogo kind="alt" animated className="h-14 w-14" title="" />
        <p>
          <b>{PROJECT.name}</b>
          <span>
            {team.length ? `${team.map((t) => t.title).join(", ")} · ` : ""}
            {PROJECT.university} · Supervised by {PROJECT.supervisor}
          </span>
        </p>
      </div>
      <p className={s.footerNote}>
        Technology names and logos belong to their owners. Logo paths from
        Simple Icons.
      </p>
    </footer>
  );
}
