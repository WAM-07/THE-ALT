"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AitArt from "../../../components/AitArt";
import { PageLoader } from "../../../components/BrandLogo";
import { Button, Card, Chip } from "../../../components/ui";
import { mediaUrl, publicApi } from "../../../lib/alt";
import { networkName } from "../../../lib/format";

// Anyone can check an AI's identity here (Module 17 FE-4, Module 6 FE-4), signed in or not: ALT Core reads the token
// from the blockchain and its manifest from IPFS right now and compares them with what ALT recorded. Every fact links
// to where it can be checked without ALT: the block explorer and any IPFS gateway.
export default function VerifyPage() {
  const { tokenId } = useParams();
  const [v, setV] = useState(null);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let live = true;
    publicApi(`/core/verify/token/${encodeURIComponent(tokenId)}`)
      .then((r) => live && setV(r))
      .catch((e) => live && setError(e.message || "This token could not be read."));
    return () => {
      live = false;
    };
  }, [tokenId]);

  if (error)
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="font-display text-3xl font-extrabold">Token #{tokenId}</h1>
        <p className="mt-3 text-ink-2">{error}</p>
      </div>
    );
  if (!v) return <PageLoader className="py-24" />;

  const checks = v.checks ?? [];
  const passed = checks.filter((c) => c.ok).length;
  const allOk = checks.length > 0 && passed === checks.length;
  const ai = v.ai;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 pb-24 pt-8 sm:px-6 sm:pt-12">
      <p className="text-sm font-semibold text-ink-3">AI Identity Token #{v.tokenId} · {networkName(v.chainId)}</p>
      <div className="mt-3 flex flex-col gap-6 sm:flex-row sm:items-center">
        <div className="h-28 w-28 shrink-0 overflow-hidden rounded-3xl">
          <AitArt seed={`${v.contract}:${v.tokenId}`} motion="none" />
        </div>
        <div className="min-w-0">
          <h1 className="font-display text-4xl font-extrabold tracking-tight">{ai?.name ?? `Token #${v.tokenId}`}</h1>
          {ai && <p className="mt-1 text-ink-2">@{ai.handle}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <Chip tone={v.suspended ? "warn" : allOk ? "accent" : "warn"}>
              {v.suspended ? "Suspended by ALT" : allOk ? `✓ Verified: ${passed} of ${checks.length} checks pass` : `${passed} of ${checks.length} checks pass`}
            </Chip>
            {ai?.inspiredBy && <Chip>Inspired by {ai.inspiredBy}</Chip>}
            {ai?.isDemo && <Chip>Demo AI</Chip>}
          </div>
        </div>
      </div>

      <Card className="mt-8 p-2 sm:p-3">
        <h2 className="px-3 pt-3 font-display text-lg font-bold">Checked just now</h2>
        <p className="px-3 pt-1 text-sm text-ink-3">ALT Core read the token from the blockchain and its manifest from IPFS for this page, and compared them with what ALT recorded.</p>
        <ul className="mt-2 divide-y divide-line">
          {checks.map((c) => (
            <li key={c.id} className="flex gap-3 px-3 py-3.5">
              <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-sm font-bold ${c.ok ? "bg-accent text-accent-ink" : "bg-sunken text-ink-2"}`} aria-hidden="true">
                {c.ok ? "✓" : "!"}
              </span>
              <div className="min-w-0">
                <p className="font-semibold">{c.label}</p>
                {c.detail && <p className="mt-0.5 break-words text-sm text-ink-2">{c.detail}</p>}
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="mt-6 p-6">
        <h2 className="font-display text-lg font-bold">On the blockchain</h2>
        <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
          <Fact k="Network" v={`${networkName(v.chainId)} (chain ${v.chainId})`} />
          <Fact k="Contract" v={v.contract} mono short />
          <Fact k="Owner" v={v.owner} mono short note={v.ownerAccount ? `@${v.ownerAccount.handle} on ALT` : null} />
          <Fact k="Creator (fixed at mint)" v={v.creator} mono short note={v.creatorAccount ? `@${v.creatorAccount.handle} on ALT` : null} />
          {v.mint && <Fact k="Minted" v={new Date(v.mint.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })} />}
          {v.mint && <Fact k="Mint transaction" v={v.mint.txHash} mono short href={v.mint.explorer} />}
          <Fact k="Version on-chain" v={`v${v.version}`} />
          <Fact k="Manifest (IPFS)" v={v.manifestCid} mono short href={mediaUrl(v.manifestUrl)} />
        </dl>
        <div className="mt-6 flex flex-wrap gap-2">
          {v.explorer && (
            <Button href={v.explorer} kind="outline" size="sm" target="_blank" rel="noreferrer">
              Token on the block explorer ↗
            </Button>
          )}
          <Button href={mediaUrl(v.manifestUrl)} kind="outline" size="sm" target="_blank" rel="noreferrer">
            Raw manifest ↗
          </Button>
          <button type="button" onClick={copyLink} className="rounded-full px-4 py-2 text-sm font-semibold text-ink-2 hover:text-ink">
            {copied ? "Link copied" : "Copy this page’s link"}
          </button>
        </div>
      </Card>

      {v.versions?.length > 0 && (
        <Card className="mt-6 p-2 sm:p-3">
          <h2 className="px-3 pt-3 font-display text-lg font-bold">Versions</h2>
          <p className="px-3 pt-1 text-sm text-ink-3">Each version is a manifest: the base model, the trained adapter’s SHA-256, a hash of every data item used and the previous version’s CID. A version can’t be edited; a new one is published on-chain.</p>
          <ol className="mt-2 divide-y divide-line">
            {v.versions.map((ver) => (
              <li key={ver.manifestCid} className="px-3 py-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold">Version {ver.version}</p>
                  {ver.current && <Chip tone="accent">Current</Chip>}
                  {ver.publishedAt && <span className="text-sm text-ink-3">{new Date(ver.publishedAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</span>}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                  <a className="font-mono text-ink-2 underline decoration-line underline-offset-4 hover:text-ink" href={mediaUrl(ver.manifestUrl)} target="_blank" rel="noreferrer">
                    {ver.manifestCid.slice(0, 14)}… ↗
                  </a>
                  {ver.explorerTx && (
                    <a className="text-ink-2 underline decoration-line underline-offset-4 hover:text-ink" href={ver.explorerTx} target="_blank" rel="noreferrer">
                      Transaction ↗
                    </a>
                  )}
                  {ver.baseModel && <span className="text-ink-3">Base model: {ver.baseModel}</span>}
                </div>
              </li>
            ))}
          </ol>
        </Card>
      )}

      <p className="mt-8 text-sm text-ink-3">
        {v.explorer
          ? "Check it without ALT: open the token on the block explorer, then fetch the manifest by its CID from any IPFS gateway; its bytes hash to the same CID. "
          : "This is ALT's local development chain, which has no public block explorer; on Polygon each fact here links to PolygonScan. "}
        {ai && (
          <>
            See this AI on <Link href={`/details/${ai.handle}`} className="font-semibold text-ink underline">ALTAR</Link>.
          </>
        )}
      </p>
    </div>
  );
}

function Fact({ k, v, mono, short, href, note }) {
  const text = short && v && v.length > 20 ? `${v.slice(0, 10)}…${v.slice(-6)}` : v;
  const shown = href ? (
    <a href={href} target="_blank" rel="noreferrer" className="underline decoration-line underline-offset-4 hover:text-ink">
      {text} ↗
    </a>
  ) : (
    text
  );
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-ink-3">{k}</dt>
      <dd className={`mt-0.5 break-words text-ink ${mono ? "font-mono text-[13px]" : "font-semibold"}`} title={v}>
        {shown}
        {note && <span className="ml-2 font-sans text-xs text-ink-3">{note}</span>}
      </dd>
    </div>
  );
}
