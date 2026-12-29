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
  refusedIds = [],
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
  refusedIds?: string[];
  returnFocus?: HTMLElement | null;
  name: (id: string) => string;
  onClose: () => void;
  onAssign: (id: string, exceptional?: boolean, category?: string, note?: string) => void;
}) {
  const [manual, setManual] = useState(false);
  const close = useRef<HTMLButtonElement>(null);
  const consultation = !open.ids;
  const reason = consultation ? "Solo consultazione" : readOnlyReason;
  const paidOptions = cands.filter(c => c.ty === "PAID" && !c.why && c.enable !== false && c.paidCount !== undefined);
  const minPaid = paidOptions.length ? Math.min(...paidOptions.map(c => c.paidCount!)) : undefined;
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
            const refused = refusedIds.includes(c.id);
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
                  <span className="candidate-name-line"><b className={"candidate-name" + (c.why || refused ? " blocked" : "")}>{c.name}</b>{c.why && <span className="candidate-reason"> · {c.why}</span>}{refused && <span className="candidate-reason"> · Già rifiutato</span>}</span>
                  <span
                    className={"type-chip-wrapper" + (cross ? " cross-site" : "")}
                  >
                    <span className={"type-chip " + (c.color ? "palette-" + c.color : "type-" + category(c))}>
                      {c.displayKind || c.typeLabel || (c.ty === "DIS"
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
                      {c.ty === "D" ? " · " + (c.loc || "sede ignota") : ""}
                    </span>
                    {c.warnings?.map(w => <span className="type-chip candidate-warning" key={w}>⚠ {w}</span>)}
                    {cross && <span className="type-chip candidate-warning">⚠ Altra sede</span>}
                    {c.expiredRecovery && <span className="type-chip candidate-warning">⚠ Scaduta</span>}
                    {c.ty === "PAID" && c.uncertain && <span className="type-chip candidate-warning">⚠ Sede da verificare</span>}
                  </span>
                  {(c.ty === "RP" || c.ty === "SPECIAL" || c.ty === "DIR" || c.ty === "UNCOVERED") && !c.why && c.tag && <span className="tag">{c.tag}</span>}
                  {c.clsWeek && (
                    <span className="prof">
                      <span className={"cdc" + (c.sameCdc ? " matching" : "")}>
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
                    </span>
                  )}
                  {c.ty === "SPECIAL" && c.info && (
                    <em className="info">{c.info}</em>
                  )}
                  {c.id === "KEEP_CLASS" && "sourceTeachers" in open && open.sourceTeachers?.map(source => <em className="info" key={source.cls}>{source.cls}: {source.classOut ? "classe assente: verificare" : source.teachers.length ? `avvisare ${source.teachers.map(name).join(", ")}` : "nessun docente in orario: verificare"}</em>)}
                  {c.inClass && <b className="badge"><span aria-hidden="true">★ </span>Insegna nella classe</b>}
                  {c.sameCdc && <b className="badge"><span aria-hidden="true">★ </span>Insegna la stessa CDC</b>}
                </span>
                {!["UNCOVERED", "ENTRA", "ESCE", "DIR", "KEEP_CLASS"].includes(c.id) && <span className="ct">
                  {c.ty === "PAID" && <><b>{c.paidCount}</b> h a pagamento {minPaid !== undefined && !c.why && c.enable !== false && c.paidCount === minPaid && <span className="badge" aria-label="Tra i meno utilizzati a pagamento">★</span>}<br /></>}
                  <span className="candidate-total">{c.total} h totali</span>
                  {c.today > 0 && <span className="type-chip candidate-warning today-warning">⚠ {c.today} h di supplenza oggi</span>}
                </span>}
              </button>
              </div>
            );
          })}
          </LoadingRegion>
        </div>
      </div>
      {manual && <ManualAssignmentDialog teachers={cands.filter(c => c.ty === "MANUAL")} hour={open.h} current={["MANUAL", "MANUAL_PAID", "MANUAL_ADVANCE"].includes(currentCategory || "") ? current : undefined} currentNote={["MANUAL", "MANUAL_PAID", "MANUAL_ADVANCE"].includes(currentCategory || "") ? currentNote : undefined} currentPaid={currentCategory === "MANUAL_PAID"} currentAdvance={currentCategory === "MANUAL_ADVANCE"} onClose={() => setManual(false)} onAssign={(...args) => { setManual(false); onAssign(...args); }} />}
    </>
  );
}
