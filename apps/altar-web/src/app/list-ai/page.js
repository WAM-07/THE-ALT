"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import AitArt from "../../components/AitArt";
import ListingForm from "../../components/ListingForm";
import NextStep from "../../components/NextStep";
import { Avatar, Button, Card, Chip } from "../../components/ui";
import { useAuth } from "../../contexts/AuthContext";
import { toModel } from "../../contexts/AIContext";
import { useModal } from "../../contexts/ModalContext";
import { api, auth, continueWithAlt } from "../../lib/alt";
import { PageLoader } from "../../components/BrandLogo";

const STEPS = [
  ["Create it in ALTER", "Give your AI a personality, add what it should know, and chat with it until it sounds like you.", "In ALTER"],
  ["Deploy it to mint its AIT", "ALTER checks consent and safety, then mints the AI Identity Token to your ALT wallet.", "In ALTER"],
  ["Set your terms here", "A sale price, a daily rent and a monthly subscription. Royalties come back to you on every resale.", "On ALTAR"],
];

export default function ListAIPage() {
  return (
    <Suspense fallback={null}>
      <ListAI />
    </Suspense>
  );
}

function ListAI() {
  const { user } = useAuth();
  const { showAlert } = useModal();
  const params = useSearchParams();
  const [mine, setMine] = useState(null);
  const [selected, setSelected] = useState(params.get("ai"));

  useEffect(() => {
    if (!user) return;
    api("/core/ais")
      .then((list) => setMine(list.map(toModel)))
      .catch(() => setMine([]));
  }, [user]);

  const openAlter = async () => {
    try {
      const { url } = await auth.handoffTo("alter");
      window.location.href = url;
    } catch {
      showAlert("Open ALTER", "Open the ALTER app on your phone to create your AI.");
    }
  };

  const verified = useMemo(() => (mine ?? []).filter((a) => a.verified), [mine]);
  const current = verified.find((a) => a.id === selected) ?? verified[0];

  if (!user || (mine && verified.length === 0)) {
    return (
      <NextStep eyebrow="Sell on ALTAR" title="List your AI" intro="On ALTAR you sell an AI you own, not a file. Its token carries the rights, so buyers know exactly what they get.">
        {STEPS.map(([title, text, where], i) => (
          <Card key={title} className="flex gap-5 p-6">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent font-display text-lg font-bold text-accent-ink">{i + 1}</span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-display text-xl font-bold">{title}</p>
                <Chip tone="accent">{where}</Chip>
              </div>
              <p className="mt-1.5 text-ink-2">{text}</p>
            </div>
          </Card>
        ))}
        <div className="flex flex-wrap gap-3 pt-3">
          {user ? <Button onClick={openAlter}>Create an AI in ALTER</Button> : <Button onClick={() => continueWithAlt("signin", "/list-ai").catch(() => {})}>Continue with ALT</Button>}
        </div>
      </NextStep>
    );
  }
  if (!mine) {
    return (
      <PageLoader />
    );
  }

  return (
    <div className="mx-auto max-w-[1100px] px-4 pb-24 pt-8 sm:px-6 sm:pt-12">
      <p className="text-sm font-semibold text-accent-text">Sell on ALTAR</p>
      <h1 className="font-display text-4xl font-extrabold tracking-tight">List your AI</h1>
      <p className="mt-2 max-w-2xl text-ink-2">Choose how people can hold it. Sale and rent prices are written to the blockchain by your ALT wallet; ALT pays the network fee.</p>

      <div className="no-scrollbar -mx-4 mt-8 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {verified.map((a) => (
          <button
            key={a.id}
            onClick={() => setSelected(a.id)}
            className={`flex shrink-0 items-center gap-3 rounded-2xl border p-2 pr-4 text-left transition ${a.id === current.id ? "border-accent bg-accent/10" : "border-line bg-surface hover:border-ink/30"}`}
          >
            <span className="relative h-12 w-12 overflow-hidden rounded-xl">
              <AitArt seed={a.artSeed} grain={false} motion="none" />
              <Avatar src={a.image} name={a.name} size={24} className="absolute bottom-1 right-1 ring-2 ring-white/80" />
            </span>
            <span>
              <span className="block font-semibold">{a.name}</span>
              <span className="text-xs text-ink-3">AIT #{a.token?.tokenId}</span>
            </span>
          </button>
        ))}
      </div>

      <ListingForm key={current.id} ai={current} />
    </div>
  );
}
