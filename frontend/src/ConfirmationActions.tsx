import { useState } from "react";

export function ConfirmationActions({ communicated, accepted, busy, canAssign, reason, label, copyLabel, message, missing, statusId, refusalLabel, refusalTitle, refusalText = "Rifiutata", onCommunicate, onAccept, onRefuse }: {
  communicated?: boolean; accepted?: boolean; busy: boolean; canAssign: boolean; reason: string; label: string;
  copyLabel?: string; message?: string; missing?: string; statusId?: string; refusalLabel?: string; refusalTitle?: string; refusalText?: string;
  onCommunicate: () => void; onAccept: () => void; onRefuse: () => void;
}) {
  const [feedback, setFeedback] = useState("");
  async function copy() {
    setFeedback("");
    if (message === undefined) return;
    try { await navigator.clipboard.writeText(message); setFeedback("Copiato"); }
    catch { setFeedback("Copia non riuscita: accesso agli appunti non disponibile o negato."); }
  }
  return <span className="recovery-actions"><span className="opt communicated">
    {([["Comunicato", communicated, onCommunicate], ["Accettata", accepted, onAccept]] as const).map(([text, value, action]) => <button key={text} type="button"
      className={value ? "on" : ""} aria-pressed={value === true} disabled={busy || !canAssign} title={!canAssign ? reason : undefined}
      aria-label={`${text} ${label}${!canAssign ? `. ${reason}` : ""}`} onClick={() => { if (!busy && canAssign) action(); }}>
      {value && <span aria-hidden="true">✓ </span>}{text}
    </button>)}
    {copyLabel && <button type="button" aria-label={`${copyLabel} ${label}`} title={missing || copyLabel} disabled={!!missing} aria-describedby={missing ? statusId : undefined} onClick={() => void copy()}>
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="13" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6"/><path d="M15 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3" fill="none" stroke="currentColor" strokeWidth="1.6"/></svg>
    </button>}
    <button type="button" className="refuse" disabled={busy || !canAssign} title={!canAssign ? reason : refusalTitle || "Registra il rifiuto e libera la supplenza"}
      aria-label={refusalLabel || `Rifiutata ${label}`} onClick={() => { if (!busy && canAssign) onRefuse(); }}>{refusalText}</button>
  </span>{copyLabel && <small id={statusId} role="status">{missing || feedback}</small>}</span>;
}
