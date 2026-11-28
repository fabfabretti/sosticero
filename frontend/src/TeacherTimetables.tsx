import { Loading, LoadingRegion, paintLoading } from './Loading';
import { useQuietRefresh } from './useQuietRefresh';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { buildTeacherTimetables, norm, teacherSearchText, DAYS, HOURS } from './timetables';
import { generateTimetablePdf, projectTimetableExport } from './timetablePdf';
import { HourHelp } from './Tooltip';
import type { Reception } from './Receptions';

export type Lesson = { room?: string | null; activityLabels?: string[]; classes?: string[]; activities?: string[]; special?: string; site?: string | null; disabled?: boolean };
type Dataset = {
  teachers: Record<string, { id: string; name: string; role?: string; importedName?: string; nameOverride?: NameOverride; code?: string; retired?: boolean; managedPerson?: boolean; coveredBy?: string; replaces?: string; continuousAbsence?: boolean; staffingPeriod?: { id: string; start: string; end: string | null } }>;
  lessons: Record<string, Lesson>;
  classes?: string[];
  receptions?: Reception[];
  studentGroups?: StudentGroup[];
  excludedPOT?: Record<string, Lesson>;
};
type Group = { before: Record<string, Lesson | null>; after: Record<string, Lesson | null>; conflicts: { id: string; effective: string | null }[] };
type Override = { id: string; teacher: string; start: string; end: string | null; reset: boolean; groups: Group[]; appointment?: string };
type Orari = { generation?: number; effective: string | null; day: string; basis: string; version: string; imported: Dataset; editBaseline?: Dataset; dataset: Dataset; overrides: Override[]; hourTypes?: Record<string, { label: string; available: boolean }> };
type Draft = { _generation?: number; teacher: string; start: string; end: string; cells: Record<string, Lesson | null>; links: string[][]; basis: string; reset: boolean };
type Impact = { generation?: number; token: string; overlaps?: { day: string; key: string; message: string }[]; days: { day: string; assignments: string[]; issues: { key: string; message: string }[] }[] };
type Deletion = { record: Override; basis: string; impact: Impact };
type NameOverride = { name: string; originalName: string };
type NameDraft = NameOverride & { _generation?: number; teacher: string; previous: NameOverride | null };
const DAY_LABELS: Record<string, string> = { lun: 'Lun', mar: 'Mar', mer: 'Mer', gio: 'Gio', ven: 'Ven' };
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' }).format(new Date());
const dateLabel = (s: string) => s.split('-').reverse().join('/');
export const isClassActivity = (l: Lesson | null | undefined) => !!l && ['POT', 'ALF', 'PE', 'RIT', 'DIS'].includes((l.activities?.length ? l.activities.join(',') : l.special) || '');
export const supportHour = (l: Lesson | null | undefined, role?: string) => role === 'sostegno' && !!l?.classes?.length && !(l.activities?.length || l.special);
export const editableHour = (l: Lesson | null | undefined) => !!l && (!l.classes?.length || (isClassActivity(l) && !!l.disabled)) && !!(l.activities?.length || l.special);
export const movableHour = (l: Lesson | null | undefined, _role?: string) => !!l;
export function moveHour(cells: Draft['cells'], source: string, target: string, role?: string) {
  if (!(source in cells) || !(target in cells) || source === target || !movableHour(cells[source], role) || (cells[target] && !movableHour(cells[target], role))) return cells;
  return { ...cells, [source]: cells[target], [target]: cells[source] };
}
const week = (ds: Dataset, teacher: string) => Object.fromEntries(DAYS.flatMap(d => HOURS.map(h => [`${d}|${h}`, ds.lessons[`${teacher}|${d}|${h}`] || null])));
export function activeOverride(records: Override[], teacher: string, day: string, appointment?: string) {
  const revisions = new Map<string, Override>();
  records.filter(r => r.teacher === teacher && r.appointment === appointment).forEach(r => revisions.set(r.start, r));
  const all = [...revisions.values()];
  const reset = all.filter(r => r.reset && r.start <= day).map(r => r.start).sort().at(-1) || '';
  return all.filter(r => r.start >= reset && r.start <= day && (!r.end || r.end >= day)).sort((a, b) => b.start.localeCompare(a.start))[0];
}

export function TimetableCard({ render }: { render: () => ReactNode }) {
  return render();
}

export function ProgressiveTimetables({ scope, ready, children }: { scope: string; ready: boolean; children: ReactNode[] }) {
  const [rendered, setRendered] = useState({ scope: '', count: 6 });
  const count = rendered.scope === scope ? rendered.count : 6;
  useEffect(() => {
    if (rendered.scope !== scope) {
      setRendered({ scope, count: 6 });
      return;
    }
    if (!ready || count >= children.length) return;
    // Give paint and input a turn between batches, even when the browser stays busy.
    const timer = setTimeout(() => setRendered({ scope, count: count + 6 }), 32);
    return () => clearTimeout(timer);
  }, [scope, rendered.scope, count, children.length, ready]);
  // Local state keeps already mounted card elements unchanged between batches.
  return <><div className="orari-grids">{children.slice(0, count)}</div>
    {ready && count < children.length && <Loading label="Caricamento altri orari…" />}</>;
}

