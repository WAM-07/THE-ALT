"use client";
import { useCallback, useEffect, useState } from "react";
import { Empty, ErrorNote, Heading, Loader } from "../../components/ui";
import { useStaff } from "../../components/Staff";
import { api } from "../../lib/alt";
import { ago, stamp } from "../../lib/format";

/** "45s", "12m", "1h 30m": how long, for estimates. */
function dur(seconds) {
  if (seconds == null) return "—";
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}

const STATE = (t) => (t.paused ? ["Paused", "urgent"] : t.status === "running" ? ["Training", "accent"] : ["Waiting", ""]);

/**
 * The training queue (owner's request, 2026-12-06): every training on ALT's trainers in the order they take them, with
 * what each trains on and how long it should take. Every training is allowed by default; admins pause, resume, move
 * and cancel (the owner is told). Refreshes every 10 seconds.
 */
export default function Trainings() {
  const s = useStaff();
  const allowed = s.has("admin", "moderator", "auditor");
  const admin = s.has("admin");
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [reason, setReason] = useState("");

  const load = useCallback(() => api("/core/admin/trainings").then((d) => (setData(d), setError(null))).catch(setError), []);
  useEffect(() => {
    if (!allowed) return;
    load();
    const t = setInterval(load, 10_000);
    return () => clearInterval(t);
  }, [allowed, load]);

  async function act(id, path, body) {
    setBusy(id);
    try {
      await api(`/core/admin/trainings/${id}/${path}`, { method: "POST", body });
      setCancelling(null);
      setReason("");
      await load();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(null);
    }
  }

  if (!allowed) return <Heading n="08" eyebrow="Trainings" title="Admins, moderators and auditors only" lede="The training queue on ALT's trainers." />;

  const queue = data?.queue ?? [];
  const waiting = queue.filter((t) => t.status === "queued" && !t.paused);
  const online = (data?.trainers ?? []).filter((t) => t.online);
  const lastStart = waiting.length ? waiting[waiting.length - 1].startsInSeconds + (waiting[waiting.length - 1].remainingSeconds ?? 0) : null;

  return (
    <>
      <Heading
        n="08"
        eyebrow="Trainings"
        title="The training queue"
        lede="Every training on ALT's trainers, in the order they take them. All are allowed by default: pause one, move it up or down, or cancel it (the owner is told). Times are estimates from the trainers' recent pace."
      />
      <ErrorNote error={error} />
      <div className="stats" role="list">
        <Stat label="Trainers online" value={online.length} alert={online.length === 0 && queue.length > 0} note={online.map((t) => t.name).join(", ") || "none"} />
        <Stat label="Training now" value={queue.filter((t) => t.status === "running").length} />
        <Stat label="Waiting" value={waiting.length} />
        <Stat label="Paused" value={queue.filter((t) => t.paused).length} />
        <Stat label="Queue clears in" value={lastStart == null ? "—" : dur(lastStart)} note={data ? `${data.secondsPerStep} s a step` : ""} />
      </div>

      <section className="panel" style={{ marginTop: 16 }}>
        {!data ? (
          <Loader />
        ) : queue.length === 0 ? (
          <Empty>No training is running or waiting</Empty>
        ) : (
          <div className="table-wrap">
            <table className="grid">
              <thead>
                <tr>
                  <th>#</th>
                  <th>AI</th>
                  <th>State</th>
                  <th>Progress</th>
                  <th>Size</th>
                  <th>Takes</th>
                  <th>Starts in</th>
                  <th>Asked</th>
                  {admin && <th aria-label="Actions" />}
                </tr>
              </thead>
              <tbody>
                {queue.map((t) => {
                  const [label, tone] = STATE(t);
                  const waits = t.status === "queued" && !t.paused;
                  return (
                    <Row key={t.id} cols={admin ? 9 : 8} confirm={cancelling === t.id && (
                      <div className="act-confirm" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                        <input className="input" style={{ flex: "1 1 260px" }} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason the owner sees, e.g. This training is too large for now." autoFocus />
                        <button className="btn danger" disabled={busy === t.id || reason.trim().length < 3} onClick={() => act(t.id, "cancel", { reason: reason.trim() })}>
                          Cancel training
                        </button>
                        <button className="btn" onClick={() => setCancelling(null)}>
                          Keep it
                        </button>
                      </div>
                    )}>
                      <td className="num">{t.position ?? (t.status === "running" ? "▶" : "—")}</td>
                      <td>
                        {t.ai ? (
                          <>
                            {t.ai.name} <span className="muted">@{t.ai.handle} · owner @{t.ai.owner}</span>
                          </>
                        ) : (
                          <span className="muted">AI removed</span>
                        )}
                        {t.claims > 1 && <span className="muted"> · taken {t.claims}×</span>}
                      </td>
                      <td>
                        <span className={`badge ${tone}`}>{label}</span>
                        {t.trainer && t.status === "running" && <span className="muted mono"> {t.trainer}</span>}
                      </td>
                      <td className="num">
                        {t.step != null ? `${t.step} / ${t.totalSteps}` : t.status === "running" ? <span className="muted">{t.stage}</span> : "—"}
                        {t.status === "running" && <span className="muted"> · {t.progress}%</span>}
                      </td>
                      <td className="num">{t.examples != null ? `${t.examples} ex · ${t.totalSteps} steps` : "—"}</td>
                      <td className="num">{t.status === "running" ? `${dur(t.remainingSeconds)} left` : dur(t.remainingSeconds)}</td>
                      <td className="num">{waits ? dur(t.startsInSeconds) : "—"}</td>
                      <td className="num muted" title={stamp(t.createdAt)}>
                        {ago(t.createdAt)}
                      </td>
                      {admin && (
                        <td style={{ whiteSpace: "nowrap" }}>
                          <div className="act-buttons">
                            {waits && (
                              <>
                                <button className="btn" title="To the top" aria-label="Move to the top" disabled={busy === t.id || t.position === 1} onClick={() => act(t.id, "move", { to: "top" })}>⤒</button>
                                <button className="btn" title="One place up" aria-label="Move up" disabled={busy === t.id || t.position === 1} onClick={() => act(t.id, "move", { to: "up" })}>↑</button>
                                <button className="btn" title="One place down" aria-label="Move down" disabled={busy === t.id || t.position === waiting.length} onClick={() => act(t.id, "move", { to: "down" })}>↓</button>
                                <button className="btn" title="To the bottom" aria-label="Move to the bottom" disabled={busy === t.id || t.position === waiting.length} onClick={() => act(t.id, "move", { to: "bottom" })}>⤓</button>
                              </>
                            )}
                            {t.paused ? (
                              <button className="btn primary" disabled={busy === t.id} onClick={() => act(t.id, "resume")}>Resume</button>
                            ) : (
                              <button className="btn" disabled={busy === t.id} onClick={() => act(t.id, "pause")}>Pause</button>
                            )}
                            <button className="btn danger" disabled={busy === t.id} onClick={() => (setCancelling(cancelling === t.id ? null : t.id), setReason(""))}>
                              Cancel
                            </button>
                          </div>
                        </td>
                      )}
                    </Row>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="hint" style={{ borderTop: "1px solid var(--rule)" }}>
          <span>A paused training that was running stops at its next checkpoint and keeps its saved steps; resumed, it carries on from there.</span>
        </div>
      </section>

      <section className="panel" style={{ marginTop: 16 }}>
        <div className="table-wrap">
          <table className="grid">
            <thead>
              <tr>
                <th>Finished</th>
                <th>AI</th>
                <th>Result</th>
                <th>Steps</th>
                <th>Took</th>
                <th>Trainer</th>
              </tr>
            </thead>
            <tbody>
              {(data?.recent ?? []).map((t) => (
                <tr key={t.id} style={{ cursor: "default" }}>
                  <td className="num muted">{stamp(t.completedAt)}</td>
                  <td>{t.ai ? `${t.ai.name}` : "—"}</td>
                  <td>
                    {t.status === "completed" ? (
                      <span className="badge ok">Trained</span>
                    ) : (
                      <>
                        <span className="badge urgent">{t.error?.code === "CANCELLED_BY_ALT" ? "Cancelled" : "Failed"}</span>{" "}
                        <span className="muted mono" style={{ fontSize: 11.5 }} title={t.error?.message ?? ""}>
                          {t.error?.code}: {(t.error?.message ?? "").slice(0, 120)}
                        </span>
                      </>
                    )}
                  </td>
                  <td className="num">{t.step != null ? `${t.step} / ${t.totalSteps}` : "—"}</td>
                  <td className="num">{t.startedAt && t.completedAt ? dur((Date.parse(t.completedAt) - Date.parse(t.startedAt)) / 1000) : "—"}</td>
                  <td className="mono muted">{t.trainer ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data && data.recent.length === 0 && <Empty>No finished trainings yet</Empty>}
        </div>
      </section>
    </>
  );
}

/** A queue row, with the cancel confirmation under it when open. */
function Row({ children, confirm, cols }) {
  return (
    <>
      <tr style={{ cursor: "default" }}>{children}</tr>
      {confirm && (
        <tr style={{ cursor: "default" }}>
          <td colSpan={cols}>{confirm}</td>
        </tr>
      )}
    </>
  );
}

function Stat({ label, value, alert, note }) {
  return (
    <div className={`stat${alert ? " alert" : ""}`} role="listitem">
      <span className="eyebrow">{label}</span>
      <span className="n">{value ?? "—"}</span>
      {note ? <span className="muted mono" style={{ fontSize: 11 }}>{note}</span> : null}
    </div>
  );
}
