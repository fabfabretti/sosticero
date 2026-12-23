import { ConfirmationActions } from "./ConfirmationActions";
import type { Assignment, Row } from "./types";

export type RecoveryRequest = { date: string; periods: number[] } | { date: null };

export function recoveryMessage(day: string, row: Row, permit: RecoveryRequest, recipientName: string, signature: string): string {
  const date = (value: string) => value.split("-").reverse().join("/");
  let clause = "recuperando un'ora del saldo permessi pregresso";
  if (permit.date !== null) {
    const periods = [...permit.periods].sort((a, b) => a - b).map(h => `${h}ª`);
    const hours = periods.length === 1 ? `alla ${periods[0]} ora` : `alle ore ${periods.slice(0, -1).join(", ")} e ${periods.at(-1)}`;
    clause = `recuperando l'ora di permesso presa il ${date(permit.date)} ${hours}`;
  }
  return `[Recupero permesso] ${date(day)} · ${row.h}ª ora · ${row.label || row.c}

Gentile Professore/Professoressa ${recipientName},

In assenza di altre soluzioni, richiederei la sua presenza in data/ora
${date(day)} · ${row.h}ª ora classe ${row.label || row.c}, aula ${row.aula || "da verificare"}, ${clause}. Le è possibile?

Grazie mille e cordiali saluti,
${signature}`;
}

export function RecoveryActions({ day, row, recipientName, signature, assignment, permit, busy, canAssign, onRefuse, onAccept, onCommunicate }: {
  day: string; row: Row; recipientName: string; signature: string; assignment: Assignment; permit?: RecoveryRequest;
  busy: boolean; canAssign: boolean; onRefuse: () => void; onAccept: () => void; onCommunicate: () => void;
}) {
  const recovery = assignment.t === "RP";
  return <ConfirmationActions communicated={assignment.communicated} accepted={assignment.accepted} busy={busy} canAssign={canAssign}
    reason={`Assegnazione riservata alla sede ${row.sede || "non indicata"}`} label={`${row.label || row.c}, ${row.h}ª ora`}
    copyLabel={recovery ? "Copia richiesta recupero permesso" : undefined} statusId={`recovery-${row.k}`}
    missing={recovery && !permit ? "Permesso collegato non disponibile: impossibile copiare il messaggio." : undefined}
    message={permit && recovery ? recoveryMessage(day, row, permit, recipientName, signature) : undefined}
    onCommunicate={onCommunicate} onAccept={onAccept} onRefuse={onRefuse} />;
}
