import { useQuietRefresh } from './useQuietRefresh';
import { Loading, LoadingRegion } from './Loading';
import { sessionFetch } from './session';
import { useEffect, useLayoutEffect, useState } from "react";
import { campuses, weekdays, formatNumber as fmt } from "./stats-report";
import { todayInRome } from "./StatsCalendar";

type Teacher = { id: string; name: string; activities: string[]; sites: string[]; uncertain?: boolean };
export type AvailabilityReport = {
  campus: string; start: string; end: string; dates: string[];
  cells: { date: string; weekday: number; hour: number; available: Teacher[]; occupied?: Teacher[]; recovery: Teacher[]; paid?: Teacher[] }[];
  pot: { enabled: number; total: number; percentage: number | null; reference: number };
  unknown: { hours: number; pot: number };
  potDetails: { id: string; name: string; slots: PotSlot[] }[];
};
type PotSlot = { site: string | null; available: boolean; type: string };
const ratio = (slots: PotSlot[], target: number) => {
  if (!slots.length) return null;
  const enabled = slots.filter(s => s.available).length;
  const percentage = 100 * enabled / slots.length;
  return <>{enabled} / {slots.length} · <strong className={percentage >= target ? "pot-good" : "pot-low"}>{fmt(percentage)}%</strong></>;
};
const breakdown = (slots: PotSlot[]) => Object.entries(slots.reduce<Record<string, { enabled: number; total: number }>>((result, slot) => {
  const item = result[slot.type] ||= { enabled: 0, total: 0 };
  item.total++; if (slot.available) item.enabled++;
  return result;
}, {})).sort(([a], [b]) => a.localeCompare(b, "it")).map(([type, count]) => `${type}: ${count.enabled}/${count.total}`).join(" · ") || "—";
export function PotDetails({ data, preview = false }: { data: AvailabilityReport; preview?: boolean }) {
  const teachers = data.potDetails || [];
  const all = teachers.flatMap(t => t.slots);
  const columns = ["centrale", "succursale", "total"];
  const selected = (slots: PotSlot[], site: string) => site === "total" ? slots : slots.filter(s => s.site === site);
  return <section className="pot-details"><h3>Dettaglio ore a disposizione dei docenti di potenziamento</h3>
    <div className="stats-scroll" tabIndex={0} role="region" aria-label="Potenziamenti per docente e sede"><table>
      <thead><tr><th scope="col">Docente</th><th scope="col">Centrale</th><th scope="col">Succursale</th><th scope="col" className="pot-total">Totale</th><th scope="col">Tipi · disponibili / totali</th></tr></thead>
      <tbody>{teachers.map(t => <tr key={t.id}><th scope="row">{t.name}</th>{columns.map(site => <td key={site} className={site === "total" ? "pot-total" : undefined}>{ratio(selected(t.slots, site), data.pot.reference)}</td>)}<td>{breakdown(t.slots)}</td></tr>)}</tbody>
      <tfoot><tr><th scope="row">Totale</th>{columns.map(site => <td key={site} className={site === "total" ? "pot-total" : undefined}>{ratio(selected(all, site), data.pot.reference)}</td>)}<td>{breakdown(all)}</td></tr></tfoot>
    </table></div>
    <p className="availability-ratio"><strong className={data.pot.percentage === null ? undefined : data.pot.percentage >= data.pot.reference ? "pot-good" : "pot-low"}>POT disponibili: {fmt(data.pot.enabled)} / {fmt(data.pot.total)} ore · {fmt(data.pot.percentage)}{data.pot.percentage === null ? "" : "%"}</strong><span>Riferimento atteso: {data.pot.reference}%</span></p>
    {!preview && <p className="stats-method">Ore della famiglia POT abilitate / totale in orario nella settimana {data.start} — {data.end}. Ore disabilitate incluse nel totale; recuperi esclusi. {data.pot.total === 0 && "Nessuna ora POT o della sua famiglia nella sede selezionata."}</p>}
    {all.some(s => !s.site) && <p className="stats-method">Le ore senza sede verificabile sono incluse nel totale, ma non nei totali delle singole sedi.</p>}
    {!teachers.length && <p>Nessuna ora della famiglia POT nella settimana selezionata.</p>}
  </section>;
}
const campusName = (campus: string) => campus === "total" ? "Entrambi" : campuses[campus];
const teacherLine = (t: Teacher) => `${t.name} - ${t.activities.map(a => a.replaceAll(".", "")).join("/")} - ${t.sites.length ? t.sites.map(s => s === "centrale" ? "C" : "S").join("/") : "?"}${t.uncertain ? " · Sede da verificare" : ""}`;
const categories = { available: "Potenziamenti disponibili", occupied: "Potenziamenti impegnati", recovery: "Recuperi permesso", paid: "A pagamento" };
type Category = keyof typeof categories;
const defaultSelection: Category[] = ["available"];
const people = (cell: AvailabilityReport["cells"][number], selected: Category[]) =>
  Array.from(new Map(selected.flatMap(category => cell[category] || []).map(t => [t.id, t])).values());