export function TeacherTimetables({ api }: { api: <T>(url: string, body?: unknown) => Promise<T> }) {
  const [data, setData] = useState<Orari>();
  const [viewDay, setViewDay] = useState(today);
  const [classEdit, setClassEdit] = useState<{ teacher: string; slot: string; value: string; site: string; kind: string; kindQuery?: string; query?: string; classChanged?: boolean; kindChanged?: boolean }>();
  const activityDialog = useRef<HTMLDialogElement>(null);
  const activityTrigger = useRef<HTMLButtonElement | null>(null);
  const [classIndex, setClassIndex] = useState(0);
  const [kindIndex, setKindIndex] = useState(0);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [query, setQuery] = useState('');
  const [view, setView] = useState<'teachers' | 'classes'>('teachers');
  const [draft, setDraft] = useState<Draft>();
  const [nameDraft, setNameDraft] = useState<NameDraft>();
  const [nameStatus, setNameStatus] = useState('');
  const [impact, setImpact] = useState<Impact>();
  const [deletion, setDeletion] = useState<Deletion>();
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState<{ x: number; y: number; slot: string; target: string }>();
  const pointer = useRef<{ teacher: string; slot: string; x: number; y: number; moved: boolean } | undefined>(undefined);
  const suppressClick = useRef(false);
  const request = useRef(0);
  const baseline = useRef<Draft | undefined>(undefined);
  const tables = useRef(new Map<string, HTMLTableElement>());
  const scrollAnchor = useRef<{ teacher: string; top: number } | undefined>(undefined);
  const rememberTimetable = (teacher: string | undefined) => {
    const table = teacher && tables.current.get(teacher);
    if (table) scrollAnchor.current = { teacher, top: table.getBoundingClientRect().top };
  };
  useLayoutEffect(() => {
    const anchor = scrollAnchor.current;
    if (!anchor) return;
    scrollAnchor.current = undefined;
    const frame = requestAnimationFrame(() => {
      const table = tables.current.get(anchor.teacher);
      if (table) window.scrollBy({ top: table.getBoundingClientRect().top - anchor.top, behavior: 'instant' });
    });
    return () => cancelAnimationFrame(frame);
  }, [draft?.teacher, nameDraft?.teacher]);
  const [groupDirty, setGroupDirty] = useState(false);
  const dirty = !!draft || !!nameDraft || groupDirty;
  const endpoint = (day: string) => 'orari?' + new URLSearchParams({ day });
  const { refresh: quietRefresh, enter, invalidate: invalidateRefresh, loading, ready, loadError } = useQuietRefresh(
    () => api<Orari>(endpoint(viewDay)),
    next => setData(old => JSON.stringify(old) === JSON.stringify(next) && old?.generation === next.generation ? old : next),
    dirty || busy || !!classEdit || !!impact || !!deletion || !!drag,
    viewDay, false, endpoint(viewDay),
  );
  useEffect(() => { void enter().catch(e => setError(String(e))); }, [api, viewDay]);
  useEffect(() => {
    if (!dirty) return;
    const unload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    const navigate = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.('a');
      if (link && !window.confirm('Uscire e scartare le modifiche non salvate?')) { e.preventDefault(); e.stopPropagation(); }
    };
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', navigate, true);
    return () => { window.removeEventListener('beforeunload', unload); document.removeEventListener('click', navigate, true); };
  }, [dirty]);
  useEffect(() => { if (classEdit && activityDialog.current && !activityDialog.current.open) { activityDialog.current.showModal(); activityDialog.current.querySelector<HTMLInputElement>('input:not(:disabled)')?.focus(); } }, [classEdit]);
  const displayed = useMemo(() => {
    if (!data || !draft) return data?.dataset;
    const lessons = { ...data.dataset.lessons };
    for (const [k, v] of Object.entries(draft.cells)) {
      if (v) lessons[`${draft.teacher}|${k}`] = v; else delete lessons[`${draft.teacher}|${k}`];
    }
    return { ...data.dataset, lessons };
  }, [data, draft]);
  const receptionsBySlot = useMemo(() => {
    const slots = new Map<string, Reception[]>();
    for (const reception of data?.dataset.receptions || []) {
      const key = `${reception.teacher}|${reception.day}|${reception.hour}`;
      slots.set(key, [...(slots.get(key) || []), reception]);
    }
    return slots;
  }, [data]);
  const grids = useMemo(() => displayed ? buildTeacherTimetables(displayed) : [], [displayed]);
  const filtered = useMemo(() => {
    const q = norm(query);
    return q ? grids.filter(g => norm(teacherSearchText(g)).includes(q)) : grids;
  }, [grids, query]);
  const name = (id: string) => data?.dataset.teachers[id]?.name || id;
  const discard = () => { rememberTimetable(draft?.teacher || nameDraft?.teacher); setClassEdit(undefined); request.current++; baseline.current = undefined; setDraft(undefined); setNameDraft(undefined); setImpact(undefined); setDeletion(undefined); setDrag(undefined); setGroupDirty(false); setError(''); };
  const beginName = (teacher: string) => {
    if (!data || !ready || data.day !== viewDay || busy || groupDirty || (dirty && !window.confirm('Scartare la bozza corrente?'))) return;
    discard(); setNameStatus('');
    rememberTimetable(teacher);
    const previous = data.dataset.teachers[teacher].nameOverride || null;
    setNameDraft({ _generation: data.generation, teacher, previous, name: previous?.name || '', originalName: previous?.originalName || '' });
  };
  const saveName = async (remove = false) => {
    if (!nameDraft || busy || !ready) return;
    setBusy(true); setError(''); setNameStatus('');
    try {
      invalidateRefresh();
      await api('orari/name', { _generation: nameDraft._generation, teacher: nameDraft.teacher, previous: nameDraft.previous,
        value: remove ? null : { name: nameDraft.name, originalName: nameDraft.originalName } });
      rememberTimetable(nameDraft.teacher); setNameDraft(undefined);
      setNameStatus(remove ? 'Nome importato ripristinato.' : 'Nome aggiornato.');
      try { await quietRefresh(); } catch { setError('Nome salvato. Impossibile aggiornare i dati: usa Riprova.'); }
    } catch (e) { setError(String(e)); }
    finally { setBusy(false); }
  };
  const begin = (teacher: string) => {
    if (!data || !ready || data.day !== viewDay || busy || groupDirty || (dirty && !window.confirm('Scartare la bozza corrente?'))) return;
    rememberTimetable(teacher);
    setClassEdit(undefined);
    setNameDraft(undefined); setNameStatus('');
    const current = activeOverride(data.overrides || [], teacher, viewDay, data.dataset.teachers[teacher]?.replaces ? data.dataset.teachers[teacher].staffingPeriod?.id : undefined);
    const next = { _generation: data.generation, teacher, start: viewDay, end: current?.end || '', cells: week(data.dataset, teacher), links: (current?.groups || []).map(g => Object.keys(g.before)).filter(g => g.length > 1), basis: data.basis, reset: false };
    baseline.current = next;
    setDraft(next);
    setImpact(undefined); setDeletion(undefined); setDrag(undefined); setError('');
  };
  const change = (values: Partial<Draft>) => { setDraft(d => d && ({ ...d, ...values })); setImpact(undefined); setError(''); };
  const startAt = async (start: string) => {
    if (!draft || busy || !ready || !start || start === draft.start) return;
    const changed = draft.reset !== baseline.current?.reset || draft.end !== baseline.current?.end || JSON.stringify(draft.cells) !== JSON.stringify(baseline.current?.cells);
    if (changed && !window.confirm('Scartare le modifiche non salvate e cambiare la decorrenza?')) return;
    setBusy(true); setError('');
    try {
      const result = await api<Orari>(endpoint(start));
      const current = activeOverride(result.overrides || [], draft.teacher, start, result.dataset.teachers[draft.teacher]?.replaces ? result.dataset.teachers[draft.teacher].staffingPeriod?.id : undefined);
      const next = { _generation: result.generation, teacher: draft.teacher, start, end: current?.end || '', cells: week(result.dataset, draft.teacher), links: (current?.groups || []).map(g => Object.keys(g.before)).filter(g => g.length > 1), basis: result.basis, reset: false };
      setData(result); setViewDay(start);
      baseline.current = next;
      setDraft(next);
      setImpact(undefined); setDrag(undefined);
    } catch (e) { setError(String(e)); }
    finally { setBusy(false); }
  };
  const move = (teacher: string, from: string, to: string) => {
    if (!draft || draft.teacher !== teacher || busy) return;
    setClassEdit(undefined);
    const next = moveHour(draft.cells, from, to, data?.imported?.teachers[teacher]?.role || data?.dataset.teachers[teacher]?.role);
    if (next === draft.cells) { setError('Scegli una destinazione nello stesso orario.'); return; }
    change({ cells: next, links: [...draft.links, [from, to]], reset: false }); setDrag(undefined);
    requestAnimationFrame(() => tables.current.get(teacher)?.querySelector?.<HTMLButtonElement>(`td[data-timetable-slot="${to}"] button.orari-cell-button`)?.focus({ preventScroll: true }));
  };
  const openHour = (teacher: string, slot: string, trigger: HTMLButtonElement) => {
    if (suppressClick.current) { suppressClick.current = false; return; }
    const value = draft?.cells[slot];
    activityTrigger.current = trigger;
    setClassEdit({ teacher, slot, value: value?.classes?.[0] || '', site: value?.site || '', kind: value?.activities?.[0] || value?.special || '' });
  };
  const togglePot = (slot: string) => {
    const value = draft?.cells[slot];
    if (!draft || !value || busy) return;
    const next = { ...value };
    if (next.disabled) delete next.disabled; else next.disabled = true;
    change({ cells: { ...draft.cells, [slot]: next }, reset: false });
  };
  const apply = async (result: Impact) => {
    if (!draft) return;
    invalidateRefresh();
    await api('orari/override', { ...draft, end: draft.end || null, token: result.token });
    discard();
    try { await quietRefresh(); } catch { setError('Salvato. Impossibile aggiornare i dati: usa Riprova.'); }
  };
  const save = async (confirmed?: Impact) => {
    if (!draft || busy || !ready) return;
    const n = ++request.current;
    setBusy(true); setError(''); setImpact(undefined);
    try {
      const result = confirmed || await api<Impact>('orari/preview', { ...draft, end: draft.end || null });
      if (n !== request.current) return;
      if (!confirmed && (result.days.some(d => d.issues.length > 0) || !!result.overlaps?.length)) setImpact(result);
      else await apply(result);
    } catch (e) { if (n === request.current) setError(String(e)); }
    finally { setBusy(false); }
  };
  const remove = async (record: Override, confirmed?: Deletion) => {
    if (!data || !ready || data.day !== viewDay || busy || (!confirmed && !window.confirm(`${dirty ? 'Scartare la bozza corrente ed eliminare' : 'Eliminare'} la modifica dal ${dateLabel(record.start)} e tutte le sue revisioni?`))) return;
    if (!confirmed && dirty) discard();
    const n = ++request.current;
    const basis = confirmed?.basis || data.basis;
    const body = { _generation: confirmed?.impact.generation ?? data.generation, delete: true, id: record.id, teacher: record.teacher, start: record.start, basis };
    setBusy(true); setError(''); if (!confirmed) setDeletion(undefined);
    try {
      const result = confirmed?.impact || await api<Impact>('orari/preview', body);
      if (n !== request.current) return;
      if (!confirmed && (result.days.some(d => d.issues.length > 0) || !!result.overlaps?.length)) { setDeletion({ record, basis, impact: result }); return; }
      await api('orari/override', { ...body, token: result.token });
      setDeletion(undefined);
      try { await quietRefresh(); } catch { setError('Eliminato. Impossibile aggiornare i dati: usa Riprova.'); }
    } catch (e) { if (n === request.current) setError(String(e)); }
    finally { setBusy(false); }
  };
  const editedHour = classEdit && draft?.teacher === classEdit.teacher ? draft.cells[classEdit.slot] : undefined;
  const editRole = classEdit && (data?.imported?.teachers[classEdit.teacher]?.role || data?.dataset.teachers[classEdit.teacher]?.role);
  const editedActivity = classEdit?.kind || (editRole === 'sostegno' ? 'sostegno' : 'lezione');
  const kindOptions = [{ value: '', label: 'Lezione' }, ...Object.entries({ ...Object.fromEntries(['POT', 'ALF', 'PE', 'RIT', 'DIS', 'UTC', 'UTS'].map(code => [`code:${code}`, { label: code, available: false }])), ...data?.hourTypes }).filter(([key]) => key.startsWith('code:')).map(([key, type]) => ({ value: key.slice(5), label: type.label })).sort((a, b) => a.label.localeCompare(b.label))];
  const kindSuggestions = classEdit?.kindQuery !== undefined ? kindOptions.filter(option => norm(option.label).includes(norm(classEdit.kindQuery!))) : [];
  const chooseKind = (kind: string) => { if (classEdit) setClassEdit({ ...classEdit, kind, kindQuery: undefined, kindChanged: true }); setKindIndex(0); };
  const classSuggestions = classEdit?.query ? [...new Set([...(data?.dataset.classes || []), ...Object.values(data?.dataset.lessons || {}).flatMap(l => l.classes || [])])]
    .filter(c => norm(c).includes(norm(classEdit.query!)))
    .sort((a, b) => Number(!norm(a).startsWith(norm(classEdit.query!))) - Number(!norm(b).startsWith(norm(classEdit.query!))) || a.localeCompare(b))
    .slice(0, 6) : [];
  const chooseClass = (value: string) => { if (classEdit) setClassEdit({ ...classEdit, value, query: undefined, classChanged: true }); setClassIndex(0); };
  const closeActivityEditor = () => {
    const edited = classEdit;
    activityDialog.current?.close(); setClassEdit(undefined);
    requestAnimationFrame(() => {
      const button = edited && tables.current.get(edited.teacher)?.querySelector?.<HTMLButtonElement>(`td[data-timetable-slot="${edited.slot}"] button.orari-cell-button`);
      (button || activityTrigger.current)?.focus({ preventScroll: true });
    });
  };
  const dragged = drag && draft?.cells[drag.slot];
  return <section className="ui-page orari" aria-labelledby="orari-title">
    <h2 className="ui-title" id="orari-title">Orari</h2>
    <p className="sub">{data ? data.effective ? `Orario dal ${dateLabel(data.effective)}` : 'Orario attuale' : ''}</p>
    <nav className="ui-actions staffing-tabs" aria-label="Viste orari">{(['teachers', 'classes'] as const).map(tab => <button key={tab} type="button" className={'ui-button' + (view === tab ? ' on' : '')} aria-pressed={view === tab} onClick={() => { if (tab !== view && (!dirty || window.confirm('Scartare le modifiche non salvate?'))) { discard(); setQuery(''); setView(tab); } }}>{tab === 'teachers' ? 'Docenti' : 'Classi'}</button>)}</nav>
    <div className="ui-surface orari-toolbar">
      <label className="orari-filter">Cerca {view === 'teachers' ? 'docente' : 'classe'}<input type="search" aria-label={view === 'teachers' ? 'Cerca docente' : 'Cerca classe'} value={query} onChange={e => setQuery(e.target.value)} /></label>
      <label>Orario al<input type="date" value={viewDay} disabled={busy} onChange={e => {
        if (!e.target.value || (dirty && !window.confirm('Scartare la bozza e cambiare data?'))) return;
        discard(); setViewDay(e.target.value);
      }} /></label>
      {view === 'teachers' && <><button type="button" className="ui-button" disabled={!data || data.day !== viewDay || dirty || busy || exporting || !grids.length} onClick={async () => {
        if (!ready || !data || data.day !== viewDay || dirty || busy || exporting) return;
        setExporting(true); setError('');
        try { await paintLoading(); generateTimetablePdf(projectTimetableExport(data.dataset), data.day, data.effective).save(`orari-${data.day}.pdf`); }
        catch (e) { setError(`Impossibile generare il PDF: ${e instanceof Error ? e.message : String(e)}`); }
        finally { setExporting(false); }
      }}>{exporting ? <Loading label="Generazione…" reserve="Scarica PDF completo" /> : 'Scarica PDF completo'}</button>
      <span className="sub">Salva o annulla le modifiche prima di esportare.</span>
      </>}
    </div>
    {view === 'teachers' && <div inert={!ready || busy || !!draft || !!nameDraft}><StudentGroupEditor key={viewDay} api={api} day={viewDay} onDirty={setGroupDirty} onSaved={async () => { invalidateRefresh(); await quietRefresh(); }} /></div>}
    <div className="orari-legend" aria-label="Legenda sedi">
      <span className="campus-centrale"><i aria-hidden="true" />C · Centrale</span>
      <span className="campus-succursale"><i aria-hidden="true" />S · Succursale</span>
      <span className="campus-unknown"><i aria-hidden="true" />? · Sede ignota</span>
    </div>
    {error && <p className="ui-notice ui-notice-error" role="alert">{error}</p>}
    {nameStatus && <p className="ui-notice" role="status">{nameStatus}</p>}
    <LoadingRegion pending={loading || busy} label={busy ? "Elaborazione…" : undefined} blocked={!ready || busy || exporting} error={loadError} retry={() => void quietRefresh().catch(() => {})}>
    {view === 'classes' ? <ClassTimetables dataset={data?.dataset} query={query} scope={viewDay} ready={ready && data?.day === viewDay} /> : <>
    {data && !filtered.length && <p>Nessun docente trovato.</p>}
    <div inert={groupDirty}><ProgressiveTimetables scope={`${viewDay}|${norm(query)}`} ready={ready && data?.day === viewDay}>{filtered.map(g => <TimetableCard key={g.id} render={() => {
      const staffing = data?.dataset.teachers[g.id];
      const managed = staffing?.managedPerson || staffing?.coveredBy || staffing?.replaces || staffing?.continuousAbsence;
      const editing = draft?.teacher === g.id;
      const hours = editing && draft ? Object.values(draft.cells) : Object.values(week(data!.dataset, g.id));
      const availableHours = hours.filter(hour => hour && (hour.activities?.length ? hour.activities : [hour.special || '']).every(code => data?.hourTypes?.[`code:${code}`]?.available));
      const enabledHours = availableHours.filter(hour => !hour?.disabled).length;
      const current = activeOverride(data?.overrides || [], g.id, viewDay, staffing?.replaces ? staffing.staffingPeriod?.id : undefined);
      const records = (data?.overrides || []).filter(r => r.teacher === g.id).filter((r, i, all) => !all.slice(i + 1).some(other => other.start === r.start && other.appointment === r.appointment));
      const upcoming = records.filter(r => r.start > viewDay && !r.reset && r.groups.length).sort((a, b) => a.start.localeCompare(b.start))[0];
      const marker = current?.groups.length ? current : upcoming;
      const review = current?.groups.some(group => group.conflicts.some(c => !c.effective || c.effective <= viewDay));
      return <div className={'ui-surface orari-card' + (editing ? ' orari-editing' : '') + (staffing?.continuousAbsence || staffing?.coveredBy ? ' orari-absent-original' : '')} key={g.id}>
        <div className="orari-card-header"><h3>{staffing?.replaces && <><del>{name(staffing.replaces)}</del>{' → '}</>}{g.importedName && <><del className="orari-imported-name">{g.importedName}</del>{' '}</>}{g.name} <small>{g.code}</small></h3><div className="orari-card-actions">
          {marker && <span className="orari-modified">MODIFICATO · dal {dateLabel(marker.start)}{marker.end ? ` al ${dateLabel(marker.end)}` : ''}{marker.start > viewDay ? ' · programmato' : ''}</span>}
          {review && <span className="orari-review">Da verificare</span>}
          <button className="ui-button" disabled={busy || editing || (!!managed && !staffing?.replaces)} onClick={() => begin(g.id)} aria-label={`Modifica orario di ${g.name}`}>Modifica orario</button>
          <button className="ui-button" disabled={busy || !!managed} onClick={() => beginName(g.id)} aria-label={`Modifica nome di ${g.name}`}>Modifica nome</button>
        </div></div>
        {managed && <p className="orari-staffing-status">{staffing?.continuousAbsence && 'Assenza prolungata · '}{staffing?.coveredBy ? `Coperto da ${name(staffing.coveredBy)}` : staffing?.replaces ? `Supplente di ${name(staffing.replaces)}` : 'Identità personale'}{staffing?.staffingPeriod && ` · dal ${dateLabel(staffing.staffingPeriod.start)}${staffing.staffingPeriod.end ? ` al ${dateLabel(staffing.staffingPeriod.end)}` : ' · in corso'}`} · Gestito in Amministrazione</p>}
        {nameDraft?.teacher === g.id && <form className="orari-name-editor" aria-label={`Modifica nome di ${g.name}`} onSubmit={e => { e.preventDefault(); void saveName(); }}>
          <p className="sub">Nome importato: {data?.dataset.teachers[g.id].importedName || g.name}</p>
          <div className="orari-name-fields">
            <label>Nome da mostrare<input autoFocus required maxLength={200} value={nameDraft.name} disabled={busy} onChange={e => setNameDraft({ ...nameDraft, name: e.target.value })} /></label>
            <label>Docente originale<input required maxLength={200} value={nameDraft.originalName} disabled={busy} onChange={e => setNameDraft({ ...nameDraft, originalName: e.target.value })} /></label>
          </div>
          <p className="sub">Cambia solo il nome, anche nelle giornate passate. Permessi e recuperi restano sullo stesso conto.</p>
          <div className="orari-name-actions">
            <button className="ui-button ui-button-primary" disabled={busy || !nameDraft.name.trim() || !nameDraft.originalName.trim()}>{busy ? <Loading label="Salvataggio…" reserve="Salva nome" /> : 'Salva nome'}</button>
            {nameDraft.previous && <button type="button" className="ui-button" disabled={busy} onClick={() => void saveName(true)}>Rimuovi nome personalizzato</button>}
            <button type="button" className="ui-button" disabled={busy} onClick={() => { rememberTimetable(g.id); setNameDraft(undefined); setError(''); }}>Annulla</button>
          </div>
        </form>}
        {!!availableHours.length && <p className="orari-cdc">Disponibilità supplenze: {Math.round(enabledHours / availableHours.length * 100)}% · {enabledHours}/{availableHours.length} ore</p>}
        {g.cdcName && <p className="orari-cdc" title={`${g.cdc ? g.cdc + ' · ' : ''}${g.cdcName}`}>{g.cdc ? `${g.cdc} · ` : ''}{g.cdcName}</p>}
        {!!records.length && <details className="orari-history" open={!!upcoming || editing}><summary>Modifiche salvate ({records.length})</summary>{records.map(r => <div className="orari-history-row" key={r.id}><button disabled={busy || editing} onClick={() => { if (r.start === viewDay) { begin(g.id); } else { discard(); setViewDay(r.start); } }}>{r.reset ? 'Ripristino' : 'Modifica'} dal {dateLabel(r.start)}{r.end ? ` al ${dateLabel(r.end)}` : ''}</button><button className="ui-button" disabled={busy} aria-label={`Elimina modifica di ${g.name} dal ${dateLabel(r.start)}`} onClick={() => remove(r)}>Elimina</button></div>)}</details>}
        {deletion?.record.teacher === g.id && <div className="orari-impact" aria-label="Conferma eliminazione"><p>Eliminare la modifica dal {dateLabel(deletion.record.start)}? {deletion.impact.days.reduce((sum, d) => sum + d.issues.length, 0)} assegnazioni da verificare. Le assegnazioni restano conservate.</p>{deletion.impact.overlaps?.map(i => <p key={`${i.day}|${i.key}|${i.message}`}>{dateLabel(i.day)} · {i.key}: {i.message}</p>)}<details><summary>Mostra dettagli</summary>{deletion.impact.days.filter(d => d.issues.length > 0).map(d => <div key={d.day}><p>{dateLabel(d.day)}</p>{d.issues.map(i => <p key={i.key}>{i.key}: {i.message}</p>)}</div>)}</details><button className="ui-button ui-button-primary" disabled={busy} onClick={() => remove(deletion.record, deletion)}>Conferma ed elimina</button> <button className="ui-button" disabled={busy} onClick={() => setDeletion(undefined)}>Annulla</button></div>}
        {editing && draft && <>
          <div className="orari-edit-toolbar" role="group" aria-label={`Modifica orario di ${g.name}`}>
            <label>Dal<input type="date" required value={draft.start} disabled={busy} onChange={e => startAt(e.target.value)} /></label>
            <label>Al<input aria-label="Fino al (facoltativo)" type="date" min={draft.start} value={draft.end} disabled={busy || draft.reset} onChange={e => change({ end: e.target.value })} /></label>
            <button className="ui-button ui-button-primary" disabled={busy || (!!draft.end && draft.end < draft.start)} onClick={() => save()}>{busy ? <Loading label="Salvataggio…" reserve="Salva" /> : 'Salva'}</button>
            <button className="ui-button" disabled={busy} onClick={() => { if (data) change({ reset: true, end: '', cells: week(staffing?.replaces ? data.editBaseline || data.imported : data.imported, g.id) }); }}>Ripristina</button>
            <button className="ui-button" disabled={busy} onClick={discard}>Annulla</button>
          </div>
          <p className="orari-edit-hint">Trascina per spostare o scambiare · Seleziona una cella per aggiungere o modificare un’ora</p>
          <span className="sr-only">Per spostare con la tastiera: Alt e frecce su un’ora modificabile.</span>
          {review && <details className="orari-conflicts"><summary>Modifiche sospese: orario di partenza cambiato</summary><p>Ricrea le modifiche sulla nuova base oppure salva per scartarle.</p>{current?.groups.filter(group => group.conflicts.some(c => !c.effective || c.effective <= viewDay)).map((group, i) => <p key={i}>{Object.entries(group.after).map(([slot, l]) => `${DAY_LABELS[slot.split('|')[0]]} ${slot.split('|')[1]}ª: ${l ? (l.activities || [l.special]).join('/') : 'vuota'}`).join(' · ')}</p>)}</details>}
          {draft.reset && <p className="orari-edit-hint" role="status">Ripristino dell’orario originale dal {dateLabel(draft.start)} · Salva per confermare</p>}
          {impact && <div className="orari-impact" aria-label="Conferma modifica"><p>{impact.days.reduce((sum, d) => sum + d.issues.length, 0)} assegnazioni da verificare. Le assegnazioni restano conservate.</p>{impact.overlaps?.map(i => <p key={`${i.day}|${i.key}|${i.message}`}>{dateLabel(i.day)} · {i.key}: {i.message}</p>)}<details><summary>Mostra dettagli</summary>{impact.days.filter(d => d.issues.length > 0).map(d => <div key={d.day}><p>{dateLabel(d.day)}</p>{d.issues.map(i => <p key={i.key}>{i.key}: {i.message}</p>)}</div>)}</details><button className="ui-button ui-button-primary" disabled={busy} onClick={() => save(impact)}>Conferma e salva</button> <button className="ui-button" disabled={busy} onClick={() => setImpact(undefined)}>Indietro</button></div>}
        </>}
        <table ref={node => { if (node) tables.current.set(g.id, node); else tables.current.delete(g.id); }} className="orari-grid" aria-label={`Orario di ${g.name}`}><thead><tr><th scope="col">Ora</th>{DAYS.map(d => <th key={d} scope="col">{DAY_LABELS[d]}</th>)}</tr></thead><tbody>{HOURS.map((h, hi) => <tr key={h}><th scope="row">{h}ª</th>{DAYS.map((d, di) => {
          const cell = g.cells[di][hi], slot = `${d}|${h}`, value = editing ? draft?.cells[slot] : displayed?.lessons[`${g.id}|${slot}`];
          const activity = value?.activities?.[0] || value?.special || '';
          const role = data?.imported?.teachers[g.id]?.role || data?.dataset.teachers[g.id]?.role;
          const movable = movableHour(value, role);
          const special = editableHour(value), disabled = !!value?.disabled;
          const label = cell ? [...cell.classes, ...cell.codes].join(' · ') : '';
          const site = cell?.site === 'centrale' ? 'C' : cell?.site === 'succursale' ? 'S' : '?';
          const content = cell && <><span title={`${label} · ${site === 'C' ? 'Centrale' : site === 'S' ? 'Succursale' : 'Sede ignota'}`} className={`orari-session campus-${cell.site || 'unknown'}${special ? ' orari-special' : ''}${disabled ? ' orari-disabled' : ''}`}><span className="orari-session-label">{label}</span><span className="orari-session-meta">{cell.partners.length > 0 && <span className="orari-partners">Comp.</span>}<span className="orari-site" title={site === 'C' ? 'Centrale' : site === 'S' ? 'Succursale' : 'Sede ignota'}>{site}</span></span></span>{disabled && <span className="sr-only">Ora disabilitata: solo in caso di necessità</span>}</>;
          const destination = editing && drag?.target === slot;
          return <td key={d} data-timetable-slot={slot} data-teacher={g.id} className={(cell?.partners.length ? 'orari-shared ' : '') + (destination ? 'orari-destination' : '')}>
            {(data?.dataset.studentGroups || []).filter(group => group.teacher === g.id && group.day === d && group.hour === h).map(group => <span key={group.id} className={`orari-group campus-${group.site}`}><strong>Gruppo · {groupLabel(group)}</strong><small>{group.room} · {group.site === 'centrale' ? 'C' : 'S'}{cell || receptionsBySlot.has(`${g.id}|${d}|${h}`) ? ' · Sovrapposizione' : ''}</small></span>)}
            {data?.dataset.excludedPOT?.[`${g.id}|${d}|${h}`] && <span className="staffing-excluded"><del>POT</del> · non ereditato</span>}
            {receptionsBySlot.get(`${g.id}|${d}|${h}`)?.map(reception => <HourHelp key={`${d}|${h}`} text={`Ricevimento · ${DAY_LABELS[d]} ${h}ª · ${reception.time || 'Orario non specificato'} · ${reception.site || 'Sede da verificare'}${reception.location ? ' · ' + reception.location : ''}${cell ? ' · Sovrapposizione con attività in orario' : ''}`}><span className="orari-reception">R{cell ? ' · Sovrapposizione' : ''}</span></HourHelp>)}
            {editing && movable ? <><button type="button" className={'orari-cell-button' + (drag?.slot === slot ? ' orari-drag-source' : '')} disabled={busy} aria-label={`Modifica ${supportHour(value, role) ? 'sostegno ' : activity ? activity + ' ' : ''}${DAY_LABELS[d]} ${h}ª ${label}`}
              onKeyDown={e => {
                if (!e.altKey || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
                e.preventDefault();
                const nextDay = di + (e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0);
                const nextHour = h + (e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0);
                if (DAYS[nextDay] && HOURS.includes(nextHour)) move(g.id, slot, `${DAYS[nextDay]}|${nextHour}`);
              }}
              onPointerDown={e => {
                if (!movable || busy || e.button !== 0) return;
                pointer.current = { teacher: g.id, slot, x: e.clientX, y: e.clientY, moved: false };
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={e => {
                const p = pointer.current;
                if (!p || Math.hypot(e.clientX - p.x, e.clientY - p.y) < 8) return;
                p.moved = true; suppressClick.current = true; e.preventDefault();
                const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('td[data-timetable-slot]');
                const targetSlot = target?.dataset.timetableSlot || '';
                const legal = target?.dataset.teacher === p.teacher && targetSlot !== p.slot && draft && (draft.cells[targetSlot] === null || movableHour(draft.cells[targetSlot], role));
                setDrag({ x: e.clientX, y: e.clientY, slot: p.slot, target: legal ? targetSlot : '' });
              }}
              onPointerUp={e => {
                const p = pointer.current; pointer.current = undefined;
                if (!p?.moved) return;
                const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('td[data-timetable-slot]');
                if (target?.dataset.teacher === p.teacher && target.dataset.timetableSlot) move(p.teacher, p.slot, target.dataset.timetableSlot);
                setDrag(undefined); setTimeout(() => { suppressClick.current = false; }, 0);
              }}
              onPointerCancel={() => { pointer.current = undefined; setDrag(undefined); suppressClick.current = false; }}
              onClick={e => openHour(g.id, slot, e?.currentTarget)} onDoubleClick={e => openHour(g.id, slot, e?.currentTarget)}>{content}</button>
              {activity === 'POT' && (value?.activities?.length || 0) <= 1 && <button type="button" className="ui-button" disabled={busy} aria-pressed={disabled} aria-label={`${disabled ? 'Riattiva' : 'Disabilita'} ${DAY_LABELS[d]} ${h}ª ${label}`} onClick={() => togglePot(slot)}>{disabled ? 'Riattiva' : 'Disabilita'}</button>}
              </>
              : editing && !value ? <button type="button" className="orari-cell-button" disabled={busy} aria-label={`Aggiungi ora ${DAY_LABELS[d]} ${h}ª`} onClick={e => openHour(g.id, slot, e.currentTarget)}>+</button>: cell?.partners.length ? <HourHelp text={'Compresenza: ' + cell.partners.map(name).join(', ')}>{content}</HourHelp> : content}
          </td>;
        })}</tr>)}</tbody></table>
      </div>;
    }} />)}</ProgressiveTimetables></div>
    </>}
    </LoadingRegion>
    {classEdit && <dialog ref={activityDialog} className="orari-activity-editor" aria-labelledby="activity-editor-title" onCancel={e => { e?.preventDefault(); closeActivityEditor(); }}>
      <div className="orari-activity-header"><div><h3 id="activity-editor-title">{editedHour ? 'Modifica ora' : 'Aggiungi ora'}</h3><p className="sub">{name(classEdit.teacher)} · {DAY_LABELS[classEdit.slot.split('|')[0]]} {classEdit.slot.split('|')[1]}ª ora</p></div><button type="button" className="x" aria-label="Chiudi editor ora" onClick={closeActivityEditor}>×</button></div>
      <label className="orari-class-label" htmlFor="activity-kind">Tipo di ora</label>
      <div className="sw">
        <input id="activity-kind" role="combobox" aria-label="Tipo di ora" aria-autocomplete="list" aria-expanded={kindSuggestions.length > 0} aria-controls="activity-kind-suggestions" aria-activedescendant={kindSuggestions.length ? `activity-kind-${Math.min(kindIndex, kindSuggestions.length - 1)}` : undefined}
          disabled={busy} autoComplete="off" placeholder="Cerca un tipo di ora" value={classEdit.kindQuery ?? kindOptions.find(option => option.value === classEdit.kind)?.label ?? classEdit.kind}
          onClick={() => { if (classEdit.kindQuery === undefined) setClassEdit({ ...classEdit, kindQuery: '' }); }}
          onBlur={e => { if (!e.currentTarget.parentElement?.contains(e.relatedTarget)) setClassEdit(current => current && { ...current, kindQuery: undefined }); }}
          onChange={e => { setClassEdit({ ...classEdit, kindQuery: e.target.value }); setKindIndex(0); }}
          onKeyDown={e => {
            if (e.nativeEvent?.isComposing) return;
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setKindIndex((kindIndex + (e.key === 'ArrowDown' ? 1 : kindSuggestions.length - 1)) % Math.max(1, kindSuggestions.length)); }
            if (e.key === 'Enter') { e.preventDefault(); const option = kindSuggestions[kindIndex]; if (option) chooseKind(option.value); }
            if (e.key === 'Escape' && classEdit.kindQuery !== undefined) { e.preventDefault(); e.stopPropagation(); setClassEdit({ ...classEdit, kindQuery: undefined }); }
          }} />
        {!!kindSuggestions.length && <div className="sug" role="listbox" id="activity-kind-suggestions" aria-label="Tipi di ora suggeriti">{kindSuggestions.map((option, i) => <button type="button" role="option" id={`activity-kind-${i}`} key={option.value} aria-selected={kindIndex === i} className={kindIndex === i ? 'on' : ''} onClick={() => chooseKind(option.value)}>{option.label}<small>tipo di ora</small></button>)}</div>}
      </div>
      {classEdit.kindQuery !== undefined && !kindSuggestions.length && <p className="sub" role="status">Nessun tipo di ora trovato.</p>}
      <label className="orari-class-label" htmlFor="activity-class">Classe</label>
      <div className="sw">
        <input id="activity-class" role="combobox" aria-label={`Classe ${editedActivity}`} aria-autocomplete="list" aria-expanded={classSuggestions.length > 0} aria-controls="activity-class-suggestions" aria-activedescendant={classSuggestions.length ? `activity-class-${Math.min(classIndex, classSuggestions.length - 1)}` : undefined}
          disabled={busy} autoComplete="off" placeholder="Scrivi la classe, es. 3a" value={classEdit.query ?? classEdit.value}
          onChange={e => { setClassEdit({ ...classEdit, value: '', query: e.target.value }); setClassIndex(0); }}
          onKeyDown={e => {
            if (e.nativeEvent?.isComposing) return;
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setClassIndex((classIndex + (e.key === 'ArrowDown' ? 1 : classSuggestions.length - 1)) % Math.max(1, classSuggestions.length)); }
            if (e.key === 'Enter') { e.preventDefault(); const c = classSuggestions[classIndex]; if (c) chooseClass(c); }
          }} />
        {!!classSuggestions.length && <div className="sug" role="listbox" id="activity-class-suggestions" aria-label="Classi suggerite">{classSuggestions.map((c, i) => <button type="button" role="option" id={`activity-class-${i}`} key={c} aria-selected={classIndex === i} className={classIndex === i ? 'on' : ''} onClick={() => chooseClass(c)}>{c}<small>classe</small></button>)}</div>}
      </div>
      {!!classEdit.query && !classSuggestions.length && <p className="sub" role="status">Nessuna classe trovata.</p>}
      <button type="button" className="lk orari-clear-class" disabled={busy || (!classEdit.value && !classEdit.query)} onClick={() => chooseClass('')}>Nessuna classe</button>
      {editedHour?.classes && editedHour.classes.length > 1 && !classEdit.classChanged && <p className="sub">Classi conservate: {editedHour.classes.join(', ')}</p>}
      <fieldset className="orari-campus-choice" disabled={busy}><legend>Sede</legend><div className="opt" aria-label={`Sede ${editedActivity}`}>{[['centrale', 'Centrale'], ['succursale', 'Staccata'], ['', 'Non indicata']].map(([site, label]) => <button type="button" key={site} className={classEdit.site === site ? 'on' : ''} aria-pressed={classEdit.site === site} onClick={() => setClassEdit({ ...classEdit, site })}>{label}</button>)}</div></fieldset>
      <div className="orari-activity-actions">{editedHour && <button type="button" className="ui-button" disabled={busy} onClick={() => { change({ cells: { ...draft!.cells, [classEdit.slot]: null }, reset: false }); closeActivityEditor(); }}>Rimuovi ora</button>}<button type="button" className="ui-button" aria-label="Annulla modifica attività" disabled={busy} onClick={closeActivityEditor}>Annulla</button><button type="button" className="ui-button ui-button-primary" disabled={busy || !!classEdit.query || classEdit.kindQuery !== undefined || (!classEdit.kind && !classEdit.value)} onClick={() => {
        const next: Lesson = { ...(editedHour || { room: null, classes: [], site: null, special: '', activities: [], activityLabels: [] }), classes: !classEdit.classChanged && editedHour ? editedHour.classes : classEdit.value ? [classEdit.value] : [], site: classEdit.site || null };
        if (classEdit.kindChanged || !editedHour) { next.activities = classEdit.kind ? [classEdit.kind] : []; next.special = ['POT', 'UTC', 'UTS', 'DIS'].includes(classEdit.kind) ? classEdit.kind : ''; if (classEdit.kind !== (editedHour?.activities?.[0] || editedHour?.special || '')) delete next.disabled; }
        change({ cells: { ...draft!.cells, [classEdit.slot]: next }, reset: false }); closeActivityEditor();
      }}>Applica</button></div>
    </dialog>}
    {drag && dragged && <div className="orari-drag-preview" aria-hidden="true" style={{ left: drag.x + 14, top: drag.y + 14 }}>
      <span className={`orari-session orari-special campus-${dragged.site || 'unknown'}${dragged.disabled ? ' orari-disabled' : ''}`}><span>{[...(dragged.classes || []), ...(dragged.activities || (dragged.special ? [dragged.special] : []))].join(' · ')}</span><span className="orari-site">{dragged.site === 'centrale' ? 'C' : dragged.site === 'succursale' ? 'S' : '?'}</span></span>
      <small>{drag.target ? `${draft?.cells[drag.target] ? 'Scambia' : 'Sposta'} · ${DAY_LABELS[drag.target.split('|')[0]]} ${drag.target.split('|')[1]}ª` : 'Posizione non disponibile'}</small>
    </div>}
  </section>;
}


