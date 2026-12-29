import { PaidBudgetSettings } from './PaidBudgetSettings';
import { SchoolClosures } from './SchoolClosures';
import { TeacherPortal } from './TeacherPortal';
import { Staffing } from './Staffing';
import { Administration, AdministrationLayout, permissionLabel } from './Administration';
import { authorLabel, type Author } from './attribution';
import { Loading, LoadingRegion } from './Loading';
import { PaidHours } from "./PaidHours";
import { BuildWarning, builtAt } from './BuildInfo';
import { PaidActions } from "./PaidActions";
import { Auth, useAccount } from "./Auth";
import { requestApi } from "./session";
import { backupWarning, useBackupWarning, type BackupManagement } from './BackupWarning';
import { preconditions, ApiError, type Baseline } from "./concurrency";
import { useQuietRefresh } from "./useQuietRefresh";
import { ClassificationChoices } from "./ClassificationChoices";
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./tokens.css";
import "./style.css";
import './ui.css';
import './settings.css';
import './inbox.css';
import './permessi.css';
import './orari.css';
import './supplenze.css';
import { SettingsGroup } from './SettingsGroup';
import type { Row, Candidate, Data, AbsenceKind, Assignment, Teacher } from "./types";
import { TimetableImport } from "./TimetableImport";
import { HourTypes } from "./HourTypes";
import { RecoverySettings } from "./RecoverySettings";
import { PotSettings } from "./PotSettings";
import { PublicationSchedule } from './PublicationSchedule';
import { CandidateDrawer } from "./CandidateDrawer";
import { AttachmentField, RecordInfo, type ImageDraft, type AttachmentMap } from "./Attachments";
import { Stats } from "./Stats";
import { TeacherTimetables } from "./TeacherTimetables";
import { Display } from './Display';
import { Publication } from './Publication';
import { AbsenceInbox, SheetsSettings, InboxNotice, useInboxStatus } from "./Inbox";
import { ReceptionImport } from './Receptions';
import { norm, teacherSearchText, entryExitLabel } from "./timetables";
import { HourHelp } from "./Tooltip";
import { SubstitutionExport } from "./SubstitutionExportPanel";
import { CampusNoticeActions } from "./CampusNoticeActions";
import { RecoveryActions } from "./RecoveryActions";
import { generatePermessiPdf, type PermitPdfReport } from "./permessiPdf";
import { HashRouter, Link, useLocation } from "react-router";
const hours = [1, 2, 3, 4, 5, 6, 7];
const periodTimes = ["", "07:45–08:35", "08:35–09:30", "09:40–10:35", "10:35–11:30", "11:40–12:35", "12:35–13:25", "13:25–14:15"];
const campusTag = (site: string) => <span key={site} className={`permit-campus campus-${site}`} aria-label={site === 'centrale' ? 'Centrale' : 'Succursale'} title={site === 'centrale' ? 'Centrale' : 'Succursale'}>{site === 'centrale' ? 'C' : 'S'}</span>;
const entryExitBoundary = (key: string, assignments: Record<string, Assignment>) => {
  const a = assignments[key];
  if (!a || !["ENTRA", "ESCE"].includes(a.v)) return false;
  const same = Object.keys(assignments).filter(k => assignments[k].c === a.c && assignments[k].v === a.v);
  const boundary = (a.v === "ENTRA" ? Math.max : Math.min)(...same.map(k => Number(k.split("|")[1])));
  return Number(key.split("|")[1]) === boundary;
};
const entryExitCellLabel = (key: string, assignments: Record<string, Assignment>) => {
  const a = assignments[key];
  if (!a || !["ENTRA", "ESCE"].includes(a.v)) return undefined;
  if (!entryExitBoundary(key, assignments)) return a.v === "ENTRA" ? "Non entrata" : "Uscita";
  return entryExitLabel(a.v, Number(key.split("|")[1]))?.replace("Entra dopo alle ", "Entra h ") || (a.v === "ENTRA" ? "Entra dopo" : "Esce prima");
};
const localDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const schoolDate = (date: Date, offset = 0) => {
  const d = new Date(date);
  d.setDate(d.getDate() + offset);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
  return localDate(d);
};
const italianDate = (value: string) => value.split("-").reverse().join("/");
const parseItalianDate = (value: string) => {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(value)) return "";
  const iso = value.split("/").reverse().join("-");
  const parsed = new Date(iso + "T12:00");
  return !Number.isNaN(parsed.getTime()) && localDate(parsed) === iso ? iso : "";
};
const api = requestApi;
const TABS = [
  { path: "/", label: "Supplenze" },
  { path: "/permessi", label: "Permessi" },
  { path: "/orari", label: "Orari" },
  { path: "/banca-ore", label: "Banca ore" },
  { path: "/stats", label: "Statistiche" },
  { path: "/inbox", label: "Inbox" },
  { path: "/settings", label: "Impostazioni" },
  { path: "/amministrazione/account", label: "Amministrazione" },
];
// Unknown routes fall back to Supplenze (home).
const screenFor = (pathname: string) =>
  TABS.find((t) => t.path === (pathname.startsWith("/amministrazione/") ? "/amministrazione/account" : pathname)) || TABS[0];
function Glasses() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="7" cy="14" r="3.3" />
        <circle cx="17" cy="14" r="3.3" />
        <path d="M10.3 13.5a2 2 0 0 1 3.4 0" />
        <path d="M3.7 12.6 5.2 9.2" />
        <path d="M20.3 12.6 18.8 9.2" />
      </g>
    </svg>
  );
}
function TopBar({ current, pending = 0 }: { current: string; pending?: number }) {
  const account = useAccount();
  const backupWarning = useBackupWarning();
  return (
    <header className="bar">
      <span className="brand">
        <Glasses /> Sosticero
      </span>
      <BuildWarning />
      <nav className="tabs">
        {TABS.filter(t => t.path === "/amministrazione/account" ? account?.admin : t.path === "/settings" ? account?.admin || !!account?.campuses.length : !!account?.campuses.length).map((t) => (
          <Link
            key={t.path}
            to={t.path}
            className={t.path === current ? "on" : ""}
            aria-current={t.path === current ? "page" : undefined}
          >
            {t.label}{t.path === "/inbox" && pending > 0 && <span className="inbox-count">{pending}</span>}{t.path === '/amministrazione/account' && backupWarning && <span className="inbox-count">{backupWarning}</span>}
          </Link>
        ))}
      </nav>
      {account && <div className="account-identity"><strong>{account.name}</strong><span>{permissionLabel(account)}</span><button className="ui-button" onClick={() => window.dispatchEvent(new Event('session-logout'))}>Esci</button></div>}
    </header>
  );
}
function Stub({ label }: { label: string }) {
  return (
    <section className="stub">
      <h1>{label}</h1>
      <p className="sub">Pagina in preparazione.</p>
    </section>
  );
}
type PermitContext = { teachers: Record<string, Teacher>; hours: Record<string, Record<string, number[]>>; sites: Record<string, string[]>; periodSites?: Record<string, Record<string, Record<string, string | null>>> };
type PermitAdvance = { date: string; h: number; key: string; teacher: string };

