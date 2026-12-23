import { ConfirmationActions } from "./ConfirmationActions";
import type { Assignment, Row } from "./types";

export function paidMessage(day: string, row: Row, recipientName: string, signature: string, occupied = false, activity?: string): string {
  const date = day.split("-").reverse().join("/");
  return `[${occupied ? "Richiesta supplenza" : "Supplenza a pagamento"}] ${date} · ${row.h}ª ora · ${row.label || row.c}

Gentile Professore/Professoressa ${recipientName},

Richiederei la sua presenza per una supplenza${occupied ? "" : " a pagamento"} il ${date}, ${row.h}ª ora, classe ${row.label || row.c}, aula ${row.aula || "da verificare"}, sede ${row.sede || "da verificare"}${occupied && activity ? `, durante l’ora in cui risulta impegnato/a in ${activity}` : ""}. Le è possibile?

Grazie mille e cordiali saluti,
${signature}`;
}

export function PaidActions({ day, row, recipientName, signature, assignment, busy, canAssign, onRefuse, onNotify, onAccept, occupied = false, activity }: {
  day: string; row: Row; recipientName: string; signature: string; assignment: Assignment; busy: boolean; canAssign: boolean; onNotify: () => void; onRefuse: () => void; onAccept: () => void; occupied?: boolean; activity?: string;
}) {
  return <ConfirmationActions communicated={assignment.notified || assignment.communicated} accepted={assignment.accepted} busy={busy} canAssign={canAssign}
    reason={`Assegnazione riservata alla sede ${row.sede || "non indicata"}`} label={`${row.label || row.c}, ${row.h}ª ora`}
    copyLabel={`Copia richiesta supplenza${occupied ? "" : " a pagamento"}`} message={paidMessage(day, row, recipientName, signature, occupied, activity)}
    onCommunicate={onNotify} onAccept={onAccept} onRefuse={onRefuse} />;
}
