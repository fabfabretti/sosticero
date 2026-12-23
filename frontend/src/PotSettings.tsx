import { useEffect, useState } from "react";

export function PotSettings({ api, revision }: { api: <T>(url: string, body?: unknown) => Promise<T>; revision?: number }) {
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => { api<{ target: number }>("pot-settings").then(value => setTarget(String(value.target))).catch(e => setMessage(String(e))); }, [api, revision]);
  const save = async () => {
    const value = Number(target);
    if (!target.trim() || !Number.isFinite(value) || value < 0 || value > 100) { setMessage("Inserisci una percentuale tra 0 e 100."); return; }
    setBusy(true); setMessage("");
    try { await api("pot-settings", { target: value }); setMessage("Target salvato."); } catch (e) { setMessage(String(e)); } finally { setBusy(false); }
  };
  return <section className="settings-subsection"><h2>Target potenziamento</h2>
    <label>Percentuale minima di ore POT disponibili <input type="number" min="0" max="100" step="any" value={target} onChange={e => setTarget(e.target.value)} /></label>{" "}
    <button className="ui-button" disabled={busy || !target} onClick={() => void save()}>Salva target</button>
    {message && <p role="status">{message}</p>}
  </section>;
}