type PermitFilters = { teacher: string; creator: string; status: string };
const emptyPermitFilters = (): PermitFilters => ({ teacher: '', creator: '', status: '' });
const creatorKey = (author?: Author) => author && typeof author !== 'string' ? author.id || author.username : author || 'unknown';
function PermitFilterControls({ section, filters, setFilters, creators, expired }: { section: string; filters: PermitFilters; setFilters: (v: PermitFilters) => void; creators: [string, string][]; expired?: boolean }) {
  return <div className="permit-filters ui-surface ui-filter-panel" aria-label={`Filtri ${section}`}>
    <label>Docente<input aria-label={`Docente ${section}`} placeholder="Cerca docente..." value={filters.teacher} onChange={e => setFilters({ ...filters, teacher: e.target.value })} /></label>
    <label>Inserito da<select aria-label={`Inserito da ${section}`} value={filters.creator} onChange={e => setFilters({ ...filters, creator: e.target.value })}><option value="">Tutti</option>{creators.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
    <label>Stato<select aria-label={`Stato ${section}`} value={filters.status} onChange={e => setFilters({ ...filters, status: e.target.value })}><option value="">Tutti</option><option value="complete">Già recuperati</option><option value="outstanding">Ancora da recuperare</option>{expired && <option value="expired">Scaduti</option>}</select></label>
    <button type="button" className="ui-button" onClick={() => setFilters(emptyPermitFilters())}>Cancella filtri</button>
  </div>;
}
const permitMatches = (filters: PermitFilters, name: string, author: Author | undefined, remaining: number, expired = false) =>
  norm(name).includes(norm(filters.teacher)) && (!filters.creator || creatorKey(author) === filters.creator) && (!filters.status || (filters.status === 'complete' ? remaining === 0 : filters.status === 'outstanding' ? remaining > 0 : remaining > 0 && expired));

function Permessi() {
  const [manual, setManual] = useState(false);
  const [manualHours, setManualHours] = useState("");
  const [editingManual, setEditingManual] = useState(false);
  const [permitFilters, setPermitFilters] = useState<PermitFilters>(emptyPermitFilters);
  const [manualFilters, setManualFilters] = useState<PermitFilters>(emptyPermitFilters);
  const [pdfError, setPdfError] = useState("");
  const [report, setReport] = useState<PermitPdfReport>();
  const [formOpen, setFormOpen] = useState(false);
  const formDialog = useRef<HTMLDivElement>(null);
  const formReturnFocus = useRef<HTMLElement | null>(null);
  const [permitPage, setPermitPage] = useState(1);
  const [sort, setSort] = useState<{ field: "date" | "requested" | "days"; ascending: boolean }>({ field: "date", ascending: false });
  const [data, setData] = useState<{ generation?: number; concurrency: Baseline; advances?: PermitAdvance[]; timetableVersions?: { effective: string | null; dataset: PermitContext }[]; dataset: PermitContext; closures?: Record<string, Record<string, number[]>>; closureSites?: Record<string, Record<string, Record<string, string | null>>>; permitAttachments?: AttachmentMap; permessi: Record<string, Record<string, number[]>>; permitRequests?: Record<string, Record<string, string>>; permitNotes?: Record<string, Record<string, string>>; manualPermitNotes?: Record<string, string>; manualPermitCreators?: Record<string, Author>; permitKinds?: Record<string, Record<string, AbsenceKind>>; permitCreators?: Record<string, Record<string, Author>>; recoveries?: Record<string, Record<string, import("./types").PermitRecovery>>; balances?: Record<string, { remaining: number; expired: number; eligible: number }>; manualPermits?: Record<string, { id: string; hours: number; recovered: number; remaining: number; recoveries: { date: string; h: number; key: string }[] }> }>();
  const [dayInput, setDayInput] = useState(italianDate(localDate(new Date())));
  const [requestedInput, setRequestedInput] = useState(italianDate(localDate(new Date())));
  const day = parseItalianDate(dayInput);
  const requestedOn = parseItalianDate(requestedInput);
  const invalidDates = !day || (!!requestedInput && !requestedOn);
  const [attachment, setAttachment] = useState<ImageDraft>();
  const [attachmentPending, setAttachmentPending] = useState(false);
  const [note, setNote] = useState("");
  const [newClassification, setNewClassification] = useState<AbsenceKind | undefined>(undefined);
  const permitClassification = newClassification === undefined ? (day && requestedOn ? (day === requestedOn ? "last_minute" : "planned") : null) : newClassification;
  const [editClassification, setEditClassification] = useState<AbsenceKind>(null);
  const [teacher, setTeacher] = useState("");
  const [query, setQuery] = useState("");
  const [suggestionIndex, setSuggestionIndex] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [recoverySlots, setRecoverySlots] = useState<(string | null)[]>([]);
  const [advanceCount, setAdvanceCount] = useState(0);
  useEffect(() => { setAttachment(undefined); }, [teacher, dayInput, manual]);
  const [original, setOriginal] = useState<{ day: string; id: string }>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  busyRef.current = busy;
  const editBaseline = useRef<Baseline | undefined>(undefined);
  const [conflict, setConflict] = useState(false);
  const { refresh, enter, invalidate, loading: refreshing, ready, loadError } = useQuietRefresh(
    () => api<NonNullable<typeof data>>("permessi"),
    next => setData(old => JSON.stringify(old) === JSON.stringify(next) ? old : next),
    busy || !!query || !!teacher || !!note || !!attachment || !!manualHours || !!original || selected.length > 0 || dayInput !== italianDate(localDate(new Date())) || requestedInput !== italianDate(localDate(new Date())), "permessi", false, "permessi",
  );
  useEffect(() => { void enter().catch(e => setError(String(e))); }, []);
  useEffect(() => { editBaseline.current = data?.concurrency; }, [original, editingManual]);
  const permitDataset = (date: string) => data?.timetableVersions?.filter(v => !v.effective || v.effective <= date).at(-1)?.dataset || data?.dataset;
  const teachingSites = (id: string, date: string) => permitDataset(date)?.sites[id] || [];
  const scheduled = (id: string, date: string, h: number) => {
    const weekday = ["dom", "lun", "mar", "mer", "gio", "ven", "sab"][new Date(date + "T12:00").getDay()];
    return !!permitDataset(date)?.hours[id]?.[weekday]?.includes(h);
  };
  const closed = (id: string, date: string, h: number) => {
    const site = data?.closureSites?.[date]?.[id]?.[String(h)];
    const closure = data?.closures?.[date];
    return site ? !!closure?.[site]?.includes(h) : !!closure?.centrale?.includes(h) && !!closure?.succursale?.includes(h);
  };
  const dailyMaximum = (id: string, date: string) => Math.floor(hours.filter(h => scheduled(id, date, h)).length / 2);
  const maximum = dailyMaximum(teacher, day);
  const overLimit = !!teacher && selected.length > maximum;
  const suggestions = query && !teacher
    ? Object.values((manual ? data?.dataset : permitDataset(day))?.teachers || {})
        .filter(t => ((!t.retired && !t.unavailable) || t.id === original?.id) && norm(teacherSearchText(t)).includes(norm(query)))
        .sort((a, b) => Number(!norm(a.name).startsWith(norm(query))) - Number(!norm(b.name).startsWith(norm(query))) || a.name.localeCompare(b.name))
        .slice(0, 6)
    : [];
  const selectTeacher = (id: string) => {
    setTeacher(id);
    setQuery(data?.dataset.teachers[id]?.name || id);
  };
  const reset = () => {
    setAttachment(undefined);
    setNote("");
    setManualHours("");
    setEditingManual(false);
    setDayInput(italianDate(localDate(new Date())));
    setRequestedInput(italianDate(localDate(new Date())));
    setOriginal(undefined);
    setTeacher("");
    setQuery("");
    setSelected([]);
    setRecoverySlots([]);
    setAdvanceCount(0);
    setEditClassification(null);
  };
  const openForm = () => { formReturnFocus.current = document.activeElement as HTMLElement; setFormOpen(true); };
  const closeForm = () => { if (busyRef.current) return; setFormOpen(false); reset(); setManual(false); setError(""); setConflict(false); };
  useEffect(() => {
    if (!formOpen) return;
    document.getElementById("permit-teacher")?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busyRef.current) { e.preventDefault(); closeForm(); }
      if (e.key === "Tab") {
        const nodes = Array.from(formDialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]') || []);
        const first = nodes[0], last = nodes.at(-1);
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("keydown", key); formReturnFocus.current?.focus(); };
  }, [formOpen]);
  const save = async (body: Parameters<typeof preconditions>[2], endpoint = "permessi") => {
    if (conflict || busy || !ready || attachmentPending) return;
    invalidate();
    setBusy(true);
    setError("");
    try {
      await api(endpoint, { ...body, expected: preconditions((original || editingManual) ? editBaseline.current : data?.concurrency, endpoint, body) });
      reset();
      setFormOpen(false);
      setManual(false);
      try { await refresh(); } catch { setError("Salvato. Impossibile aggiornare i dati: usa Riprova."); }
    } catch (e) {
      setError(String(e));
      if (e instanceof ApiError && e.status === 409) {
        setConflict(true);
        try { await refresh(); } catch { /* Keep entered values and the conflict until explicit reload. */ }
      }
    } finally {
      setBusy(false);
    }
  };
  const savedRecovery = original ? data?.recoveries?.[original.day]?.[original.id] : undefined;
  const linkedAdvances = (savedRecovery?.advances || []).map(a => ({ ...a, teacher: original!.id }));
  const availableAdvances = (data?.advances || []).filter(a => a.teacher === teacher && a.date <= day);
  const advanceChoices = [...linkedAdvances, ...availableAdvances];
  const chosenAdvances = advanceChoices.slice(0, advanceCount);
  const maxAdvances = Math.max(0, Math.min(advanceChoices.length, selected.length - (savedRecovery?.recoveries.length || 0) - recoverySlots.filter(v => v !== null).length));
  const invalidAdvances = !Number.isInteger(advanceCount) || advanceCount < 0 || advanceCount > maxAdvances || chosenAdvances.some(a => a.teacher !== teacher || a.date > day);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const allRecords = Object.entries(data?.permessi || {}).flatMap(([date, teachers]) =>
    Object.entries(teachers).map(([id, periods]) => {
      const recovery = data?.recoveries?.[date]?.[id];
      const author = data?.permitCreators?.[date]?.[id];
      const creator = author && typeof author !== "string" ? author.id || author.username : author || "unknown";
      return { date, id, periods, recovery, creator, author, requested: data?.permitRequests?.[date]?.[id] || "", days: recovery ? Math.round((Date.parse(recovery.deadline) - Date.parse(today)) / 86400000) : null };
    }),
  );
  const creators = [...new Map(allRecords.map(r => [r.creator, authorLabel(r.author)])).entries()].sort((a, b) => a[1].localeCompare(b[1], "it"));
  const records = allRecords.filter(r => permitMatches(permitFilters, data?.dataset.teachers[r.id]?.name || r.id, r.author, r.recovery?.remaining ?? r.periods.length, !!r.recovery?.expired)).sort((a, b) => {
    const left = a[sort.field], right = b[sort.field];
    const missing = (v: typeof left) => v === null || v === "";
    return Number(missing(left)) - Number(missing(right)) || (sort.ascending ? 1 : -1) * (typeof left === "number" && typeof right === "number" ? left - right : String(left).localeCompare(String(right))) || b.date.localeCompare(a.date) || (data?.dataset.teachers[a.id]?.name || a.id).localeCompare(data?.dataset.teachers[b.id]?.name || b.id);
  });
  const allManual = Object.entries(data?.manualPermits || {}).map(([id, p]) => ({ id, p, author: data?.manualPermitCreators?.[id] }));
  const manualCreators: [string, string][] = [...new Map(allManual.map(r => [creatorKey(r.author), authorLabel(r.author)])).entries()].sort((a, b) => a[1].localeCompare(b[1], 'it'));
  const manualRecords = allManual.filter(r => permitMatches(manualFilters, data?.dataset.teachers[r.id]?.name || r.id, r.author, r.p.remaining)).sort((a, b) => (data?.dataset.teachers[a.id]?.name || a.id).localeCompare(data?.dataset.teachers[b.id]?.name || b.id));
  const advancesByTeacher = new Map<string, PermitAdvance[]>();
  for (const advance of data?.advances || []) advancesByTeacher.set(advance.teacher, [...(advancesByTeacher.get(advance.teacher) || []), advance]);
  const advanceTeachers = [...advancesByTeacher].sort(([a], [b]) => (data?.dataset.teachers[a]?.name || a).localeCompare(data?.dataset.teachers[b]?.name || b, "it"));
  const permitPages = Math.max(1, Math.ceil(records.length / 25));
  const currentPermitPage = Math.min(permitPage, permitPages);
  const visibleRecords = records.slice((currentPermitPage - 1) * 25, currentPermitPage * 25);
  useEffect(() => { setPermitPage(currentPermitPage); }, [currentPermitPage]);
  const warning = (text: string) => <HourHelp text={text}>
    <svg className="warning-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 22 21H2Z" fill="none" stroke="currentColor" strokeWidth="2"/><path d="M12 9v5m0 3v1" stroke="currentColor" strokeWidth="2"/></svg>
  </HourHelp>;
  if (report) return <main className="stats-page stats-print-preview permit-report">
    <div className="stats-preview-actions"><strong>Anteprima report</strong><button onClick={() => window.print()}>Stampa / PDF</button><button onClick={() => setReport(undefined)}>Torna a Permessi</button><button onClick={() => generatePermessiPdf(report).save(`registro-permessi-${today}.pdf`)}>Genera PDF</button></div>
    <h1>Registro permessi</h1><p>Registro filtrato · {report.date}</p>
    {([['Permessi con data', ['Docente', 'Sede', 'Inserito da', 'Data permesso', 'Data richiesta', 'Ore', 'Scadenza', 'Dettaglio recuperi', 'Da recuperare'], report.permits], ['Saldi manuali', ['Docente', 'Inserito da', 'Ore totali', 'Ore recuperate', 'Dettaglio recuperi', 'Da recuperare'], report.balances]] as const).map(([title, headings, rows]) => <section key={title}><h2>{title}</h2><p>{title === "Permessi con data" ? report.permitFilters : report.balanceFilters}</p>{!rows.length ? <p>Nessun risultato.</p> : <table><thead><tr>{headings.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((row, i) => <tr key={i}>{[row.name, ...row.cells].map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody></table>}</section>)}
  </main>;
  return <div className="app ui-page permessi">
    <div className="loading-permit-status"><LoadingRegion pending={refreshing || busy} label={busy ? "Salvataggio…" : undefined} blocked={false} error={loadError ? (error || loadError) : undefined} retry={() => void refresh().catch(() => {})} /></div>
    {formOpen && <div className="entry-backdrop" onClick={e => { if (e.target === e.currentTarget) closeForm(); }}><div ref={formDialog} className="entry-dialog ui-page ui-surface permit-dialog" role="dialog" aria-modal="true" aria-labelledby="permit-dialog-title" aria-busy={busy}>
    <div className="entry-heading"><div><h2 id="permit-dialog-title">{manual ? (editingManual ? "Modifica saldo manuale" : "Aggiungi saldo manuale") : original ? "Modifica permesso" : "Aggiungi permesso"}</h2></div><button className="ui-button" type="button" aria-label="Chiudi inserimento" disabled={busy} onClick={closeForm}>×</button></div>
    {conflict && <div role="alert"><p>Il record è cambiato. I valori inseriti sono rimasti nel modulo.</p><button className="ui-button" onClick={async () => { try { await refresh(); reset(); setConflict(false); setError(""); } catch (e) { setError(String(e)); } }}>Ricarica valori salvati</button></div>}
    <form className="permit-form" onSubmit={e => { e.preventDefault(); if (manual) { if (teacher && Number.isInteger(Number(manualHours)) && Number(manualHours) > 0) void save({ id: teacher, hours: Number(manualHours), note, editing: editingManual }, "manual-permits"); return; } if (invalidDates || invalidAdvances || !teacher || !selected.length) return; void save({ day, id: teacher, requested_on: requestedOn || null, note, attachment, classification: original ? editClassification : permitClassification, hours: selected, ...(advanceCount || linkedAdvances.length ? { advances: chosenAdvances.map(({ date, key }) => ({ date, key })) } : {}), ...(original ? { original_day: original.day, original_id: original.id, manual_recoveries: recoverySlots.filter((v): v is string => v !== null) } : {}) }); }}>
      <label className="manual-permit-toggle"><input type="checkbox" checked={manual} disabled={busy} onChange={e => { reset(); setManual(e.target.checked); setError(""); }} />Saldo manuale senza data</label>
      <fieldset disabled={busy || !data}>
        <div className="ui-field permit-teacher">
          <label htmlFor="permit-teacher">Docente</label>
          <div className="sw">
            <input id="permit-teacher" disabled={editingManual} aria-label="Cerca docente" placeholder="Docente, es. ros" autoComplete="off" value={query}
              onChange={e => { setQuery(e.target.value); setTeacher(""); setSuggestionIndex(0); }}
              onKeyDown={e => {
                if (e.key === "Escape") { setQuery(""); setTeacher(""); }
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  setSuggestionIndex((suggestionIndex + (e.key === "ArrowDown" ? 1 : suggestions.length - 1)) % Math.max(1, suggestions.length));
                }
                if (e.key === "Enter" && suggestions[suggestionIndex]) { e.preventDefault(); selectTeacher(suggestions[suggestionIndex].id); }
              }} />
            {!!suggestions.length && <div className="sug">{suggestions.map((t, i) =>
              <button key={t.id} type="button" className={suggestionIndex === i ? "on" : ""} onClick={() => selectTeacher(t.id)}>{t.name}<small>docente</small></button>
            )}</div>}
          </div>
        </div>
        <label>Note (facoltative)<textarea aria-label="Note permesso" value={note} onChange={e => setNote(e.target.value)} /></label>
        {manual ? <>
          <label>Ore totali da recuperare<input aria-label="Ore totali da recuperare" type="number" min="1" step="1" required value={manualHours} onChange={e => setManualHours(e.target.value)} /></label>
          <p className="sub">Per ore pregresse senza registrazione giornaliera. Nessuna assenza in Supplenze e nessuna scadenza automatica. I recuperi RP scalano questo saldo.</p>
          {editingManual && <p className="sub">Il totale include le ore già recuperate: {data?.manualPermits?.[teacher]?.recovered ?? 0}.</p>}
        </> : <>
        <AttachmentField key={`${teacher}|${dayInput}|${manual}`} value={attachment} onPendingChange={setAttachmentPending} saved={original ? data?.permitAttachments?.[original.day]?.[original.id] : undefined} onChange={setAttachment} disabled={busy} />
        <ClassificationChoices value={original ? editClassification : permitClassification} onChange={original ? setEditClassification : setNewClassification} />
        <label>Data permesso<input required aria-label="Data permesso" type="text" inputMode="numeric" placeholder="gg/mm/aaaa" pattern="[0-9]{2}/[0-9]{2}/[0-9]{4}" value={dayInput} aria-invalid={!!dayInput && !day} onChange={e => { setDayInput(e.target.value); setNewClassification(undefined); }} /></label>
        <label>Data richiesta (facoltativa)<input aria-label="Data richiesta" type="text" inputMode="numeric" placeholder="gg/mm/aaaa" pattern="[0-9]{2}/[0-9]{2}/[0-9]{4}" value={requestedInput} aria-invalid={!!requestedInput && !requestedOn} onChange={e => { setRequestedInput(e.target.value); setNewClassification(undefined); }} /></label>
        <div className="ui-field"><span>Ore di permesso</span><div className="hrs permit-hours">{hours.map(h => <span className="permit-hour" key={h}>
          <button type="button" aria-label={`Permesso ${h}ª ora`} aria-pressed={selected.includes(h)} className={selected.includes(h) ? "on" : ""} onClick={() => setSelected(selected.includes(h) ? selected.filter(v => v !== h) : [...selected, h])}>{h}</button>
          {teacher && selected.includes(h) && (overLimit || !scheduled(teacher, day, h) || closed(teacher, day, h)) && warning([overLimit ? `Massimo giornaliero: ${maximum} ore di permesso; selezionate ${selected.length}.` : "", !scheduled(teacher, day, h) ? `${h}ª ora: nessuna attività prevista nell’orario per questa ora.` : "", closed(teacher, day, h) ? `${h}ª ora: sede chiusa.` : ""].filter(Boolean).join(" "))}
        </span>)}</div></div>

        {teacher && !!advanceChoices.length && <fieldset><legend>Anticipi permessi</legend><p className="sub">Ore disponibili: {availableAdvances.length} · Già collegate: {linkedAdvances.length}</p><label>Ore da applicare<input type="number" min="0" max={maxAdvances} step="1" value={advanceCount} onChange={e => setAdvanceCount(Number(e.target.value))} /></label>{invalidAdvances && <p role="alert">Verifica le ore e le date degli anticipi selezionati.</p>}<ul className="recovery-details">{chosenAdvances.map(a => <li key={a.date + a.key}>{italianDate(a.date)} · {a.h}ª ora{a.date > today ? " · programmata" : ""}</li>)}</ul><p className="sub">Da recuperare: {Math.max(0, selected.length - (savedRecovery?.recoveries.length || 0) - recoverySlots.filter(v => v !== null).length - advanceCount)} ore</p></fieldset>}

        {original && <fieldset><legend>Recuperi manuali</legend>
          {!!data?.recoveries?.[original.day]?.[original.id]?.recoveries.length && <ul className="recovery-details">{data.recoveries[original.day][original.id].recoveries.map(item => <li key={item.date + item.key}>Supplenza: {italianDate(item.date)} · {item.h}ª ora</li>)}</ul>}
          <p className="sub">Ogni casella rappresenta un’ora da recuperare, senza riferimento a una specifica ora di permesso.</p>
          {recoverySlots.map((value, i) => <div key={i}>
            <label><input type="checkbox" checked={value !== null} onChange={e => setRecoverySlots(slots => slots.map((v, j) => j === i ? (e.target.checked ? "" : null) : v))} /> Recuperata manualmente {i + 1}</label>
            {value !== null && <label>Nota recupero {i + 1}<textarea aria-label={`Nota recupero ${i + 1}`} required maxLength={2000} value={value} onChange={e => setRecoverySlots(slots => slots.map((v, j) => j === i ? e.target.value : v))} /></label>}
          </div>)}
        </fieldset>}
        <p className="sub">Massimo giornaliero: {maximum} ore · Selezionate: {selected.length}. Sono comprese tutte le attività in orario, inclusi POT e DIS.</p>
        </>}
        <button className="ui-button ui-button-primary permit-save" type="submit" disabled={attachmentPending || conflict || !teacher || (manual ? !Number.isInteger(Number(manualHours)) || Number(manualHours) < 1 : invalidDates || invalidAdvances || !selected.length)}>{busy ? <Loading label="Salvataggio…" reserve={manual ? "Salva saldo manuale" : "Salva permesso"} /> : manual ? "Salva saldo manuale" : "Salva permesso"}</button>
        {(original || editingManual) && <button className="ui-button" type="button" onClick={closeForm}>Annulla modifica</button>}
      </fieldset>
      <div className="permit-feedback" aria-live="polite">{!manual && invalidDates && <p role="alert">Inserisci date valide nel formato gg/mm/aaaa.</p>}{(error || (!manual && overLimit)) && <p role="alert">{error || `Superato il massimo giornaliero di ${maximum} ore di permesso.`}</p>}</div>
    </form>
    </div></div>}
    <main inert={!ready || busy || formOpen} className={"ui-content-page" + (!ready || busy ? " ui-loading-content" : "")}>
    <div className="stats-heading"><h1>Permessi</h1><div className="stats-actions"><button type="button" disabled={!ready || busy || (!allRecords.length && !Object.keys(data?.manualPermits || {}).length)} onClick={() => {
      try {
        setPdfError("");
        const permits = [...records].sort((a, b) => b.date.localeCompare(a.date) || (data?.dataset.teachers[a.id]?.name || a.id).localeCompare(data?.dataset.teachers[b.id]?.name || b.id)).map(r => ({
          name: data?.dataset.teachers[r.id]?.name || r.id,
          cells: [teachingSites(r.id, r.date).map(site => site === 'centrale' ? 'Centrale' : 'Succursale').join(', ') || '-', r.author ? authorLabel(r.author) : '-', italianDate(r.date), italianDate(r.requested) || '-', r.periods.map(h => `${h}ª`).join(', '), r.recovery ? italianDate(r.recovery.deadline) : '-', [...(r.recovery?.recoveries || []).map(item => `${italianDate(item.date)} · ${item.h}ª ora`), ...(r.recovery?.advances || []).map(item => `Anticipo · ${italianDate(item.date)} · ${item.h}ª ora`), ...(r.recovery?.manualRecoveries || []).map(note => `Recuperata manualmente · ${note}`)].join('\n') || '-', `${r.recovery?.remaining ?? r.periods.length}${r.recovery?.expired ? ' · Scadute' : ''}`],
        }));
        const balances = manualRecords.map(({ id, p, author }) => ({ name: data?.dataset.teachers[id]?.name || id, cells: [author ? authorLabel(author) : '-', String(p.hours), String(p.recovered), p.recoveries.map(item => `${italianDate(item.date)} · ${item.h}ª ora`).join('\n') || '-', String(p.remaining)] })).sort((a, b) => a.name.localeCompare(b.name));
        const describe = (f: PermitFilters, options: [string, string][]) => `Docente: ${f.teacher || 'Tutti'} · Inserito da: ${options.find(([id]) => id === f.creator)?.[1] || 'Tutti'} · Stato: ${{ complete: 'Già recuperati', outstanding: 'Ancora da recuperare', expired: 'Scaduti' }[f.status] || 'Tutti'}`;
        setReport({ date: italianDate(today), permits, balances, permitFilters: describe(permitFilters, creators), balanceFilters: describe(manualFilters, manualCreators) });
      } catch (e) { setPdfError(`Impossibile generare il report: ${String(e)}`); }
    }}>Stampa report</button></div></div>
    <p className="sub">Per i permessi con data, recupero entro due mesi dal permesso, scadenza inclusa. Le assegnazioni RP future riservano già le ore e sono elencate per data.</p>

    {pdfError && <p className="ui-notice ui-notice-error" role="alert">{pdfError}</p>}
    <div className="ui-actions"><button className="ui-button ui-button-primary" type="button" disabled={!ready || busy} onClick={() => { reset(); setManual(false); setError(""); openForm(); }}>+ Aggiungi permesso</button></div>
    <h2>Permessi con data</h2><PermitFilterControls section="permessi con data" filters={permitFilters} setFilters={v => { setPermitFilters(v); setPermitPage(1); }} creators={creators} expired />{!records.length && <p>Nessun permesso corrisponde ai filtri.</p>}
    <div className="ui-surface permit-table"><table className="ui-table"><thead><tr><th>Docente</th><th>Sede lezioni</th><th>Inserito da</th>{([ ["date", "Data permesso"], ["requested", "Data richiesta"] ] as const).map(([field, title]) => <th key={field} aria-sort={sort.field === field ? (sort.ascending ? "ascending" : "descending") : "none"}><button className="lk" onClick={() => { setSort({ field, ascending: sort.field === field ? !sort.ascending : false }); setPermitPage(1); }}>{title}{sort.field === field ? (sort.ascending ? " ↑" : " ↓") : " ↕"}</button></th>)}<th>Dettaglio recuperi</th><th aria-sort={sort.field === "days" ? (sort.ascending ? "ascending" : "descending") : "none"}><button className="lk" onClick={() => { setSort({ field: "days", ascending: sort.field === "days" ? !sort.ascending : true }); setPermitPage(1); }}>Ore da recuperare{sort.field === "days" ? (sort.ascending ? " ↑" : " ↓") : " ↕"}</button></th><th>Azioni</th></tr></thead>
      <tbody>{visibleRecords.map(r => <tr key={r.date + r.id} className={(r.recovery?.remaining ?? r.periods.length) === 0 ? "permit-complete" : `permit-outstanding${r.days !== null && r.days < 30 ? " permit-urgent" : ""}`}>
        <td><span className="permit-name">{data?.dataset.teachers[r.id]?.name || r.id}</span><RecordInfo text={data?.permitNotes?.[r.date]?.[r.id]} links={[{ label: "Apri allegato permesso", id: data?.permitAttachments?.[r.date]?.[r.id] }]} /></td>
        <td>{teachingSites(r.id, r.date).length ? teachingSites(r.id, r.date).map(campusTag) : '—'}</td>
        <td>{data?.permitCreators?.[r.date]?.[r.id] ? <span className="author-name" title={authorLabel(data.permitCreators[r.date][r.id], true)}>{authorLabel(data.permitCreators[r.date][r.id])}</span> : '—'}</td><td><div>{r.date.split("-").reverse().join("/")}</div><div>Ore: {r.periods.map(h => <span className="permit-period" key={h}>{h}ª{(r.periods.length > dailyMaximum(r.id, r.date) || !scheduled(r.id, r.date, h) || closed(r.id, r.date, h)) && warning([r.periods.length > dailyMaximum(r.id, r.date) ? "Superato il massimo giornaliero di ore di permesso." : "", !scheduled(r.id, r.date, h) ? `${h}ª ora: nessuna attività prevista nell’orario per questa ora` : "", closed(r.id, r.date, h) ? `${h}ª ora: sede chiusa.` : ""].filter(Boolean).join(" "))}</span>)}</div></td>
        <td>{data?.permitRequests?.[r.date]?.[r.id]?.split("-").reverse().join("/") || "—"}</td>

        <td>{r.recovery && (r.recovery.recoveries.length > 0 || (r.recovery.manualRecoveries?.length ?? 0) > 0 || (r.recovery.advances?.length ?? 0) > 0) ? <ul className="recovery-details">{r.recovery.recoveries.map(item => <li key={item.date + item.key}>{item.date.split("-").reverse().join("/")} · {item.h}ª ora</li>)}{r.recovery.advances?.map(item => <li key={`advance-${item.date}-${item.key}`}>Anticipo · {italianDate(item.date)} · {item.h}ª ora</li>)}{r.recovery.manualRecoveries?.map((note, i) => <li key={`manual-${i}`}>Recuperata manualmente · {note}</li>)}</ul> : "—"}</td>
        <td title={r.recovery ? `Scadenza: ${italianDate(r.recovery.deadline)}` : undefined}><span className="permit-remaining">{r.recovery?.remaining ?? r.periods.length}</span>{r.days !== null && (r.recovery?.remaining ?? r.periods.length) > 0 && <span className="permit-deadline"> {r.days < 0 ? `(scaduto da ${-r.days} giorni)` : `(${r.days} giorni rimanenti)`}</span>}{r.recovery?.expired && <strong className="permit-expired">Scadute</strong>}</td>
        <td className="permit-actions"><button className="lk" aria-label={`Modifica permesso di ${data?.dataset.teachers[r.id]?.name || r.id}`} title="Modifica permesso" disabled={busy} onClick={() => { setAttachment(undefined); setManual(false); setEditingManual(false); setDayInput(italianDate(r.date)); setRequestedInput(italianDate(data?.permitRequests?.[r.date]?.[r.id] || "")); selectTeacher(r.id); setSelected(r.periods); setRecoverySlots([...(r.recovery?.manualRecoveries || []), ...Array(Math.max(0, r.recovery?.remaining ?? r.periods.length)).fill(null)]); setNote(data?.permitNotes?.[r.date]?.[r.id] || ""); setEditClassification(data?.permitKinds?.[r.date]?.[r.id] || null); setOriginal({ day: r.date, id: r.id }); setAdvanceCount(r.recovery?.advances?.length || 0); setError(""); openForm(); }}><svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15Z" fill="none" stroke="currentColor" strokeWidth="1.6"/></svg></button>
        <button className="x" aria-label={`Rimuovi permesso di ${data?.dataset.teachers[r.id]?.name || r.id}`} title="Rimuovi permesso" disabled={busy} onClick={() => { if (window.confirm(`Eliminare il permesso di ${data?.dataset.teachers[r.id]?.name || r.id} del ${italianDate(r.date)}?`)) void save({ day: r.date, id: r.id, hours: null }); }}>×</button></td>
      </tr>)}</tbody></table></div>
    <nav className="ui-actions" aria-label="Pagine permessi">
      <button className="ui-button" disabled={busy || currentPermitPage === 1} onClick={() => setPermitPage(p => p - 1)}>Precedente</button>
      <span className="sub" role="status">Pagina {currentPermitPage} di {permitPages} · {records.length} permessi</span>
      <button className="ui-button" disabled={busy || currentPermitPage === permitPages} onClick={() => setPermitPage(p => p + 1)}>Successiva</button>
    </nav>
    {!!Object.keys(data?.manualPermits || {}).length && <section className="manual-permits">
      <h2>Saldi manuali</h2>
      <p className="sub">Ore pregresse senza data e senza scadenza automatica.</p><PermitFilterControls section="saldi manuali" filters={manualFilters} setFilters={setManualFilters} creators={manualCreators} /><p role="status">{manualRecords.length} saldi</p>{!manualRecords.length && <p>Nessun saldo corrisponde ai filtri.</p>}
      <div className="ui-surface permit-table"><table className="ui-table"><thead><tr>{["Docente", "Inserito da", "Ore totali", "Ore recuperate", "Dettaglio recuperi", "Ore da recuperare", "Azioni"].map(title => <th key={title}>{title}</th>)}</tr></thead><tbody>
      {manualRecords.map(({ id, p, author }) => <tr key={id} className={p.remaining > 0 ? "permit-outstanding" : "permit-complete"}>
        <td><span className="permit-name">{data?.dataset.teachers[id]?.name || id}</span><RecordInfo text={data?.manualPermitNotes?.[id]} /></td><td>{author ? authorLabel(author) : "—"}</td><td>{p.hours}</td><td>{p.recovered}</td>
        <td>{p.recoveries.length ? <ul className="recovery-details">{p.recoveries.map(item => <li key={item.date + item.key}>{italianDate(item.date)} · {item.h}ª ora</li>)}</ul> : "—"}</td>
        <td><span className="permit-remaining">{p.remaining}</span></td>
        <td className="permit-actions"><button className="lk" disabled={busy} aria-label={`Modifica saldo manuale di ${data?.dataset.teachers[id]?.name || id}`} onClick={() => { reset(); setManual(true); selectTeacher(id); setManualHours(String(p.hours)); setNote(data?.manualPermitNotes?.[id] || ""); setEditingManual(true); setError(""); openForm(); }}><svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15Z" fill="none" stroke="currentColor" strokeWidth="1.6"/></svg></button>
        <button className="x" disabled={busy} aria-label={`Rimuovi saldo manuale di ${data?.dataset.teachers[id]?.name || id}`} onClick={() => { if (window.confirm(`Eliminare il saldo manuale di ${data?.dataset.teachers[id]?.name || id}?`)) void save({ id, hours: null }, "manual-permits"); }}>×</button></td>
      </tr>)}</tbody></table></div>
    </section>}

    {data && <section className="manual-permits"><h2>Anticipi permessi</h2><p className="sub">Ore disponibili per futuri permessi, condivise tra le sedi.</p>{advanceTeachers.length ? <div className="ui-surface ui-table-scroll"><table className="ui-table"><thead><tr><th>Docente</th><th>Ore disponibili</th><th>Dettaglio supplenze</th></tr></thead><tbody>{advanceTeachers.map(([teacherId, advances]) => <tr key={teacherId}><td>{data.dataset.teachers[teacherId]?.name || teacherId}</td><td>{advances.length}</td><td><ul className="recovery-details">{advances.map(a => <li key={a.date + a.key}>{italianDate(a.date)} · {a.h}ª ora{a.date > today ? " · programmata" : ""}</li>)}</ul></td></tr>)}</tbody></table></div> : <p>Nessun anticipo disponibile.</p>}</section>}

    </main>
  </div>;
}

function Configuration() {
  const [hourSummary, setHourSummary] = useState('Caricamento…');
  const [receptionSummary, setReceptionSummary] = useState('Ricevimenti: caricamento…');
  const [connectionSummary, setConnectionSummary] = useState('Caricamento…');
  const [scheduleSummary, setScheduleSummary] = useState('Caricamento…');
  const [backupRevision, setBackupRevision] = useState(0);
  const [archiveBusy, setArchiveBusy] = useState(false);
  const archiveRunning = useRef(false);
  const [archiveError, setArchiveError] = useState('');
  const [archiveMessage, setArchiveMessage] = useState('');
  const [data, setData] = useState<{ teacherCount: number; classCount: number; warnings: string[] }>(),
    [error, setError] = useState("");
  const { refresh, ready: settingsReady, loadError: settingsError } = useQuietRefresh(
    () => api<{ teacherCount: number; classCount: number; warnings: string[] }>("settings/overview"), setData, archiveBusy, 'settings-overview', true,
  );
  useEffect(() => { void refresh().catch(() => {}); }, []);
  const upload = async (file: File | undefined, target: string) => {
    if (!file || archiveRunning.current || !settingsReady) return;
    archiveRunning.current = true; setArchiveBusy(true);
    setArchiveError(''); setArchiveMessage('');
    try {
      let content = JSON.parse(await file.text());
      if (target === 'import') {
        const preview = await api<{ generation: number; overrides: { teacher: string; review: boolean }[] }>('import/preview', content);
        content = { ...content, _generation: preview.generation };
        const review = preview.overrides.filter(r => r.review);
        if (!window.confirm(`Ripristinare l’archivio ${file.name}? I dati attuali verranno sostituiti. ${review.length} modifiche manuali richiedono verifica${review.length ? ': ' + [...new Set(review.map(r => r.teacher))].join(', ') : ''}. Le modifiche incompatibili useranno le ore importate fino alla verifica.`)) return;
      }
      await api(target, content);
      setBackupRevision(value => value + 1); setArchiveMessage('Archivio ripristinato.');
      try { await refresh(); } catch { setArchiveError('Archivio ripristinato. Impossibile aggiornare i dati: usa Riprova.'); }
    } catch (e) {
      setArchiveError(String(e));
    } finally { archiveRunning.current = false; setArchiveBusy(false); }
  };
  const exportData = async () => {
    if (archiveRunning.current || !settingsReady) return;
    archiveRunning.current = true; setArchiveBusy(true);
    setArchiveError(''); setArchiveMessage('');
    try {
      const b = await api("export");
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(b, null, 2)], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "supplenze-salvate.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setArchiveError(String(e));
    } finally { archiveRunning.current = false; setArchiveBusy(false); }
  };
  return <section className="ui-page settings">
    <h1>Configurazione</h1>
    <p className="settings-intro settings-muted">Configurazione, collegamenti e gestione dei dati.</p>
    <LoadingRegion pending={archiveBusy} label={archiveBusy ? "Elaborazione dati…" : undefined} blocked={false} error={settingsError} retry={() => void refresh().catch(() => {})} />
    <fieldset className="settings-permissions" disabled={archiveBusy || !settingsReady}>
    <SettingsGroup title="Orari e ricevimenti" description="Importa e verifica gli impegni settimanali." status={[data ? `${data.teacherCount} docenti · ${data.classCount} classi` : error ? 'Orario non disponibile' : 'Caricamento…', receptionSummary].join(' · ')}>
      <TimetableImport api={api} onImported={() => { void refresh().catch(() => {}); setBackupRevision(value => value + 1); }} />
      {error && <p className="ui-notice ui-notice-error" role="alert">{error}</p>}
      {!!data?.warnings?.length && <details className="settings-disclosure"><summary>{data.warnings.length} anomalie da verificare</summary><pre className="settings-pre">{JSON.stringify(data.warnings, null, 2)}</pre></details>}
      <ReceptionImport api={api} onSummary={setReceptionSummary} revision={backupRevision} onImported={() => setBackupRevision(value => value + 1)} />
    </SettingsGroup>
    <SettingsGroup title="Regole supplenze" description="Impostazioni per l’assegnazione delle supplenze." status="">
      <RecoverySettings api={api} revision={backupRevision} />
      <PotSettings api={api} revision={backupRevision} />
    </SettingsGroup>
    <SettingsGroup title="Tipi di ora" description="Disponibilità, visibilità e famiglie dei tipi di ora." status={hourSummary}>
      <HourTypes api={api} onSummary={setHourSummary} revision={`${backupRevision}:${JSON.stringify(data)}`} />
    </SettingsGroup>
    <PaidBudgetSettings api={api} revision={backupRevision} />
    <SettingsGroup title="Collegamenti" description="Importazione delle assenze da Google Forms." status={connectionSummary}>
      <SheetsSettings api={api} onSummary={setConnectionSummary} revision={backupRevision} />
    </SettingsGroup>
    <SettingsGroup title="Pubblicazione" description="Aggiornamento automatico del sito pubblico." status={scheduleSummary}>
      <PublicationSchedule api={api} onSummary={setScheduleSummary} />
    </SettingsGroup>
    <SettingsGroup title="Dati e backup" description="Esporta i dati o ripristina un archivio salvato." status="">
      <section className="settings-subsection" aria-label="Archivio JSON">
        <h2>Archivio JSON</h2>
        <p className="settings-muted">Esporta i dati portabili oppure sostituiscili con un archivio JSON. <Link to="/amministrazione/backup">Gestisci i backup</Link>.</p>
        <div className="ui-actions"><button className="ui-button" onClick={() => void exportData()}>Esporta supplenze</button>
          <label className="ui-field">Archivio da ripristinare<input type="file" accept=".json,application/json" onChange={e => void upload(e.target.files?.[0], "import")} /></label>
        </div>
        {archiveMessage && <p className="ui-notice" role="status">{archiveMessage}</p>}
        {archiveError && <p className="ui-notice ui-notice-error" role="alert">{archiveError}</p>}
      </section>
    </SettingsGroup>
    </fieldset>
  </section>;
}
function BackupManagementPage() {
  const [data, setData] = useState<BackupManagement>();
  const [schedule, setSchedule] = useState<BackupManagement['schedule']>({ frequency: 'disabled', time: '18:00', weekday: 0 });
  const [target, setTarget] = useState('');
  const [retention, setRetention] = useState({ daily: 7, weekly: 4, monthly: 12, perDay: 1 });
  const [preview, setPreview] = useState<{ token: string; delete: { filename: string; created_at: string; size: number }[] }>();
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [feedbackSection, setFeedbackSection] = useState<'page' | 'target' | 'schedule' | 'retention'>('page');
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [, setSummary] = useState('');
  const refresh = async (keepDraft = false) => {
    const value = await api<BackupManagement>('backup-management');
    setData(value);
    if (!keepDraft) {
      setSchedule(value.schedule.frequency === 'disabled' ? { ...value.schedule, frequency: 'daily', enabled: value.legacyStartup } : { ...value.schedule, enabled: value.schedule.enabled ?? true });
      setTarget(value.targetGb == null ? '' : String(value.targetGb));
      setRetention({ daily: 7, weekly: 4, monthly: 12, ...value.retention, perDay: value.retention?.perDay ?? 1 });
    }
  };
  useEffect(() => { void refresh().catch(e => setError(String(e))); }, []);
  const save = async (endpoint: string, value: unknown) => {
    setFeedbackSection(endpoint === 'backup-management/target' ? 'target' : 'schedule');
    setBusy(true); setError(''); setMessage('');
    try { await api(endpoint, value); setMessage('Impostazioni salvate.'); try { await refresh(true); } catch { setError('Impostazioni salvate. Impossibile aggiornare la pagina.'); } window.dispatchEvent(new Event('backup-management-updated')); return true; }
    catch (e) { setError(String(e)); return false; }
    finally { setBusy(false); }
  };
  const previewRetention = async () => {
    setFeedbackSection('retention');
    setBusy(true); setError(''); setMessage(''); setPreview(undefined);
    try { setPreview(await api('backups/retention/preview', retention)); }
    catch (e) { setError(String(e)); }
    finally { setBusy(false); }
  };
  const applyRetention = async () => {
    if (!preview) return;
    setFeedbackSection('retention');
    setBusy(true); setError(''); setMessage('');
    try {
      const result = await api<{ deleted: number }>('backups/retention', { policy: retention, token: preview.token, confirm: true });
      setPreview(undefined); setRevision(value => value + 1);
      try { await refresh(true); } catch { setError('Ritenzione salvata. Impossibile aggiornare la pagina.'); }
      setMessage(result.deleted ? `Conservazione salvata. Eliminati ${result.deleted} backup.` : 'Conservazione salvata.');
      window.dispatchEvent(new Event('backup-management-updated'));
    } catch (e) { setPreview(undefined); setError(String(e)); }
    finally { setBusy(false); }
  };
  const size = (bytes: number) => bytes < 1000 ? `${bytes} B` : bytes < 1_000_000 ? `${(bytes / 1000).toFixed(1)} KB` : bytes < 1_000_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${(bytes / 1_000_000_000).toFixed(2)} GB`;
  const warning = data ? backupWarning(data) : '';
  const feedback = (section: typeof feedbackSection) => feedbackSection === section && <>{error && <p className="ui-notice ui-notice-error" role="alert">{error}</p>}{message && <p className="ui-notice" role="status">{message}</p>}</>;
  return <AdministrationLayout backups><section className="ui-page settings">
    <h1>Gestione backup</h1>
    <p className="settings-intro settings-muted">Controlla lo spazio e gestisci i backup.</p>
    {feedback('page')}
    {!data ? <Loading /> : <>
      <SettingsGroup title="Spazio di archiviazione" description="Il limite è un avviso e non elimina né blocca i backup." status={warning || (data.usage ? `${size(data.usage.totalBytes)} occupati` : 'Non disponibile')}>
        {data.usage ? <div className="backup-usage">
          <h3>Uso totale: {size(data.usage.totalBytes)}</h3>
          <p>Spazio nella cartella backup configurata.</p>
          <div className="backup-usage-bar" role="img" aria-label={`Database ${size(data.usage.databaseBytes)}, applicazione ${size(data.usage.deploymentBytes)}, Google Drive non collegato`}>
            <span className="backup-usage-database" style={{ width: `${data.usage.totalBytes ? data.usage.databaseBytes / data.usage.totalBytes * 100 : 0}%` }} />
            <span className="backup-usage-application" style={{ width: `${data.usage.totalBytes ? data.usage.deploymentBytes / data.usage.totalBytes * 100 : 0}%` }} />
          </div>
          <ul className="backup-usage-legend"><li><span className="backup-usage-key backup-usage-database" />Database: {size(data.usage.databaseBytes)}</li><li><span className="backup-usage-key backup-usage-application" />Applicazione: {size(data.usage.deploymentBytes)}</li><li>Google Drive: non collegato</li></ul>
          <p>Spazio libero sul disco: <strong>{data.usage.freeBytes == null ? 'non disponibile' : size(data.usage.freeBytes)}</strong></p>
        </div> : <p>Spazio dei backup non disponibile.</p>}
        <form onSubmit={e => { e.preventDefault(); void save('backup-management/target', { targetGb: target === '' ? null : Number(target) }); }}>
          <label className="ui-field">Limite di avviso (GB, facoltativo)<input type="number" min="0.01" step="0.01" value={target} onChange={e => setTarget(e.target.value)} /></label>
          <button className="ui-button" disabled={busy}>Salva limite</button>
        </form>
        {feedback('target')}
      </SettingsGroup>
      <SettingsGroup title="Backup del database" description="Supplenze, permessi, orari e altri dati scolastici." status={data.usage ? size(data.usage.databaseBytes) : 'Spazio non disponibile'}>
        <label className="backup-switch"><input type="checkbox" role="switch" checked={!!schedule.enabled} disabled={busy} onChange={e => {
          const previous = schedule; const next = { ...schedule, enabled: e.target.checked };
          setSchedule(next); void save('backup-management', next).then(ok => { if (!ok) setSchedule(previous); });
        }} /> Backup automatici</label>
        <p>Restano disponibili i backup manuali e le copie di sicurezza create prima di importazioni o ripristini.</p>
        <h3>Programmazione</h3>
        <p>{data.status.last_success ? `Ultimo backup programmato: ${new Date(data.status.last_success).toLocaleString('it-IT')}` : 'Nessun backup programmato eseguito.'}</p>
        {data.legacyStartup && <p>Attualmente viene creato un backup all’avvio. Salvando una programmazione questa impostazione viene sostituita.</p>}
        {data.status.last_error && <p className="ui-notice ui-notice-error" role="alert">Ultimo tentativo non riuscito: {data.status.last_error}</p>}
        <form onSubmit={e => { e.preventDefault(); void save('backup-management', schedule); }}>
          <label className="ui-field">Frequenza<select disabled={!schedule.enabled} value={schedule.frequency} onChange={e => setSchedule({ ...schedule, frequency: e.target.value as BackupManagement['schedule']['frequency'] })}><option value="daily">Ogni giorno</option><option value="weekly">Ogni settimana</option></select></label>
          {schedule.frequency === 'weekly' && <label className="ui-field">Giorno<select value={schedule.weekday} onChange={e => setSchedule({ ...schedule, weekday: Number(e.target.value) })}>{['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'].map((day, i) => <option value={i} key={day}>{day}</option>)}</select></label>}
          <label className="ui-field">Ora<input type="time" required disabled={!schedule.enabled} value={schedule.time} onChange={e => setSchedule({ ...schedule, time: e.target.value })} /></label>
          <button className="ui-button" disabled={busy || !schedule.enabled}>Salva programmazione</button>
        </form>
        {feedback('schedule')}
        <section className="settings-subsection"><h3>Ritenzione</h3>
          <p>Conserva i backup più recenti per ogni giorno selezionato e il più recente per ogni settimana e mese. Il più recente in assoluto rimane sempre.</p>
          {!data.retention && data.legacyRetention && <p>Ora sono conservati i backup degli ultimi {data.legacyRetention.days} giorni e almeno gli ultimi {data.legacyRetention.count}. La nuova ritenzione entrerà in vigore dopo il salvataggio.</p>}
          <form onSubmit={e => { e.preventDefault(); void previewRetention(); }} className="backup-retention-form">
            {([['daily', 'Giorni'], ['perDay', 'Backup per giorno'], ['weekly', 'Settimanali'], ['monthly', 'Mensili']] as const).map(([key, label]) => <label className="ui-field" key={key}>{label}<input type="number" min={key === 'perDay' ? 1 : 0} max="1000" required disabled={busy} value={retention[key]} onChange={e => { setRetention({ ...retention, [key]: Number(e.target.value) }); setPreview(undefined); }} /></label>)}
            <button className="ui-button" disabled={busy}>Controlla modifiche</button>
          </form>
          {feedback('retention')}
          {preview && <div className="backup-retention-preview" role="status">
            <p>{preview.delete.length ? `Saranno eliminati definitivamente ${preview.delete.length} backup:` : 'Nessun backup sarà eliminato.'}</p>
            {!!preview.delete.length && <ul>{preview.delete.map(item => <li key={item.filename}>{new Date(item.created_at).toLocaleString('it-IT')} · {size(item.size)} · {item.filename}</li>)}</ul>}
            <div className="ui-actions"><button className={`ui-button ${preview.delete.length ? 'ui-button-danger' : 'ui-button-primary'}`} disabled={busy} onClick={() => void applyRetention()}>{preview.delete.length ? 'Conferma ed elimina' : 'Salva ritenzione'}</button><button className="ui-button" onClick={() => setPreview(undefined)} disabled={busy}>Annulla</button></div>
          </div>}
        </section>
      <BackupSection revision={revision} onSummary={setSummary} onPendingChange={setBusy} onRestored={() => setRevision(value => value + 1)} onChanged={() => { setPreview(undefined); void refresh(true).catch(() => {}); window.dispatchEvent(new Event('backup-management-updated')); }} />
      </SettingsGroup>
      <SettingsGroup title="Backup dell'applicazione" description="Dati scolastici, account e configurazione. Gestiti dagli amministratori del server." status={data.usage ? `${data.usage.deploymentCount} backup · ${size(data.usage.deploymentBytes)}` : 'Non disponibili'}>
        <p>{data.usage?.deploymentLatest ? `Ultimo: ${new Date(data.usage.deploymentLatest * 1000).toLocaleString('it-IT')}` : 'Data dell’ultimo backup non disponibile.'}</p>
      </SettingsGroup>
      <SettingsGroup title="Google Drive" description="Backup fuori sede" status="Non ancora disponibile"><label className="backup-switch"><input type="checkbox" role="switch" disabled /> Backup automatici</label><p>Google Drive non è ancora disponibile.</p></SettingsGroup>
    </>}
  </section></AdministrationLayout>;
}

function Settings() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  return <section className="ui-page settings">
    <h1>Impostazioni</h1>
    <SettingsGroup title="Aspetto" description="Scegli il tema dell’interfaccia." status={theme === 'dark' ? 'Scuro' : 'Chiaro'}>
      <div className="ui-actions"><button className="ui-button" aria-pressed={theme === 'dark'} onClick={() => { const next = theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = next; setTheme(next); }}>Chiaro / scuro</button></div>
    </SettingsGroup>
    <p className="settings-muted">Build dell’interfaccia in uso: <time dateTime={builtAt}>{new Date(builtAt).toLocaleString('it-IT', { timeZone: 'Europe/Rome', timeZoneName: 'short' })}</time></p>
  </section>;
}
function Shell() {
  const { pathname } = useLocation();
  const account = useAccount();
  const operational = !!account?.campuses.length;
  const requested = screenFor(pathname);
  const available = requested.path === '/amministrazione/account' ? account?.admin : requested.path === '/settings' ? account?.admin || operational : operational;
  const tab = available ? requested : account?.admin ? TABS[TABS.length - 1] : TABS[0];
  const inboxStatus = useInboxStatus(api, operational);
  const hasAccess = operational || account?.admin;
  return (
    <div className="shell">
      <TopBar current={tab.path} pending={inboxStatus.pending} />
      {operational && <InboxNotice count={inboxStatus.pending} />}
      {!hasAccess ? <section className="ui-page"><h1>Nessun accesso assegnato</h1><p>Contatta un amministratore per ottenere i permessi.</p></section> : tab.path === "/amministrazione/account" ? pathname === "/amministrazione/docenti" ? <Staffing /> : pathname === "/amministrazione/backup" ? <BackupManagementPage /> : pathname === "/amministrazione/configurazione" ? <AdministrationLayout configuration><Configuration /></AdministrationLayout> : pathname === "/amministrazione/scuola" ? <AdministrationLayout school><SchoolClosures api={api} /></AdministrationLayout> : <Administration /> : tab.path === "/" ? (
        <Supplenze />
      ) : tab.path === "/permessi" ? (
        <Permessi />
      ) : tab.path === "/banca-ore" ? (
        <PaidHours api={api} />
      ) : tab.path === "/orari" ? (
        <TeacherTimetables api={api} />
      ) : tab.path === "/inbox" ? (
        <AbsenceInbox api={api} />
      ) : tab.path === "/settings" ? (
        <Settings />
      ) : tab.path === "/stats" ? (
        <Stats />
      ) : (
        <Stub label={tab.label} />
      )}
      {tab.path === "/settings" && (
        <footer className="credits">Sviluppato da Agentic Fabs</footer>
      )}
    </div>
  );
}
function App() {
  const [testing, setTesting] = useState(true);
  useEffect(() => {
    const refresh = () => {
      void api<{ testing: boolean }>('environment')
        .then(data => setTesting(data.testing !== false))
        .catch(() => setTesting(true));
    };
    refresh();
    const timer = setInterval(refresh, 15000);
    return () => clearInterval(timer);
  }, []);
  return (
    <HashRouter>
      {testing && <div className="testing-ribbon" role="status">TESTING</div>}
      {window.location.pathname === '/docenti' ? <TeacherPortal /> : window.location.pathname === '/display' ? <Display /> : <Auth><Shell /></Auth>}
    </HashRouter>
  );
}
function Supplenze() {
  const account = useAccount();
  const canAssign = (site: string | null | undefined) => !!account && account.campuses.includes(site as "centrale" | "succursale");
  const [day, setDay] = useState(() => schoolDate(new Date())),
    [month, setMonth] = useState(
      () => new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, 1),
    );
  const [data, setData] = useState<Data>(),
    [error, setError] = useState(""),
    [query, setQuery] = useState(""),
    [kind, setKind] = useState<"abs" | "dis">("abs"),
    [wholeDay, setWholeDay] = useState(true),
    [entryHours, setEntryHours] = useState<number[]>([]),
    [classificationOverride, setClassification] = useState<AbsenceKind | undefined>(undefined),
    [chosen, setChosen] = useState<{ id: string; label: string; group: "abs" | "dis" | "cf" }>(),
    [editingKind, setEditingKind] = useState<string>(),
    [absenceNote, setAbsenceNote] = useState(""),
    [entryNote, setEntryNote] = useState(""),
    [site, setSite] = useState<string>(account?.campuses[0] || "centrale"),
    [filter, setFilter] = useState(() => {
      try {
        const saved = localStorage.getItem("supplenze-campus");
        return saved === "centrale" || saved === "succursale" ? saved : "all";
      } catch { return "all"; }
    }),
    [open, setOpen] = useState<Row>(),
    [cands, setCands] = useState<Candidate[]>([]),
    [busy, setBusy] = useState(false),
    [selected, setSelected] = useState(0);
  const classification = classificationOverride === undefined ? (day === localDate(new Date()) ? "last_minute" : "planned") : classificationOverride;
  const [entryOpen, setEntryOpen] = useState(false);
  const [entrySuccess, setEntrySuccess] = useState("");
  const entryTrigger = useRef<HTMLButtonElement>(null);
  const entryDialog = useRef<HTMLDivElement>(null);
  const clearEntry = () => { setQuery(""); setChosen(undefined); setSelected(0); setEntryNote(""); setEntryAttachment(undefined); setEntrySuccess(""); };
  const closeEntry = () => { setEntryOpen(false); clearEntry(); };
  useEffect(() => {
    if (!entryOpen) return;
    document.getElementById("q")?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); closeEntry(); }
      if (e.key === "Tab") {
        const nodes = Array.from(entryDialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]') || []);
        const first = nodes[0], last = nodes.at(-1);
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("keydown", key); entryTrigger.current?.focus(); };
  }, [entryOpen]);
  const [entryAttachment, setEntryAttachment] = useState<ImageDraft>();
  const [attachmentPending, setAttachmentPending] = useState(false);
  const [editAttachment, setEditAttachment] = useState<ImageDraft>();
  const [editingDis, setEditingDis] = useState<string>();
  const [disTeacher, setDisTeacher] = useState<string>();
  useEffect(() => {
    if (disTeacher && data && !Object.hasOwn(data.state.dis[day] || {}, disTeacher) && !Object.hasOwn(data.autoDis?.[day] || {}, disTeacher)) {
      setDisTeacher(undefined);
      setEditingDis(undefined);
      setEditAttachment(undefined);
    }
  }, [data, day, disTeacher]);
  const adding = useRef(false);
  const focusAfterAdd = useRef(false);
  useEffect(() => {
    if (!busy && !chosen && focusAfterAdd.current) {
      document.getElementById("q")?.focus();
      focusAfterAdd.current = false;
    }
  }, [busy, chosen]);
  const [loadedDay, setLoadedDay] = useState("");
  const candidateRequest = useRef(0);
  const candidateBaseline = useRef<Baseline | undefined>(undefined);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [consultation, setConsultation] = useState<{ h: number; sede: string | null }>();
  const consultationTrigger = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    ++candidateRequest.current;
    setConsultation(undefined);
    setOpen(undefined);
    setLoadingCandidates(false);
  }, [day, filter]);
  useEffect(() => {
    try { localStorage.setItem("supplenze-campus", filter); } catch { /* Browser storage may be unavailable. */ }
  }, [filter]);
  const editBaseline = useRef<Baseline | undefined>(undefined);
  useEffect(() => { editBaseline.current = data?.concurrency; }, [editingKind, editingDis]);
  const [conflict, setConflict] = useState(false);
  const [conflictSummary, setConflictSummary] = useState("");
  const { refresh, enter, invalidate, loading: refreshing, ready, loadError } = useQuietRefresh(
    () => api<Data>("day/" + day),
    next => { setData(old => JSON.stringify(old) === JSON.stringify(next) ? old : next); setLoadedDay(day); },
    entryOpen || busy || loadingCandidates || !!open || !!consultation || !!editingKind || !!editingDis || !!disTeacher || !!query || !!chosen || !!entryNote || !!entryAttachment,
    day,
    entryOpen,
    "day/" + day,
  );
  useEffect(() => {
    ++candidateRequest.current;
    setClassification(undefined);
    setOpen(undefined);
    setEntryOpen(false);
    clearEntry();
    void enter().catch(e => setError(String(e)));
    setConflict(false);
    setError("");
    setLoadingCandidates(false);
    setEditingKind(undefined);
    setEditingDis(undefined);
    setDisTeacher(undefined);
    setEditAttachment(undefined);
    setEntryAttachment(undefined);
    setAbsenceNote("");
    setEntryNote("");
  }, [day]);
  const [budgetWarning, setBudgetWarning] = useState("");
  useEffect(() => { setBudgetWarning(""); }, [day]);
  const mutate = async (url: string, body: Parameters<typeof preconditions>[2]) => {
    if (conflict || busy || !ready || loadedDay !== day || attachmentPending) return false;
    invalidate();
    ++candidateRequest.current;
    setLoadingCandidates(false);
    setOpen(undefined);
    setConsultation(undefined);
    setBusy(true);
    setError("");
    try {
      const editing = url === "entries" && (body.id === editingKind || body.id === editingDis);
      const saved = await api<{ concurrency: Baseline; warning?: string | null }>(url, { ...body, expected: preconditions(editing ? editBaseline.current : data?.concurrency, url, body) });
      setBudgetWarning(saved.warning || "");
      if (editing) editBaseline.current = saved.concurrency;
      try { await refresh(); } catch { setError("Salvato. Impossibile aggiornare i dati: usa Riprova."); }
      return true;
    } catch (e) {
      setError(String(e));
      if (e instanceof ApiError && e.status === 409) {
        if (editingKind || editingDis || query || chosen) {
          setConflict(true);
          setConflictSummary("");
          try {
            const latest = await api<Data>("day/" + day);
            const group = body.group;
            if (group === "abs" || group === "cf" || group === "dis") {
              const id = body.id!, d = body.day!;
              const hours = latest.state[group][d]?.[id];
              const note = group === "abs" ? latest.state.absenceNotes?.[d]?.[id] : undefined;
              const kind = group === "abs" ? latest.state.absenceKinds?.[d]?.[id] : undefined;
              const label = kind && { planned: "Programmata", last_minute: "Last minute", trip: "In gita", strike: "In sciopero", assembly: "In assemblea" }[kind];
              const site = group === "dis" ? latest.state.disSites[d]?.[id] : undefined;
              const attachment = group === "abs" ? latest.state.absenceAttachments?.[d]?.[id] : latest.state.disAttachments?.[d]?.[id];
              setConflictSummary(hours ? [`Ore salvate: ${hours.join(", ") || "nessuna"}`, note && `Nota: ${note}`, label, site && `Sede: ${site}`, attachment && "Allegato presente"].filter(Boolean).join(" · ") : "Registrazione non più presente.");
            }
          } catch { /* Explicit reload remains available when the server cannot be reached. */ }
        }
        else { try { await refresh(); } catch { /* Keep the original conflict visible. */ } }
      }
      return false;
    } finally {
      setBusy(false);
    }
  };
  const choose = async (r: Row) => {
    if (busy || !ready || loadedDay !== day) return;
    setConsultation(undefined);
    closeEntry();
    const n = ++candidateRequest.current;
    invalidate();
    candidateBaseline.current = data?.concurrency;
    setLoadingCandidates(true);
    setCands([]);
    setOpen(r);
    setError("");
    try {
      const c = await api<Candidate[]>(
        "candidates?" + new URLSearchParams({ day, key: r.k, include_manual: "true" }),
      );
      if (n === candidateRequest.current) {
        setCands(c);
        setOpen(r);
      }
    } catch (e) {
      if (n === candidateRequest.current) setError(String(e));
    } finally { if (n === candidateRequest.current) setLoadingCandidates(false); }
  };
  const consult = async (h: number, trigger: HTMLButtonElement) => {
    if (busy || loadingCandidates || !ready || loadedDay !== day) return;
    consultationTrigger.current = trigger;
    closeEntry();
    setOpen(undefined);
    const n = ++candidateRequest.current;
    invalidate();
    setLoadingCandidates(true);
    setCands([]);
    setConsultation({ h, sede: filter === "all" ? null : filter });
    setError("");
    try {
      const c = await api<Candidate[]>("availability?" + new URLSearchParams({ day, hour: String(h), campus: filter }));
      if (n === candidateRequest.current) {
        setCands(c);
        setConsultation({ h, sede: filter === "all" ? null : filter });
      }
    } catch (e) {
      if (n === candidateRequest.current) setError(String(e));
    } finally { if (n === candidateRequest.current) setLoadingCandidates(false); }
  };
  const name = (id: string) =>
    data?.dataset.teachers[id]?.name ||
    (() => { const g = data?.dataset.articulations?.groups.find(g => g.id === id); return g ? `${g.class} [${g.name}]` : undefined; })() ||
    { DIR: "Dirigente", ENTRA: "Entra dopo", ESCE: "Esce prima", UNCOVERED: "Scoperta", KEEP_CLASS: "Studenti nella classe" }[id] ||
    id;
  const shownDay = ready ? day : loadedDay || day;
  const entries = (g: "abs" | "cf" | "dis") => data?.state[g][shownDay] || {};
  const suggestions =
    query && !chosen && data
      ? [
          ...Object.values(data.dataset.teachers)
            .filter(
              (t) =>
                !t.retired && !t.unavailable &&
                norm(teacherSearchText(t)).includes(norm(query)),
            )
            .map((t) => ({ id: t.id, label: t.name, group: kind })),
          ...(kind === "abs"
            ? [...data.dataset.classes.map(c => ({ id: c, label: c })),
                ...(data.dataset.articulations?.groups || []).map(g => ({ id: g.id, label: `${g.class} [${g.name}]` }))]
                .filter((c) => norm(c.label).includes(norm(query)))
                .map((c) => ({ ...c, group: "cf" as const }))
            : []),
        ]
          .sort(
            (a, b) =>
              Number(!norm(a.label).startsWith(norm(query))) -
              Number(!norm(b.label).startsWith(norm(query))),
          )
          .slice(0, 6)
      : [];
  const target = chosen || suggestions[selected];
  const duplicate = !!target && Object.hasOwn(entries(target.group === "cf" ? "cf" : kind), target.id);
  useEffect(() => { if (kind !== "abs") setEntryNote(""); }, [kind, target?.group]);
  useEffect(() => { setEntryAttachment(undefined); }, [day, kind, target?.id, target?.group]);
  const add = async () => {
    if (busy || conflict || duplicate || adding.current || !target || (!wholeDay && !entryHours.length)) return;
    const group = target.group === "cf" ? "cf" : kind;
    if (entries(group)[target.id] || (group === "cf" && kind !== "abs")) return;
    adding.current = true;
    try {
      const saved = await mutate("entries", {
        day, group, id: target.id,
        hours: wholeDay ? hours : entryHours,
        site, defaults: wholeDay,
        attachment: entryAttachment,
        ...(group !== "dis" ? { classification, note: entryNote } : {}),
      });
      if (saved) {
        setEntrySuccess(`${target.label}: registrazione aggiunta.`);
        setEntryAttachment(undefined);
        setEntryNote("");
        focusAfterAdd.current = true;
        setQuery("");
        setChosen(undefined);
        setSelected(0);
      }
    } finally {
      adding.current = false;
    }
  };
  const absenceKind = (id: string): AbsenceKind => {
    const kinds = [data?.continuousAbsences?.[id]?.length ? "planned" : undefined, data?.state.absenceKinds?.[day]?.[id], data?.state.permitKinds?.[day]?.[id]];
    return kinds.includes("last_minute") ? "last_minute" : kinds.includes("strike") ? "strike" : kinds.includes("assembly") ? "assembly" : kinds.includes("trip") ? "trip" : kinds.includes("planned") ? "planned" : null;
  };
  const absentIds = Object.keys(data?.effectiveAbsences || { ...entries("abs"), ...data?.state.permessi?.[day] });
  const renderEntries = (g: "abs" | "cf" | "dis", ids = Object.keys(entries(g))) =>
    ids.map((id) => {
      const hs = entries(g)[id] || [];
      const continuous = g === "abs" ? data?.continuousAbsences?.[id] || [] : [];
      const permit = g === "abs" ? data?.state.permessi?.[day]?.[id] || [] : [];
      const requested = g === "abs" ? data?.state.permitRequests?.[day]?.[id] : "";
      const manualNote = g === "abs" ? data?.state.absenceNotes?.[day]?.[id] : g === "cf" ? data?.state.classAbsenceNotes?.[day]?.[id] : "";
      const savedPermitNote = g === "abs" ? data?.state.permitNotes?.[day]?.[id] : "";
      const permitNote = requested ? `Permesso concesso il ${requested.split("-").reverse().join("/")}` : "Permesso";
      const info = [continuous.length ? "Assenza prolungata · gestita in Amministrazione" : "", permit.length ? permitNote : "", manualNote ? `Assenza: ${manualNote}` : "", savedPermitNote ? `Permesso: ${savedPermitNote}` : ""].filter(Boolean).join("\n\n");
      return (
        <div className="entry-row" key={g + id}>
        <div className="rw">
          <span className="n" title={name(id)}>
            {g === "cf" ? "Classe " + name(id) : name(id)}
          </span>
          {g === "cf" && <RecordInfo text={[data?.state.classAbsenceKinds?.[day]?.[id] ? ({ trip: "In gita", strike: "In sciopero", assembly: "In assemblea", planned: "Programmata", last_minute: "Last minute" } as Record<string, string>)[data.state.classAbsenceKinds[day][id]!] : "", manualNote].filter(Boolean).join("\n\n")} links={[{ label: "Apri allegato classe", id: data?.state.classAbsenceAttachments?.[day]?.[id] }]} />}
          {g === "abs" && (
            <RecordInfo text={info} links={[{ label: "Apri allegato assenza", id: data?.state.absenceAttachments?.[day]?.[id] }, { label: "Apri allegato permesso", id: data?.state.permitAttachments?.[day]?.[id] }]} />
          )}
          <div className="hrs">
            {hours.map((h) => {
              const locked = permit.includes(h) || continuous.includes(h);
              const btn = (
                <button
                  aria-label={`${name(id)}, ${h}ª ora`}
                  aria-pressed={hs.includes(h) || locked}
                  className={(hs.includes(h) || locked ? "on " : "") + (locked ? "auto" : "")}
                  disabled={locked}
                  onClick={() =>
                    void mutate("entries", {
                      day,
                      group: g,
                      id,
                      hours: hs.includes(h)
                        ? hs.filter((x) => x !== h)
                        : [...hs, h],
                      site: data?.state.disSites[day]?.[id],
                    })
                  }
                >
                  {h}
                </button>
              );
              return locked
                ? <HourHelp key={h} text={continuous.includes(h) ? "Assenza prolungata: gestione riservata agli amministratori in Amministrazione" : "Modifica dalla pagina permessi"}>{btn}</HourHelp>
                : <React.Fragment key={h}>{btn}</React.Fragment>;
            })}
          </div>
          {g === "dis" && (
            <select
              data-dis-site={id}
              aria-label={"Sede di " + name(id)}
              value={data?.state.disSites[day]?.[id] || ""}
              onChange={(e) =>
                void mutate("entries", {
                  day,
                  group: g,
                  id,
                  hours: hs,
                  site: e.target.value,
                })
              }
            >
              <option value="">?</option>
              <option value="centrale">C</option>
              <option value="succursale">S</option>
            </select>
          )}
          {(g === "abs" || g === "cf") && Object.hasOwn(entries(g), id) && <button className="edit-kind" aria-label={"Modifica assenza di " + name(id)} aria-expanded={editingKind === id} onClick={() => { setEditAttachment(undefined); setEditingDis(undefined); setEditingKind(editingKind === id ? undefined : id); setAbsenceNote((g === "cf" ? data?.state.classAbsenceNotes : data?.state.absenceNotes)?.[day]?.[id] || ""); }}>⋯</button>}
          <button
            className="x"
            aria-label={"Rimuovi " + name(id)}
            disabled={g === "abs" && !Object.hasOwn(entries(g), id)}
            onClick={() => { if (window.confirm(`Rimuovere ${g === "cf" ? "la classe " : ""}${name(id)}?`)) void mutate("entries", { day, group: g, id }); }}
          >
            ×
          </button>
        </div>
        {(g === "abs" || g === "cf") && editingKind === id && Object.hasOwn(entries(g), id) && <div className="absence-editor">
          <ClassificationChoices value={(g === "cf" ? data?.state.classAbsenceKinds : data?.state.absenceKinds)?.[day]?.[id] || null} onChange={value => void mutate("entries", { day, group: g, id, hours: hs, classification: value })} />
          <label>Note (facoltative)<textarea aria-label={"Note assenza di " + name(id)} value={absenceNote} disabled={busy} onChange={e => setAbsenceNote(e.target.value)} /></label>
          <AttachmentField key={`abs|${day}|${id}`} value={editAttachment} onPendingChange={setAttachmentPending} saved={(g === "cf" ? data?.state.classAbsenceAttachments : data?.state.absenceAttachments)?.[day]?.[id]} onChange={setEditAttachment} disabled={busy} />
          <button className="ui-button" disabled={busy || attachmentPending} onClick={async () => { if (await mutate("entries", { day, group: g, id, hours: hs, note: absenceNote, attachment: editAttachment })) { setEditAttachment(undefined); setEditingKind(undefined); } }}>Salva nota e allegato</button>
          <button className="ui-button" onClick={() => { setEditingKind(undefined); setEditAttachment(undefined); }}>Annulla</button>
        </div>}
        </div>
      );
    });
  const renderDis = () => {
    const manual = entries("dis");
    const auto = data?.autoDis?.[day] || {};
    const ids = [...new Set([...Object.keys(manual), ...Object.keys(auto)])]
      .sort((a, b) => name(a).localeCompare(name(b), "it"));
    const weekday = ["dom", "lun", "mar", "mer", "gio", "ven", "sab"][new Date(day + "T12:00").getDay()];
    const rows = hours.map(h => ({ h, teachers: ids.filter(id => manual[id]?.includes(h) || auto[id]?.[h] !== undefined).map(id => {
      const site = (manual[id]?.includes(h) && data?.state.disSites[day]?.[id]) || data?.dataset.lessons?.[`${id}|${weekday}|${h}`]?.site;
      const assignments = Object.entries(data?.state.asg[day] || {}).filter(([key, a]) => a.v === id && Number(key.split("|")[1]) === h);
      const help = [auto[id]?.[h] ? "Automatico: " + auto[id][h].join(", ") : "", assignments.length ? "Assegnato: " + assignments.map(([, a]) => a.c).join(", ") : ""].filter(Boolean).join(" · ");
      return { id, site: site === "centrale" || site === "succursale" ? site : "sconosciuto", assigned: assignments.length > 0, help };
    }) }));
    const sites = ["centrale", "succursale", ...(rows.some(row => row.teachers.some(t => t.site === "sconosciuto")) ? ["sconosciuto"] : [])];
    return <>
      <table className="dis-table" aria-label="A disposizione per ora e sede">
        <thead><tr><th scope="col">Ora</th>{sites.map(site => <th scope="col" key={site}>{site === "centrale" ? "Centrale" : site === "succursale" ? "Succursale" : "Sconosciuto"}</th>)}</tr></thead>
        <tbody>{rows.map(({ h, teachers }) => <tr key={h}><th scope="row">{h}</th>{sites.map(site => {
          const cell = teachers.filter(t => t.site === site);
          return <td key={site}>{cell.length ? cell.map((t, index) => <React.Fragment key={t.id}>
            {index > 0 && ", "}<span className="dis-person"><button type="button" className="dis-name" aria-label={`Modifica disposizione di ${name(t.id)}, ${h}ª ora`} aria-expanded={disTeacher === t.id}
              aria-description={t.help || undefined} onClick={() => { setDisTeacher(disTeacher === t.id ? undefined : t.id); setEditingKind(undefined); setEditingDis(undefined); setEditAttachment(undefined); }}>
              <span className={t.assigned ? "assigned-name" : undefined}>{name(t.id)}</span>
            </button><RecordInfo text={t.help} links={[{ label: "Apri allegato disposizione", id: data?.state.disAttachments?.[day]?.[t.id] }]} /></span>
          </React.Fragment>) : "—"}</td>;
        })}</tr>)}</tbody>
      </table>
      {ids.filter(id => id === disTeacher).map((id) => {
      const hs = manual[id] || [];
      const reasons = auto[id] || {};
      const hasManual = hs.length > 0;
      const why = Array.from(new Set(Object.values(reasons).flat())).join(", ");
      const toggled = (h: number) =>
        hs.includes(h) ? hs.filter((x) => x !== h) : [...hs, h];
      return (
        <div className="entry-row" key={"dis" + id}><div className="rw">
          <span className="n" title={name(id)}>
            {Object.keys(reasons).length > 0 && (
              <i className="auto-dot" />
            )}
            {name(id)}
          </span>
          <RecordInfo text={why} links={[{ label: "Apri allegato disposizione", id: data?.state.disAttachments?.[day]?.[id] }]} />
          <div className="hrs">
            {hours.map((h) => {
              const locked = reasons[h] !== undefined;
              const assignments = Object.entries(data?.state.asg[day] || {}).filter(([key, a]) => a.v === id && Number(key.split("|")[1]) === h);
              const assigned = assignments.length > 0 && (locked || hs.includes(h));
              const help = [locked ? "Automatico: " + reasons[h].join(", ") : "", assigned ? "Assegnato: " + assignments.map(([, a]) => a.c).join(", ") : ""].filter(Boolean).join(" · ");
              const btn = (
                <button
                  aria-label={`${name(id)}, ${h}ª ora`}
                  aria-description={assigned ? help : undefined}
                  aria-pressed={hs.includes(h)}
                  className={
                    (hs.includes(h) ? "on " : "") + (locked ? "auto " : "") + (assigned ? "assigned" : "")
                  }
                  disabled={locked}
                  onClick={() =>
                    void mutate("entries", {
                      day,
                      group: "dis",
                      id,
                      hours: toggled(h),
                      site: data?.state.disSites[day]?.[id],
                    })
                  }
                >
                  {h}
                </button>
              );
              return help
                ? <HourHelp key={h} text={help}>{btn}</HourHelp>
                : <React.Fragment key={h}>{btn}</React.Fragment>;
            })}
          </div>
          {hasManual && (
            <select
              data-dis-site={id}
              aria-label={"Sede di " + name(id)}
              value={data?.state.disSites[day]?.[id] || ""}
              onChange={(e) =>
                void mutate("entries", {
                  day,
                  group: "dis",
                  id,
                  hours: hs,
                  site: e.target.value,
                })
              }
            >
              <option value="">?</option>
              <option value="centrale">C</option>
              <option value="succursale">S</option>
            </select>
          )}
          {Object.hasOwn(manual, id) && <button className="edit-kind" aria-label={"Modifica allegato disposizione di " + name(id)} aria-expanded={editingDis === id} onClick={() => { setEditingKind(undefined); setEditAttachment(undefined); setEditingDis(editingDis === id ? undefined : id); }}>⋯</button>}
          {hasManual && (
            <button
              className="x"
              aria-label={"Rimuovi " + name(id)}
              onClick={() => { if (window.confirm(`Rimuovere ${name(id)} dalle disposizioni?`)) void mutate("entries", { day, group: "dis", id }); }}
            >
              ×
            </button>
          )}
        </div>
        {editingDis === id && Object.hasOwn(manual, id) && <div className="absence-editor">
          <AttachmentField key={`dis|${day}|${id}`} value={editAttachment} onPendingChange={setAttachmentPending} saved={data?.state.disAttachments?.[day]?.[id]} onChange={setEditAttachment} disabled={busy} />
          <button className="ui-button" disabled={busy || attachmentPending} onClick={async () => { if (await mutate("entries", { day, group: "dis", id, hours: hs, site: data?.state.disSites[day]?.[id], attachment: editAttachment })) { setEditAttachment(undefined); setEditingDis(undefined); } }}>Salva allegato</button>
          <button className="ui-button" onClick={() => { setEditingDis(undefined); setEditAttachment(undefined); }}>Annulla</button>
        </div>}</div>
      );
    })}
    </>;
  };
  const offset = (month.getDay() + 6) % 7,
    n = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const rs =
      data?.rows.filter((r) => filter === "all" || r.sede === filter) || [],
    assigned = data?.state.asg[day] || {};
  const assignmentIssues = Object.fromEntries((data?.issues || []).map(i => [i.key, i.message]));
  const nextDay = schoolDate(new Date(day + "T12:00"), 1);
  const pendingReminders = Object.entries(assigned)
    .filter(([key, a]) => !a.communicated && entryExitBoundary(key, assigned))
    .map(([key, a]) => `${a.c} ${(entryExitLabel(a.v, Number(key.split("|")[1])) || name(a.v)).toLowerCase()}`);
  const nextAssignments = data?.state.asg[nextDay] || {};
  const reminders = Object.entries(nextAssignments)
    .filter(([key, a]) => !a.communicated && entryExitBoundary(key, nextAssignments))
    .map(([key, a]) => a.v === "ENTRA" || a.v === "ESCE" ? `${a.c} ${(entryExitLabel(a.v, Number(key.split("|")[1])) || name(a.v)).toLowerCase()}` : "")
    .filter(Boolean);
  return (
    <>
      <div className="app ui-scope supplenze" aria-busy={busy || refreshing} inert={busy || !!open || entryOpen}>
        <aside>
          <div>
            <div className="cal-h">
              <button
                aria-label="Mese precedente"
                onClick={() =>
                  setMonth(
                    new Date(month.getFullYear(), month.getMonth() - 1, 1),
                  )
                }
              >
                ‹
              </button>
              <b>
                {month.toLocaleDateString("it-IT", {
                  month: "long",
                  year: "numeric",
                })}
              </b>
              <button
                aria-label="Mese successivo"
                onClick={() =>
                  setMonth(
                    new Date(month.getFullYear(), month.getMonth() + 1, 1),
                  )
                }
              >
                ›
              </button>
            </div>
            <div className="g">
              {["L", "M", "M", "G", "V", "S", "D"].map((w, i) => (
                <div className="w" key={i}>
                  {w}
                </div>
              ))}
              {Array.from({ length: offset }, (_, i) => (
                <span key={"blank" + i} />
              ))}
              {Array.from({ length: n }, (_, i) => {
                const d = localDate(
                  new Date(month.getFullYear(), month.getMonth(), i + 1),
                );
                return (
                  <button
                    key={d}
                    disabled={(offset + i) % 7 > 4}
                    className={"d" + (d === day ? " sel" : "")}
                    onClick={() => setDay(d)}
                  >
                    {i + 1}
                    {Object.keys({ ...data?.state.abs[d], ...data?.state.permessi?.[d] }).length +
                      Object.keys(data?.state.cf[d] || {}).length >
                      0 && <i />}
                  </button>
                );
              })}
            </div>
          </div>
          <LoadingRegion pending={refreshing} blocked={false} error={loadError ? (error || loadError) : undefined} retry={() => void refresh().catch(() => {})} />
          <div inert={!ready || loadedDay !== day} className={"sidebar-content" + (!ready || loadedDay !== day ? " ui-loading-content" : "")}>
          <button disabled={!ready || loadedDay !== day} ref={entryTrigger} className="ui-button entry-trigger" onClick={() => { ++candidateRequest.current; setLoadingCandidates(false); setOpen(undefined); clearEntry(); setEntryOpen(true); }}>+ Aggiungi</button>
          <div className="lists">
            {([["planned", "Assenze programmate"], ["trip", "In gita"], ["strike", "In sciopero"], ["assembly", "In assemblea"], [null, "Assenze non classificate"], ["last_minute", "Assenze last minute"]] as const).map(([value, label]) => {
              const ids = absentIds.filter(id => absenceKind(id) === value);
              return ids.length > 0 && <section key={label}><h2>{label}</h2>{renderEntries("abs", ids)}</section>;
            })}
            {Object.keys(entries("cf")).length > 0 && <section><h2>Classi assenti</h2>{renderEntries("cf")}</section>}
            <h2>A disposizione</h2>
            {renderDis()}
          </div>
          </div>
        </aside>
        <main>
          <div inert={!ready || loadedDay !== day} className={!ready || loadedDay !== day ? "ui-loading-content" : undefined}>
          {!entryOpen && <>
          {budgetWarning && <p className="ui-notice" role="status">{budgetWarning}</p>}
          {error && (
            <p className="ui-notice ui-notice-error" role="alert">
              {error}
            </p>
          )}
          {conflict && conflictSummary && <p className="ui-notice" role="status">{conflictSummary}</p>}
          {conflict && <button className="ui-button" onClick={async () => { try { await refresh(); setEditingKind(undefined); setEditingDis(undefined); setDisTeacher(undefined); setEditAttachment(undefined); setQuery(""); setChosen(undefined); setEntryNote(""); setEntryAttachment(undefined); setConflict(false); setError(""); } catch (e) { setError(String(e)); } }}>Ricarica valori salvati</button>}
          </>}
          {!!pendingReminders.length && (
            <p className="reminder" role="status">
              {day === localDate(new Date()) ? "Oggi" : italianDate(day)}: {pendingReminders.join(", ")}. Da comunicare alle classi.
            </p>
          )}
          {!!reminders.length && (
            <p className="reminder" role="status">
              <svg className="warning-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 22 21H2Z" fill="none" stroke="currentColor" strokeWidth="2"/><path d="M12 9v5m0 3v1" stroke="currentColor" strokeWidth="2"/></svg>
              Prossimo giorno di scuola ({nextDay.split("-").reverse().join("/")}): {reminders.join(", ")}. Avvisa le classi.
            </p>
          )}
          <div className="supplenze-heading">
            <div className="supplenze-heading-copy">
          <h1>
            {new Date(day + "T12:00").toLocaleDateString("it-IT", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </h1>
          <p className="sub">
            {rs.length} ore da coprire, {rs.filter((r) => assigned[r.k] && !assignmentIssues[r.k]).length}{" "}
            assegnate
          </p>
          {data?.timetable && <p className="sub">Orario: {data.timetable.effective ? `dal ${italianDate(data.timetable.effective)}` : 'versione iniziale'}</p>}
            </div>
            <div className="supplenze-heading-actions"><div className="stats-actions"><SubstitutionExport key={`${day}-${filter}`} initialChoice={filter === "centrale" || filter === "succursale" ? filter : "both"} data={data} day={day} disabled={busy || !ready || loadedDay !== day} specialLabel={key => entryExitCellLabel(key, data?.state.asg[day] || {})} /></div>{account && <Publication day={day} campuses={account.campuses} selection={filter} disabled={busy || !ready || loadedDay !== day} />}</div>
          </div>
          {data?.references?.map((r, n) => <p role="alert" key={`reference-${n}`}>{r.id}: {r.message}</p>)}
          {data?.issues.map((i) => (
            <p role="alert" key={i.key}>
              Assegnazione da verificare: {i.context ? `${i.context.teacherName}, ${i.context.h}ª, ${i.context.c}, ${i.context.site || 'sede ignota'} → ${i.context.substituteName}` : i.key}: {i.message}{" "}
              <button
                className="lk"
                disabled={!canAssign(i.context?.site)} title={!canAssign(i.context?.site) ? "Modifica riservata alla sede della riga" : undefined}
                onClick={() => void mutate("assignments", { day, key: i.key })}
              >
                Rimuovi
              </button>
            </p>
          ))}
          <div className="site-filter">
            {[
              ["all", "Entrambe"],
              ["centrale", "Centrale"],
              ["succursale", "Succursale"],
            ].map(([v, l]) => (
              <button
                key={v}
                className={filter === v ? "active" : ""}
                aria-pressed={filter === v}
                onClick={() => setFilter(v)}
              >
                {l}
              </button>
            ))}
          </div>
          <div className="supplenze-table-scroll" role="region" aria-label="Supplenze" tabIndex={0}>
          <table>
            <thead>
              <tr>
                {[
                  "Docente assente",
                  "Classe",
                  "Aula / sede",
                  "Supplente",
                  "Note",
                ].map((t) => (
                  <th key={t}>{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {hours.map((h) => (
                <React.Fragment key={h}>
                  <tr className="h">
                    <th colSpan={5}>{h}ª ora · {periodTimes[h]}</th>
                  </tr>
                  {!rs.some((r) => r.h === h) && (
                    <tr>
                      <td colSpan={5} className="none">
                        Nessuna supplenza da coprire
                        {" "}<button className="lk" disabled={busy || loadingCandidates} onClick={e => void consult(h, e.currentTarget)} aria-label={`Consulta disponibilità ${h}ª ora`}>Consulta disponibilità</button>
                      </td>
                    </tr>
                  )}
                  {rs
                    .filter((r) => r.h === h)
                    .map((r) => (
                      <tr key={r.k}>
                        <td>{r.ids.map(name).join(" / ")}</td>
                        <td className="c">{r.label || r.c}</td>
                        <td className="room-cell">
                          <b>{r.aula}</b>
                          <br />
                          <span className={"site-chip " + r.sede}>
                            {r.sede || "Sede non indicata"}
                          </span>
                        </td>
                        <td>
                          <button
                            className={"fill " + (assignmentIssues[r.k] ? "uncovered" : !assigned[r.k] ? "ph" : assigned[r.k].v === "UNCOVERED" ? "uncovered" : "")}
                            aria-describedby={assignmentIssues[r.k] ? `assignment-issue-${r.k}` : undefined}
                            onClick={() => void choose(r)}
                          >
                            {assigned[r.k]
                              ? entryExitCellLabel(r.k, assigned) || name(assigned[r.k].v)
                              : "Scegli il supplente"}
                            <small>{assigned[r.k]?.v === "UNCOVERED" ? "Nessun supplente trovato" : (["SPECIAL", "KEEP_CLASS"].includes(assigned[r.k]?.t) ? "" : (assigned[r.k]?.t === "PAID" ? "A pagamento" : assigned[r.k]?.t === "MANUAL" ? (assigned[r.k]?.manualAdvance ? "Anticipo permesso" : "Manuale") : assigned[r.k]?.t === "CG" ? "Compresenza articolazione" : data?.typeLabels?.[assigned[r.k]?.t] || assigned[r.k]?.t))}</small>
                          </button>
                          {loadedDay === day && assigned[r.k]?.t === "D" && data?.campusNotices?.[r.k] && <CampusNoticeActions key={`${day}|${r.k}|${assigned[r.k].v}`} notice={data.campusNotices[r.k]} recipientName={name(assigned[r.k].v)} signature={account?.name || ""} busy={busy} canAssign={canAssign(r.sede)}
                            onRefuse={() => void mutate("assignments", { day, key: r.k, campus_notice: true, refused: true })}
                            onToggle={field => void mutate("assignments", { day, key: r.k, campus_notice: true, [field]: !data.campusNotices![r.k][field] })} />}
                          {assigned[r.k]?.t === "RP" && <RecoveryActions key={`${day}|${r.k}|${assigned[r.k].v}|${assigned[r.k].permitId}`} day={day} row={r}
                            recipientName={name(assigned[r.k].v)} signature={account?.name || ""} assignment={assigned[r.k]} permit={data?.recoveryRequests?.[r.k]} busy={busy} canAssign={canAssign(r.sede)}
                            onRefuse={() => void mutate("assignments", { day, key: r.k, refused: true })}
                            onCommunicate={() => void mutate("assignments", { day, key: r.k, communicated: !assigned[r.k].communicated })}
                            onAccept={() => void mutate("assignments", { day, key: r.k, accepted: !assigned[r.k].accepted })} />}
                          {assigned[r.k]?.t === "PAID" && <PaidActions key={`${day}|${r.k}|${assigned[r.k].v}`} day={day} row={r} recipientName={name(assigned[r.k].v)} signature={account?.name || ""} assignment={assigned[r.k]} busy={busy} canAssign={canAssign(r.sede)} onRefuse={() => void mutate("assignments", { day, key: r.k, refused: true })} onAccept={() => void mutate("assignments", { day, key: r.k, accepted: !assigned[r.k].accepted })} onNotify={() => void mutate("assignments", { day, key: r.k, notified: !(assigned[r.k].notified || assigned[r.k].communicated) })} />}
                          {assigned[r.k]?.exceptional && !["PAID", "RP", "MANUAL"].includes(assigned[r.k].t) && <PaidActions key={`${day}|${r.k}|${assigned[r.k].v}`} occupied day={day} row={r} recipientName={name(assigned[r.k].v)} signature={account?.name || ""} assignment={assigned[r.k]} busy={busy} canAssign={canAssign(r.sede)} activity={data?.dataset.lessons?.[`${assigned[r.k].v}|${["dom", "lun", "mar", "mer", "gio", "ven", "sab"][new Date(day + "T12:00").getDay()]}|${r.h}`]?.activities?.join(", ")} onRefuse={() => void mutate("assignments", { day, key: r.k, refused: true })} onAccept={() => void mutate("assignments", { day, key: r.k, accepted: !assigned[r.k].accepted })} onNotify={() => void mutate("assignments", { day, key: r.k, communicated: !assigned[r.k].communicated })} />}
                          {entryExitBoundary(r.k, assigned) && <span className="opt communicated">
                            <button type="button" className={assigned[r.k].communicated ? "on" : ""}
                              aria-pressed={assigned[r.k].communicated === true} disabled={busy || !canAssign(r.sede)}
                              title={!canAssign(r.sede) ? `Assegnazione riservata alla sede ${r.sede || "non indicata"}` : undefined}
                              aria-label={`Comunicato ${r.c}: ${entryExitCellLabel(r.k, assigned)}`}
                              onClick={() => void mutate("assignments", { day, key: r.k, communicated: !assigned[r.k].communicated })}>
                              {assigned[r.k].communicated && <span aria-hidden="true">✓ </span>}Comunicato
                            </button>
                          </span>}
                          {assigned[r.k] && (
                            <button
                              className="clr"
                              aria-label="Svuota"
                              disabled={!canAssign(r.sede)} title={!canAssign(r.sede) ? `Assegnazione riservata alla sede ${r.sede || "non indicata"}` : undefined}
                              onClick={() =>
                                void mutate("assignments", { day, key: r.k })
                              }
                            >
                              ×
                            </button>
                          )}
                        </td>
                        <td className="assignment-notes">
                          {!!data?.state.substitutionRefusals?.[day]?.[r.k]?.length && <small className="refusal-note">Ha già rifiutato: {data.state.substitutionRefusals[day][r.k].map((refusal, index) => {
                            const label = data.dataset.teachers[refusal.teacher]?.name || refusal.name;
                            return <span key={refusal.teacher}>{index > 0 && ", "}<button type="button" disabled={busy || !ready || !canAssign(r.sede)} title={`Rimuovi il rifiuto di ${label}`} aria-label={`Rimuovi il rifiuto di ${label}`} onClick={() => { if (window.confirm(`Rimuovere il rifiuto di ${label} per ${r.label || r.c}, ${r.h}ª ora del ${italianDate(day)}?`)) void mutate("assignments", { day, key: r.k, remove_refusal: refusal.teacher }); }}>{label}</button></span>;
                          })}</small>}
                          {assigned[r.k]?.note && <p>{assigned[r.k].note}</p>}
                          {assigned[r.k]?.v === "KEEP_CLASS" && r.sourceTeachers?.map(source => <p key={source.cls}>{source.cls}: {source.classOut ? "classe assente: verificare" : source.teachers.length ? `avvisare ${source.teachers.map(name).join(", ")}` : "nessun docente in orario: verificare"}</p>)}
                          {assignmentIssues[r.k] && <p id={`assignment-issue-${r.k}`} className="ui-notice ui-notice-error" role="alert">Da riassegnare: {assignmentIssues[r.k]}</p>}
                        </td>
                      </tr>
                    ))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
          </div>
          </div>
        </main>
      </div>
      {entryOpen && <div className="entry-backdrop" onClick={e => { if (e.target === e.currentTarget) closeEntry(); }}>
        <div ref={entryDialog} className="entry-dialog supplenze ui-page ui-surface" role="dialog" aria-modal="true" aria-labelledby="entry-title" aria-busy={busy}>
          <div className="entry-heading"><div><h2 id="entry-title">Aggiungi assenti o a disposizione</h2><p>{italianDate(day)}</p></div>
            <button className="ui-button" aria-label="Chiudi inserimento" onClick={closeEntry}>×</button>
          </div>
          {error && (
            <p className="ui-notice ui-notice-error" role="alert">
              {error}
            </p>
          )}
          {conflict && conflictSummary && <p className="ui-notice" role="status">{conflictSummary}</p>}
          {conflict && <button className="ui-button" onClick={async () => { try { await refresh(); setEditingKind(undefined); setEditingDis(undefined); setDisTeacher(undefined); setEditAttachment(undefined); setQuery(""); setChosen(undefined); setEntryNote(""); setEntryAttachment(undefined); setConflict(false); setError(""); } catch (e) { setError(String(e)); } }}>Ricarica valori salvati</button>}
          {entryOpen && <LoadingRegion local pending={refreshing} blocked={false} error={loadError} retry={() => void refresh().catch(() => {})} />}
          <form className="entry-form ui-form" onSubmit={e => { e.preventDefault(); void add(); }}>
            <label htmlFor="q">Cerca docente o classe</label>
            <div className="entry-search">
            <div className="sw">
              <input
                id="q"
                aria-label="Cerca docente o classe"
                placeholder={
                  kind === "abs"
                    ? "Docente o classe, es. ros, 3a"
                    : "Docente a disposizione"
                }
                value={query}
                onChange={(e) => {
                  setEntrySuccess("");
                  if (chosen) setEntryNote("");
                  setQuery(e.target.value);
                  setChosen(undefined);
                  setSelected(0);
                }}
                onKeyDown={(e) => {
                  if (e.nativeEvent?.isComposing) { if (e.key === "Enter") e.preventDefault(); return; }
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setSelected(
                      (selected + 1) % Math.max(1, suggestions.length),
                    );
                  }
                  if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setSelected(
                      (selected + suggestions.length - 1) %
                        Math.max(1, suggestions.length),
                    );
                  }
                  if (e.key === "Enter") { e.preventDefault(); void add(); }
                }}
              />
              {!!suggestions.length && (
                <div className="sug">
                  {suggestions.map((s, i) => (
                    <button
                      key={s.group + s.id}
                      className={selected === i ? "on" : ""}
                      type="button"
                      onClick={() => { if (chosen && chosen.id !== s.id) setEntryNote(""); setChosen(s); setQuery(s.label); }}
                    >
                      {s.label}
                      <small>
                        {s.group === "cf" ? "classe assente" : "docente"}
                      </small>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button className="ui-button ui-button-primary entry-submit" type="submit" disabled={attachmentPending || busy || !ready || conflict || duplicate || !target || (!wholeDay && !entryHours.length)}>{busy ? <Loading label="Salvataggio…" reserve="Aggiungi" /> : "Aggiungi"}</button>
            </div>
            {duplicate && <p className="ui-notice" role="status">{target?.label}: già registrato per questa data.</p>}
            {entrySuccess && <p className="ui-notice" role="status">{entrySuccess}</p>}
            <div className="opt">
              <button type="button"
                className={wholeDay ? "on" : ""}
                aria-pressed={wholeDay}
                onClick={() => setWholeDay(!wholeDay)}
              >
                Tutto il giorno
              </button>
              <button type="button"
                className={kind === "dis" ? "on" : ""}
                aria-pressed={kind === "dis"}
                onClick={() => { setKind(kind === "abs" ? "dis" : "abs"); setChosen(undefined); setSelected(0); }}
              >
                A disposizione
              </button>
            </div>
            {!wholeDay && <div className="hrs entry-hours" role="group" aria-label="Ore da aggiungere">{hours.map(h => <button key={h} type="button" aria-label={`Aggiungi ${h}ª ora`} aria-pressed={entryHours.includes(h)} className={entryHours.includes(h) ? "on" : ""} onClick={() => setEntryHours(entryHours.includes(h) ? entryHours.filter(v => v !== h) : [...entryHours, h])}>{h}</button>)}</div>}
            {kind === "abs" && <>
              <ClassificationChoices value={classification} onChange={setClassification} />
              <label className="entry-note">Note (facoltative)<textarea aria-label="Note nuova assenza" value={entryNote} disabled={busy} onChange={e => setEntryNote(e.target.value)} /></label>
            </>}
            {<AttachmentField key={`${day}|${kind}|${target?.id}`} value={entryAttachment} onPendingChange={setAttachmentPending} onChange={setEntryAttachment} disabled={busy} />}
            {kind === "dis" && (
              <label className="dis-location">
                Sede della disposizione
                <select value={site} onChange={(e) => setSite(e.target.value)}>
                  <option value="centrale">Centrale</option>
                  <option value="succursale">Succursale</option>
                </select>
              </label>
            )}
          </form>
        </div>
      </div>}
      {busy && !entryOpen && <Loading overlay label="Salvataggio…" />}
      {consultation && <CandidateDrawer open={consultation} cands={cands} pending={loadingCandidates} error={error} busy={busy} name={name} readOnlyReason="Solo consultazione" returnFocus={consultationTrigger.current} onAssign={() => {}} onClose={() => { ++candidateRequest.current; setConsultation(undefined); setLoadingCandidates(false); }} />}
      {open && (
        <CandidateDrawer
          open={open}
          cands={cands.map(c => ({ ...c, name: entryExitLabel(c.id, open.h) || c.name }))}
          refusedIds={(data?.state.substitutionRefusals?.[day]?.[open.k] || []).map(r => r.teacher)}
          current={assigned[open.k]?.v}
          currentCategory={assigned[open.k]?.manualPaid ? "MANUAL_PAID" : assigned[open.k]?.manualAdvance ? "MANUAL_ADVANCE" : assigned[open.k]?.t}
          currentNote={assigned[open.k]?.note}
          busy={busy}
          pending={loadingCandidates}
          error={error}
          readOnlyReason={!canAssign(open.sede) ? `Assegnazione riservata alla sede ${open.sede || "non indicata"}` : undefined}
          name={name}
          onClose={() => {
            ++candidateRequest.current;
            setLoadingCandidates(false);
            setOpen(undefined);
          }}
          onAssign={async (value, exceptional, category, note) => {
            if (!canAssign(open.sede) || busy || !ready || loadedDay !== day) return;
            const selectedRow = open;
            invalidate();
            ++candidateRequest.current; setLoadingCandidates(false); setOpen(undefined);
            setBusy(true); setError("");
            try {
              const saved = await api<{ warning?: string | null }>("assignments", { day, key: selectedRow.k, value, exceptional, category, note, expected: preconditions(candidateBaseline.current, "assignments", { day, key: selectedRow.k }) });
              setBudgetWarning(saved.warning || "");
              ++candidateRequest.current; setLoadingCandidates(false); setOpen(undefined);
              try { await refresh(); } catch { setError("Assegnazione salvata. Impossibile aggiornare i dati: usa Riprova."); }
            } catch (e) {
              setError(String(e));
              try {
                const latest = await refresh();
                candidateBaseline.current = latest?.concurrency;
                setCands(await api<Candidate[]>("candidates?" + new URLSearchParams({ day, key: selectedRow.k, include_manual: "true" }))); setOpen(selectedRow); }
              catch { setOpen(undefined); }
            } finally { setBusy(false); }
          }}
        />
      )}
    </>
  );
}

function BackupSection({ onSummary, revision, onRestored, onPendingChange, onChanged }: { onPendingChange: (pending: boolean) => void; onSummary: (value: string) => void; revision: number; onRestored: () => void; onChanged: () => void }) {
  const backupGeneration = useRef<number | undefined>(undefined);
  const [backups, setBackups] = useState<{ filename: string; created_at: string; size: number }[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const { refresh: loadBackups, loading: listing, ready: backupsReady, loadError } = useQuietRefresh(
    () => api<typeof backups & { generation: number }>('backups'),
    values => { backupGeneration.current = values.generation; setBackups(values); setLoaded(true); }, loading, 'settings-backups:' + revision,
  );
  useEffect(() => { void loadBackups().catch(() => {}); }, [revision]);
  useEffect(() => {
    onSummary(error ? 'Backup non disponibili' : !loaded ? 'Caricamento…' : backups.length ? `${backups.length} backup · ultimo ${new Date(backups[0].created_at).toLocaleDateString('it-IT')}` : 'Nessun backup');
  }, [backups, error, loaded, onSummary]);
  const run = async (filename?: string, remove = false) => {
    if (loading || !backupsReady) return;
    if (filename && !window.confirm(remove ? `Eliminare definitivamente il backup ${filename}?` : `Ripristinare il backup ${filename}? I dati attuali verranno sovrascritti. Questa operazione non è annullabile.`)) return;
    setLoading(true); onPendingChange(true); setError(''); setSuccess('');
    try {
      await api(filename ? remove ? 'backups/delete' : 'backups/restore' : 'backups', filename ? { filename, confirm: true, _generation: backupGeneration.current } : {});
      setSuccess(remove ? 'Backup eliminato.' : filename ? 'Backup ripristinato con successo.' : 'Backup creato con successo.');
      if (filename && !remove) onRestored();
      onChanged();
      try { await loadBackups(); } catch { setError('Operazione completata. Impossibile aggiornare i backup: usa Riprova.'); }
    } catch (e) { setError(String(e)); }
    finally { setLoading(false); onPendingChange(false); }
  };
  const formatSize = (bytes: number) => bytes < 1024 ? `${bytes} B` : bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(2)} MB`;
  return <section className="settings-subsection" aria-label="Backup del database">
    <h3>Backup correnti</h3>
    <div className="ui-actions"><button className="ui-button ui-button-primary" onClick={() => void run()} disabled={loading || !backupsReady}>Crea backup manuale</button></div>
    {error && <p className="ui-notice ui-notice-error" role="alert">{error}</p>}
    {success && <p className="ui-notice" role="status">{success}</p>}
    <LoadingRegion local pending={listing || loading} label={loading ? "Elaborazione…" : undefined} blocked={!backupsReady || loading} error={loadError ? (error || loadError) : undefined} retry={() => void loadBackups().catch(() => {})}>
    {loaded && !backups.length ? <p className="settings-muted">Nessun backup disponibile</p> : <ul className="settings-list backup-list">
      {backups.map(backup => <li key={backup.filename}>
        <div title={backup.filename}>{new Date(backup.created_at).toLocaleString('it-IT')} · {formatSize(backup.size)}</div>
        <div className="ui-actions"><button className="ui-button" disabled={loading || !backupsReady} onClick={() => void run(backup.filename)}>Ripristina</button><button className="ui-button ui-button-danger" aria-label={`Elimina backup ${backup.filename}`} disabled={loading || !backupsReady} onClick={() => void run(backup.filename, true)}>Elimina</button></div>
      </li>)}
    </ul>}
    </LoadingRegion>
  </section>;
}
createRoot(document.getElementById("root")!).render(<App />);
