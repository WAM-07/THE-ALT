"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { isAltar, notifications } from "../lib/alt";
import { timeAgo } from "../lib/format";
import { Spinner } from "./ui";

const APP = { alter: "ALTER", altera: "ALTERA" };

/**
 * Where a notification's link goes on the web (Module 2): ALTAR's own pages, Help & support (a case, or an
 * appeal of a decision, already filled in) and the rules. Links to ALTER's or ALTERA's screens open in those
 * apps, so here they only say so. Anything that is not an ALT link is never followed.
 */
export function webTarget(link) {
  const m = link && /^(alt|alter|altera|altar):\/\/([\w\-./?=&%#~]*)$/.exec(link.startsWith("/") ? `altar:/${link}` : link);
  if (!m) return null;
  const [, app, path] = m;
  if (app === "altar") return { href: `/${path}` };
  if (APP[app]) return { app: APP[app] };
  const s = path.split("?")[0].split("/").filter(Boolean);
  if (s[0] === "rules") return { href: "/rules" };
  if (s[0] === "support" && /^\d+$/.test(s[2] ?? "")) return s[1] === "appeal" ? { href: `/help?appeal=${s[2]}`, appeal: true } : { href: `/help?case=${s[2]}` };
  if (s[0] === "account") return { app: "ALTER or ALTERA" };
  return null;
}

const Bell = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0" />
  </svg>
);

/** Where a notification comes from, as the list says it ("ALT" for the account itself and ALT's announcements). */
const source = (n) => APP[n.platform] ?? (n.platform === "altar" ? "ALTAR" : "ALT");

const Swap = () => (
  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />
  </svg>
);

const Check = () => (
  <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m2 12 5 5L18 6M13 15l2 2L22 10" />
  </svg>
);

/**
 * The ALT inbox in ALTAR's header: ALTAR's notifications, live as they arrive, and where each one leads. The switch
 * at the top right shows every ALT app's ("ALT notifications") and switches back (owner, 2026-12-12); ALTER and
 * ALTERA have the same switch.
 */
export default function NotificationBell() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const [unread, setUnread] = useState(0);
  const [allUnread, setAllUnread] = useState(0);
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  const box = useRef(null);
  // Which list is showing, for the live stream's handler (set with `all` in switchList).
  const showing = useRef(false);

  const counts = (r, everywhere) => {
    if (everywhere) setAllUnread(r.unreadCount);
    else {
      setUnread(r.unreadCount);
      setAllUnread(r.allUnreadCount ?? r.unreadCount);
    }
  };

  useEffect(
    () =>
      notifications.watch((event, data) => {
        if (event === "ready") counts(data, false);
        if (event === "notification") {
          setAllUnread((n) => n + 1);
          if (isAltar(data)) setUnread((n) => n + 1);
          if (showing.current || isAltar(data)) setItems((cur) => (cur ? [data, ...cur.filter((x) => x.id !== data.id)] : cur));
        }
      }),
    [],
  );

  // Closes on navigation, a click outside or Escape.
  const [shownAt, setShownAt] = useState(pathname);
  if (pathname !== shownAt) {
    setShownAt(pathname);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const away = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  async function load(everywhere) {
    try {
      const r = await notifications.list(20, everywhere);
      if (showing.current !== everywhere) return;
      setItems(r.items);
      counts(r, everywhere);
      if (everywhere) notifications.count().then((c) => counts(c, false)).catch(() => {});
      setError(null);
    } catch (err) {
      setError(err.message);
      setItems((cur) => cur ?? []);
    }
  }

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next) load(all);
  }

  function switchList() {
    const next = !all;
    showing.current = next;
    setAll(next);
    setItems(null);
    setError(null);
    load(next);
  }

  async function openItem(n) {
    const target = webTarget(n.link);
    if (!n.read) {
      setItems((cur) => cur.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      notifications.read(n.id).then((r) => counts(r, false)).catch(() => {});
    }
    if (target?.href) {
      setOpen(false);
      router.push(target.href);
    }
  }

  async function readAll() {
    setItems((cur) => cur?.map((x) => ({ ...x, read: true })));
    const r = await notifications.readAll(all).catch(() => null);
    if (all) {
      setUnread(0);
      setAllUnread(0);
    } else if (r) counts(r, false);
  }

  const here = all ? allUnread : unread;
  const other = all ? unread : allUnread;

  return (
    <div ref={box} className="relative">
      <button
        onClick={toggle}
        className="relative flex h-10 w-10 items-center justify-center rounded-full text-ink-2 hover:bg-ink/5"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        <Bell />
        {unread > 0 && (
          <span className="absolute right-0.5 top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-ink">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div
          role="dialog"
          aria-label={all ? "ALT notifications" : "ALTAR notifications"}
          className="animate-pop-in fixed inset-x-3 top-[4.25rem] z-50 overflow-hidden rounded-3xl border border-line bg-surface shadow-[0_24px_60px_-20px_rgb(0_0_0/0.45)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[400px]"
        >
          <div className="flex items-center gap-2 border-b border-line py-3 pl-4 pr-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-base font-bold">Notifications</p>
              <p className="truncate text-xs text-ink-3">{all ? "Every ALT app" : "ALTAR"}</p>
            </div>
            {here > 0 && (
              <button onClick={readAll} className="flex h-8 w-8 items-center justify-center rounded-full text-ink-2 hover:bg-ink/5 hover:text-ink" aria-label="Mark all read" title="Mark all read">
                <Check />
              </button>
            )}
            <button
              onClick={switchList}
              className="relative inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-sunken px-3 py-1.5 text-xs font-bold text-ink transition hover:border-ink-3"
              title={all ? "Show ALTAR notifications" : "Show notifications from every ALT app"}
            >
              <Swap />
              {all ? "ALTAR notifications" : "ALT notifications"}
              {other > 0 && (
                <span className="ml-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-ink">{other > 99 ? "99+" : other}</span>
              )}
            </button>
          </div>
          <div className="max-h-[min(70vh,520px)] overflow-y-auto">
            {error && <p className="px-4 py-3 text-sm text-ink-2">{error}</p>}
            {!items ? (
              <div className="flex justify-center py-10">
                <Spinner />
              </div>
            ) : items.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-ink-2">
                {all
                  ? "Nothing yet. News about your AIs, purchases and account, from every ALT app, shows up here."
                  : "Nothing from ALTAR yet. Sales, rentals and security alerts show up here; ALT notifications has every app’s."}
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {items.map((n) => {
                  const target = webTarget(n.link);
                  return (
                    <li key={n.id}>
                      <button
                        onClick={() => openItem(n)}
                        className={`flex w-full gap-3 px-4 py-3 text-left transition hover:bg-sunken/60 ${target?.href ? "" : "cursor-default"}`}
                      >
                        <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? "bg-transparent" : "bg-accent"}`} aria-hidden="true" />
                        <span className="min-w-0 flex-1">
                          <span className={`block text-[15px] ${n.read ? "font-medium text-ink-2" : "font-semibold text-ink"}`}>{n.title}</span>
                          {n.body && <span className="mt-0.5 line-clamp-3 block text-sm text-ink-2">{n.body}</span>}
                          <span className="mt-1 block text-xs text-ink-3">
                            {source(n)} · {timeAgo(n.createdAt)}
                            {target?.app && ` · open in ${target.app}`}
                          </span>
                          {target?.appeal && <span className="mt-2 inline-flex rounded-full border border-line px-3 py-1 text-xs font-semibold text-ink">Think this is a mistake? Appeal</span>}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