export function ClassTimetables({ dataset, query, scope, ready }: { dataset?: Dataset; query: string; scope: string; ready: boolean }) {
  const classes = useMemo(() => {
    if (!dataset) return [];
    const slots = new Map<string, Map<string, { teacher: string; lesson?: Lesson; group?: StudentGroup }[]>>();
    const add = (className: string, slot: string, item: { teacher: string; lesson?: Lesson; group?: StudentGroup }) => {
      if (!slots.has(className)) slots.set(className, new Map());
      const week = slots.get(className)!;
      week.set(slot, [...(week.get(slot) || []), item]);
    };
    for (const [key, lesson] of Object.entries(dataset.lessons)) {
      const [teacher, day, hour] = key.split('|');
      if (dataset.teachers[teacher]?.retired || dataset.teachers[teacher]?.coveredBy) continue;
      for (const className of new Set(lesson.classes || [])) add(className, `${day}|${hour}`, { teacher, lesson });
    }
    for (const group of dataset.studentGroups || []) for (const className of new Set(group.sources.map(s => s.class))) add(className, `${group.day}|${group.hour}`, { teacher: group.teacher, group });
    return [...slots.entries()].filter(([name]) => norm(name).includes(norm(query))).sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));
  }, [dataset, query]);
  return <>{dataset && !classes.length && <p>Nessuna classe trovata.</p>}<ProgressiveTimetables scope={`${scope}|classes|${norm(query)}`} ready={ready}>{classes.map(([className, slots]) => <div className="ui-surface orari-card" key={className}>
    <div className="orari-card-header"><h3>{className}</h3></div>
    <table className="orari-grid" aria-label={`Orario della classe ${className}`}><thead><tr><th scope="col">Ora</th>{DAYS.map(d => <th key={d} scope="col">{DAY_LABELS[d]}</th>)}</tr></thead><tbody>{HOURS.map(h => <tr key={h}><th scope="row">{h}ª</th>{DAYS.map(d => <td key={d}>{slots.get(`${d}|${h}`)?.map(({ teacher, lesson, group }, i) => {
      const site = group?.site || lesson?.site;
      const teacherName = dataset?.teachers[teacher]?.name || teacher;
      const details = group ? `Gruppo · ${groupLabel(group)} · ${group.room}` : [...(lesson?.activities || (lesson?.special ? [lesson.special] : [])), lesson?.room].filter(Boolean).join(' · ');
      return <span key={`${teacher}-${i}`} className={`orari-session campus-${site || 'unknown'}${lesson?.disabled ? ' orari-disabled' : ''}`}><span className="orari-session-label">{teacherName}{details && <><br /><small>{details}</small></>}</span><span className="orari-site" title={site === 'centrale' ? 'Centrale' : site === 'succursale' ? 'Succursale' : 'Sede ignota'}>{site === 'centrale' ? 'C' : site === 'succursale' ? 'S' : '?'}</span></span>;
    })}</td>)}</tr>)}</tbody></table>
  </div>)}</ProgressiveTimetables></>;
}

