/** Browser/WebView allowance, not physical device free space. */
export function offlineStorageBudget(estimate: { quota?: number; usage?: number } | null, offlineUsed: number) {
  const used = Math.max(0, Number.isFinite(offlineUsed) ? offlineUsed : 0);
  const quota = estimate?.quota;
  if (!quota || !Number.isFinite(quota) || quota <= 0) return { used, budget: null, available: null, reserve: null };
  const usage = Math.max(used, Number.isFinite(estimate?.usage) ? estimate?.usage ?? used : used);
  const reserve = Math.ceil(quota * 0.1);
  return { used, budget: Math.max(0, Math.floor(quota - (usage - used) - reserve)), available: Math.max(0, Math.floor(quota - usage - reserve)), reserve };
}
export async function readOfflineStorageEstimate(): Promise<StorageEstimate | null> {
  try { return await navigator.storage?.estimate?.() ?? null; } catch { return null; }
}
