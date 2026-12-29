import { useEffect, useState } from 'react';
import { useAccount } from './Auth';
import { requestApi } from './session';

export type BackupManagement = {
  schedule: { frequency: 'disabled' | 'daily' | 'weekly'; time: string; weekday: number; enabled?: boolean };
  legacyStartup: boolean;
  status: { last_success?: string; last_error?: string; last_attempt?: string };
  targetGb: number | null;
  retention: { daily: number; weekly: number; monthly: number; perDay?: number } | null;
  legacyRetention: { count: number; days: number };
  usage: { databaseBytes: number; deploymentBytes: number; totalBytes: number; freeBytes: number | null; deploymentCount: number; deploymentLatest: number | null } | null;
};

export function backupWarning(data: Pick<BackupManagement, 'usage' | 'targetGb'>) {
  const ratio = data.usage && data.targetGb ? data.usage.totalBytes / (data.targetGb * 1_000_000_000) : 0;
  return ratio >= 1 ? 'Limite backup superato' : ratio >= 0.8 ? 'Limite backup vicino' : '';
}

export function useBackupWarning() {
  const account = useAccount();
  const [warning, setWarning] = useState('');
  useEffect(() => {
    if (!account?.admin) { setWarning(''); return; }
    let active = true;
    const refresh = () => { void requestApi<BackupManagement>('backup-management').then(data => {
      if (!active) return;
      setWarning(backupWarning(data));
    }).catch(() => { if (active) setWarning(''); }); };
    refresh();
    window.addEventListener('focus', refresh);
    window.addEventListener('backup-management-updated', refresh);
    return () => { active = false; window.removeEventListener('focus', refresh); window.removeEventListener('backup-management-updated', refresh); };
  }, [account?.admin]);
  return warning;
}
