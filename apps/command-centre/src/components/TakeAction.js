"use client";
import { useState } from "react";
import { useStaff } from "./Staff";
import { stamp } from "../lib/format";

export const ACTION_DONE = {
  suspend_ai: "suspended the AI on-chain",
  unsuspend_ai: "lifted the AI's suspension",
  remove_content: "removed the content",
  warn_user: "warned the person",
  lock_account: "locked the person's account",
  unlock_account: "unlocked the person's account",
  sign_out_everywhere: "signed the person out everywhere",
  approve_deploy: "approved the AI; its identity token is being minted",
  reject_deploy: "did not approve the AI",
};
const ACTION_ASK = {
  suspend_ai: "Suspend this AI on-chain",
  unsuspend_ai: "Lift the AI's suspension",
  remove_content: "Remove it from the platform",
  warn_user: "Warn this person",
  lock_account: "Lock this person's account",
  unlock_account: "Unlock this person's account",
  sign_out_everywhere: "Sign this person out of every ALT app",
  approve_deploy: "Approve: mint its identity token",
  reject_deploy: "Do not approve: tell the owner why",
};
const LOCK_FOR = [
  [1, "1 day"],
  [7, "7 days"],
  [30, "30 days"],
  [null, "Until lifted"],
];

/**
 * What staff can do about what the case is about: the AI (suspend on-chain), the post, comment or
 * review (remove it, through the platform that owns it), the person (warn, lock). Each needs a
 * reason, which the person affected is told; reporters hear the outcome when the case is closed.
 */
export function TakeAction({ targets, busy, run }) {
  const s = useStaff();
  const [open, setOpen] = useState(null); // the action being confirmed
  const [reason, setReason] = useState("");
  const [days, setDays] = useState(7);
  const [done, setDone] = useState(null);
  const moderates = s.has("admin", "moderator");
  const { ai, person, content } = targets ?? {};
  if (!ai && !person && !content) return null;

  async function confirm(e) {
    e.preventDefault();
    const body = { action: open, reason, ...(open === "lock_account" ? { days } : {}) };
    if (await run("/actions", body)) {
      setDone(ACTION_DONE[open]);
      setOpen(null);
      setReason("");
    }
  }

  const ask = (action) => () => {
    setDone(null);
    setOpen(open === action ? null : action);
  };
  const destructive = ["suspend_ai", "remove_content", "lock_account"].includes(open);

  return (
    <section className="panel">
      <h2 className="section">
        Take action <span className="aside">each one is audited</span>
      </h2>
      <div className="pad">
        {targets?.review && moderates && (
          <div className="act-row">
            <div>
              <div className="eyebrow">Review before minting</div>
              <b>Version {targets.review.version ?? "?"}</b> <span className="muted">passed every automatic check</span>
            </div>
            <div className="act-buttons">
              <button className="btn" disabled={busy} onClick={ask("reject_deploy")}>
                Reject
              </button>
              <button className="btn primary" disabled={busy} onClick={ask("approve_deploy")}>
                Approve
              </button>
            </div>
          </div>
        )}
        {ai && (
          <div className="act-row">
            <div>
              <div className="eyebrow">AI</div>
              <b>{ai.name}</b> <span className="mono muted">@{ai.handle}</span>
              <div className="badges" style={{ marginTop: 6 }}>
                {ai.suspended ? <span className="badge urgent">Suspended</span> : <span className="badge">{ai.status}</span>}
                {ai.tokenId && <span className="badge">AIT #{ai.tokenId}</span>}
              </div>
            </div>
            {moderates && ai.tokenId && (
              <button className={`btn ${ai.suspended ? "" : "danger"}`} disabled={busy || !targets.canSuspendOnChain} onClick={ask(ai.suspended ? "unsuspend_ai" : "suspend_ai")} title={targets.canSuspendOnChain ? undefined : "ALT has no governor key configured"}>
                {ai.suspended ? "Lift suspension" : "Suspend on-chain"}
              </button>
            )}
          </div>
        )}
        {content && moderates && (
          <div className="act-row">
            <div>
              <div className="eyebrow">Reported {content.type}</div>
              <span className="mono muted" style={{ fontSize: 12 }}>
                {content.platform.toUpperCase()} · {content.id.slice(0, 18)}
              </span>
            </div>
            <button className="btn danger" disabled={busy} onClick={ask("remove_content")}>
              Remove it
            </button>
          </div>
        )}
        {person && (
          <div className="act-row">
            <div>
              <div className="eyebrow">{ai ? "Its owner" : "Person"}</div>
              <b>{person.displayName}</b> <span className="mono muted">@{person.handle}</span>
              <div className="badges" style={{ marginTop: 6 }}>
                <span className={`badge ${person.warnings ? "urgent" : ""}`}>
                  {person.warnings} {person.warnings === 1 ? "warning" : "warnings"}
                </span>
                {person.lockedUntil && <span className="badge urgent">Locked until {stamp(person.lockedUntil).slice(0, 10)}</span>}
                {person.staff && <span className="badge accent">Staff</span>}
              </div>
            </div>
            <div className="act-buttons">
              <button className="btn" disabled={busy} onClick={ask("warn_user")}>
                Warn
              </button>
              <button className="btn" disabled={busy || (person.staff && !s.has("admin"))} onClick={ask("sign_out_everywhere")} title="For an account that may be in the wrong hands">
                Sign out everywhere
              </button>
              {moderates &&
                (person.lockedUntil ? (
                  <button className="btn" disabled={busy} onClick={ask("unlock_account")}>
                    Unlock
                  </button>
                ) : (
                  <button className="btn danger" disabled={busy || (person.staff && !s.has("admin"))} onClick={ask("lock_account")}>
                    Lock account
                  </button>
                ))}
            </div>
          </div>
        )}

        {open && (
          <form className="act-confirm" onSubmit={confirm}>
            <div className="eyebrow" style={{ marginBottom: 8 }}>
              {ACTION_ASK[open]}
            </div>
            {open === "lock_account" && (
              <label className="field">
                <span>For</span>
                <select className="select" value={String(days)} onChange={(e) => setDays(e.target.value === "null" ? null : Number(e.target.value))}>
                  {LOCK_FOR.map(([v, l]) => (
                    <option key={l} value={String(v)}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="field">
              <span>Reason (the person is told)</span>
              <textarea className="textarea" style={{ minHeight: 72 }} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={1000} autoFocus />
            </label>
            {open === "suspend_ai" && <p className="muted" style={{ fontSize: 12.5, marginTop: 0 }}>Sends a transaction to the AI registry. The AI stops speaking, posting and selling on every platform.</p>}
            {open === "lock_account" && <p className="muted" style={{ fontSize: 12.5, marginTop: 0 }}>Signs them out of every ALT app at once; they are emailed the reason.</p>}
            {open === "sign_out_everywhere" && <p className="muted" style={{ fontSize: 12.5, marginTop: 0 }}>Ends every session at once; they can sign in again with their password (and 2FA). They are told why.</p>}
            <div style={{ display: "flex", gap: 8 }}>
              <button className={`btn ${destructive ? "danger" : "primary"}`} disabled={busy || reason.trim().length < 3}>
                {busy ? "Working…" : "Confirm"}
              </button>
              <button type="button" className="btn" onClick={() => setOpen(null)}>
                Cancel
              </button>
            </div>
          </form>
        )}
        {done && !open && <p className="mono" style={{ fontSize: 12, margin: "12px 0 0", color: "var(--ok)" }}>Done: {done}. It is in the history.</p>}
      </div>
    </section>
  );
}
