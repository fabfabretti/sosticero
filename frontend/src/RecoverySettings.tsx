import { useEffect, useState } from 'react';

export function RecoverySettings({ api, revision }: { api: <T>(url: string, body?: unknown) => Promise<T>; revision?: number }) {
  const [expired, setExpired] = useState<boolean>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { api<{showExpired: boolean}>('recovery-settings').then(value => setExpired(value.showExpired)).catch(e => setError(String(e))); }, [api, revision]);
  return <section className="settings-subsection" aria-label="Recuperi permesso">
    <h2>Recuperi permesso</h2>
    <label><input type="checkbox" checked={!!expired} disabled={expired === undefined || pending} onChange={e => { const showExpired = e.target.checked; setPending(true); setError(''); api('recovery-settings', { showExpired }).then(() => setExpired(showExpired)).catch(err => setError(String(err))).finally(() => setPending(false)); }} /> Mostra ore da recuperare scadute</label>
    {error && <p className="ui-notice ui-notice-error" role="alert">{error}</p>}
  </section>;
}