export const absenceExplanation = "Le ore dei docenti assenti includono anche attività senza una classe da sostituire. Più docenti assenti nella stessa classe e ora contano separatamente, mentre l’ora di classe conta una volta.";

// Hover panels let the pointer reach underlying cells; click pins a panel for scrolling.
export function AvailabilityCell({ cell, selected = defaultSelection, max, activeCell, onActivate }: { cell: AvailabilityReport["cells"][number]; selected?: Category[]; max: number; activeCell: string | null; onActivate: (id: string) => void }) {
  const [position, setPosition] = useState<{ left: number; top: number; pinned: boolean } | null>(null);
  const count = people(cell, selected).length;
  const id = `availability-${cell.date}-${cell.hour}`;
  const show = (event: { currentTarget: HTMLTableCellElement }) => {
    if (!count) return;
    onActivate(id);
    const rect = event.currentTarget.getBoundingClientRect();
    setPosition({ left: Math.max(8, Math.min(rect.left, window.innerWidth - 328)), top: Math.max(8, Math.min(rect.bottom, window.innerHeight - 264)), pinned: false });
  };
  return <td tabIndex={count ? 0 : undefined}
    aria-label={`${weekdays[cell.weekday]} ${cell.date}, ${cell.hour}ª ora: ${count} docenti`}
    aria-describedby={position && activeCell === id ? id : undefined}
    onMouseEnter={show} onMouseLeave={() => { if (!position?.pinned) setPosition(null); }} onFocus={e => { if (e.target === e.currentTarget) show(e); }}
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setPosition(null); }}
    onClick={e => { if ((e.target as HTMLElement).closest('[role="tooltip"]')) return; if (position) setPosition({ ...position, pinned: !position.pinned }); }}
    onKeyDown={e => {
      if (e.key === "Escape") { e.stopPropagation(); setPosition(null); }
      if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget && position) {
        e.preventDefault(); setPosition({ ...position, pinned: !position.pinned });
      }
    }}
    style={{ background: `color-mix(in srgb, var(--acc) ${Math.round(count / max * 24)}%, var(--pan))` }}>
    {count}
    {position && activeCell === id && <div id={id} role="tooltip" className={"stats-cell-tooltip availability-tooltip" + (position.pinned ? " is-pinned" : "")} tabIndex={position.pinned ? 0 : undefined} style={{ left: position.left, top: position.top }}>
      <strong>{weekdays[cell.weekday]} {cell.date} · {cell.hour}ª ora</strong>
      <small>{position.pinned ? "Elenco fissato · Esc per chiudere" : "Clic sulla cella per scorrere l’elenco"}</small>
      {selected.map((category, index) => !!cell[category]?.length && <div key={category}><h3>{categories[category]}</h3><ul>
        {cell[category]!.filter(t => !selected.slice(0, index).some(previous => cell[previous]?.some(person => person.id === t.id))).map(t => <li key={t.id}>{teacherLine(t)}</li>)}
      </ul></div>)}
    </div>}
  </td>;
}

