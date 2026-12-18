import { ManualAssignmentDialog } from "./ManualAssignmentDialog";
import { LoadingRegion } from "./Loading";
import { useEffect, useRef, useState } from "react";
import type { Row, Candidate } from "./types";
const category = (c: Candidate) =>
  c.familyHour ? (c.loc === 'centrale' ? 'pot-c' : c.loc === 'succursale' ? 'pot-s' : 'unknown') : ({
    RP: "rp",
    C: "comp",
    D: "dis",
    POT:
      c.loc === "centrale"
        ? "pot-c"
        : c.loc === "succursale"
          ? "pot-s"
          : "unknown",
    UTC: "utc",
    UTS: "uts",
    DIS: "dsi",
    TC: "tc",
    DIR: "dir",
    SPECIAL: "special",
    UNCOVERED: "uncovered",
  })[c.ty] || "unknown";
const roleLabel = (r?: string) =>
  r
    ? r === "curricolare"
      ? "Curricolare"
      : r === "sostegno"
        ? "Sostegno"
        : r
    : "";
export function CandidateDrawer({
  open,
  cands,
  current,
  currentCategory,
  currentNote,
  busy,
  pending = false,
  error,
  name,
  onClose,
  onAssign,
  readOnlyReason,
  returnFocus,
}: {
  open: Row | { h: number; sede: string | null; c?: never; ids?: never };
  cands: Candidate[];
  current?: string;
  currentCategory?: string;
  currentNote?: string;
  busy: boolean;
  pending?: boolean;
  error?: string;
  readOnlyReason?: string;
  returnFocus?: HTMLElement | null;
  name: (id: string) => string;
  onClose: () => void;
  onAssign: (id: string, exceptional?: boolean, category?: string, note?: string) => void;
}) {
  const [manual, setManual] = useState(false);
  const close = useRef<HTMLButtonElement>(null);
  const consultation = !open.ids;
  const reason = consultation ? "Solo consultazione" : readOnlyReason;
  useEffect(() => {
    const trigger = returnFocus || document.activeElement as HTMLElement | null;
    close.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return;
      if (e.key === "Escape") onClose();
      if (e.key === "Tab") {
        const nodes = Array.from(
          document.querySelectorAll<HTMLButtonElement>(
            ".dr button:not(:disabled)",
          ),
        );
        const first = nodes[0],
          last = nodes.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("keydown", key); trigger?.focus(); };
  }, []);

  return (
    <>
      <div className="dr-backdrop" aria-hidden="true" onClick={onClose} />
      <div
        className="dr ui-scope"
        role="dialog"
        aria-modal="true"
        aria-label={consultation ? "Consulta disponibilità" : "Scegli il supplente"}
      >
        <header>
          <div>
            <b>
              {open.h}ª ora{consultation ? " · Disponibilità" : `, classe ${open.label || open.c}`}
            </b>
            <p>
              {open.ids && <>Sostituisce {open.ids.map(name).join(" / ")} · </>}{open.sede || (consultation ? "Entrambe le sedi" : "sede non indicata")}
            </p>
          </div>
          <button ref={close} className="x" aria-label="Chiudi" onClick={onClose}>
            ×
          </button>
        </header>
        {reason && <p role="status" className="ui-notice" id="candidate-permission">{reason}</p>}
        <div className="lst">
          <LoadingRegion local pending={pending} error={error}>
          {consultation && !pending && !error && !cands.length && <p role="status">Nessun docente disponibile per questa ora e sede.</p>}
          {!consultation && <button className="ui-button manual-assignment-trigger" disabled={!!reason || busy || pending || !!error} onClick={() => setManual(true)}>Assegna manualmente…</button>}
          {cands.filter(c => c.ty !== "MANUAL").map((c, index) => {
            const cross = !!(c.loc && open.sede && c.loc !== open.sede);
            return (
              <div key={`${c.campus || 'unknown'}-${c.id}-${c.ty}`}>
              {consultation && (index === 0 || cands[index - 1]?.campus !== c.campus) && <h3 className="fallback-title">{c.campus || "Sede non indicata"}</h3>}
              {c.ty === "RP" && (cands[index - 1]?.ty !== "RP" || cands[index - 1]?.convenient !== c.convenient) && <h3 className="fallback-title">{c.convenient ? "Recuperi permesso · ore favorevoli" : "Altri recuperi permesso"}</h3>}
              {c.ty === "PAID" && cands[index - 1]?.ty !== "PAID" && <h3 className="fallback-title">Disponibile a pagamento</h3>}
              {c.exceptional && c.ty !== "PAID" && c.tier !== 1 && (!cands[index - 1]?.exceptional || cands[index - 1]?.ty === "PAID" || cands[index - 1]?.tier === 1) && <h3 className="fallback-title">Solo in caso di necessità</h3>}
              <button
                aria-disabled={!!reason || undefined}
                aria-describedby={reason ? "candidate-permission" : undefined}
                style={reason ? {cursor:"not-allowed"} : undefined}
                disabled={!!c.why || busy || c.enable === false}
                className={
                  "c1" +
                  (c.enable === false ? " off" : "") +
                  (cross ? " cross-site" : "") +
                  (current === c.id && (!currentCategory || currentCategory === c.ty || (c.familyHour && `activity:${currentCategory}` === c.ty)) ? " sel" : "")
                }
                onClick={() => { if (reason) return; if (!c.exceptional || window.confirm(`Usare comunque ${c.name} alla ${open.h}ª ora? Tipo occupato: ${c.typeLabel || c.ty}.`)) onAssign(c.id, !!c.exceptional, c.ty); }}
              >
                <span className="m">
                  <b>{c.name}</b>
                  <span
                    className={"type-chip-wrapper" + (cross ? " cross-site" : "")}
                  >
                    <span className={"type-chip " + (c.color ? "palette-" + c.color : "type-" + category(c))}>
                      {c.typeLabel || (c.ty === "DIS"
                        ? "DI.S"
                        : c.ty === "C"
                          ? "Compresenza"
                          : c.ty === "TC"
                            ? "Rottura compresenza"
                            : c.ty === "D"
                              ? "A disposizione"
                              : c.ty === "UNCOVERED"
                                ? "Scoperta"
                              : c.ty === "SPECIAL"
                                ? "Entrata / uscita"
                                : c.ty)}
                      {(c.familyHour || c.ty === "POT" || c.ty === "D") ? " · " + (c.loc || "sede ignota") : ""}
                    </span>
                  </span>
                  {c.exceptional && <b className="exception-action">Usa comunque…</b>}
                  {c.expiredRecovery && <b className="badge">⚠︎ Scaduta</b>}
                  <span className="tag">
                    {c.tag}
                    {cross ? " · altra sede" : ""}
                  </span>
                  {c.clsWeek && (
                    <span className="prof">
                      <span className="cdc">
                        {roleLabel(c.role)}
                        {c.cdcName
                          ? (c.role ? " · " : "") +
                            (c.cdc ? c.cdc + " " : "") +
                            c.cdcName
                          : ""}
                      </span>
                      <span className="cls">
                        {c.clsWeek.map((x) => (
                          <span
                            key={x}
                            className={"chip" + (x === open.c ? " in" : "")}
                          >
                            {x}
                          </span>
                        ))}
                      </span>
                      {c.inClass && <b className="badge"><span aria-hidden="true">★ </span>Insegna nella classe</b>}
                      {c.sameCdc && <b className="badge"><span aria-hidden="true">★ </span>Insegna la stessa CDC</b>}
                    </span>
                  )}
                  {c.ty === "SPECIAL" && c.info && (
                    <em className="info">{c.info}</em>
                  )}
                </span>
                {!["UNCOVERED", "ENTRA", "ESCE", "DIR"].includes(c.id) && <span className="ct">
                  <b>{c.ty === "PAID" ? c.paidCount : c.total}</b> h {c.ty === "PAID" ? "a pagamento" : "assegnate"}
                  <br />
                  <b>{c.today}</b> h oggi
                </span>}
              </button>
              </div>
            );
          })}
          </LoadingRegion>
        </div>
      </div>
      {manual && <ManualAssignmentDialog teachers={cands.filter(c => c.ty === "MANUAL")} hour={open.h} current={currentCategory === "MANUAL" || currentCategory === "MANUAL_PAID" ? current : undefined} currentNote={currentCategory === "MANUAL" || currentCategory === "MANUAL_PAID" ? currentNote : undefined} currentPaid={currentCategory === "MANUAL_PAID"} onClose={() => setManual(false)} onAssign={(...args) => { setManual(false); onAssign(...args); }} />}
    </>
  );
}
