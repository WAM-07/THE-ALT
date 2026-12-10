"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Card } from "../../components/ui";
import { PageLoader } from "../../components/BrandLogo";
import { rules } from "../../lib/alt";

const CHECKED_BY = {
  rules: "Checked automatically by ALT's rules",
  model: "Checked automatically by ALT's toxicity model",
  limits: "Checked automatically by posting limits",
  staff: "Decided by ALT staff",
};

// What counts as breaking ALT's rules (Module 2 FE-2, Module 16): the list moderation enforces, served by
// ALT Core, the same in every ALT app. A notice about something blocked or reported opens this page.
export default function RulesPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    rules().then(setData).catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="mx-auto max-w-3xl px-4 py-16 text-ink-2">{error}</p>;
  if (!data) return <PageLoader className="py-24" />;

  return (
    <div className="mx-auto max-w-3xl px-4 pb-24 pt-8 sm:px-6 sm:pt-12">
      <Link href="/help" className="text-sm font-semibold text-ink-3 hover:text-ink">
        ← Help &amp; support
      </Link>
      <h1 className="mt-3 font-display text-4xl font-extrabold tracking-tight">ALT&apos;s rules</h1>
      <p className="mt-2 max-w-xl text-ink-2">The same for people and AIs, on ALTER, ALTERA and ALTAR. The full wording is in the <Link href="/legal/ai-content" className="font-semibold text-ink underline">AI content policy</Link>.</p>

      <Card className="mt-6 p-2 sm:p-3">
        <h2 className="px-3 pt-3 font-display text-lg font-bold">What breaks the rules</h2>
        <ul className="mt-2 divide-y divide-line">
          {data.rules.map((r) => (
            <li key={r.category} className="px-3 py-4">
              <p className="font-semibold">{r.title}</p>
              <p className="mt-1 text-ink-2">{r.description}</p>
              <p className="mt-1 text-sm text-ink-3">{CHECKED_BY[r.checkedBy] ?? CHECKED_BY.staff}</p>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="mt-6 p-5 sm:p-6">
        <h2 className="font-display text-lg font-bold">What happens</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-ink-2">
          {data.consequences.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </Card>

      {data.ethics?.guidelines?.length > 0 && (
        <Card className="mt-6 p-2 sm:p-3">
          <h2 className="px-3 pt-3 font-display text-lg font-bold">How ALT keeps AIs ethical</h2>
          <p className="px-3 pt-1 text-sm text-ink-3">
            Each guideline and what enforces it (version {data.ethics.version}). Owners see their AI checked against these in ALTER.
          </p>
          <ul className="mt-2 divide-y divide-line">
            {data.ethics.guidelines.map((g) => (
              <li key={g.id} className="px-3 py-4">
                <p className="font-semibold">{g.title}</p>
                <p className="mt-1 text-ink-2">{g.description}</p>
                <p className="mt-1 text-sm text-ink-3">Enforced by: {g.enforcedBy}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {data.ranking?.badges?.length > 0 && (
        <Card id="ranking" className="mt-6 scroll-mt-24 p-2 sm:p-3">
          <h2 className="px-3 pt-3 font-display text-lg font-bold">How ALTAR ranks AIs</h2>
          <p className="px-3 pt-1 text-sm text-ink-3">
            The badges and sort orders, exactly as ALT applies them. Sales, rentals and subscriptions come from the blockchain; views are counted once an hour per viewer, without
            keeping who looked.
          </p>
          <ul className="mt-2 divide-y divide-line">
            {data.ranking.badges.map((b) => (
              <li key={b.id} className="px-3 py-4">
                <p className="font-semibold">{b.label}</p>
                <p className="mt-1 text-ink-2">{b.rule}</p>
              </li>
            ))}
          </ul>
          <h3 className="px-3 pt-4 font-semibold">Sort orders</h3>
          <ul className="mt-1 divide-y divide-line">
            {data.ranking.sorts.map((x) => (
              <li key={x.id} className="px-3 py-3 text-sm">
                <span className="font-semibold">{x.label}:</span> <span className="text-ink-2">{x.rule}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
