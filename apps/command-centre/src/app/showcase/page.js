"use client";
import { useState } from "react";
import { ErrorNote, Heading, Loader, Empty } from "../../components/ui";
import { useStaff } from "../../components/Staff";
import { api } from "../../lib/alt";
import { stamp } from "../../lib/format";
import { useApi } from "../../lib/useApi";

// The project showcase (owner, 2026-12-20): what ALTAR's public /project page shows recruiters and visitors,
// reached from the banner's QR codes. Admins add, change, reorder and delete the items here; anyone can view them.
// Each item's address (/project/<slug>) is what a QR code prints, so replacing a file never means reprinting.

const KINDS = {
  cv: { label: "CV", hint: "Title: the person's name. Subtitle: their role. File: the CV as a PDF. Cover: their photo. Links: LinkedIn, GitHub, email (mailto:…)." },
  video: { label: "Video", hint: "Link: the YouTube (or Drive) address, which plays on the page. Or upload a short MP4 up to 25 MB. Cover: a thumbnail." },
  poster: { label: "Poster", hint: "File: the poster as a picture (PNG/JPEG/WebP) or a PDF." },
  folder: { label: "Folder", hint: "Link: the shared folder (e.g. Google Drive), set so anyone with the link can view." },
  document: { label: "Document", hint: "File: a PDF (report, slides…). Or a link to it." },
  link: { label: "Link", hint: "Link: any page worth showing (GitHub, the live demo, a write-up)." },
};

const SLUG_HINT = "Lowercase letters, numbers and hyphens. This is the address printed as a QR code: change it only before printing.";
const slugify = (s) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
const mb = (n) => `${(n / 1024 / 1024).toFixed(n < 1024 * 1024 ? 2 : 1)} MB`;

