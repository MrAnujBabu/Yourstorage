// Never echo Telegram exceptions: they can include login input or session material.
const safeOperationMessages = new Set([
  "No Telegram copy is recorded for this item.",
  "This media is no longer available, or your account cannot access it.",
  "For large media, use Download & open to save directly to disk without filling browser memory.",
  "Telegram did not return the media bytes.",
  "Scan stopped. Previously saved items are unchanged.",
  "Uploads must be non-empty and no larger than the app's 2 GB target.",
  "Telegram rejected an upload chunk. Retry this file.",
  "Upload stopped. Completed files are retained; the current file will restart on retry.",
  "This channel restricts saving or forwarding. The app cannot bypass that restriction.",
  "Telegram did not confirm the forwarded copy.",
  "Telegram could not complete this action. Check your connection and channel permissions, then try again.",
]);

export function safeTelegramOperationError(error: unknown): string {
  const detail = error instanceof Error ? error.message : "";
  if (safeOperationMessages.has(detail)) return detail;
  if (detail.includes("AUTH_KEY_UNREGISTERED") || detail.includes("SESSION_REVOKED"))
    return "Telegram no longer accepts this session. Disconnect and sign in again.";
  const wait = telegramWaitSeconds(error);
  if (wait !== null)
    return `Telegram is limiting requests. Wait ${waitText(wait)} before trying again.`;
  if (detail.includes("FLOOD_WAIT"))
    return "Telegram is limiting requests. Wait before trying again.";
  return "Telegram could not complete this action. Check your connection and channel permissions, then try again.";
}

export async function safeTelegramRequest<T>(request: () => Promise<T>): Promise<T> {
  try {
    return await request();
  } catch (error) {
    // Do not attach the original exception as a cause or log it.
    throw new Error(safeTelegramOperationError(error));
  }
}

export function requireSecureTelegramBrowser(secure: boolean, online: boolean): void {
  if (!secure) throw new Error("SECURE_BROWSER_REQUIRED");
  if (!online) throw new Error("BROWSER_OFFLINE");
}
// GramJS flood errors say "A wait of N seconds is required" and carry a numeric
// `seconds`; they never contain the FLOOD_WAIT token Telegram sent.
export function telegramWaitSeconds(error: unknown): number | null {
  if (!(error instanceof Error)) return null;
  const seconds = (error as { seconds?: unknown }).seconds;
  if (typeof seconds === "number" && Number.isFinite(seconds) && seconds >= 0)
    return Math.ceil(seconds);
  const match = /A wait of (\d{1,7}) seconds is required/.exec(error.message);
  return match?.[1] ? Number(match[1]) : null;
}

function waitText(seconds: number): string {
  if (seconds < 90) return "about a minute";
  if (seconds < 5400) return `about ${Math.ceil(seconds / 60)} minutes`;
  return `about ${Math.ceil(seconds / 3600)} hours`;
}

// Telegram's own error codes are fixed capital-letter tokens. Digits are refused
// so a phone number, API ID or hash can never pass as a code.
function telegramErrorCode(error: unknown): string | null {
  if (!(error instanceof Error)) return null;
  const code = (error as { errorMessage?: unknown }).errorMessage;
  return typeof code === "string" && /^[A-Z]+(_[A-Z]+){1,6}$/.test(code) ? code : null;
}
export type TelegramAuthStage = "module" | "authentication" | "storage";

export async function withTelegramConnectionDeadline<T>(request: () => Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      request(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("TELEGRAM_CONNECTION_TIMEOUT")), 30_000);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export interface TelegramAuthorizationControls {
  pause: () => void;
  resume: () => void;
}

// GramJS performs several network requests inside start(). Bound each period of
// network inactivity, but pause the deadline while the user is entering OTP/2FA.
export async function withTelegramAuthorizationDeadline<T>(
  request: (controls: TelegramAuthorizationControls) => Promise<T>,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let rejectDeadline: ((error: Error) => void) | undefined;
  const deadline = new Promise<never>((_, reject) => {
    rejectDeadline = reject;
  });
  const clear = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  };
  const pause = () => clear();
  const resume = () => {
    clear();
    timer = setTimeout(() => rejectDeadline?.(new Error("TELEGRAM_AUTHORIZATION_TIMEOUT")), 30_000);
  };
  resume();
  try {
    return await Promise.race([request({ pause, resume }), deadline]);
  } finally {
    clear();
  }
}

