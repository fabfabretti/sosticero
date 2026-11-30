import { useState } from 'react';

type Lesson = { classes?: string[]; room?: string | null; site?: string | null; [key: string]: unknown };
type Group = { id: string; class: string; name: string; start: string; end: string | null };
type Scope = { class: string; slot: string; groups: string[] | null; start: string; end: string | null; basis: Lesson };
type Document = { schema: number; groups: Group[]; scopes: Scope[] };
type Data = { document: Document; revision: string };
type Impact = { token: string; conflicts: { slot: string; className: string; start: string }[]; days: { day: string; before: unknown[]; after: unknown[]; issues: { key: string; message: string }[] }[] };
type Dataset = { classes?: string[]; teachers: Record<string, { name: string }>; lessons: Record<string, Lesson> };

export function ArticulationEditor({ api, dataset, day, onSaved, onDirty }: { api: <T>(url: string, body?: unknown) => Promise<T>; dataset?: Dataset; day: string; onSaved: () => Promise<unknown>; onDirty: (dirty: boolean) => void }) {
  const [data, setData] = useState<Data>();
  const [document, setDocument] = useState<Document>();
  const [parent, setParent] = useState('');
  const [name, setName] = useState('');
  const [slot, setSlot] = useState('');
  const [scope, setScope] = useState<string[]>([]);
  const [shared, setShared] = useState(false);
  const [start, setStart] = useState(day);
  const [end, setEnd] = useState('');
  const [impact, setImpact] = useState<Impact>();
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const load = async () => { try { const result = await api<Data>('articulations'); setData(result); setDocument(structuredClone(result.document)); setImpact(undefined); setError(''); onDirty(false); } catch (e) { setError(String(e)); } };
  const update = (next: Document) => { setDocument(next); setImpact(undefined); setStatus(''); onDirty(true); };
  const selectedGroups = document?.groups.filter(g => g.class === parent) || [];
  const lessons = Object.entries(dataset?.lessons || {}).filter(([, l]) => shared ? !!l.classes?.length : l.classes?.includes(parent));
  const addGroup = () => {
    if (!document || !parent || !name.trim()) return;
    update({ ...document, groups: [...document.groups, { id: crypto.randomUUID(), class: parent, name: name.trim(), start, end: end || null }] });
    setName('');
  };
  const addScope = () => {
    if (!document || !dataset || !parent || !slot || !scope.length || !dataset.lessons[slot]) return;
    const source = data?.document.scopes.find(s => s.slot === slot && s.start <= day && (!s.end || s.end >= day))?.basis || dataset.lessons[slot];
    const record: Scope = { class: parent, slot, groups: scope.includes('unknown') ? null : scope.includes('whole') ? [] : scope, start, end: end || null, basis: structuredClone(source) };
    update({ ...document, scopes: [...document.scopes, record] });
    setSlot(''); setScope([]);
  };
  const preview = async () => {
    if (!data || !document) return;
    setBusy(true); setError('');
    try { setImpact(await api<Impact>('articulations/preview', { revision: data.revision, document })); }
    catch (e) { setError(String(e)); } finally { setBusy(false); }
  };
  const save = async () => {
    if (!data || !document || !impact || impact.conflicts.length) return;
    setBusy(true); setError('');
    try { await api('articulations', { revision: data.revision, document, token: impact.token, confirm: true }); await load(); await onSaved(); setStatus('Articolazioni salvate.'); }
    catch (e) { setError(String(e)); } finally { setBusy(false); }
  };
  return <details className="ui-surface student-group-editor" onToggle={e => { if (e.currentTarget.open && !data) void load(); }}>
    <summary>Articolazioni delle classi</summary>
    <p className="sub">Definisci i gruppi e associa le singole ore. Per il sostegno, lascia ignota l’articolazione finché non è confermata.</p>
    {error && <p className="ui-notice ui-notice-error" role="alert">{error}</p>}{status && <p role="status">{status}</p>}
    {!document ? <button className="ui-button" type="button" onClick={() => void load()}>Carica articolazioni</button> : <>
      <fieldset disabled={busy}><legend>Classe e periodo</legend>
        <label>Classe<select value={parent} onChange={e => { setParent(e.target.value); setSlot(''); setScope([]); }}><option value="">Seleziona classe</option>{dataset?.classes?.map(c => <option key={c}>{c}</option>)}</select></label>
        <label>Dal<input type="date" value={start} onChange={e => setStart(e.target.value)} /></label>
        <label>Al (facoltativo)<input type="date" value={end} min={start} onChange={e => setEnd(e.target.value)} /></label>
        <label>Nome articolazione<input value={name} maxLength={200} onChange={e => setName(e.target.value)} /></label>
        <button type="button" className="ui-button" disabled={!parent || !name.trim() || !start} onClick={addGroup}>Aggiungi articolazione</button>
      </fieldset>
      <ul>{selectedGroups.map(g => <li key={g.id}>{g.class} · <label>Nome<input aria-label={`Nome articolazione ${g.class} ${g.name}`} maxLength={200} value={g.name} onChange={e => update({ ...document, groups: document.groups.map(x => x.id === g.id ? { ...x, name: e.target.value } : x) })} /></label> · dal {g.start} <label>Al<input aria-label={`Fine articolazione ${g.class} ${g.name}`} type="date" min={g.start} value={g.end || ''} onChange={e => update({ ...document, groups: document.groups.map(x => x.id === g.id ? { ...x, end: e.target.value || null } : x) })} /></label>{' '}<button type="button" className="ui-button" disabled={document.scopes.some(s => s.groups?.includes(g.id))} onClick={() => update({ ...document, groups: document.groups.filter(x => x.id !== g.id) })}>Rimuovi</button></li>)}</ul>
      <fieldset disabled={busy || !parent}><legend>Associa un’ora</legend>
        <label><input type="checkbox" checked={shared} onChange={e => { setShared(e.target.checked); setSlot(''); }} /> Mostra anche le lezioni condivise con altre classi</label>
        <label>Ora<select value={slot} onChange={e => setSlot(e.target.value)}><option value="">Seleziona ora</option>{lessons.map(([key, l]) => <option key={key} value={key}>{dataset?.teachers[key.split('|')[0]]?.name || key.split('|')[0]} · {key.split('|').slice(1).join(' ')} · {(l.classes || []).join(', ')} · {l.room || 'aula non indicata'}</option>)}</select></label>
        <label>Articolazioni<select multiple value={scope} onChange={e => { const values = Array.from(e.target.selectedOptions, option => option.value); setScope(values.includes('unknown') ? ['unknown'] : values.includes('whole') ? ['whole'] : values); }}><option value="whole">Classe intera</option><option value="unknown">Da verificare</option>{selectedGroups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
        <button type="button" className="ui-button" disabled={!slot || !scope.length || !start} onClick={addScope}>Associa ora</button>
      </fieldset>
      <ul>{document.scopes.filter(s => s.class === parent).map((s, i) => <li key={`${s.slot}-${s.start}`}>{dataset?.teachers[s.slot.split('|')[0]]?.name || s.slot.split('|')[0]} · {s.slot.split('|').slice(1).join(' ')} · {s.groups === null ? 'da verificare' : s.groups.length ? s.groups.map(id => document.groups.find(g => g.id === id)?.name || id).join(', ') : 'classe intera'} · dal {s.start} <label>Al<input aria-label={`Fine associazione ${s.slot}`} type="date" min={s.start} value={s.end || ''} onChange={e => update({ ...document, scopes: document.scopes.map(x => x === s ? { ...x, end: e.target.value || null } : x) })} /></label>{' '}<button type="button" className="ui-button" onClick={() => update({ ...document, scopes: document.scopes.filter(x => x !== s) })} aria-label={`Rimuovi associazione ${i + 1}`}>Rimuovi</button></li>)}</ul>
      <button type="button" className="ui-button" disabled={busy} onClick={() => void preview()}>Verifica modifiche</button>{' '}<button type="button" className="ui-button" disabled={busy} onClick={() => void load()}>Annulla modifiche</button>
      {impact && <div><p>Giorni con modifiche o assegnazioni da verificare: {impact.days.length}.</p>{impact.days.map(d => <div key={d.day}><p>{d.day}: {d.before.length} → {d.after.length} righe; {d.issues.length} da verificare</p>{d.issues.map(i => <p key={i.key}>{i.key}: {i.message}</p>)}</div>)}{impact.conflicts.map(c => <p className="ui-notice ui-notice-error" key={`${c.slot}-${c.start}`}>Ora incompatibile: {c.className} · {c.slot} · {c.start}</p>)}<button type="button" className="ui-button ui-button-primary" disabled={busy || !!impact.conflicts.length} onClick={() => void save()}>Salva articolazioni</button></div>}
    </>}
  </details>;
}
