import { useEffect, useRef, useState } from 'react';

type ClosureMap = Record<string, Record<string, number[]>>;
type Data = { closures: ClosureMap; expected: string; freed?: unknown[] };
const allHours = [1, 2, 3, 4, 5, 6, 7];
const siteName = (site: string) => site === 'centrale' ? 'Centrale' : 'Succursale';
const dateLabel = (date: string) => date.split('-').reverse().join('/');

export function SchoolClosures({ api }: { api: <T>(url: string, body?: unknown) => Promise<T> }) {
  const [data, setData] = useState<Data>();
  const [day, setDay] = useState('');
  const [sites, setSites] = useState<string[]>(['centrale', 'succursale']);
  const [hours, setHours] = useState<number[]>(allHours);
  const [editing, setEditing] = useState<{ day: string; site: string }>();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const dateInput = useRef<HTMLInputElement>(null);
  useEffect(() => { api<Data>('school-closures').then(setData).catch(e => setError(String(e))); }, [api]);
  const reset = () => { setEditing(undefined); setDay(''); setSites(['centrale', 'succursale']); setHours(allHours); };
  const save = async (value: ClosureMap) => {
    if (!data) return false;
    setBusy(true); setMessage(''); setError('');
    try {
      const result = await api<Data>('school-closures', { closures: value, expected: data.expected });
      setData(result);
      setMessage(result.freed?.length ? `Chiusura salvata. Supplenze liberate: ${result.freed.length}.` : 'Chiusure salvate.');
      return true;
    } catch (e) { setError(String(e)); return false; } finally { setBusy(false); }
  };
  const submit = async () => {
    if (!data || !day || !sites.length || !hours.length) { setError('Seleziona data, sede e almeno un’ora.'); return; }
    const updated = Object.fromEntries(Object.entries(data.closures).map(([date, campuses]) => [date, { ...campuses }]));
    if (editing) {
      delete updated[editing.day][editing.site];
      if (!Object.keys(updated[editing.day]).length) delete updated[editing.day];
    }
    updated[day] ||= {};
    for (const site of sites) updated[day][site] = [...new Set([...(updated[day][site] || []), ...hours])].sort((a, b) => a - b);
    if (await save(updated)) reset();
  };
  const remove = (date: string, site: string) => {
    if (!data) return;
    const updated = { ...data.closures, [date]: { ...data.closures[date] } };
    delete updated[date][site];
    if (!Object.keys(updated[date]).length) delete updated[date];
    void save(updated).then(ok => { if (ok && editing?.day === date && editing.site === site) reset(); });
  };
  const entries = Object.entries(data?.closures || {}).sort(([a], [b]) => a.localeCompare(b))
    .flatMap(([date, campuses]) => Object.entries(campuses).map(([site, values]) => ({ date, site, values })));
  return <main className="ui-page administration-page school-closures">
    <h1>Gestione scuola</h1>
    <p className="settings-muted">Organizza le chiusure della scuola per data, sede e ora.</p>
    <section aria-labelledby="closures-title">
      <h2 id="closures-title">Chiusure</h2>
      <p className="settings-muted">Le ore chiuse non contano per assenze e supplenze. Le supplenze senza conferma saranno liberate.</p>
      <form className="school-closure-form" onSubmit={e => { e.preventDefault(); void submit(); }}>
        <h3>{editing ? 'Modifica chiusura' : 'Aggiungi chiusura'}</h3>
        <label className="ui-field">Data<input ref={dateInput} type="date" required value={day} onChange={e => setDay(e.target.value)} /></label>
        <fieldset><legend>Sedi</legend><div className="school-closure-options">{(['centrale', 'succursale'] as const).map(site => <label key={site}><input type="checkbox" checked={sites.includes(site)} onChange={e => setSites(e.target.checked ? [...sites, site] : sites.filter(s => s !== site))} /> {siteName(site)}</label>)}</div></fieldset>
        <fieldset><legend>Ore</legend><div className="school-closure-options">{allHours.map(hour => <label key={hour}><input type="checkbox" checked={hours.includes(hour)} onChange={e => setHours(e.target.checked ? [...hours, hour] : hours.filter(h => h !== hour))} /> {hour}ª</label>)}</div></fieldset>
        <div className="ui-actions"><button className="ui-button ui-button-primary" disabled={busy || !data}>{editing ? 'Salva modifiche' : 'Aggiungi chiusura'}</button>{editing && <button className="ui-button" type="button" disabled={busy} onClick={reset}>Annulla</button>}</div>
      </form>
      {error && <p className="ui-notice ui-notice-error" role="alert">{error}</p>}
      {message && <p className="ui-notice" role="status">{message}</p>}
      <div className="school-closure-list"><h3>Chiusure registrate</h3>
        {data && !entries.length && <p className="settings-muted">Nessuna chiusura registrata.</p>}
        {!data && !error && <p role="status">Caricamento chiusure…</p>}
        <ul>{entries.map(({ date, site, values }) => <li key={`${date}-${site}`}>
          <div className="school-closure-date"><strong>{dateLabel(date)}</strong><span>{siteName(site)}</span></div>
          <div className="school-closure-hours"><span>Ore</span><strong>{values.join(', ')}</strong></div>
          <div className="ui-actions"><button className="ui-button" type="button" disabled={busy} aria-label={`Modifica chiusura del ${dateLabel(date)}, ${siteName(site)}`} onClick={() => { setEditing({ day: date, site }); setDay(date); setSites([site]); setHours(values); setError(''); setMessage(''); dateInput.current?.focus(); }}>Modifica</button><button className="ui-button" type="button" disabled={busy} aria-label={`Rimuovi chiusura del ${dateLabel(date)}, ${siteName(site)}`} onClick={() => remove(date, site)}>Rimuovi</button></div>
        </li>)}</ul>
      </div>
    </section>
  </main>;
}
