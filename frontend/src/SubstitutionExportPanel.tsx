import { Loading, paintLoading } from './Loading';
import { useEffect, useRef, useState } from 'react';
import type { Data } from './types';
import { projectExport, type CampusChoice } from './substitutionExport';
import { generateSubstitutionPdf } from './substitutionPdf';

type Props = { data?: Data; day: string; initialChoice: CampusChoice; disabled: boolean; specialLabel: (key: string) => string | undefined };
export function SubstitutionExport({ data, day, initialChoice, disabled, specialLabel }: Props) {
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const unavailable = useRef(disabled);
  unavailable.current = disabled;
  const latest = useRef(data);
  latest.current = data;
  useEffect(() => {
    latest.current = data;
    setWarnings([]);
    setError('');
    return () => { latest.current = undefined; };
  }, [data]);
  const generate = async () => {
    if (!data || disabled || generating) return;
    setGenerating(true);
    setError('');
    setWarnings([]);
    const snapshot = data;
    try {
      await paintLoading();
      if (latest.current !== snapshot || unavailable.current) return;
      const content = projectExport(snapshot, day, initialChoice, specialLabel);
      if (latest.current !== snapshot || unavailable.current) return;
      generateSubstitutionPdf(content).save(`supplenze-${day}-${initialChoice === 'both' ? 'entrambe' : initialChoice}.pdf`);
      setWarnings(content.warnings);
    } catch (e) {
      if (latest.current === snapshot) setError(`Impossibile generare il PDF: ${e instanceof Error ? e.message : String(e)}`);
    } finally { setGenerating(false); }
  };
  return <div className="substitution-export">
    <button type="button" disabled={disabled || !data || generating} onClick={() => void generate()}>{generating ? <Loading label="Generazione…" reserve="Genera PDF" /> : 'Genera PDF'}</button>
    {error && <p className="ui-notice ui-notice-error" role="alert">{error}</p>}
    {!disabled && warnings.map(w => <p role="alert" key={w}>{w}</p>)}
  </div>;
}
