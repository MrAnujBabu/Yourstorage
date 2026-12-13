// UI preference only: whether a Telegram PDF the user opens is also kept as an
// offline copy. Off unless the user turns it on; the copy limits stay unchanged.
const KEEP_OPENED_KEY = "study-keep-opened-pdfs";

export function loadKeepOpenedPdfs(): boolean {
  if (typeof window === "undefined") return false;
  try { return window.localStorage.getItem(KEEP_OPENED_KEY) === "on"; }
  catch { return false; }
}

export function saveKeepOpenedPdfs(enabled: boolean): void {
  if (enabled) window.localStorage.setItem(KEEP_OPENED_KEY, "on");
  else window.localStorage.removeItem(KEEP_OPENED_KEY);
}

/** Largest file an offline copy may hold; mirrors the limit enforced when saving. */
export const OFFLINE_COPY_LIMIT = 100 * 1024 ** 2;