export type StudentGroup = { id: string; teacher: string; day: string; hour: number; site: string; room: string; sources: { class: string; count: number | null }[]; start: string; end: string | null };
type GroupData = { generation?: number; document: { schema: number; records: StudentGroup[] }; revision: string; teachers: Record<string, { name: string }>; classes: string[]; conflicts: { id: string; messages: string[] }[] };
const groupLabel = (g: StudentGroup) => g.sources.map(s => s.class + (s.count === null ? '' : ` (${s.count})`)).join(' + ');

export function StudentGroupEditor({ api, day, onSaved, onDirty }: { api: <T>(url: string, body?: unknown) => Promise<T>; day: string; onSaved: () => Promise<unknown>; onDirty: (dirty: boolean) => void }) {
  const [data, setData] = useState<GroupData>();
  const [draft, setDraft] = useState<StudentGroup>();
  const [error, setError] = useState(''), [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const load = async () => { setError(''); try { setData(await api<GroupData>('student-groups?' + new URLSearchParams({ day }))); } catch (e) { setError(String(e)); } };
  const edit = (value?: StudentGroup) => { setDraft(value); onDirty(!!value); setError(''); setStatus(''); };
  const save = async (records: StudentGroup[]) => {
    if (!data || busy) return;
    setBusy(true); setError(''); setStatus('');
    try {
      await api('student-groups', { _generation: data.generation, revision: data.revision, document: { schema: 1, records } });
      edit(); await load(); await onSaved(); setStatus('Gruppi salvati.');
    } catch (e) { setError(String(e)); }
    finally { setBusy(false); }
  };
  const change = (value: Partial<StudentGroup>) => setDraft(d => d && ({ ...d, ...value }));
  return <details className="ui-surface student-group-editor" onToggle={e => { if (e.currentTarget.open && !data) void load(); }}>
    <summary>Ore con gruppi di alunni</summary>
    <p className="sub">Una sola ora per docente. Le classi indicano la provenienza degli alunni. In caso di assenza: da valutare.</p>
    {error && <p className="ui-notice ui-notice-error" role="alert">{error}</p>}
    {status && <p role="status">{status}</p>}
    {!data ? <button className="ui-button" onClick={() => void load()}>Carica gruppi</button> : <>
      <button type="button" className="ui-button" disabled={busy || !!draft} onClick={() => { void load(); }}>Aggiorna gruppi</button>{' '}
      <button type="button" className="ui-button" disabled={busy || !!draft} onClick={() => edit({ id: crypto.randomUUID(), teacher: '', day: 'lun', hour: 1, site: 'centrale', room: '', sources: [{ class: '', count: null }], start: day, end: null })}>Aggiungi gruppo</button>
      {data.conflicts.map(c => <p key={c.id} className="ui-notice">{data.teachers[data.document.records.find(r => r.id === c.id)?.teacher || '']?.name}: {c.messages.join(' · ')}</p>)}
      {draft && <form className="student-group-form" onSubmit={e => { e.preventDefault(); void save([...data.document.records.filter(r => r.id !== draft.id), draft]); }}>
        <fieldset disabled={busy}><legend>{data.document.records.some(r => r.id === draft.id) ? 'Modifica gruppo' : 'Nuovo gruppo'}</legend>
          <label>Docente<select required value={draft.teacher} onChange={e => change({ teacher: e.target.value })}><option value="">Seleziona docente</option>{Object.entries(data.teachers).sort((a,b) => a[1].name.localeCompare(b[1].name)).map(([id,t]) => <option key={id} value={id}>{t.name}</option>)}</select></label>
          <label>Giorno<select value={draft.day} onChange={e => change({ day: e.target.value })}>{DAYS.map(d => <option key={d} value={d}>{DAY_LABELS[d]}</option>)}</select></label>
          <label>Ora<select value={draft.hour} onChange={e => change({ hour: Number(e.target.value) })}>{HOURS.map(h => <option key={h} value={h}>{h}ª</option>)}</select></label>
          <label>Sede<select value={draft.site} onChange={e => change({ site: e.target.value })}><option value="centrale">Centrale</option><option value="succursale">Succursale</option></select></label>
          <label>Aula<input maxLength={200} value={draft.room} onChange={e => change({ room: e.target.value })} /></label>
          <label>Dal<input required type="date" value={draft.start} onChange={e => change({ start: e.target.value })} /></label>
          <label>Al (facoltativo)<input type="date" min={draft.start} value={draft.end || ''} onChange={e => change({ end: e.target.value || null })} /></label>
          {draft.sources.map((source, index) => <div className="student-group-source" key={index}>
            <label>Classe di provenienza {index + 1}<select required value={source.class} onChange={e => change({ sources: draft.sources.map((s,i) => i === index ? { ...s, class: e.target.value } : s) })}><option value="">Seleziona classe</option>{data.classes.map(c => <option key={c}>{c}</option>)}</select></label>
            <label>Alunni {index + 1} (vuoto se ignoto)<input type="number" min={1} max={1000} value={source.count ?? ''} onChange={e => change({ sources: draft.sources.map((s,i) => i === index ? { ...s, count: e.target.value === '' ? null : Number(e.target.value) } : s) })} /></label>
            <button type="button" className="ui-button" disabled={draft.sources.length === 1} aria-label={`Rimuovi classe ${index + 1}`} onClick={() => change({ sources: draft.sources.filter((_,i) => i !== index) })}>Rimuovi classe</button>
          </div>)}
          <button type="button" className="ui-button" onClick={() => change({ sources: [...draft.sources, { class: '', count: null }] })}>Aggiungi classe di provenienza</button>
          <p className="sub">Le sovrapposizioni restano visibili e non sostituiscono le attività già in orario.</p>
          <button className="ui-button ui-button-primary">{busy ? 'Salvataggio…' : 'Salva gruppo'}</button>{' '}<button type="button" className="ui-button" onClick={() => edit()}>Annulla</button>
        </fieldset>
      </form>}
      <ul className="student-group-list">{data.document.records.map(g => <li key={g.id}>
        <span><strong>{data.teachers[g.teacher]?.name || g.teacher}</strong> · {DAY_LABELS[g.day]} {g.hour}ª · {groupLabel(g)} · {g.room} · {g.site}<br /><small>Dal {dateLabel(g.start)}{g.end ? ` al ${dateLabel(g.end)}` : ''}</small></span>
        <button type="button" className="ui-button" disabled={busy || !!draft} aria-label={`Modifica gruppo ${data.teachers[g.teacher]?.name || g.teacher} ${g.day} ${g.hour}`} onClick={() => edit(structuredClone(g))}>Modifica</button>
        <button type="button" className="ui-button" disabled={busy || !!draft} aria-label={`Elimina gruppo ${g.day} ${g.hour}`} onClick={() => { if (window.confirm('Eliminare questo gruppo? Le registrazioni storiche delle assenze saranno conservate.')) void save(data.document.records.filter(r => r.id !== g.id)); }}>Elimina</button>
      </li>)}</ul>
    </>}
  </details>;
}
