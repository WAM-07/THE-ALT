"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BrandLogo } from "../../components/BrandLogo";
import { useAuth } from "../../contexts/AuthContext";
import { showcase } from "../../lib/alt";
import { KIND_LABEL, PROJECT } from "./content";
import s from "./journey.module.css";

/** The published showcase items, loaded once. `items` is null while loading. */
export function useShowcase() {
  const [state, setState] = useState({ items: null, error: null });
  useEffect(() => {
    let live = true;
    showcase
      .list()
      .then((items) => live && setState({ items, error: null }))
      .catch((error) => live && setState({ items: [], error }));
    return () => {
      live = false;
    };
  }, []);
  return state;
}

/** Marks every [data-reveal] inside `root` with data-in once it scrolls into view (the CSS does the rest). */
export function useReveal(deps = []) {
  const root = useRef(null);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.setAttribute("data-in", "");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.12 },
    );
    el.querySelectorAll("[data-reveal]:not([data-in])").forEach((n) => io.observe(n));
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return root;
}

/** A YouTube, Vimeo or Google Drive link as an address that plays inside the page; null for anything else. */
export function embedUrl(url) {
  if (!url) return null;
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\./, "");
    let id = null;
    if (host === "youtu.be") id = u.pathname.slice(1);
    else if (host === "youtube.com" || host === "youtube-nocookie.com") id = u.searchParams.get("v") || u.pathname.match(/^\/(?:embed|shorts|live)\/([^/?]+)/)?.[1];
    if (id && /^[\w-]{6,20}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1`;
    if (host === "vimeo.com" && /^\/\d+/.test(u.pathname)) return `https://player.vimeo.com/video/${u.pathname.split("/")[1]}`;
    const drive = host === "drive.google.com" && u.pathname.match(/^\/file\/d\/([\w-]+)/)?.[1];
    if (drive) return `https://drive.google.com/file/d/${drive}/preview`;
  } catch {
    // not a link
  }
  return null;
}

const isImage = (f) => Boolean(f?.type?.startsWith("image/"));
const isVideo = (f) => Boolean(f?.type?.startsWith("video/"));
const isPdf = (f) => f?.type === "application/pdf";

/** The page's top bar: back to the start of the journey, and the way into ALT. */
export function TopBar({ item, home = false }) {
  return (
    <header className={s.topbar}>
      <Link href="/project" className={s.brand} aria-label="The ALT Ecosystem: the project">
        <BrandLogo kind="alt" className="h-8 w-8" title="" />
        <span>
          The ALT Ecosystem
          <small>{item ? KIND_LABEL[item.kind] : PROJECT.kind}</small>
        </span>
      </Link>
      <nav className={s.topnav} aria-label="Project">
        {!home ? (
          <Link href="/project">See the whole journey</Link>
        ) : (
          <>
            <a href="#team">Team</a>
            <a href="#watch">Watch</a>
            <a href="#stack">Stack</a>
          </>
        )}
        <Link href="/" className={s.topcta}>
          Try it live
        </Link>
      </nav>
    </header>
  );
}

/** For admins only: a way to the Command Centre's editor. Changing the showcase happens there, never here. */
export function AdminEdit() {
  const { user } = useAuth();
  if (!user?.roles?.includes("admin")) return null;
  return (
    <a href="/command/showcase" className={s.adminEdit}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 20h4L19 9l-4-4L4 16v4Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      </svg>
      Edit the showcase
    </a>
  );
}

const initials = (name) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .slice(-2)
    .join("")
    .toUpperCase();

