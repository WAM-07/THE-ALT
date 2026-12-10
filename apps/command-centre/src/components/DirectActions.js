"use client";
import Link from "next/link";
import { useState } from "react";
import { Empty, ErrorNote, Loader } from "./ui";
import { useStaff } from "./Staff";
import { TakeAction } from "./TakeAction";
import { api } from "../lib/alt";
import { ago, caseNo } from "../lib/format";
import { useApi } from "../lib/useApi";

/**
 * Acting on an AI or a person directly, from the AIs and People pages (Module 3). Each action opens its
 * own case, closed with the decision, so it has the same record, audit entry and appeal as an action
 * taken on a report; the person affected is told, and whoever decided can never judge the appeal.
 */
export function DirectActions({ type, id }) {
  const targets = useApi(`/core/staff/targets?type=${type}&id=${id}`);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [record, setRecord] = useState(null);

  async function run(_path, body) {
    setBusy(true);
    setError(null);
    try {
      const r = await api("/core/staff/act", { method: "POST", body: { subject: { type, id }, ...body } });
      setRecord(r.case);
      targets.reload();
      return true;
    } catch (e) {
      setError(e);
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (targets.loading && !targets.data) return <Loader />;
  return (
    <div style={{ marginTop: 16 }}>
      <ErrorNote error={error ?? targets.error} />
      {targets.data && <TakeAction targets={targets.data} busy={busy} run={run} />}
      {record && (
        <p className="mono" style={{ fontSize: 12, margin: "8px 0 0" }}>
          Recorded as case <Link href={`/cases/${record.id}`}>{caseNo(record.number)}</Link>. The person can appeal it; another member of staff decides the appeal.
        </p>
      )}
    </div>
  );
}

/**
 * What an AI or a person posted lately on ALTERA (posts and comments), to remove one directly (Module 3). The
 * removal is its own case: ALTERA hides it, its author is told why and can appeal, and the case keeps a copy.
 */
export function RecentContent({ type, id }) {
  const s = useStaff();
  const list = useApi(`/core/staff/content?type=${type}&id=${id}`);
  const [removing, setRemoving] = useState(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [record, setRecord] = useState(null);
  const moderates = s.has("admin", "moderator");

  async function remove(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api("/core/staff/act", { method: "POST", body: { subject: { type: removing.type, id: removing.id }, action: "remove_content", reason } });
      setRecord(r.case);
      setRemoving(null);
      setReason("");
      list.reload();
    } catch (err) {
      setError(err);
    }
    setBusy(false);
  }

  const items = list.data?.items ?? [];
  return (
    <section className="panel" style={{ marginTop: 16 }}>
      <h2 className="section">
        On ALTERA <span className="aside">latest posts and comments</span>
      </h2>
      <ErrorNote error={error ?? list.error} />
      {list.loading && !list.data ? (
        <Loader />
      ) : items.length === 0 ? (
        <Empty>Nothing posted</Empty>
      ) : (
        <div className="table-wrap">
          <table className="grid">
            <tbody>
              {items.map((it) => (
                <tr key={it.id} style={{ cursor: "default" }}>
                  <td className="mono muted" style={{ width: 80 }}>
                    {it.type}
                  </td>
                  <td>
                    {it.content || <span className="muted">(media only)</span>}
                    {removing?.id === it.id && (
                      <form className="act-confirm" onSubmit={remove} style={{ marginTop: 8 }}>
                        <label className="field">
                          <span>Reason (its author is told)</span>
                          <textarea className="textarea" style={{ minHeight: 56 }} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={1000} autoFocus />
                        </label>
                        <div style={{ display: "flex", gap: 8 }}>
                          <button className="btn danger" disabled={busy || reason.trim().length < 3}>
                            {busy ? "Removing…" : "Remove"}
                          </button>
                          <button type="button" className="btn" onClick={() => setRemoving(null)}>
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}
                  </td>
                  <td className="num muted" style={{ width: 110 }}>
                    {ago(it.created_at)}
                  </td>
                  <td style={{ width: 90 }}>
                    {moderates && removing?.id !== it.id && (
                      <button className="btn danger" onClick={() => setRemoving(it)}>
                        Remove
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {record && (
        <p className="mono pad" style={{ fontSize: 12, margin: 0 }}>
          Removed; recorded as case <Link href={`/cases/${record.id}`}>{caseNo(record.number)}</Link>.
        </p>
      )}
    </section>
  );
}

const MARK = { ok: ["ok", "ok"], attention: ["", "check"], off: ["urgent", "off"] };

/** The AI against each of ALT's AI ethics guidelines (Module 16 FE-4), as its owner sees it in ALTER. */
export function Compliance({ id }) {
  const c = useApi(`/core/staff/ais/${id}/compliance`);
  const items = c.data?.items ?? [];
  return (
    <section className="panel" style={{ marginTop: 16 }}>
      <h2 className="section">
        Ethics checklist <span className="aside">{c.data ? `${c.data.summary.ok} of ${c.data.summary.total} met · policy v${c.data.policyVersion}` : "against ALT's AI ethics guidelines"}</span>
      </h2>
      <ErrorNote error={c.error} />
      {c.loading && !c.data ? (
        <Loader />
      ) : (
        <div className="table-wrap">
          <table className="grid">
            <tbody>
              {items.map((it) => (
                <tr key={it.id} style={{ cursor: "default" }}>
                  <td style={{ width: 70 }}>
                    <span className={`badge ${MARK[it.status]?.[0] ?? ""}`}>{MARK[it.status]?.[1] ?? it.status}</span>
                  </td>
                  <td style={{ width: 220 }}>{it.title}</td>
                  <td className="muted">{it.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