export function AvailabilityTable({ data, selected = defaultSelection, scaleMax }: { data: AvailabilityReport; selected?: Category[]; scaleMax?: number }) {
  const [activeCell, setActiveCell] = useState<string | null>(null);
  const title = selected.map(category => categories[category]).join(" + ") || "Nessuna categoria selezionata";
  const max = scaleMax ?? Math.max(1, ...data.cells.map(c => people(c, selected).length));
  return <div className="stats-scroll" tabIndex={0} role="region" aria-label={title + " per giorno e ora"}>
    <table className="stats-heatmap">
      <caption>{title} · {campusName(data.campus)} · {data.start} — {data.end}</caption>
      <thead><tr><th scope="col">Ora</th>{data.dates.map((d, i) => <th scope="col" key={d}>{weekdays[i]} {d.slice(8)}/{d.slice(5, 7)}</th>)}</tr></thead>
      <tbody>{[1, 2, 3, 4, 5, 6, 7].map(h => <tr key={h}><th scope="row">{h}ª ora</th>{data.dates.map(d => {
        const cell = data.cells.find(c => c.date === d && c.hour === h);
        return cell ? <AvailabilityCell key={d} cell={cell} selected={selected} max={max} activeCell={activeCell} onActivate={setActiveCell} /> : <td key={d}>—</td>;
      })}</tr>)}</tbody>
    </table>
  </div>;
}

export function StatsAvailability({ campus, preview, onReady }: { campus: string; preview: boolean; onReady: (ready: boolean) => void }) {
  const [date, setDate] = useState(todayInRome());
  const [selected, setSelected] = useState<Category[]>(defaultSelection);
  const [data, setData] = useState<AvailabilityReport>();
  const printScaleMax = Math.max(1, ...(data?.cells.map(c => people(c, ["available", "occupied"]).length) || []));

  const moveWeek = (days: number) => {
    if (!date) return;
    const next = new Date(date + "T00:00:00Z");
    next.setUTCDate(next.getUTCDate() + days);
    setDate(next.toISOString().slice(0, 10));
  };
  const scope = JSON.stringify([date, campus]);
  const { refresh, enter, loading, ready, loadError } = useQuietRefresh(async () => {
    if (!date) throw Error('Seleziona una data per vedere la settimana.');
    const response = await sessionFetch("/api/stats/availability?" + new URLSearchParams({ date, campus }));
    const body = await response.json();
    if (!response.ok) throw Error(typeof body.detail === "string" ? body.detail : "Impossibile caricare le disponibilità.");
    return body as AvailabilityReport;
  }, setData, false, scope, !date, 'stats-availability/' + scope);
  useEffect(() => { void enter().catch(() => {}); }, [scope]);
  useLayoutEffect(() => { onReady(ready); return () => onReady(false); }, [ready, scope, onReady]);

  return <section className="stats-panel stats-availability ui-scope">
    <div className="stats-panel-heading"><h2>A disposizione</h2>
      <div className="availability-date"><button className="ui-button" aria-label="Settimana precedente" disabled={!date} onClick={() => moveWeek(-7)}>‹</button><label>Settimana del <input type="date" value={date} onChange={e => setDate(e.target.value)} /></label><button className="ui-button" aria-label="Settimana successiva" disabled={!date} onClick={() => moveWeek(7)}>›</button></div>
    </div>
    <div className="site-filter availability-switch" role="group" aria-label="Tipo di disponibilità">
      {(Object.keys(categories) as Category[]).map(category => <button key={category} className={selected.includes(category) ? "active" : ""} aria-pressed={selected.includes(category)} onClick={() => setSelected(selected.includes(category) ? selected.filter(value => value !== category) : [...selected, category])}>{categories[category]}</button>)}
    </div>
    {!date && <p role="alert">Seleziona una data per vedere la settimana.</p>}

    <LoadingRegion local pending={loading} blocked={!ready} error={loadError} retry={() => void refresh().catch(() => {})}>{data && <>
      {preview && <p className="stats-method">{campusName(campus)} · {data.start} — {data.end}</p>}
      {preview ? <>
        <h3>Potenziamenti disponibili</h3>
        <AvailabilityTable data={data} selected={["available"]} scaleMax={printScaleMax} />
        <h3>Potenziamenti disponibili e impegnati</h3>
        <AvailabilityTable data={data} selected={["available", "occupied"]} scaleMax={printScaleMax} />
      </> : <AvailabilityTable data={data} selected={selected} />}
      <PotDetails data={data} preview={preview} />
      {!preview && data.unknown.hours > 0 && <p className="stats-method">{fmt(data.unknown.hours)} ore senza sede verificabile, di cui {fmt(data.unknown.pot)} della famiglia POT: incluse solo in Entrambi.</p>}
    </>}</LoadingRegion>
  </section>;
}