/** A team member's card: photo, name, role, links and their CV. Tilts toward the pointer. */
export function CvCard({ item, index = 0 }) {
  const ref = useRef(null);
  const onMove = (e) => {
    const el = ref.current;
    if (!el || window.matchMedia("(pointer: coarse)").matches) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--rx", `${((e.clientY - r.top) / r.height - 0.5) * -10}deg`);
    el.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 12}deg`);
    el.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
    el.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
  };
  const onLeave = () => {
    ref.current?.style.setProperty("--rx", "0deg");
    ref.current?.style.setProperty("--ry", "0deg");
  };
  return (
    <article ref={ref} className={s.cv} style={{ "--i": index }} data-reveal onPointerMove={onMove} onPointerLeave={onLeave}>
      <div className={s.cvPhoto}>
        {item.cover ? (
           
          <img src={item.cover} alt={item.title} loading="lazy" />
        ) : (
          <span aria-hidden="true">{initials(item.title)}</span>
        )}
      </div>
      <div className={s.cvBody}>
        <h3>
          <Link href={`/project/${item.slug}`}>{item.title}</Link>
        </h3>
        {item.subtitle && <p className={s.cvRole}>{item.subtitle}</p>}
        {item.description && <p className={s.cvText}>{item.description}</p>}
        <div className={s.cvActions}>
          {item.file ? (
            <a href={item.file.url} target="_blank" rel="noreferrer" className={s.btnPrimary}>
              {item.file.label || "View CV"}
            </a>
          ) : (
            item.url && (
              <a href={item.url} target="_blank" rel="noreferrer" className={s.btnPrimary}>
                {item.file?.label || "View CV"}
              </a>
            )
          )}
          {item.links.map((l) => (
            <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className={s.btnGhost}>
              {l.label}
            </a>
          ))}
        </div>
      </div>
      <i className={s.cvShine} aria-hidden="true" />
    </article>
  );
}

/** A video: a YouTube/Vimeo/Drive link plays in the page, an uploaded file in the browser's own player. */
export function VideoBlock({ item }) {
  const embed = embedUrl(item.url);
  if (isVideo(item.file))
    return (
      <div className={s.frame}>
        <video src={item.file.url} controls playsInline preload="metadata" poster={item.cover || undefined} />
      </div>
    );
  if (embed)
    return (
      <div className={s.frame}>
        <iframe src={embed} title={item.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen loading="lazy" />
      </div>
    );
  return <LinkTile item={item} />;
}

/** A poster or other picture or PDF, shown large, with a way to open it full size. */
export function FileBlock({ item, tall = false }) {
  const f = item.file;
  if (isImage(f))
    return (
      <a href={f.url} target="_blank" rel="noreferrer" className={s.poster} aria-label={`${item.title}, full size`}>
        { }
        <img src={f.url} alt={item.title} loading="lazy" />
      </a>
    );
  if (isVideo(f)) return <VideoBlock item={item} />;
  if (isPdf(f))
    return (
      <div className={`${s.frame} ${tall ? s.frameTall : s.framePage}`}>
        <iframe src={`${f.url}#view=FitH`} title={item.title} loading="lazy" />
      </div>
    );
  if (item.cover)
    return (
      <div className={s.poster}>
        { }
        <img src={item.cover} alt={item.title} loading="lazy" />
      </div>
    );
  return <LinkTile item={item} />;
}

/** The buttons for an item: its file and its link, then any extra links. */
export function ItemActions({ item }) {
  const f = item.file;
  return (
    <div className={s.cvActions}>
      {f && (
        <a href={f.url} target="_blank" rel="noreferrer" className={s.btnPrimary}>
          {f.label || (isPdf(f) ? "Open the PDF" : isVideo(f) ? "Open the video" : "Open full size")}
        </a>
      )}
      {item.url && (
        <a href={item.url} target="_blank" rel="noreferrer" className={f ? s.btnGhost : s.btnPrimary}>
          {item.kind === "folder" ? "Open the folder" : item.kind === "video" ? "Watch on its site" : "Open the link"}
        </a>
      )}
      {item.links.map((l) => (
        <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className={s.btnGhost}>
          {l.label}
        </a>
      ))}
    </div>
  );
}

/** A card for an item without anything to show inline: a link or a folder. */
export function LinkTile({ item }) {
  const href = item.url || item.file?.url || `/project/${item.slug}`;
  const external = Boolean(item.url || item.file);
  return (
    <a href={href} {...(external ? { target: "_blank", rel: "noreferrer" } : {})} className={s.linkTile} data-kind={item.kind}>
      <span className={s.linkKind}>{KIND_LABEL[item.kind]}</span>
      <b>{item.title}</b>
      {item.subtitle && <span>{item.subtitle}</span>}
      <i aria-hidden="true">↗</i>
    </a>
  );
}
