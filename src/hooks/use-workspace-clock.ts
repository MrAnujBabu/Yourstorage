import { useEffect, useState } from 'react';
import type { BackupState } from '@/lib/workspace-backup';
export function useWorkspaceClock(fingerprint: string, backup: BackupState, notice: string): number {
  const [now, setNow] = useState(0);
  useEffect(() => { setNow(Date.now()); }, [fingerprint, backup, notice]);
  return now;
}
