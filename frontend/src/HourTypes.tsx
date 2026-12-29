import { LoadingRegion } from './Loading';
import { useQuietRefresh } from './useQuietRefresh';
import { useEffect, useState } from "react";
export type HourType = { label: string; available: boolean; visible: boolean; school: boolean | null; color: string; potFamily?: boolean };
type Inventory = { generation?: number; versions?: Record<string, string>; types: Record<string, HourType>; needsReimport: boolean };
export function HourTypes({ api, onSummary, revision }: { api: <T>(url: string, body?: unknown) => Promise<T>; onSummary?: (value: string) => void; revision?: string }) {
  const [data, setData] = useState<Inventory>();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [newCode, setNewCode] = useState("");
  const [suggestionIndex, setSuggestionIndex] = useState(0);
  const { refresh, invalidate, loading, ready, loadError } = useQuietRefresh(() => api<Inventory>("hour-types"), next => setData(old => JSON.stringify(old) === JSON.stringify(next) && old?.generation === next.generation ? old : next), pending, "hour-types:" + revision);
  useEffect(() => { void refresh().catch(e => setError(String(e))); }, [api, revision]);
  useEffect(() => { onSummary?.(error ? 'Regole non disponibili' : data ? `${Object.keys(data.types).length} tipi · ${Object.values(data.types).filter(type => type.available).length} disponibili` : 'Caricamento…'); }, [data, error, onSummary]);
  const save = async (id: string, value: HourType) => {
    if (pending || !ready) return false;
    invalidate();
    setPending(true); setError(""); setMessage("Salvataggio…");
    try {
      await api<Record<string, HourType>>("hour-types", { id, expected: data?.versions?.[id], _generation: data?.generation, available: value.available, visible: value.visible, school: value.school, ...(id.startsWith('code:') && id !== 'code:POT' ? { potFamily: value.potFamily === true } : {}) });
      setMessage("Salvato"); try { await refresh(); } catch { setError("Salvato. Impossibile aggiornare i dati: usa Riprova."); } return true;
    } catch (e) { setError(String(e)); setMessage(""); return false; }
    finally { setPending(false); }
  };
  const suggestions = query.trim() ? Object.entries(data?.types || {}).filter(([id, p]) => id.startsWith('code:') && id !== 'code:POT' && !p.potFamily && p.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).sort((a,b) => a[1].label.localeCompare(b[1].label)) : [];
  const add = (id: string, value: HourType) => void save(id, { ...value, potFamily: true }).then(ok => { if (ok) { setQuery(''); setSuggestionIndex(0); } });
  const create = async () => {
    if (pending || !ready) return;
    const code = newCode.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{1,32}$/.test(code)) { setError('Usa lettere, numeri, trattini o underscore (massimo 32 caratteri).'); return; }
    invalidate(); setPending(true); setError(''); setMessage('Salvataggio…');
    try {
      await api('hour-types', { id: `code:${code}`, create: true, _generation: data?.generation });
      setNewCode(''); setMessage('Sigla creata. Configura le sue regole e, se necessario, aggiungila alla famiglia POT.');
      try { await refresh(); } catch { setError('Salvato. Impossibile aggiornare i dati: usa Riprova.'); }
    } catch (e) { setError(String(e)); setMessage(''); }
    finally { setPending(false); }
  };
  return <section className="hour-types settings-subsection" aria-label="Tipi di ora">
    {data?.needsReimport && <p className="sub">Reimporta l’orario originale per recuperare tutte le sigle: il precedente import conservava solo POT, UTC, UTS e DIS.</p>}
    {(!pending && message || error) && <div className="settings-feedback-sticky">{!pending && message && <p className="ui-notice" role="status">{message}</p>}{error && <p className="ui-notice ui-notice-error" role="alert">{error}</p>}</div>}
    <LoadingRegion local pending={loading || pending} label={pending ? "Salvataggio…" : undefined} blocked={!ready || pending} error={loadError} retry={() => void refresh().catch(() => {})}>
    {data && <section className="hour-families" aria-labelledby="hour-families-title">
      <h2 id="hour-families-title">Famiglie di ore</h2>
      <h3>Famiglia POT</h3>
      <p className="sub">Le sigle aggiunte sono trattate come ore POT e mantengono il proprio codice.</p>
      <div className="ui-field hour-family-search">
        <label htmlFor="hour-family-query">Aggiungi una sigla</label>
        <div className="sw"><input id="hour-family-query" type="search" value={query} disabled={pending || !ready} placeholder="Cerca una sigla" autoComplete="off" onChange={e => { setQuery(e.target.value); setSuggestionIndex(0); }} onKeyDown={e => {
          if (e.key === 'Escape') setQuery('');
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setSuggestionIndex((suggestionIndex + (e.key === 'ArrowDown' ? 1 : suggestions.length - 1)) % Math.max(1, suggestions.length)); }
          if (e.key === 'Enter' && suggestions[suggestionIndex]) { e.preventDefault(); add(...suggestions[suggestionIndex]); }
        }} />
        {!!suggestions.length && <div className="sug">{suggestions.map(([id, p], i) => <button type="button" className={suggestionIndex === i ? 'on' : ''} key={id} disabled={pending || !ready} onClick={() => add(id, p)}>{p.label}<small>Aggiungi</small></button>)}</div>}</div>
      </div>
      {query.trim() && !suggestions.length && <p className="sub">Nessuna sigla disponibile.</p>}
      <div className="paid-slot-teachers" aria-label="Sigle nella famiglia POT">
        <div className="paid-slot-teacher"><strong>POT</strong><small>sempre incluso</small></div>
        {Object.entries(data.types).filter(([id, p]) => id.startsWith('code:') && id !== 'code:POT' && p.potFamily).sort((a,b) => a[1].label.localeCompare(b[1].label)).map(([id, p]) => <div className="paid-slot-teacher" key={id}><strong>POT/{p.label}</strong><button className="ui-button" type="button" disabled={pending || !ready} aria-label={`Rimuovi ${p.label} dalla famiglia POT`} onClick={() => void save(id, { ...p, potFamily: false })}>Rimuovi</button></div>)}
      </div>
    </section>}
    {data && <section className="hour-type-rules" aria-labelledby="hour-types-title">
    <h2 id="hour-types-title">Tipi di ora</h2>
    <div className="ui-field"><label htmlFor="new-hour-code">Nuova sigla</label><input id="new-hour-code" value={newCode} maxLength={32} disabled={pending || !ready} onChange={e => setNewCode(e.target.value)} /><button className="ui-button" type="button" disabled={pending || !ready || !newCode.trim()} onClick={() => void create()}>Crea sigla</button><small>La nuova sigla non è disponibile per supplenze finché non ne configuri le regole.</small></div>
    <p className="sub">Le regole valgono per tutti i docenti e tutti i giorni. “Presso questa scuola” descrive l’attività e non cambia la disponibilità.</p>
    <fieldset disabled={pending || !ready}>
      <legend className="sr-only">Regole per tipo di ora</legend>
      <div className="hour-type-head" aria-hidden="true"><span>Tipo</span><span>Disponibile per supplenze</span><span>Mostra tra i candidati</span><span>Presso questa scuola</span></div>
      {Object.entries(data.types).sort((a,b) => a[1].label.localeCompare(b[1].label)).map(([id, p]) => <div className="hour-type-row" key={id}>
        <div><span className={`type-chip palette-${p.color}`}>{p.potFamily && id !== 'code:POT' ? `POT/${p.label}` : p.label}</span><small>{id.startsWith("derived:") ? "Tipo di attività" : "Sigla importata"}</small></div>
        {([['available', 'Disponibile per supplenze'], ['visible', 'Mostra tra i candidati'], ['school', 'Presso questa scuola']] as const).map(([key, label]) => <label key={key}>
          <input type="checkbox" checked={p[key] === true} aria-label={`${p.label}: ${label}`} onChange={e => void save(id, { ...p, [key]: e.target.checked })}/>
          <span className="mobile-label">{label}</span>{key === 'school' && p.school === null && <small>Da verificare</small>}
        </label>)}
      </div>)}
    </fieldset></section>}</LoadingRegion>
  </section>;
}