export function safeTelegramAuthError(
  error: unknown,
  stage: TelegramAuthStage = "authentication",
): string {
  const detail = error instanceof Error ? error.message : "";
  if (detail.includes("SECURE_BROWSER_REQUIRED"))
    return "Telegram setup requires a secure HTTPS browser connection.";
  if (detail.includes("BROWSER_OFFLINE"))
    return "Connect to the internet before signing in to Telegram.";
  if (detail.includes("AUTH_USER_CANCEL")) return "Telegram sign-in cancelled.";
  if (detail.includes("TELEGRAM_CONNECTION_TIMEOUT"))
    return "Telegram connection timed out. Check your network, then try again.";
  if (detail.includes("TELEGRAM_AUTHORIZATION_TIMEOUT"))
    return "Telegram did not answer the sign-in request. Check your network, then try once more.";
  if (detail.includes("TELEGRAM_CONNECTION_FAILED"))
    return "Could not establish a Telegram connection. Check your network or try another connection.";
  if (detail.includes("API_ID_INVALID"))
    return "Telegram rejected the API ID or API Hash. Copy both from the same application in Telegram’s API settings.";
  if (detail.includes("API_ID_PUBLISHED_FLOOD"))
    return "Telegram has restricted these API credentials. Check your application in Telegram’s API settings.";
  if (detail.includes("PHONE_NUMBER_BANNED"))
    return "Telegram does not allow this phone number to sign in.";
  if (detail.includes("PHONE_NUMBER_INVALID")) return "Check your phone number and country code.";
  if (detail.includes("PHONE_CODE_INVALID"))
    return "The Telegram verification code was rejected. Try again.";
  if (detail.includes("PHONE_CODE_EXPIRED"))
    return "The Telegram verification code expired. Sign in again.";
  if (detail.includes("PASSWORD_HASH_INVALID"))
    return "The Telegram two-step verification password was rejected.";
  const wait = telegramWaitSeconds(error);
  if (wait !== null)
    return `Telegram is limiting sign-in attempts after repeated tries. Wait ${waitText(wait)} without retrying, then sign in once.`;
  if (
    detail.includes("FLOOD_WAIT") ||
    detail.includes("PHONE_PASSWORD_FLOOD") ||
    detail.includes("PHONE_NUMBER_FLOOD")
  )
    return "Telegram is limiting sign-in attempts after repeated tries. Wait several hours without retrying, then sign in once.";
  if (detail.includes("AUTH_RESTART")) return "Telegram asked to restart sign-in. Try once more.";
  if (detail.includes("PHONE_CODE_EMPTY")) return "Enter the Telegram verification code.";
  if (detail.includes("PHONE_NUMBER_UNOCCUPIED"))
    return "No Telegram account uses this phone number. Check the number and country code.";
  if (
    detail.includes("session expired") ||
    detail.includes("AUTH_KEY_UNREGISTERED") ||
    detail.includes("SESSION_REVOKED")
  )
    return "Telegram no longer accepts this session. Forget the saved session and sign in again.";
  if (detail.includes("Could not unlock"))
    return "Could not unlock the saved session. Check your passphrase or forget the session.";
  if (detail.includes("at least 12 characters"))
    return "Use an unlock passphrase with at least 12 characters.";
  if (detail.includes("valid numeric API ID"))
    return "Check your API ID and API Hash in Telegram’s API settings.";
  if (stage === "module")
    return "Could not load Telegram setup. Close and reopen this page, then try again.";
  if (stage === "storage")
    return "Could not save the encrypted login. Turn off Remember encrypted session and sign in again.";
  const code = telegramErrorCode(error);
  if (code) return `Telegram refused this sign-in (${code}). Do not retry repeatedly.`;
  return "Telegram sign-in failed. Check your connection and setup, then try again.";
}
