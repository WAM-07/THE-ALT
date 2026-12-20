// ALTAR's connection to ALT. Everything goes through the gateway on the same origin
// (/core, /altar, ...), so there are no hard-coded hosts.
//
// The access token lives in memory only. The refresh token is an httpOnly cookie that
// ALT Core sets for web clients, so page scripts can never read it.

export class AltError extends Error {
  constructor(status, body) {
    const e = body?.error ?? {};
    super(e.message || `Request failed (${status})`);
    this.status = status;
    this.code = e.code || "HTTP_" + status;
    this.details = e.details;
  }
}

let accessToken = null;
let refreshing = null;
const listeners = new Set();

/** Called with the signed-in user (or null) whenever the session changes. */
export const onSession = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const emit = (user) => listeners.forEach((fn) => fn(user));

async function send(path, { method = "GET", body, token } = {}) {
  const headers = { accept: "application/json" };
  // Files go as multipart form data (the browser sets that content type); everything else as JSON.
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  if (body !== undefined && !isForm) headers["content-type"] = "application/json";
  if (token) headers.authorization = `Bearer ${token}`;
  const res = await fetch(path, {
    method,
    headers,
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    credentials: "same-origin",
    cache: "no-store",
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new AltError(res.status, data);
  return data;
}

/** Keeps the tokens from a sign-in response and announces the user. */
function adopt(data) {
  if (data?.accessToken) {
    accessToken = data.accessToken;
    emit(data.user ?? null);
  }
  return data;
}

/** Swaps the refresh cookie for a new access token. One request at a time. */
export function refresh() {
  refreshing ??= send("/core/auth/refresh", { method: "POST", body: {} })
    .then(adopt)
    .catch((err) => {
      accessToken = null;
      if (err.status === 401) emit(null);
      throw err;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

/** An authenticated call. Refreshes once on an expired token. */
export async function api(path, opts = {}) {
  if (!accessToken) await refresh();
  try {
    return await send(path, { ...opts, token: accessToken });
  } catch (err) {
    if (err.status !== 401) throw err;
    await refresh();
    return send(path, { ...opts, token: accessToken });
  }
}

/** Downloads a file only the signed-in person may have (e.g. their earnings as CSV), with their session. */
export async function download(path, filename) {
  if (!accessToken) await refresh();
  let res = await fetch(path, { headers: { authorization: `Bearer ${accessToken}` }, credentials: "same-origin", cache: "no-store" });
  if (res.status === 401) {
    await refresh();
    res = await fetch(path, { headers: { authorization: `Bearer ${accessToken}` }, credentials: "same-origin", cache: "no-store" });
  }
  if (!res.ok) throw new AltError(res.status, await res.json().catch(() => null));
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** A public call (no account needed). */
export const publicApi = (path) => send(path);

const device = { platform: "altar", client: "web", deviceName: "ALTAR web" };

export const auth = {
  /** Resolves to { user } when signed in, or { mfaToken } when a 2FA code is needed. */
  async login(identifier, password) {
    const data = await send("/core/auth/login", { method: "POST", body: { identifier, password, ...device } });
    if (data.mfaRequired) return { mfaToken: data.mfaToken };
    return { user: adopt(data).user };
  },
  async loginWithCode(mfaToken, code) {
    const isRecovery = code.includes("-");
    const body = { mfaToken, client: "web", ...(isRecovery ? { recoveryCode: code } : { code }) };
    return { user: adopt(await send("/core/auth/login/2fa", { method: "POST", body })).user };
  },
  register: (form) => send("/core/auth/register", { method: "POST", body: form }),
  async verifyEmail(email, code) {
    const data = await send("/core/auth/email/verify", { method: "POST", body: { email, code, ...device } });
    if (data.mfaRequired) return { mfaToken: data.mfaToken };
    return { user: adopt(data).user };
  },
  resendCode: (email) => send("/core/auth/otp/resend", { method: "POST", body: { email } }),
  /** Signs in with a one-time link from ALTER or ALTERA. */
  async redeemHandoff(code) {
    return { user: adopt(await send("/core/auth/handoff/redeem", { method: "POST", body: { code, ...device } })).user };
  },
  /** A one-time link that opens ALTER or ALTERA already signed in. */
  handoffTo: (target) => api("/core/auth/handoff", { method: "POST", body: { target } }),
  async logout() {
    try {
      await api("/core/auth/logout", { method: "POST", body: {} });
    } finally {
      accessToken = null;
      emit(null);
    }
  },
};

/**
 * Profile pictures. They live in the ALT account, so a change shows in ALTER, ALTERA and ALTAR;
 * a person may also pick a different one for ALTAR only. People and AIs choose from separate
 * ready-made sets ("human" and "ai"), or upload their own.
 */
export const pictures = {
  presets: (kind) => publicApi(`/core/avatars/presets?kind=${kind}`).then((r) => r.sets),
  /** Everywhere, or (altarOnly) just on ALTAR; null goes back to the default. Announces the updated account. */
  async choose(avatarUrl, { altarOnly = false } = {}) {
    const me = altarOnly
      ? await api("/core/me/avatar/altar", { method: "PUT", body: { avatarUrl } })
      : await api("/core/me", { method: "PATCH", body: { avatarUrl } });
    emit(me);
  },
  async upload(file, { altarOnly = false } = {}) {
    const form = new FormData();
    form.append("file", file);
    await api(`/core/me/avatar${altarOnly ? "?platform=altar" : ""}`, { method: "POST", body: form });
    emit(await api("/core/me"));
  },
  /** An AI's picture (its owner only). */
  chooseForAi: (aiId, avatarUrl) => api(`/core/ais/${aiId}`, { method: "PATCH", body: { avatarUrl } }),
  async uploadForAi(aiId, file) {
    const form = new FormData();
    form.append("file", file);
    return api(`/core/ais/${aiId}/avatar`, { method: "POST", body: form });
  },
};

/**
 * The ALT wallet and on-chain listings. ALT Core holds the wallet's keys and signs; anything that
 * spends needs `confirm`: { password } or { code } (two-step verification).
 */
export const wallet = {
  get: () => api("/core/me/wallet"),
  testFunds: () => api("/core/me/wallet/test-funds", { method: "POST", body: {} }),
  withdraw: (confirm) => api("/core/me/wallet/withdraw", { method: "POST", body: { confirm } }),
  send: (to, amount, confirm) => api("/core/me/wallet/send", { method: "POST", body: { to, amount, confirm } }),
  /** An AI's sale and rental terms as the marketplace contract has them. */
  market: (aiId) => api(`/core/ais/${aiId}/market`),
  setMarket: (aiId, { sale, rent, subscription }, confirm) => api(`/core/ais/${aiId}/market`, { method: "PUT", body: { sale, rent, subscription, confirm } }),
  /** Buys a listed AI; `expectedPrice` (POL) makes sure the price didn't change at checkout. */
  buy: (aiId, confirm, expectedPrice) => api(`/core/ais/${aiId}/market/buy`, { method: "POST", body: { confirm, expectedPrice } }),
  rent: (aiId, days, confirm, expectedPricePerDay) => api(`/core/ais/${aiId}/market/rent`, { method: "POST", body: { days, confirm, expectedPricePerDay } }),
  subscribe: (aiId, months, confirm, expectedPricePerMonth) => api(`/core/ais/${aiId}/market/subscribe`, { method: "POST", body: { months, confirm, expectedPricePerMonth } }),
};

/** Wallets linked to the ALT account (MetaMask and the like), proven by a signed message. */
export const linkedWallets = {
  list: async () => (await api("/core/me")).wallets,
  nonce: () => api("/core/me/wallets/nonce", { method: "POST", body: {} }),
  link: (message, signature) => api("/core/me/wallets/link", { method: "POST", body: { message, signature } }),
  unlink: (address) => api(`/core/me/wallets/${address}`, { method: "DELETE" }),
};

/** Talking to an AI on ALTAR: its owner always, a renter until the rental ends. */
export const conversations = {
  access: (aiId) => api(`/core/ais/${aiId}/access`),
  list: (aiId) => api(`/core/ais/${aiId}/conversations`),
  start: (aiId) => api(`/core/ais/${aiId}/conversations`, { method: "POST", body: {} }),
  messages: (aiId, id) => api(`/core/ais/${aiId}/conversations/${id}/messages`),
  say: (aiId, id, content) => api(`/core/ais/${aiId}/conversations/${id}/messages`, { method: "POST", body: { content } }),
};

/** ALTAR's own service: listing details, subscription prices and saved AIs. */
export const altar = {
  listings: () => publicApi("/altar/listings"),
  listing: (aiId) => publicApi(`/altar/listings/${aiId}`),
  /** Saves pitch, terms and subscription price; sale and rent prices are read back from the chain. */
  saveListing: (aiId, body) => api(`/altar/listings/${aiId}`, { method: "PUT", body }),
  /** Sales and rentals, read from the marketplace contract's events. */
  activity: (aiId) => publicApi(`/altar/activity?aiId=${aiId}`),
  myActivity: () => api("/altar/me/activity"),
  myRentals: () => api("/altar/me/rentals"),
  myRoyalties: () => api("/altar/me/royalties"),
  /** Reviews come only from people who bought, rented or subscribed (checked against the chain's record). */
  reviews: (aiId) => publicApi(`/altar/reviews?aiId=${aiId}`),
  ratings: () => publicApi("/altar/ratings"),
  myReview: (aiId) => api(`/altar/me/reviews/${aiId}`),
  saveReview: (aiId, rating, body) => api(`/altar/reviews/${aiId}`, { method: "PUT", body: { rating, body } }),
  deleteReview: (aiId) => api(`/altar/reviews/${aiId}`, { method: "DELETE" }),
  /** Reports a review to ALT staff; ALTAR files it with a snapshot of the review. */
  reportReview: (aiId, reviewerId, reason, details) => api(`/altar/reviews/${aiId}/${reviewerId}/report`, { method: "POST", body: { reason, ...(details ? { details } : {}) } }),
  saved: () => api("/altar/wishlist"),
  save: (aiId) => api(`/altar/wishlist/${aiId}`, { method: "PUT" }),
  unsave: (aiId) => api(`/altar/wishlist/${aiId}`, { method: "DELETE" }),
};

/**
 * Help & support, and reports about AIs: cases in ALT's queue, handled by staff in the ALT Command
 * Centre. Replies come signed "ALT" and also land in the person's ALT inbox.
 */
export const support = {
  mine: () => api("/core/me/cases"),
  get: (id) => api(`/core/me/cases/${id}`),
  open: (body) => api("/core/me/cases", { method: "POST", body }),
  reply: (id, body) => api(`/core/me/cases/${id}/messages`, { method: "POST", body: { body } }),
  /** What ALT staff decided about you, your AIs or your content: what you can appeal. */
  decisions: () => api("/core/me/decisions"),
};

/** Chat messages have their own badge in the apps; the inbox leaves them out. */
const MESSAGE_TYPES = new Set(["chat.message", "altera.message"]);

/**
 * Whether a notification is in ALTAR's list: ALTAR's own, plus security alerts and ALT announcements, which are about
 * the account (the same rule as ALT Core's `platform` filter; owner, 2026-12-12).
 */
export const isAltar = (n) => n.platform === "altar" || n.category === "security" || n.platform === "admin";

/**
 * The ALT inbox, the same one ALTER and ALTERA show (Module 2). ALTAR shows its own notifications; `all` shows
 * every ALT app's. Counts come back as { unreadCount } for the list asked for and { allUnreadCount } across ALT.
 */
export const notifications = {
  list: (limit = 20, all = false) => api(`/core/notifications?limit=${limit}${all ? "" : "&platform=altar"}`),
  read: (id) => api(`/core/notifications/${id}/read?platform=altar`, { method: "POST" }),
  readAll: (all = false) => api(`/core/notifications/read-all${all ? "" : "?platform=altar"}`, { method: "POST" }),
  count: () => api("/core/notifications/unread-count?platform=altar"),
  /**
   * Live delivery (Module 2 FE-4): onEvent("ready", { unreadCount, allUnreadCount }) when connected, then
   * onEvent("notification", n) for each new one. Uses fetch so the access token goes in a header,
   * never in the URL. Reconnects after a drop; stops when signed out. Returns a function that stops it.
   */
  watch(onEvent) {
    let stopped = false;
    let controller = null;
    (async () => {
      let wait = 2000;
      while (!stopped) {
        controller = new AbortController();
        try {
          if (!accessToken) await refresh();
          const res = await fetch("/core/notifications/stream?platform=altar", {
            headers: { accept: "text/event-stream", authorization: `Bearer ${accessToken}` },
            signal: controller.signal,
            cache: "no-store",
          });
          if (res.status === 401) await refresh();
          else if (res.ok && res.body) {
            wait = 2000;
            const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
            let buf = "";
            for (;;) {
              const { value, done } = await reader.read();
              if (done) break;
              buf += value;
              let end;
              while ((end = buf.indexOf("\n\n")) >= 0) {
                const chunk = buf.slice(0, end);
                buf = buf.slice(end + 2);
                const event = /^event: (.+)$/m.exec(chunk)?.[1];
                const data = /^data: (.+)$/m.exec(chunk)?.[1];
                if (event === "signed_out") return;
                if (event === "notification" && MESSAGE_TYPES.has(JSON.parse(data).type)) continue;
                if (event && data) onEvent(event, JSON.parse(data));
              }
            }
          }
        } catch (err) {
          // Signed out (the refresh was refused) or stopped: nothing more to watch.
          if (stopped || err?.status === 401) return;
        }
        await new Promise((r) => setTimeout(r, wait));
        wait = Math.min(wait * 2, 60_000);
      }
    })();
    return () => {
      stopped = true;
      controller?.abort();
    };
  },
};

/** What counts as breaking ALT's rules, and what happens then (public). */
export const rules = () => publicApi("/core/rules");

/** The project showcase (/project): CVs, the video, the poster and links, as the admins arranged them. */
export const showcase = {
  list: () => publicApi("/core/showcase").then((r) => r.items),
  item: (slug) => publicApi(`/core/showcase/items/${encodeURIComponent(slug)}`),
};

/** ALT's policies (Terms, Privacy, AI content): versioned by ALT staff; people agree to the current one. */
export const policies = {
  list: () => publicApi("/core/policies"),
  get: (slug, version) => publicApi(`/core/policies/${slug}${version ? `?version=${version}` : ""}`),
  mine: () => api("/core/me/policies"),
  accept: (slug, version) => api("/core/me/policies/accept", { method: "POST", body: { slug, version } }),
};

/** ALT file links name the server's public address; serve them from wherever ALTAR is open. */
export function mediaUrl(url) {
  if (!url) return null;
  try {
    const u = new URL(url, window.location.origin);
    if (u.pathname.startsWith("/core/") || u.pathname.startsWith("/altar/")) return u.pathname + u.search;
    return u.href;
  } catch {
    return null;
  }
}

/** Where to go after signing in: a path on ALTAR only (never another site). */
export const nextPath = (fallback = "/profile") => {
  const next = new URLSearchParams(window.location.search).get("next");
  return next && next.startsWith("/") && !next.startsWith("//") && !next.includes("\\") ? next : fallback;
};

/**
 * "Continue with ALT": opens the ALT Account window (served by ALT Core) as a popup, like
 * "Continue with Google". The window signs the person in or registers them and posts back a
 * one-time handoff code, which becomes ALTAR's own session. ALTAR never sees the password.
 * If popups are blocked, the window opens full-page and comes back through /handoff instead.
 * Resolves to the signed-in user, or null if the person closed the window.
 */
export function continueWithAlt(mode = "signin", next = null) {
  const state = crypto.randomUUID();
  const url = (ret) => `/core/account/?platform=altar&mode=${mode}&return=${ret}&state=${state}`;
  try {
    if (next) sessionStorage.setItem("altar_next", next);
  } catch {
    // Storage blocked: after sign-in the person lands on My AIs.
  }
  const w = 460;
  const h = 700;
  const left = Math.max(0, window.screenX + (window.outerWidth - w) / 2);
  const top = Math.max(0, window.screenY + (window.outerHeight - h) / 2);
  const popup = window.open(url("popup"), "alt-account", `popup=yes,width=${w},height=${h},left=${left},top=${top}`);
  if (!popup) {
    window.location.href = url("redirect");
    return new Promise(() => {});
  }
  popup.focus();
  return new Promise((resolve, reject) => {
    const done = () => {
      window.removeEventListener("message", onMessage);
      clearInterval(watch);
    };
    const onMessage = async (e) => {
      // Only the window we opened, on our own origin, answering our own request.
      if (e.origin !== window.location.origin || e.source !== popup) return;
      if (e.data?.type !== "alt:handoff" || e.data.state !== state) return;
      done();
      try {
        resolve((await auth.redeemHandoff(e.data.code)).user);
      } catch (err) {
        reject(err);
      }
    };
    window.addEventListener("message", onMessage);
    const watch = setInterval(() => {
      if (popup.closed) {
        done();
        resolve(null);
      }
    }, 500);
  });
}

/**
 * Confirms one spend in the ALT Account window instead of on ALTAR's page: the window shows what is
 * being paid, takes the password or 2FA code itself and returns a one-time approval bound to exactly
 * that (Core's /me/spend-approvals). ALTAR lends the window its session through a same-origin message
 * and never sees the password. `intent` = { action, ai?: { id, handle }, params } with amounts in POL,
 * the same values the spend request sends. Resolves to { approval }, null if the person closed the
 * window, or undefined if popups are blocked (the caller can then ask on the page).
 */
export function confirmInAltWindow({ action, ai, params = {} }) {
  const state = crypto.randomUUID();
  const q = new URLSearchParams({ platform: "altar", mode: "confirm", return: "popup", state, action });
  if (ai) {
    q.set("ai", ai.id);
    q.set("handle", ai.handle);
  }
  for (const [k, v] of Object.entries(params)) q.set(k, String(v));
  const w = 440;
  const h = 640;
  const left = Math.max(0, window.screenX + (window.outerWidth - w) / 2);
  const top = Math.max(0, window.screenY + (window.outerHeight - h) / 2);
  const popup = window.open(`/core/account/?${q}`, "alt-confirm", `popup=yes,width=${w},height=${h},left=${left},top=${top}`);
  if (!popup) return Promise.resolve(undefined);
  popup.focus();
  return new Promise((resolve) => {
    const done = (value) => {
      window.removeEventListener("message", onMessage);
      clearInterval(watch);
      resolve(value);
    };
    const onMessage = async (e) => {
      // Only the window we opened, on our own origin, about this request.
      if (e.origin !== window.location.origin || e.source !== popup || e.data?.state !== state) return;
      if (e.data.type === "alt:confirm-ready") {
        if (!accessToken) await refresh().catch(() => {});
        popup.postMessage({ type: "alt:token", state, token: accessToken }, window.location.origin);
      } else if (e.data.type === "alt:approval") {
        done({ approval: e.data.approval });
      } else if (e.data.type === "alt:approval-cancelled") {
        done(null);
      }
    };
    window.addEventListener("message", onMessage);
    const watch = setInterval(() => popup.closed && done(null), 500);
  });
}

/** Where /handoff should go after a full-page sign-in (set by continueWithAlt). */
export function takeNextPath(fallback = "/profile") {
  try {
    const next = sessionStorage.getItem("altar_next");
    sessionStorage.removeItem("altar_next");
    if (next && next.startsWith("/") && !next.startsWith("//") && !next.includes("\\")) return next;
  } catch {
    // ignore
  }
  return fallback;
}
