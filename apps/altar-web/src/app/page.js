"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { fetchAiPage as fetchPage } from "../contexts/AIContext";
import { useTheme } from "../contexts/ThemeContext";
import { useDesign } from "../contexts/DesignContext";
import AICard from "../components/AICard";
import AitArt from "../components/AitArt";
import { Avatar, Button, Chip, Empty, SectionHead, Shape, VerifiedTick } from "../components/ui";
import { CountUp, Reveal, useParallax, useTilt } from "../components/motion";
import { mediaUrl, publicApi } from "../lib/alt";
import { networkName, timeAgo } from "../lib/format";
import { PageLoader } from "../components/BrandLogo";
import SkillsHero from "../components/skills/SkillsHero";

export default function HomePage() {
  return (
    <Suspense fallback={null}>
      <Home />
    </Suspense>
  );
}

function Home() {
  const { theme } = useTheme();
  const { design } = useDesign();
  const params = useSearchParams();
  const router = useRouter();
  const urlQuery = params.get("q") ?? "";
  const [query, setQuery] = useState(urlQuery);
  const [search, setSearch] = useState(urlQuery.trim());
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("newest");
  const [showAll, setShowAll] = useState(false);
  const [feed, setFeed] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [top, setTop] = useState(null);
  const [creators, setCreators] = useState(null);
  const [error, setError] = useState(null);

  // The header's search box sends people here with ?q=…
  const [lastUrlQuery, setLastUrlQuery] = useState(urlQuery);
  if (urlQuery !== lastUrlQuery) {
    setLastUrlQuery(urlQuery);
    setQuery(urlQuery);
    setSearch(urlQuery.trim());
  }
  // Typing waits a moment before asking the server (it searches by name and, with ALT's model, by meaning).
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 350);
    return () => clearTimeout(timer);
  }, [query]);

  // The newest mints (hero, ticker) and the creators: one small page each, never the whole catalogue.
  useEffect(() => {
    let live = true;
    Promise.all([fetchPage({ page: 1, limit: 12, sort: "newest", show: "all" }), publicApi("/core/public/creators?page=1&limit=8")])
      .then(([newest, people]) => {
        if (!live) return;
        setTop(newest);
        setCreators(people);
      })
      .catch((err) => live && setError(err));
    return () => {
      live = false;
    };
  }, []);

  // Explore: the first page again whenever the filters change.
  const filters = useMemo(() => ({ sort, show: showAll ? "all" : "listed", q: search, category }), [sort, showAll, search, category]);
  useEffect(() => {
    let live = true;
    fetchPage({ ...filters, page: 1 })
      .then((p) => live && (setFeed(p), setError(null)))
      .catch((err) => live && (setError(err), setFeed((prev) => prev ?? { items: [], total: 0, unlisted: 0, more: false })));
    return () => {
      live = false;
    };
  }, [filters]);

  async function loadMore() {
    if (!feed?.more || loadingMore) return;
    setLoadingMore(true);
    try {
      const next = await fetchPage({ ...filters, page: feed.page + 1 });
      setFeed((prev) => ({ ...next, items: [...prev.items, ...next.items.filter((m) => !prev.items.some((x) => x.id === m.id))] }));
    } catch (err) {
      setError(err);
    } finally {
      setLoadingMore(false);
    }
  }

  const newest = top?.items ?? [];
  const shown = feed?.items ?? [];
  const matchedByMeaning = shown.filter((m) => m.matchedBy === "meaning").length;
  const categories = feed?.categories ?? top?.categories ?? [];
  const sorts = feed?.sorts ?? { newest: { label: "Newest" } };
  const network = newest.find((m) => m.token)?.token.chainId;
  const clearSearch = () => {
    setQuery("");
    setSearch("");
    setCategory("");
    if (urlQuery) router.replace("/#explore", { scroll: false });
  };

  return (
    <>
      {design === "skills" ? (
        <SkillsHero
          models={newest}
          ready={top !== null || Boolean(error)}
          count={top?.total ?? 0}
          creators={creators?.total ?? 0}
          network={network}
          fallback={<Hero models={newest} count={top?.total ?? 0} creators={creators?.total ?? 0} network={network} />}
        />
      ) : (
        <Hero models={newest} count={top?.total ?? 0} creators={creators?.total ?? 0} network={network} />
      )}
      <Ticker models={newest} />

      {top === null && feed === null ? (
        <PageLoader className="py-24" />
      ) : (
        <>
          {newest.length > 0 && <NewlyMinted models={newest.slice(0, 5)} />}

          <WaysToHold dark={theme === "studio"} />

          <section id="explore" className="mx-auto max-w-[1320px] scroll-mt-20 px-4 py-16 sm:px-6 lg:py-24">
            <Reveal>
              <SectionHead eyebrow="Explore" title="Verified AIs" action={<Link href="/rules#ranking" className="text-sm font-semibold text-ink-2 underline decoration-line underline-offset-4 hover:text-ink">How ALTAR ranks AIs</Link>} />
            </Reveal>
            <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-center">
              <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-1 lg:px-0">
                {[{ category: "", count: null }, ...categories].map((c) => (
                  <button
                    key={c.category || "all"}
                    onClick={() => setCategory(c.category)}
                    className={`h-10 shrink-0 rounded-full px-4 text-sm font-semibold transition ${category === c.category ? "bg-pop text-pop-ink" : "border border-line bg-surface text-ink-2 hover:border-ink/30"}`}
                  >
                    {c.category ? c.category[0].toUpperCase() + c.category.slice(1) : "All"}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by name, or describe an AI"
                  aria-label="Search AIs"
                  className="h-10 min-w-0 flex-1 rounded-full border border-line bg-surface px-4 text-sm outline-none placeholder:text-ink-3 focus:border-ink/30 lg:w-64"
                />
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  aria-label="Sort"
                  className="h-10 rounded-full border border-line bg-surface px-4 text-sm font-semibold outline-none focus:border-ink/30"
                >
                  {Object.entries(sorts).map(([k, v]) => (
                    <option key={k} value={k} title={v.rule}>
                      {v.label}
                    </option>
                  ))}
                </select>
                <label className="flex h-10 cursor-pointer items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold text-ink-2">
                  <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} className="accent-[var(--accent)]" />
                  Show unlisted
                </label>
              </div>
            </div>

            {matchedByMeaning > 0 && (
              <p className="-mt-4 mb-6 text-sm text-ink-3">
                {matchedByMeaning === 1 ? "1 AI matches" : `${matchedByMeaning} AIs match`} by meaning (ALT&apos;s search model), not by name.
              </p>
            )}
            {feed === null ? (
              <PageLoader className="py-16" />
            ) : error && shown.length === 0 ? (
              <Empty title="Couldn't reach ALT">Check that the ALT services are running, then refresh the page.</Empty>
            ) : shown.length === 0 ? (
              (top?.total ?? 0) === 0 ? (
                <Empty title="No verified AIs yet" action={<Button href="/list-ai">How to list yours</Button>}>
                  AIs appear here once they&apos;re built in ALTER and verified with an AI Identity Token.
                </Empty>
              ) : !showAll && feed.unlisted > 0 && !search && !category ? (
                <Empty title="Nothing is listed right now" action={<Button kind="outline" onClick={() => setShowAll(true)}>Show unlisted AIs ({feed.unlisted})</Button>}>
                  Verified AIs that aren&apos;t for sale, rent or subscription yet are hidden.
                </Empty>
              ) : (
                <Empty title="Nothing matches" action={<Button kind="outline" onClick={clearSearch}>Clear the search</Button>}>
                  Try another name, handle or category{showAll ? "" : ", or show unlisted AIs too"}.
                </Empty>
              )
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
                  {shown.map((m, i) => (
                    <Reveal key={m.id} delay={(i % 4) * 70}>
                      <AICard model={m} />
                    </Reveal>
                  ))}
                </div>
                <div className="mt-10 flex flex-col items-center gap-2 text-sm text-ink-3">
                  <p>
                    Showing {shown.length} of {feed.total}
                    {!showAll && feed.unlisted > 0 ? ` listed (${feed.unlisted} more not listed)` : ""}
                  </p>
                  {feed.more && (
                    <Button kind="outline" onClick={loadMore} disabled={loadingMore}>
                      {loadingMore ? "Loading…" : "Load more"}
                    </Button>
                  )}
                </div>
              </>
            )}
          </section>

          {creators?.items?.length > 0 && <Creators creators={creators.items} />}
          <SellBand />
        </>
      )}
    </>
  );
}

function Hero({ models, count, creators, network }) {
  const featured = models.slice(0, 3);
  const parallax = useParallax();
  // Staggers the hero's lines as they rise in.
  const rise = (ms) => ({ animationDelay: `${ms}ms` });
  return (
    <section className="relative overflow-hidden" {...parallax}>
      <Shape variant={0} className="absolute -bottom-24 -right-40 h-[440px] w-[440px] animate-morph text-b1 lg:-right-24 lg:-top-24 lg:bottom-auto lg:h-[640px] lg:w-[640px]" />
      <Shape variant={2} className="absolute -bottom-56 -left-40 h-[300px] w-[300px] animate-spin-slow text-b2" />
      <div className="absolute left-[46%] top-16 hidden animate-float lg:block">
        <Shape variant={1} className="h-14 w-14 animate-spin-slow text-b4 [animation-duration:14s]" />
      </div>
      <Shape variant={3} className="absolute bottom-16 left-[40%] hidden h-10 w-10 animate-float text-b3 [--r:18deg] [animation-delay:-3s] lg:block" />

      <div className="relative mx-auto grid max-w-[1320px] items-center gap-10 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pb-24 lg:pt-20">
        <div className="max-w-2xl">
          <Chip className="mb-6 animate-rise border border-line bg-surface/80 py-1 text-ink-2 backdrop-blur">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
            </span>
            Every AI here holds an AI Identity Token
          </Chip>
          <h1 className="ui-hero-title font-display text-[42px] font-extrabold leading-[0.98] tracking-tight min-[400px]:text-5xl sm:text-6xl lg:text-[76px]">
            <span className="inline-block animate-rise" style={rise(60)}>
              Personal AIs,
            </span>
            <br />
            <span className="relative inline-block animate-rise" style={rise(160)}>
              <span className="absolute inset-x-[-0.1em] bottom-[0.06em] top-[0.2em] -rotate-1 animate-swipe rounded-[0.25em] bg-accent" aria-hidden="true" />
              <span className="relative text-accent-ink">owned</span>
            </span>{" "}
            <span className="inline-block animate-rise" style={rise(240)}>
              on-chain.
            </span>
          </h1>
          <p className="mt-6 max-w-xl animate-rise text-lg leading-relaxed text-ink-2" style={rise(340)}>
            An AIT is like an NFT for an AI: it proves who made it and who owns it. On ALTAR you can own an AI outright, rent it for a few days, or subscribe monthly.
          </p>
          <div className="mt-8 flex animate-rise flex-wrap gap-3" style={rise(420)}>
            <Button href="#explore" size="lg" className="group/cta">
              Explore AIs
              <span className="ui-arrow transition-transform duration-300 group-hover/cta:translate-x-1" aria-hidden="true">
                →
              </span>
            </Button>
            <Button href="/list-ai" kind="outline" size="lg">
              Sell your AI
            </Button>
          </div>
          <dl className="ui-stats mt-10 grid max-w-md animate-rise grid-cols-3 gap-4" style={rise(500)}>
            <Stat value={count} label={count === 1 ? "Verified AI" : "Verified AIs"} />
            <Stat value={creators} label={creators === 1 ? "Creator" : "Creators"} />
            <Stat value="≤10%" label="Creator royalty" />
          </dl>
          {network && (
            <p className="mt-4 animate-rise text-sm text-ink-3" style={rise(560)}>
              Tokens live on {networkName(network)}.
            </p>
          )}
        </div>

        <div className="relative mx-auto h-[360px] w-full max-w-[480px] sm:h-[440px]">
          {featured.length === 0 ? (
            <TokenCard className="absolute left-1/2 top-1/2 w-[230px] -translate-x-1/2 -translate-y-1/2 rotate-3 sm:w-[270px]" seed="altar" title="Your AI here" subtitle="Built in ALTER, verified on-chain" />
          ) : (
            featured.map((m, i) => {
              // Fan the newest cards like a hand; the newest sits in front.
              const place = (
                featured.length === 1
                  ? ["z-30 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rotate-3"]
                  : featured.length === 2
                    ? ["z-30 right-[4%] top-[10%] rotate-[5deg]", "z-20 left-[4%] top-[4%] -rotate-[7deg]"]
                    : [
                        "z-30 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rotate-2",
                        "z-20 left-[2%] top-[8%] -rotate-[9deg] sm:left-0",
                        "z-10 right-[2%] top-[14%] rotate-[10deg] sm:right-0",
                      ]
              )[i];
              // Cards nearer the front follow the mouse more, which gives the stack depth.
              const depth = [22, 12, 8][i];
              return (
                <Link
                  key={m.id}
                  href={`/details/${m.handle}`}
                  className={`absolute block w-[200px] animate-deal transition-[scale] duration-300 hover:z-40 hover:scale-[1.04] sm:w-[250px] ${place}`}
                  style={{ animationDelay: `${250 + (featured.length - 1 - i) * 160}ms` }}
                >
                  <div className="transition-transform duration-500 ease-out" style={{ transform: `translate3d(calc(var(--px, 0) * ${depth}px), calc(var(--py, 0) * ${depth}px), 0)` }}>
                    <div className="animate-float" style={{ animationDelay: `${-i * 2.3}s`, animationDuration: `${7 + i}s` }}>
                      <TokenCard seed={m.artSeed} title={m.name} subtitle={`AIT #${m.token?.tokenId} · by ${m.creatorName}`} avatar={m.image} verified />
                    </div>
                  </div>
                </Link>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}

/** A ribbon of the latest mints that keeps moving (it pauses under the mouse). Real tokens only. */
function Ticker({ models }) {
  if (models.length === 0) return null;
  const items = models.slice(0, 12);
  // Enough copies to fill wide screens; the strip slides by exactly half its width, then loops.
  const copies = Math.max(2, Math.ceil(8 / items.length) * 2);
  const strip = Array.from({ length: copies }, () => items).flat();
  return (
    <section className="overflow-hidden py-6" aria-label="Latest mints">
      <div data-skew="" className="sk-skew -mx-4 -rotate-[1.5deg] bg-pop py-3 text-pop-ink">
        <div className="flex w-max animate-marquee items-center" style={{ "--marquee-duration": `${strip.length * 3}s` }}>
          {strip.map((m, i) => (
            <Link
              key={i}
              href={`/details/${m.handle}`}
              tabIndex={i < items.length ? 0 : -1}
              aria-hidden={i >= items.length || undefined}
              className="flex shrink-0 items-center gap-3 px-6 text-sm font-semibold hover:text-accent"
            >
              <span className="h-7 w-7 overflow-hidden rounded-lg">
                <AitArt seed={m.artSeed} grain={false} motion="none" className="h-full w-full" />
              </span>
              {m.name}
              <span className="font-normal opacity-60">
                AIT #{m.token?.tokenId} · minted {timeAgo(m.token?.mintedAt)}
              </span>
              <span className="pl-3 text-accent" aria-hidden="true">
                ✦
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function TokenCard({ seed, title, subtitle, avatar, verified, className = "" }) {
  // The Skills design tilts the hero's tokens under the cursor with a foil sheen (globals.css, "skills-tilt").
  const tilt = useTilt(9);
  return (
    <div {...tilt} className={`skills-tilt rounded-[28px] border border-line bg-surface p-2.5 shadow-card ${className}`}>
      <div className="relative aspect-[4/5] overflow-hidden rounded-[20px]">
        <AitArt seed={seed} motion="always" />
        <span className="tilt-shine skills-only absolute inset-0 z-10" />
        {avatar !== undefined && <Avatar src={avatar} name={title} size={52} className="absolute bottom-3 left-3 ring-[3px] ring-white/80" />}
      </div>
      <div className="px-1.5 pb-1 pt-3">
        <p className="flex items-center gap-1.5 truncate font-display text-lg font-bold leading-tight">
          <span className="truncate">{title}</span>
          {verified && <VerifiedTick />}
        </p>
        <p className="mt-0.5 truncate text-sm text-ink-3">{subtitle}</p>
      </div>
    </div>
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

function NewlyMinted({ models }) {
  return (
    <Reveal as="section" className="mx-auto max-w-[1320px] px-4 pb-4 sm:px-6">
      <SectionHead
        eyebrow="Fresh on-chain"
        title="Newly minted"
        action={
          <Link href="#explore" className="text-sm font-semibold text-ink-2 hover:text-ink">
            See all <span className="ui-arrow" aria-hidden="true">→</span>
          </Link>
        }
      />
      <div className="overflow-hidden rounded-3xl border border-line bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="bg-sunken/60 text-xs font-semibold text-ink-3">
            <tr>
              <th className="w-10 py-3 pl-5 font-semibold">#</th>
              <th className="py-3 pr-3 font-semibold">AI</th>
              <th className="hidden py-3 pr-3 font-semibold md:table-cell">Creator</th>
              <th className="hidden py-3 pr-3 font-semibold sm:table-cell">Token</th>
              <th className="hidden py-3 pr-3 font-semibold lg:table-cell">Version</th>
              <th className="hidden py-3 pr-3 font-semibold lg:table-cell">Royalty</th>
              <th className="py-3 pr-3 font-semibold">Health</th>
              <th className="hidden py-3 pr-5 text-right font-semibold sm:table-cell">Minted</th>
            </tr>
          </thead>
          <tbody className="sk-rows">
            {models.map((m, i) => (
              <tr key={m.id} className="group border-t border-line">
                <td className="py-3 pl-5 text-ink-3">{i + 1}</td>
                <td className="py-3 pr-3">
                  <Link href={`/details/${m.handle}`} className="flex min-w-0 items-center gap-3">
                    <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl">
                      <AitArt seed={m.artSeed} grain={false} />
                      <Avatar src={m.image} name={m.name} size={24} className="absolute bottom-1 right-1 ring-2 ring-white/80" />
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-1 font-semibold group-hover:underline">
                        <span className="truncate">{m.name}</span>
                        <VerifiedTick className="h-3.5 w-3.5" />
                      </span>
                      <span className="block truncate text-xs text-ink-3">@{m.handle}</span>
                    </span>
                  </Link>
                </td>
                <td className="hidden py-3 pr-3 text-ink-2 md:table-cell">{m.creatorName}</td>
                <td className="hidden py-3 pr-3 font-mono text-xs text-ink-2 sm:table-cell">#{m.token?.tokenId}</td>
                <td className="hidden py-3 pr-3 text-ink-2 lg:table-cell">v{m.version ?? 1}</td>
                <td className="hidden py-3 pr-3 text-ink-2 lg:table-cell">{(m.royaltyBps ?? 0) / 100}%</td>
                <td className="py-3 pr-3">
                  <HealthBar value={m.healthScore} />
                </td>
                <td className="hidden py-3 pr-5 text-right text-ink-2 sm:table-cell">{timeAgo(m.token?.mintedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Reveal>
  );
}

function HealthBar({ value }) {
  const v = Math.max(0, Math.min(100, Math.round(value ?? 0)));
  return (
    <span className="flex items-center gap-2">
      <span className="hidden h-1.5 w-14 overflow-hidden rounded-full bg-sunken min-[380px]:block">
        <span className="block h-full rounded-full bg-accent" style={{ width: `${v}%` }} />
      </span>
      <span className="font-semibold">{v}%</span>
    </span>
  );
}

function WaysToHold({ dark }) {
  const ways = [
    ["Own it", "text-b1", "The AI's token moves to your wallet. You hold every right; the seller loses all access.", "The AIT transfers to you"],
    ["Rent it", "text-b3", "Sole use for the days you pay for. The owner keeps the token, and access ends on time by itself.", "One renter at a time"],
    ["Subscribe", "text-b2", "Monthly access alongside other subscribers, for AIs whose owners offer it.", "Many people, monthly"],
  ];
  return (
    <section data-theme={dark ? "night" : undefined} className={`sk-ways my-12 bg-canvas text-ink ${dark ? "" : "border-y border-line"}`}>
      <div className="sk-ways-pin relative mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:py-20">
        {/* Skills only: the three words, huge and outlined, drifting behind the cards as the section plays. */}
        <div className="sk-only sk-bigword pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 font-display font-extrabold" aria-hidden="true">
          <span>Own</span> <span>Rent</span> <span>Subscribe</span>
        </div>
        <div className="mb-10 max-w-2xl">
          <p className="ui-eyebrow mb-1 text-sm font-semibold text-accent-text">How ALTAR works</p>
          <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Three ways to hold an AI</h2>
          <p className="mt-3 text-ink-2">An AI never leaves ALT as a file. Rights follow its token, so what you buy is enforced on-chain, not by trust.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {ways.map(([title, color, text, tag], i) => (
            <Reveal key={title} delay={i * 120} className="sk-way group relative overflow-hidden rounded-3xl border border-line bg-surface p-7">
              <Shape variant={i} className={`absolute -right-10 -top-10 h-36 w-36 ${color} opacity-90 transition-[scale] duration-500 group-hover:scale-125 ${i === 1 ? "animate-spin-slow" : "animate-morph"}`} />
              <p className="relative font-display text-2xl font-bold">{title}</p>
              <p className="relative mt-3 text-ink-2">{text}</p>
              <p className="relative mt-6 text-sm font-semibold text-accent-text">{tag}</p>
            </Reveal>
          ))}
        </div>
        <div className="mt-6 flex flex-col gap-3 rounded-3xl border border-line bg-surface p-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-ink-2">
            <b className="text-ink">Creators earn a royalty on every resale</b>, set when the AI is minted (up to 10%) and paid by the token itself.
          </p>
          <Chip tone="soon" className="shrink-0 self-start sm:self-auto">Buying and renting open soon</Chip>
        </div>
      </div>
    </section>
  );
}

function Creators({ creators }) {
  return (
    <Reveal as="section" className="mx-auto max-w-[1320px] px-4 pb-16 sm:px-6 lg:pb-24">
      <SectionHead eyebrow="The people behind them" title="Creators" />
      <div className="sk-creators grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-4">
        {creators.map((person) => (
          <Link key={person.id} href={`/creator/${person.handle}`} className="group overflow-hidden rounded-3xl border border-line bg-surface transition hover:-translate-y-1 hover:shadow-card">
            <div className="flex h-20">
              {[1, 2, 3].slice(0, Math.min(3, person.ais)).map((n) => (
                <AitArt key={n} seed={`${person.handle}:${n}`} grain={false} className="h-full flex-1" />
              ))}
            </div>
            <div className="px-5 pb-5">
              <Avatar src={mediaUrl(person.avatarUrl)} name={person.displayName} size={56} className="relative -mt-7 ring-4 ring-surface" />
              <p className="mt-2 truncate font-display text-lg font-bold">{person.displayName}</p>
              <p className="truncate text-sm text-ink-3">@{person.handle}</p>
              <p className="mt-3 text-sm font-semibold text-ink-2">
                {person.ais} verified {person.ais === 1 ? "AI" : "AIs"}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </Reveal>
  );
}

function SellBand() {
  return (
    <Reveal as="section" className="mx-auto max-w-[1320px] px-4 pb-20 sm:px-6">
      <div className="sk-sell relative overflow-hidden rounded-[36px] bg-accent px-6 py-12 text-accent-ink sm:px-12 sm:py-16">
        <Shape variant={1} className="absolute -right-16 -top-16 h-64 w-64 animate-spin-slow text-b4 opacity-90" />
        <Shape variant={0} className="absolute -bottom-24 right-40 hidden h-56 w-56 animate-morph text-b2 md:block" />
        <div className="relative max-w-xl">
          <h2 className="font-display text-3xl font-extrabold tracking-tight sm:text-5xl">Built an AI in ALTER?</h2>
          <p className="mt-4 text-lg opacity-80">Deploy it there to mint its AI Identity Token. Then set a price, a daily rent or a subscription here, and earn royalties when it changes hands.</p>
          <Link href="/list-ai" data-magnetic="" className="mt-8 inline-flex h-12 items-center rounded-full bg-[#131613] px-7 font-semibold text-white transition hover:opacity-90">
            List your AI
          </Link>
        </div>
      </div>
    </Reveal>
  );
}
