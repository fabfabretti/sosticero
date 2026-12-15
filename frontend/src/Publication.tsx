import { useEffect, useState } from 'react';
import { requestApi } from './session';
import { Loading } from './Loading';
import { nextMidnight, romeDay } from './display';

type Status = { configured: boolean; busy: boolean; uncertain: boolean; error: string | null; updated?: string; day?: string; campus: string; url: string };
export function Publication({ day, campuses, selection, disabled }: { day: string; campuses: ('centrale' | 'succursale')[]; selection: string; disabled: boolean }) {
  const targets = selection === 'all' ? ['centrale', 'succursale'] : [selection];
  const authorized = targets.every(campus => campuses.includes(campus as 'centrale' | 'succursale'));
  const [today, setToday] = useState(romeDay), [result, setResult] = useState<{ selection: string; statuses: Status[] }>();
  const statuses = result?.selection === selection && authorized ? result.statuses : [];
  const [error, setError] = useState(''), [sending, setSending] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const refreshDay = () => setToday(romeDay());
    const timer = setTimeout(refreshDay, Math.max(1, nextMidnight() - Date.now()));
    document.addEventListener('visibilitychange', refreshDay);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', refreshDay); };
  }, [today]);
  useEffect(() => {
    if (day !== today || !authorized) return;
    let stopped = false, timer: ReturnType<typeof setTimeout>;
    const refresh = async () => {
      try {
        const data = await Promise.all(targets.map(campus => requestApi<Status>('publication?campus=' + campus)));
        if (!stopped) { setResult({ selection, statuses: data }); setError(''); }
      } catch (e) { if (!stopped) setError(e instanceof Error ? e.message : String(e)); }
      if (!stopped) timer = setTimeout(refresh, 5000);
    };
    void refresh();
    return () => { stopped = true; clearTimeout(timer); };
  }, [day, today, selection, authorized, revision]);
  if (day !== today) return null;
  const publish = async () => {
    if (sending) return;
    setSending(true); setError('');
    try { await requestApi('publication', { day, campus: selection }); setRevision(v => v + 1); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setSending(false); }
  };
  return <div className="publication ui-scope" aria-label="Pubblicazione supplenze">
    <button type="button" className="ui-button ui-button-primary" disabled={disabled || sending || !authorized || statuses.length !== targets.length || statuses.some(status => !status.configured || status.busy || status.uncertain)} onClick={() => void publish()}>
      {sending || statuses.some(status => status.busy) ? <Loading label="Pubblicazione…" reserve="Pubblica" /> : 'Pubblica'}
    </button>
    <div className="publication-meta"><span>{selection === 'all' ? 'Entrambe' : selection === 'centrale' ? 'Centrale' : 'Succursale'}</span>
    {statuses.filter(status => status.configured).map(status => <a key={status.campus} href={status.url} target="_blank" rel="noopener noreferrer">{selection === 'all' ? `Display ${status.campus === 'centrale' ? 'Centrale' : 'Succursale'}` : 'Apri display pubblico'}</a>)}</div>
    {!authorized && <span role="status">Seleziona una sede per cui hai il permesso di pubblicazione.</span>}
    {statuses.filter(status => status.updated).map(status => <span key={status.campus}>{selection === 'all' ? `${status.campus === 'centrale' ? 'Centrale' : 'Succursale'} · ` : ''}Ultima pubblicazione: {new Date(status.updated!).toLocaleString('it-IT', { timeZone: 'Europe/Rome' })}</span>)}
    {statuses.some(status => !status.configured) && <span role="status">Pubblicazione non configurata sul server.</span>}
    {(error || statuses.some(status => status.error || status.uncertain)) && <span role="alert">{error || statuses.find(status => status.error)?.error || 'Esito da verificare.'} <button type="button" className="ui-button" onClick={() => setRevision(v => v + 1)}>Aggiorna stato</button></span>}
  </div>;
}
