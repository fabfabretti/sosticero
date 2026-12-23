import { ConfirmationActions } from "./ConfirmationActions";
import type { CampusNotice } from "./types";

export function campusNoticeMessage(notice: CampusNotice, signature: string, recipientName: string): string {
  const rows = [...notice.rows].sort((a, b) => a.h - b.h);
  const periods = [...new Set(rows.map(r => r.h))].map(h => `${h}ª`);
  const hours = periods.length < 2 ? periods[0] : `${periods.slice(0, -1).join(", ")} e ${periods.at(-1)}`;
  const campus = (site: string) => site === "centrale" ? "Centrale" : "Succursale";
  return `[Ore a disposizione] Cambio sede disposizione per le ore ${hours}

Gentile Professore/Professoressa ${recipientName},

la contatto in quanto, per necessità organizzative dell'Istituto, per le sue ore a disposizione ${hours} del giorno ${notice.day.split("-").reverse().join("/")} è richiesta la sua presenza in sede ${campus(notice.destination)}, anziché ${campus(notice.origin)}.

Al momento le sono state assegnate, in ordine, le seguenti supplenze:
${rows.map(r => `${r.h}ª ora — classe ${r.label || r.c}, aula ${r.aula || "da verificare"}`).join("\n")}

Ricordo, per favore, di verificare le sostituzioni effettivamente assegnate sul tabellone delle sostituzioni, e di firmare quelle svolte.

Cordiali saluti,
${signature}`;
}

export function CampusNoticeActions({ notice, signature, recipientName, busy, canAssign, onRefuse, onToggle }: {
  notice: CampusNotice; signature: string; recipientName: string; busy: boolean; canAssign: boolean;
  onRefuse: () => void;
  onToggle: (field: "communicated" | "accepted") => void;
}) {
  const label = notice.rows.map(r => `${r.h}ª ora`).join(", ");
  return <ConfirmationActions communicated={notice.communicated} accepted={notice.accepted} busy={busy} canAssign={canAssign}
    reason={`Assegnazione riservata alla sede ${notice.destination}`} label={`cambio sede disposizione, ${label}`}
    copyLabel="Copia comunicazione" message={campusNoticeMessage(notice, signature, recipientName)}
    refusalLabel={`Rifiutata intera comunicazione cambio sede, ${label}`} refusalTitle={`Registra il rifiuto e libera tutte le ore del cambio sede: ${label}`} refusalText="Rifiutata (tutte le ore)"
    onCommunicate={() => onToggle("communicated")} onAccept={() => onToggle("accepted")} onRefuse={onRefuse} />;
}
