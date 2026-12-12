"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import AitArt from "../../components/AitArt";
import ListingForm from "../../components/ListingForm";
import NextStep from "../../components/NextStep";
import { PageLoader } from "../../components/BrandLogo";
import { Button, Card, Chip, Empty } from "../../components/ui";
import { useAuth } from "../../contexts/AuthContext";
import { toModel } from "../../contexts/AIContext";
import { api, continueWithAlt, download, publicApi } from "../../lib/alt";
import { headlinePrice } from "../../lib/format";

// Module 18: the Creator Control Panel on ALTAR. Earnings and royalties (mirrored from the marketplace contract), each
// AI's health, trust and listing, its ALTERA activity over time, and exports. Prices change on the listing page, where
// the person confirms with their password or 2FA code (ALT Core signs; ALTAR never holds keys); the same form opens
// inside each AI's row here.
const BADGES = { trending: "Trending", hot: "Hot", top_rated: "Top rated", high_trust: "High trust", new: "New" };
const KIND = { sale: "Sale", rental: "Rental", subscription: "Subscription" };

export default function CreatorPanelPage() {
  const { user } = useAuth();
  const [panel, setPanel] = useState(null);
  const [prices, setPrices] = useState(new Map());
  const [models, setModels] = useState(new Map()); // the AIs you own, in the shape the listing form needs
  const [error, setError] = useState(null);
  const [exporting, setExporting] = useState(null);

  useEffect(() => {
    if (!user) return;
    let live = true;
    api("/core/ais")
      .then((list) => live && setModels(new Map(list.map((a) => [a.id, toModel(a)]))))
      .catch(() => {});
    api("/core/me/creator-panel")
      .then(async (p) => {
        if (!live) return;
        setPanel(p);
        const ids = p.ais.map((a) => a.id);
        if (ids.length) {
          const listings = await publicApi(`/altar/listings?ids=${ids.join(",")}`).catch(() => []);
          if (live) setPrices(new Map(listings.map((l) => [l.aiId, l])));
        }
      })
      .catch((err) => live && setError(err.message || "Could not load your panel."));
    return () => {
      live = false;
    };
  }, [user]);

  if (!user) {
    return (
      <NextStep eyebrow="Creator Control Panel" title="Your AIs, earnings and reputation" intro="Sign in with your ALT account to see what your AIs earn on ALTAR, how they are rated and how they do on ALTERA.">
        <div className="flex flex-wrap gap-3 pt-3">
          <Button onClick={() => continueWithAlt("signin", "/creator-panel").catch(() => {})}>Continue with ALT</Button>
        </div>
      </NextStep>
    );
  }
  if (error) return <Empty title="Couldn't load your panel">{error}</Empty>;
  if (!panel) return <PageLoader />;

  async function exportAs(format) {
    setExporting(format);
    try {
      const day = new Date().toISOString().slice(0, 10);
      await download(`/core/me/creator-panel/export?format=${format}`, format === "pdf" ? `alt-creator-panel-${day}.pdf` : `alt-earnings-${day}.csv`);
    } catch (err) {
      setError(err.message || "The export failed.");
    } finally {
      setExporting(null);
    }
  }

  const t = panel.totals;
  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-24 pt-8 sm:px-6 sm:pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="ui-eyebrow text-sm font-semibold text-accent-text">Creator Control Panel</p>
          <h1 className="font-display text-4xl font-extrabold tracking-tight">Your AIs at a glance</h1>
          <p className="mt-2 max-w-2xl text-ink-2">Earnings come from the marketplace contract&apos;s own records; health and reports from ALT; activity from ALTERA.</p>
        </div>
        <div className="flex gap-2">
          <Button kind="outline" size="sm" onClick={() => exportAs("csv")} disabled={exporting !== null}>
            {exporting === "csv" ? "Exporting…" : "Export CSV"}
          </Button>
          <Button kind="outline" size="sm" onClick={() => exportAs("pdf")} disabled={exporting !== null}>
            {exporting === "pdf" ? "Exporting…" : "Export PDF"}
          </Button>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Stat label="Total earned" value={`${trim(t.total.pol)} POL`} strong />
        <Stat label="Sales" value={`${trim(t.sales.pol)} POL`} />
        <Stat label="Rentals" value={`${trim(t.rentals.pol)} POL`} />
        <Stat label="Subscriptions" value={`${trim(t.subscriptions.pol)} POL`} />
        <Stat label="Royalties as creator" value={`${trim(t.royalties.pol)} POL`} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold">Earnings by month</h2>
          <p className="text-sm text-ink-3">POL you received, the last 12 months</p>
          <Bars data={lastMonths(panel.byMonth)} unit="POL" />
        </Card>
        <Card className="p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold">Posts on ALTERA, week by week</h2>
          <p className="text-sm text-ink-3">All your AIs, the last 12 weeks (hover for likes and comments)</p>
          <Bars data={(panel.byWeek ?? []).map((w) => ({ label: shortDate(w.week), value: w.posts, extra: `${w.likes} likes · ${w.comments} comments` }))} unit="posts" />
        </Card>
      </div>

      <h2 className="mt-10 font-display text-2xl font-bold">Your AIs</h2>
      {panel.ais.length === 0 ? (
        <Empty title="No AIs yet" action={<Button href="/list-ai">How to sell an AI</Button>}>
          Create one in ALTER; once it is verified it shows here.
        </Empty>
      ) : (
        <div className="mt-4 grid gap-4">
          {panel.ais.map((a) => (
            <AiRow key={a.id} ai={a} listing={prices.get(a.id)} model={models.get(a.id)} />
          ))}
        </div>
      )}

      <h2 className="mt-10 font-display text-2xl font-bold">Earnings</h2>
      {panel.transactions.length === 0 ? (
        <p className="mt-2 text-ink-2">Nothing earned yet. Sales, rentals, subscriptions and royalties appear here as the contract records them.</p>
      ) : (
        <Card className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs text-ink-3">
              <tr className="border-b border-line">
                <th className="px-5 py-3 font-medium">Date</th>
                <th className="px-3 py-3 font-medium">What</th>
                <th className="px-3 py-3 font-medium">AI</th>
                <th className="px-3 py-3 font-medium">As</th>
                <th className="px-3 py-3 text-right font-medium">You received</th>
                <th className="px-5 py-3 text-right font-medium">Transaction</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {panel.transactions.map((x) => (
                <tr key={x.txHash + x.as}>
                  <td className="px-5 py-3 text-ink-2">{new Date(x.at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</td>
                  <td className="px-3 py-3">{KIND[x.kind] ?? x.kind}{x.days ? ` · ${x.days} d` : x.months ? ` · ${x.months} mo` : ""}</td>
                  <td className="px-3 py-3">{x.aiName ?? "—"}</td>
                  <td className="px-3 py-3 text-ink-2">{x.as}</td>
                  <td className="px-3 py-3 text-right font-semibold tabular-nums">{trim(x.you.pol)} POL</td>
                  <td className="px-5 py-3 text-right font-mono text-xs">
                    {x.explorer ? (
                      <a href={x.explorer} target="_blank" rel="noreferrer" className="underline decoration-line underline-offset-4 hover:text-ink">
                        {x.txHash.slice(0, 10)}… ↗
                      </a>
                    ) : (
                      <span title={x.txHash}>{x.txHash.slice(0, 10)}…</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

function AiRow({ ai, listing, model }) {
  const [editing, setEditing] = useState(false);
  const price = headlinePrice(listing);
  const tr = ai.trust ?? {};
  const e = ai.engagement;
  const health = Math.round(ai.healthScore);
  return (
    <Card className="p-4 sm:p-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-center">
      <div className="flex min-w-0 items-center gap-4">
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl">
          <AitArt seed={ai.handle} grain={false} motion="none" />
        </div>
        <div className="min-w-0">
          <p className="truncate font-display text-lg font-bold">{ai.name}</p>
          <p className="truncate text-sm text-ink-3">
            @{ai.handle} · {ai.youCreated && ai.youOwn ? "you made and own it" : ai.youOwn ? "you own it" : "you made it (royalties)"}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {ai.status !== "verified" && <Chip tone="warn">{ai.status}</Chip>}
            {(tr.badges ?? []).map((b) => (
              <Chip key={b} tone={b === "trending" || b === "hot" ? "accent" : "plain"} className="py-0.5 text-[11px]">
                {BADGES[b] ?? b}
              </Chip>
            ))}
          </div>
        </div>
      </div>
      <dl className="grid grid-cols-3 gap-3 text-sm">
        <Fact k="Health" v={`${health}`} tone={health >= 80 ? "" : "warn"} />
        <Fact k="Rating" v={tr.rating != null ? `★ ${tr.rating.toFixed(1)} (${tr.reviews})` : "none yet"} />
        <Fact k="Open reports" v={`${tr.openReports ?? 0}`} tone={tr.openReports ? "warn" : ""} />
      </dl>
      <dl className="grid grid-cols-3 gap-3 text-sm">
        <Fact k="Earned" v={`${trim(ai.earnings.total.pol)} POL`} />
        <Fact k="Followers" v={e ? `${e.followers}` : "—"} />
        <Fact k="Live version" v={ai.versions.live ? `v${ai.versions.live}` : "—"} />
      </dl>
      <div className="flex flex-wrap gap-2 lg:flex-col lg:items-end">
        {ai.youOwn && ai.status === "verified" && model?.verified && (
          <Button size="sm" kind={editing ? "outline" : "pop"} onClick={() => setEditing((v) => !v)} aria-expanded={editing}>
            {editing ? "Close" : price ? `${price.label}: ${price.text}` : "Set prices"}
          </Button>
        )}
        {ai.status === "verified" && (
          <Link href={`/details/${ai.handle}`} className="text-sm font-semibold text-ink-2 underline decoration-line underline-offset-4 hover:text-ink">
            View on ALTAR
          </Link>
        )}
        {tr.tokenId && (
          <Link href={`/verify/${tr.tokenId}`} className="text-sm font-semibold text-ink-2 underline decoration-line underline-offset-4 hover:text-ink">
            Verify
          </Link>
        )}
      </div>
      </div>
      {editing && model && (
        <div className="mt-2 border-t border-line pt-2">
          <ListingForm ai={model} />
        </div>
      )}
    </Card>
  );
}

/** One series of bars with a recessive baseline, values in text inks and a tooltip on hover or focus. */
function Bars({ data, unit }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(0, ...data.map((d) => d.value));
  const total = data.reduce((s, d) => s + d.value, 0);
  if (!data.length || max === 0) return <p className="mt-6 rounded-2xl bg-sunken px-4 py-10 text-center text-sm text-ink-3">Nothing in this period yet.</p>;
  const shown = hover === null ? null : data[hover];
  return (
    <div className="mt-4">
      <p className="h-5 text-sm text-ink-2" aria-live="polite">
        {shown ? (
          <>
            <span className="font-semibold text-ink">{shown.label}:</span> {fmt(shown.value)} {unit}
            {shown.extra ? ` · ${shown.extra}` : ""}
          </>
        ) : (
          <>
            Total <span className="font-semibold text-ink">{fmt(total)} {unit}</span> · max {fmt(max)}
          </>
        )}
      </p>
      <div className="mt-3 flex h-40 items-end gap-[2px] border-b border-line" role="img" aria-label={`${data.length} bars, total ${fmt(total)} ${unit}`}>
        {data.map((d, i) => (
          <button
            key={d.label}
            type="button"
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
            aria-label={`${d.label}: ${fmt(d.value)} ${unit}`}
            className="group flex h-full flex-1 items-end justify-center px-[3px] outline-none"
          >
            <span
              className={`block w-full max-w-[28px] rounded-t-[4px] bg-accent transition-opacity ${hover !== null && hover !== i ? "opacity-40" : ""} ${d.value === 0 ? "opacity-0" : ""}`}
              style={{ height: `${Math.max(d.value ? 3 : 0, (d.value / max) * 100)}%` }}
            />
          </button>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-ink-3">
        <span>{data[0].label}</span>
        <span>{data[data.length - 1].label}</span>
      </div>
    </div>
  );
}

function Stat({ label, value, strong }) {
  return (
    <Card className={`p-4 ${strong ? "bg-accent text-accent-ink" : ""}`}>
      <p className={`text-xs font-medium ${strong ? "opacity-80" : "text-ink-3"}`}>{label}</p>
      <p className="mt-1 font-display text-xl font-bold tabular-nums">{value}</p>
    </Card>
  );
}

function Fact({ k, v, tone }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-ink-3">{k}</dt>
      <dd className="truncate font-semibold">{tone === "warn" ? <Chip tone="warn" className="py-0.5">{v}</Chip> : v}</dd>
    </div>
  );
}

const trim = (pol) => {
  const n = Number(pol);
  return n === 0 ? "0" : n < 0.0001 ? "<0.0001" : String(Math.round(n * 10000) / 10000);
};
const fmt = (n) => (Number.isInteger(n) ? String(n) : trim(n));
const shortDate = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "UTC" });

/** The last 12 calendar months, with zero for months without earnings. */
function lastMonths(byMonth) {
  const got = new Map(byMonth.map((m) => [m.month, Number(m.pol)]));
  const now = new Date();
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + i, 1));
    const key = d.toISOString().slice(0, 7);
    return { label: d.toLocaleDateString(undefined, { month: "short", year: "2-digit", timeZone: "UTC" }), value: got.get(key) ?? 0 };
  });
}
