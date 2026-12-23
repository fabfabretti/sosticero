import { useEffect, useState } from 'react';

export function PublicationSchedule({ api, onSummary }: { api: <T>(url: string, body?: unknown) => Promise<T>; onSummary?: (value: string) => void }) {
  const [time, setTime] = useState(''), [saved, setSaved] = useState('');
  const [mode, setMode] = useState('righe'), [savedMode, setSavedMode] = useState('righe');
  const [modeLoaded, setModeLoaded] = useState(false);
  const [modeBusy, setModeBusy] = useState(false), [modeError, setModeError] = useState(''), [modeMessage, setModeMessage] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [message, setMessage] = useState('');
  useEffect(() => {
    let stopped = false;
    void api<{ defaultMode: string }>('display/settings').then(value => { if (!stopped) { setMode(value.defaultMode); setSavedMode(value.defaultMode); setModeLoaded(true); } }).catch(e => { if (!stopped) setModeError(String(e)); });
    void api<{ time: string }>('publication/schedule')
      .then(value => { if (!stopped) { setTime(value.time); setSaved(value.time); } })
      .catch(e => { if (!stopped) setError(String(e)); });
    return () => { stopped = true; };
  }, [api]);
  useEffect(() => { onSummary?.(error ? 'Orario non disponibile' : saved ? `Ogni giorno alle ${saved}` : 'Automatica disattivata'); }, [saved, error, onSummary]);
  const save = async (value: string) => {
    if (busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const result = await api<{ time: string }>('publication/schedule', { time: value });
      setTime(result.time); setSaved(result.time);
      setMessage(result.time ? 'Orario salvato.' : 'Pubblicazione automatica disattivata.');
    } catch (e) { setError(String(e)); }
    finally { setBusy(false); }
  };
  const saveMode = async () => {
    setModeBusy(true); setModeError(''); setModeMessage('');
    try { const result = await api<{ defaultMode: string }>('display/settings', { defaultMode: mode }); setSavedMode(result.defaultMode); setModeMessage('Vista predefinita salvata. Ripubblica per aggiornare il sito pubblico.'); }
    catch (e) { setModeError(String(e)); }
    finally { setModeBusy(false); }
  };
  return <><section className="settings-subsection ui-form" aria-label="Vista predefinita del display">
    <h2>Vista predefinita del display</h2>
    <p className="settings-muted">Usata quando il collegamento non specifica una vista. Il sito pubblico si aggiorna alla prossima pubblicazione.</p>
    <label>Vista<select value={mode} onChange={e => setMode(e.target.value)} disabled={modeBusy}><option value="righe">Righe</option><option value="tabella">Tabella</option></select></label>
    <div className="ui-actions"><button className="ui-button ui-button-primary" type="button" disabled={modeBusy || !modeLoaded || mode === savedMode} onClick={() => void saveMode()}>{modeBusy ? 'Salvataggio…' : 'Salva vista'}</button></div>
    {modeMessage && <p className="ui-notice" role="status">{modeMessage}</p>}{modeError && <p className="ui-notice ui-notice-error" role="alert">{modeError}</p>}
  </section><section className="settings-subsection ui-form" aria-label="Pubblicazione automatica">
    <h2>Pubblicazione automatica</h2>
    <p className="settings-muted">Ogni giorno il sito pubblico viene aggiornato all’orario scelto con entrambe le sedi. L’orario segue Europe/Rome.</p>
    <label>Orario<input type="time" value={time} onChange={e => setTime(e.target.value)} disabled={busy} /></label>
    <div className="ui-actions">
      <button className="ui-button ui-button-primary" type="button" disabled={busy || time === saved} onClick={() => void save(time)}>{busy ? 'Salvataggio…' : 'Salva orario'}</button>
      {saved && <button className="ui-button" type="button" disabled={busy} onClick={() => void save('')}>Disattiva</button>}
    </div>
    {message && <p className="ui-notice" role="status">{message}</p>}
    {error && <p className="ui-notice ui-notice-error" role="alert">{error}</p>}
  </section></>;
}