export default function Showcase() {
  const s = useStaff();
  const res = useApi("/core/staff/showcase");
  const [items, setItems] = useState(null);
  const [open, setOpen] = useState(null); // an item id, "new", or null
  const [error, setError] = useState(null);
  // The page renders only in the browser, after the staff check (Shell).
  const origin = typeof window === "undefined" ? "" : window.location.origin;

  const list = items ?? res.data?.items ?? [];
  const current = open && open !== "new" ? list.find((i) => i.id === open) : null;

  async function move(index, by) {
    const ids = list.map((i) => i.id);
    const [id] = ids.splice(index, 1);
    ids.splice(index + by, 0, id);
    setError(null);
    try {
      setItems((await api("/core/staff/showcase/order", { method: "PUT", body: { ids } })).items);
    } catch (err) {
      setError(err);
    }
  }
  const replaced = (item) => setItems(list.map((i) => (i.id === item.id ? item : i)));

  if (!s.has("admin"))
    return (
      <>
        <Heading n="09" eyebrow="Showcase" title="The project showcase" />
        <Empty>Only admins change the project showcase. Anyone can view it at /project.</Empty>
      </>
    );

  return (
    <>
      <Heading
        n="09"
        eyebrow="Showcase"
        title="The project showcase"
        lede="What the public /project page shows recruiters and visitors: CVs, the video, the poster, the shared folder and anything else. The banner's QR codes open these addresses."
      >
        <a className="btn" href="/project" target="_blank" rel="noreferrer">
          Open /project
        </a>
        <button className="btn primary" onClick={() => setOpen(open === "new" ? null : "new")}>
          {open === "new" ? "Close" : "Add an item"}
        </button>
      </Heading>
      <ErrorNote error={res.error || error} />
      {res.loading && !res.data ? (
        <Loader />
      ) : (
        <div className="split">
          <section className="panel">
            <h2 className="section">
              Items <span className="aside">{list.length} · shown in this order</span>
            </h2>
            {list.length === 0 ? (
              <Empty>Nothing yet. Add the CVs, the video, the poster and the folder.</Empty>
            ) : (
              <div className="table-wrap">
                <table className="grid">
                  <thead>
                    <tr>
                      <th style={{ width: 70 }}>Order</th>
                      <th>Item</th>
                      <th>Address</th>
                      <th>Holds</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((i, n) => (
                      <tr key={i.id} onClick={() => setOpen(i.id)} aria-selected={open === i.id} style={{ cursor: "pointer" }}>
                        <td onClick={(e) => e.stopPropagation()} style={{ whiteSpace: "nowrap" }}>
                          <button className="btn" style={{ padding: "2px 7px" }} disabled={n === 0} onClick={() => move(n, -1)} aria-label={`Move ${i.title} up`}>
                            ↑
                          </button>{" "}
                          <button className="btn" style={{ padding: "2px 7px" }} disabled={n === list.length - 1} onClick={() => move(n, 1)} aria-label={`Move ${i.title} down`}>
                            ↓
                          </button>
                        </td>
                        <td>
                          <span className={`badge ${i.published ? "" : "urgent"}`}>{i.published ? KINDS[i.kind]?.label : "Draft"}</span> <b>{i.title}</b>
                          {i.subtitle && <span className="sub">{i.subtitle}</span>}
                        </td>
                        <td className="mono" style={{ fontSize: 12.5 }}>
                          /project/{i.slug}
                        </td>
                        <td className="muted" style={{ fontSize: 12.5 }}>
                          {[i.file && `file · ${mb(i.file.size)}`, i.cover && "picture", i.url && "link", i.links.length && `${i.links.length} links`].filter(Boolean).join(" · ") || "nothing yet"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          <aside className="stack">
            {open === "new" && (
              <Editor
                key="new"
                origin={origin}
                onSaved={(item) => {
                  setItems([...list, item]);
                  setOpen(item.id);
                }}
              />
            )}
            {current && (
              <Editor
                key={current.id}
                item={current}
                origin={origin}
                onSaved={replaced}
                onDeleted={() => {
                  setItems(list.filter((i) => i.id !== current.id));
                  setOpen(null);
                }}
              />
            )}
            {!open && (
              <section className="panel">
                <div className="pad">
                  <p className="muted" style={{ margin: 0 }}>
                    Pick an item to change it, upload its file or delete it. Drafts stay off the public page until you publish them.
                  </p>
                </div>
              </section>
            )}
          </aside>
        </div>
      )}
    </>
  );
}

function Editor({ item, origin, onSaved, onDeleted }) {
  const isNew = !item;
  const [f, setF] = useState(() => ({
    kind: item?.kind ?? "cv",
    title: item?.title ?? "",
    subtitle: item?.subtitle ?? "",
    slug: item?.slug ?? "",
    description: item?.description ?? "",
    url: item?.url ?? "",
    fileLabel: item?.file?.label ?? "",
    published: item?.published ?? true,
    links: item?.links ?? [],
  }));
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  const set = (k) => (e) => {
    const v = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setSaved(false);
    setF((x) => {
      const next = { ...x, [k]: v };
      if (isNew && !slugTouched && (k === "title" || k === "kind")) next.slug = slugify(next.kind === "cv" ? `cv-${next.title.split(" ")[0] ?? ""}` : next.kind === "folder" ? "all-in-one" : next.title || next.kind);
      return next;
    });
  };
  const setLink = (n, k) => (e) => setF((x) => ({ ...x, links: x.links.map((l, i) => (i === n ? { ...l, [k]: e.target.value } : l)) }));

  async function save(e) {
    e.preventDefault();
    setBusy("save");
    setError(null);
    const body = {
      ...f,
      url: f.url.trim() || null,
      fileLabel: f.fileLabel.trim() || null,
      links: f.links.filter((l) => l.label.trim() && l.url.trim()),
    };
    try {
      const out = isNew ? await api("/core/staff/showcase", { method: "POST", body }) : await api(`/core/staff/showcase/${item.id}`, { method: "PATCH", body });
      onSaved(out);
      setSaved(true);
    } catch (err) {
      setError(err);
    }
    setBusy(null);
  }

  async function upload(slot, file) {
    if (!file) return;
    setBusy(slot);
    setError(null);
    const form = new FormData();
    form.append("file", file);
    try {
      onSaved(await api(`/core/staff/showcase/${item.id}/${slot}`, { method: "POST", body: form }));
    } catch (err) {
      setError(err);
    }
    setBusy(null);
  }
  async function removeSlot(slot) {
    setBusy(slot);
    setError(null);
    try {
      onSaved(await api(`/core/staff/showcase/${item.id}/${slot}`, { method: "DELETE" }));
    } catch (err) {
      setError(err);
    }
    setBusy(null);
  }
  async function remove() {
    if (!window.confirm(`Delete "${item.title}" and its files? Its address /project/${item.slug} will stop working.`)) return;
    setBusy("delete");
    setError(null);
    try {
      await api(`/core/staff/showcase/${item.id}`, { method: "DELETE" });
      onDeleted();
    } catch (err) {
      setError(err);
      setBusy(null);
    }
  }

  const address = `${origin}/project/${f.slug || "…"}`;
  return (
    <section className="panel">
      <h2 className="section">
        {isNew ? "Add an item" : item.title} {!isNew && <span className="aside">changed {stamp(item.updatedAt).slice(0, 16)}{item.updatedBy ? ` · ${item.updatedBy}` : ""}</span>}
      </h2>
      <form className="pad" onSubmit={save}>
        <ErrorNote error={error} />
        <label className="field">
          <span>Kind</span>
          <select className="select" value={f.kind} onChange={set("kind")}>
            {Object.entries(KINDS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
        <p className="muted" style={{ fontSize: 12.5, marginTop: -4 }}>
          {KINDS[f.kind].hint}
        </p>
        <label className="field">
          <span>{f.kind === "cv" ? "Name" : "Title"}</span>
          <input className="input" value={f.title} onChange={set("title")} maxLength={120} required />
        </label>
        <label className="field">
          <span>{f.kind === "cv" ? "Role (e.g. Blockchain and backend)" : "Subtitle"}</span>
          <input className="input" value={f.subtitle} onChange={set("subtitle")} maxLength={160} />
        </label>
        <label className="field">
          <span>Address</span>
          <input
            className="input mono"
            value={f.slug}
            onChange={(e) => {
              setSlugTouched(true);
              set("slug")(e);
            }}
            maxLength={40}
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            title={SLUG_HINT}
          />
        </label>
        <p className="muted mono" style={{ fontSize: 12, marginTop: -4, overflowWrap: "anywhere" }}>
          {address}{" "}
          {!isNew && (
            <button type="button" className="btn" style={{ padding: "1px 8px", fontSize: 11 }} onClick={() => navigator.clipboard?.writeText(address)}>
              Copy
            </button>
          )}
        </p>
        <label className="field">
          <span>Description (a sentence or two)</span>
          <textarea className="textarea" style={{ minHeight: 80 }} value={f.description} onChange={set("description")} maxLength={2000} />
        </label>
        <label className="field">
          <span>Link (optional)</span>
          <input className="input" type="url" value={f.url} onChange={set("url")} maxLength={600} placeholder="https://…" />
        </label>

        <div className="field">
          <span>Extra links (optional)</span>
          {f.links.map((l, n) => (
            <div key={n} style={{ display: "flex", gap: 6, marginBottom: 6 }}>
              <input className="input" style={{ flex: "0 0 30%" }} value={l.label} onChange={setLink(n, "label")} placeholder="LinkedIn" maxLength={40} aria-label="Link label" />
              <input className="input" type="url" value={l.url} onChange={setLink(n, "url")} placeholder="https://…" maxLength={600} aria-label="Link address" />
              <button type="button" className="btn" onClick={() => setF((x) => ({ ...x, links: x.links.filter((_, i) => i !== n) }))} aria-label="Remove link">
                ×
              </button>
            </div>
          ))}
          {f.links.length < 6 && (
            <button type="button" className="btn" onClick={() => setF((x) => ({ ...x, links: [...x.links, { label: "", url: "" }] }))}>
              Add a link
            </button>
          )}
        </div>

        <label className="check" style={{ margin: "12px 0" }}>
          <input type="checkbox" checked={f.published} onChange={set("published")} /> Published (shown on /project)
        </label>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <button className="btn primary" disabled={Boolean(busy) || !f.title.trim() || !f.slug}>
            {busy === "save" ? "Saving…" : isNew ? "Add" : "Save changes"}
          </button>
          {saved && <span className="muted">Saved.</span>}
          {!isNew && (
            <a className="btn" href={`/project/${item.slug}`} target="_blank" rel="noreferrer">
              View
            </a>
          )}
        </div>
      </form>

      {isNew ? (
        <div className="pad" style={{ borderTop: "1px solid var(--rule)" }}>
          <p className="muted" style={{ margin: 0 }}>
            Add the item first, then upload its file and picture here.
          </p>
        </div>
      ) : (
        <div className="pad" style={{ borderTop: "1px solid var(--rule)" }}>
          <FileSlot
            label={f.kind === "cv" ? "CV (PDF)" : f.kind === "video" ? "Video file (MP4/WebM, up to 25 MB)" : "File (PDF, picture or short video)"}
            accept="application/pdf,image/png,image/jpeg,image/webp,video/mp4,video/webm"
            current={item.file && { url: item.file.url, note: `${item.file.type} · ${mb(item.file.size)}` }}
            busy={busy === "file"}
            onPick={(file) => upload("file", file)}
            onRemove={() => removeSlot("file")}
          />
          {item.file && (
            <label className="field">
              <span>Button text for the file (optional)</span>
              <input className="input" value={f.fileLabel} onChange={set("fileLabel")} maxLength={60} placeholder={f.kind === "cv" ? "Download CV" : "Open"} />
            </label>
          )}
          <FileSlot
            label={f.kind === "cv" ? "Photo" : "Picture (cover or thumbnail)"}
            accept="image/png,image/jpeg,image/webp"
            current={item.cover && { url: item.cover, image: true }}
            busy={busy === "cover"}
            onPick={(file) => upload("cover", file)}
            onRemove={() => removeSlot("cover")}
          />
          <button type="button" className="btn danger" style={{ marginTop: 14 }} disabled={Boolean(busy)} onClick={remove}>
            {busy === "delete" ? "Deleting…" : "Delete this item"}
          </button>
        </div>
      )}
    </section>
  );
}

function FileSlot({ label, accept, current, busy, onPick, onRemove }) {
  return (
    <div className="field">
      <span>{label}</span>
      {current && (
        <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 6, flexWrap: "wrap" }}>
          {current.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={current.url} alt="" style={{ width: 64, height: 64, objectFit: "cover", border: "1px solid var(--rule)" }} />
          ) : (
            <a className="mono" href={current.url} target="_blank" rel="noreferrer" style={{ fontSize: 12.5 }}>
              Open the file
            </a>
          )}
          {current.note && <span className="muted mono" style={{ fontSize: 12 }}>{current.note}</span>}
          <button type="button" className="btn" disabled={busy} onClick={onRemove}>
            Remove
          </button>
        </div>
      )}
      <input
        type="file"
        accept={accept}
        disabled={busy}
        onChange={(e) => {
          onPick(e.target.files?.[0]);
          e.target.value = "";
        }}
        aria-label={label}
      />
      {busy && <span className="muted"> Uploading…</span>}
    </div>
  );
}
