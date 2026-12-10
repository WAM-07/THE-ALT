"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { notifications } from "../lib/alt";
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

/** The ALT inbox in ALTAR's header: unread count, live as notifications arrive, and where each one leads. */
export default function NotificationBell() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  const box = useRef(null);

  useEffect(
    () =>
      notifications.watch((event, data) => {
        if (event === "ready") setUnread(data.unreadCount);
        if (event === "notification") {
          setUnread((n) => n + 1);
          setItems((cur) => (cur ? [data, ...cur.filter((x) => x.id !== data.id)] : cur));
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

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (!next) return;
    try {
      const r = await notifications.list(20);
      setItems(r.items);
      setUnread(r.unreadCount);
      setError(null);
    } catch (err) {
      setError(err.message);
      setItems((cur) => cur ?? []);
    }
  }

  async function openItem(n) {
    const target = webTarget(n.link);
    if (!n.read) {
      setItems((cur) => cur.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      notifications.read(n.id).then((r) => setUnread(r.unreadCount)).catch(() => {});
    }
    if (target?.href) {
      setOpen(false);
      router.push(target.href);
    }
  }

  async function readAll() {
    setItems((cur) => cur?.map((x) => ({ ...x, read: true })));
    setUnread(0);
    await notifications.readAll().catch(() => {});
  }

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
          aria-label="Notifications"
          className="animate-pop-in fixed inset-x-3 top-[4.25rem] z-50 overflow-hidden rounded-3xl border border-line bg-surface shadow-[0_24px_60px_-20px_rgb(0_0_0/0.45)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[380px]"
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="font-display text-base font-bold">Notifications</p>
            {unread > 0 && (
              <button onClick={readAll} className="text-sm font-semibold text-ink-2 hover:text-ink">
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-[min(70vh,520px)] overflow-y-auto">
            {error && <p className="px-4 py-3 text-sm text-ink-2">{error}</p>}
            {!items ? (
              <div className="flex justify-center py-10">
                <Spinner />
              </div>
            ) : items.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-ink-2">Nothing yet. News about your AIs, purchases and account, from every ALT app, shows up here.</p>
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
                            {n.platform.toUpperCase()} · {timeAgo(n.createdAt)}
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
