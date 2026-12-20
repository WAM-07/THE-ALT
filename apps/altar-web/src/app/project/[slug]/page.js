"use client";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import { BrandLogo } from "../../../components/BrandLogo";
import { showcase } from "../../../lib/alt";
import { KIND_LABEL, PROJECT } from "../content";
import { AdminEdit, FileBlock, ItemActions, LinkTile, TopBar, useShowcase, VideoBlock } from "../parts";
import s from "../journey.module.css";

/**
 * One showcase item on its own page: what a QR code on the banner opens. A CV shows the person and their CV, the
 * video plays, the poster is shown large, the folder leads on to everything else. The address stays the same when
 * an admin replaces the file, so the banner never needs reprinting.
 */
export default function ShowcaseItem({ params }) {
  const { slug } = use(params);
  const [state, setState] = useState({ item: null, missing: false });
  const { items } = useShowcase();
  useEffect(() => {
    let live = true;
    showcase
      .item(slug)
      .then((item) => live && setState({ item, missing: false }))
      .catch(() => live && setState({ item: null, missing: true }));
    return () => {
      live = false;
    };
  }, [slug]);

  const { item, missing } = state;
  const others = (items ?? []).filter((i) => i.slug !== slug);

  return (
    <div data-theme="journey" className={s.page}>
      <TopBar item={item} />
      <main className={s.item}>
        {missing ? (
          <div className={s.itemGrid}>
            <div>
              <p className={s.kicker}>Not here</p>
              <h1 className={s.itemTitle}>This page has moved on.</h1>
              <p className={s.itemText}>Whatever was here has been taken down or renamed. Everything the team shares is on the project page.</p>
              <div className={s.cvActions}>
                <Link href="/project" className={s.btnPrimary}>
                  See the whole journey
                </Link>
              </div>
            </div>
          </div>
        ) : !item ? (
          <div className={`${s.frame} ${s.skeleton}`} style={{ minHeight: "60vh" }} />
        ) : (
          <div className={s.itemGrid}>
            <div className={s.itemSticky}>
              {item.kind === "cv" && item.cover && (
                 
                <img src={item.cover} alt={item.title} className={s.itemPhoto} />
              )}
              <p className={s.kicker} style={{ marginTop: item.kind === "cv" && item.cover ? 22 : 0 }}>
                {item.kind === "cv" ? `${PROJECT.name} · team` : KIND_LABEL[item.kind]}
              </p>
              <h1 className={s.itemTitle}>{item.title}</h1>
              {item.subtitle && <p className={s.itemSub}>{item.subtitle}</p>}
              {item.description && <p className={s.itemText}>{item.description}</p>}
              <ItemActions item={item} />
              <p className={s.itemText} style={{ fontSize: 14 }}>
                Part of <Link href="/project" style={{ textDecoration: "underline" }}>{PROJECT.name}</Link>, a final year project at {PROJECT.university}, supervised by {PROJECT.supervisor}.
              </p>
            </div>
            <div className={s.itemMedia}>
              <Media item={item} />
            </div>
          </div>
        )}

        {item && others.length > 0 && (
          <section className={s.itemMore}>
            <p className={s.kicker}>More from the project</p>
            <div className={s.moreGrid}>
              {others.map((o) => (
                <LinkTile key={o.id} item={{ ...o, url: null, file: null }} />
              ))}
            </div>
          </section>
        )}
      </main>
      <footer className={s.footer}>
        <div className={s.footerMark}>
          <BrandLogo kind="alt" animated className="h-12 w-12" title="" />
          <p>
            <b>{PROJECT.name}</b>
            <span>
              {PROJECT.university} · {PROJECT.kind}
            </span>
          </p>
        </div>
      </footer>
      <AdminEdit />
    </div>
  );
}

/** What the item shows beside its words. A PDF reads in the page on a computer; a phone gets the buttons. */
function Media({ item }) {
  if (item.kind === "video") return <VideoBlock item={item} />;
  if (item.file?.type === "application/pdf")
    return (
      <>
        {item.kind !== "cv" && item.cover && (
          <div className={s.onlyPhone}>
            <FileBlock item={{ ...item, file: null }} />
          </div>
        )}
        <div className="hidden lg:block">
          <FileBlock item={item} tall />
        </div>
      </>
    );
  if (item.file || item.cover) return <FileBlock item={item} />;
  return <LinkTile item={item} />;
}
