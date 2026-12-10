"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { mediaUrl, publicApi } from "../lib/alt";

// The catalog: verified AIs from ALT Core. Only AIs with a confirmed AI Identity Token (AIT)
// appear here; drafts never leave ALTER.
const AIContext = createContext();

/** Core's AI summary, in the shape the ALTAR screens use. */
export const toModel = (ai) => ({
  ...ai,
  image: mediaUrl(ai.avatarUrl),
  category: ai.category ? ai.category[0].toUpperCase() + ai.category.slice(1) : "Personal",
  creatorName: ai.creator?.displayName ?? "Unknown",
  ownerName: ai.owner?.displayName ?? "Unknown",
  version: ai.currentVersion?.version ?? null,
  // The token's artwork is drawn from its id on its contract (see AitArt).
  artSeed: ai.token ? `${ai.token.contract}:${ai.token.tokenId}` : ai.handle,
});

/** One page of verified AIs, ranked by ALT Core (Module 7 FE-4), with their ALTAR prices. */
export async function fetchAiPage({ page = 1, limit = 24, sort = "newest", show = "listed", q = "", category = "", creator = "", owner = "" }) {
  const qs = new URLSearchParams({ page, limit, sort, show, platform: "altar" });
  if (q.trim()) qs.set("q", q.trim());
  if (category) qs.set("category", category);
  if (creator) qs.set("creator", creator);
  if (owner) qs.set("owner", owner);
  const res = await publicApi(`/core/public/ais?${qs}`);
  const ids = res.items.map((ai) => ai.id);
  const listings = ids.length ? await publicApi(`/altar/listings?ids=${ids.join(",")}`).catch(() => []) : [];
  const byAi = new Map(listings.map((l) => [l.aiId, l]));
  return {
    ...res,
    items: res.items.map((ai) => ({
      ...toModel(ai),
      listing: byAi.get(ai.id) ?? null,
      rating: ai.market?.rating != null ? { average: ai.market.rating, count: ai.market.reviews } : null,
    })),
  };
}

export const AIProvider = ({ children }) => {
  const [aiModels, setAIModels] = useState(null);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    try {
      // Prices come from ALTAR's listings (a mirror of the marketplace contract); browsing still works without them.
      const [list, listings, ratings] = await Promise.all([
        publicApi("/core/public/ais?limit=100&platform=altar"),
        publicApi("/altar/listings").catch(() => []),
        publicApi("/altar/ratings").catch(() => []),
      ]);
      const byAi = new Map(listings.map((l) => [l.aiId, l]));
      const stars = new Map(ratings.map((r) => [r.aiId, r]));
      setAIModels(list.map((ai) => ({ ...toModel(ai), listing: byAi.get(ai.id) ?? null, rating: stars.get(ai.id) ?? null })));
      setError(null);
    } catch (err) {
      setError(err);
      setAIModels((prev) => prev ?? []);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return <AIContext.Provider value={{ aiModels, error, reload }}>{children}</AIContext.Provider>;
};

export const useAI = () => useContext(AIContext);
