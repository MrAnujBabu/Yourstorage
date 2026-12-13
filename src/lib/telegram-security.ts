import { throwPublicError } from "@/lib/public-error";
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
  "No backup of your library was found in your Telegram Saved Messages.",
  "This backup is larger than the 10 MB limit.",
  "Telegram did not confirm the backup.",
  "Telegram could not complete this action. Check your connection and channel permissions, then try again.",
  "Telegram connection was interrupted. Check your internet connection, then retry the action.",
  "Your Telegram account cannot read this channel. Check access in Telegram, then try again.",
  "This channel is not available in your Telegram account’s channel list. Search and select it again before scanning.",
  "Telegram is reconnecting. Wait for it to recover. Before retrying an upload, forward, or delete, check Telegram to see whether it already completed.",
  "Telegram’s file reference expired. Scan the channel again before opening this file.",
]);

export function safeTelegramOperationError(error: unknown): string {
  const detail = error instanceof Error ? error.message : "";
  if (safeOperationMessages.has(detail)) return detail;
  if (
    detail.includes("AUTH_KEY_UNREGISTERED") ||
    detail.includes("AUTH_KEY_INVALID") ||
    detail.includes("SESSION_REVOKED") ||
    detail.includes("SESSION_EXPIRED") ||
    detail.includes("USER_DEACTIVATED")
  )
    return "Telegram no longer accepts this session. Disconnect and sign in again.";
  const wait = telegramWaitSeconds(error);
  if (wait !== null)
    return `Telegram is limiting requests. Wait ${waitText(wait)} before trying again.`;
  if (detail.includes("FLOOD_WAIT"))
    return "Telegram is limiting requests. Wait before trying again.";
  if (telegramConnectionInterrupted(error) || detail === "TELEGRAM_CONNECTION_TIMEOUT" || detail === "TELEGRAM_CONNECTION_FAILED")
    return "Telegram is reconnecting. Wait for it to recover. Before retrying an upload, forward, or delete, check Telegram to see whether it already completed.";
  const code = telegramErrorCode(error);
  if (["CHANNEL_PRIVATE", "USER_NOT_PARTICIPANT", "CHAT_FORBIDDEN", "CHANNEL_INVALID"].includes(code ?? "") || /\b(CHANNEL_PRIVATE|USER_NOT_PARTICIPANT|CHAT_FORBIDDEN|CHANNEL_INVALID)\b/.test(detail))
    return "Your Telegram account cannot read this channel. Check access in Telegram, then try again.";
  if (detail.includes("Could not find the input entity") || detail.includes("Could not find input entity"))
    return "This channel is not available in your Telegram account’s channel list. Search and select it again before scanning.";
  if (code === "FILE_REFERENCE_EXPIRED" || detail.includes("FILE_REFERENCE_EXPIRED"))
    return "Telegram’s file reference expired. Scan the channel again before opening this file.";
  return "Telegram could not complete this action. Check your connection and channel permissions, then try again.";
}

export function telegramConnectionInterrupted(error: unknown): boolean {
  return error instanceof Error && connectionLostFragments.some((fragment) => error.message.includes(fragment));
}

export async function safeTelegramRequest<T>(request: () => Promise<T>): Promise<T> {
  try {
    return await request();
  } catch (error) {
    // Do not attach the original exception as a cause or log it.
    throwPublicError(safeTelegramOperationError(error));
  }
}

// Telegram's fixed codes for a login it will not accept again. A dropped network,
// a timeout or a rate limit is never treated as a rejection, so a saved login is
// forgotten only when signing in again is truly required.
const sessionRejectedCodes = [
  "AUTH_KEY_UNREGISTERED",
  "AUTH_KEY_INVALID",
  "SESSION_REVOKED",
  "SESSION_EXPIRED",
  "USER_DEACTIVATED",
];
export function telegramSessionRejected(error: unknown): boolean {
  const detail = error instanceof Error ? error.message : "";
  return (
    sessionRejectedCodes.some((code) => detail.includes(code)) ||
    detail === "Telegram no longer accepts this session. Disconnect and sign in again." ||
    detail === "Telegram no longer accepts this session. Forget the saved session and sign in again."
  );
}

/** Pause before the next automatic reconnect attempt: 3, 10, 30, then every 60 seconds. */
export function telegramReconnectDelay(failures: number): number {
  const steps = [3_000, 10_000, 30_000, 60_000];
  return steps[Math.min(Math.max(0, Math.floor(failures)), steps.length - 1)] ?? 60_000;
}

export function requireSecureTelegramBrowser(secure: boolean, online: boolean): void {
  if (!secure) throw new Error("SECURE_BROWSER_REQUIRED");
  if (!online) throw new Error("BROWSER_OFFLINE");
}
// GramJS flood errors say "A wait of N seconds is required" and carry a numeric
// `seconds`; they never contain the FLOOD_WAIT token Telegram sent.
export function telegramWaitSeconds(error: unknown): number | null {
  if (!(error instanceof Error)) return null;
  const seconds = ("seconds" in error ? error.seconds : undefined);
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
  const code = ("errorMessage" in error ? error.errorMessage : undefined);
  return typeof code === "string" && /^[A-Z]{3,}(_[A-Z]+){0,6}$/.test(code) ? code : null;
}

// GramJS raises these fixed sentences without a Telegram error code. Only the
// constant fragments are matched; nothing from the message is ever shown.
const connectionLostFragments = [
  "Cannot send requests while disconnected",
  "Not connected",
  "WebSocket was closed",
  "no data received",
  "Request was unsuccessful",
  "Cannot find the DC with the ID",
];
const codeNotSentFragments = ["Failed to retrieve phone code hash", "logged in right after"];

export type TelegramAuthReason =
  | "CONNECTION_LOST"
  | "CODE_NOT_SENT"
  | "CODE_EMPTY"
  | "PASSWORD_EMPTY"
  | "KEY_EXCHANGE_FAILED"
  | "BROWSER_RUNTIME";

// Classifies failures that carry no Telegram code, so the user sees the real
// cause instead of the generic fallback.
export function telegramAuthReason(error: unknown): TelegramAuthReason | null {
  if (!(error instanceof Error)) return null;
  const detail = error.message;
  if (connectionLostFragments.some((fragment) => detail.includes(fragment)))
    return "CONNECTION_LOST";
  if (codeNotSentFragments.some((fragment) => detail.includes(fragment))) return "CODE_NOT_SENT";
  if (detail === "Code is empty") return "CODE_EMPTY";
  if (detail === "Password is empty") return "PASSWORD_EMPTY";
  if (/^Step \d(\.\d)? answer was/.test(detail)) return "KEY_EXCHANGE_FAILED";
  if (
    error instanceof TypeError ||
    error instanceof ReferenceError ||
    error instanceof RangeError ||
    error instanceof SyntaxError
  )
    return "BROWSER_RUNTIME";
  return null;
}

// Names of the code functions on top of a browser runtime fault's stack. Only
// plain identifiers are kept: never the message, a URL, a query string or any
// frame text that could carry user input.
function runtimeFaultFrames(error: Error): string {
  const names: string[] = [];
  for (const line of (error.stack ?? "").split("\n")) {
    const match = /^\s*at (?:async )?(?:new )?([^\s(]+) \(/.exec(line) ?? /^([^@\s]+)@/.exec(line);
    const name = match?.[1];
    if (!name || !/^[A-Za-z_$][A-Za-z0-9_$.]{0,39}$/.test(name)) continue;
    names.push(name);
    if (names.length === 4) break;
  }
  return names.join(">");
}

// A diagnostic line built only from fixed tokens: the stage, the error class
// name, Telegram's letter-only code, a three-digit status and our own reason.
// A browser runtime fault also lists identifier-only function names from its
// stack. It never contains the message, so no phone, API Hash, OTP or session leaks.
export function telegramAuthDiagnostic(error: unknown, stage: TelegramAuthStage): string {
  const parts = [`stage=${stage}`];
  if (error instanceof Error) {
    const type = error.constructor?.name ?? "";
    if (/^[A-Za-z]{1,40}$/.test(type)) parts.push(`type=${type}`);
    const code = telegramErrorCode(error);
    if (code) parts.push(`code=${code}`);
    const status = ("code" in error ? error.code : undefined);
    if (typeof status === "number" && Number.isInteger(status) && status >= 100 && status <= 599)
      parts.push(`status=${status}`);
    if (telegramWaitSeconds(error) !== null) parts.push("reason=FLOOD_WAIT");
    const internal = /^(TELEGRAM_[A-Z_]+|AUTH_USER_CANCEL|SECURE_BROWSER_REQUIRED|BROWSER_OFFLINE)$/.exec(
      error.message,
    );
    if (internal?.[1]) parts.push(`reason=${internal[1]}`);
    const reason = telegramAuthReason(error);
    if (reason) parts.push(`reason=${reason}`);
    if (reason === "BROWSER_RUNTIME") {
      const at = runtimeFaultFrames(error);
      if (at) parts.push(`at=${at}`);
    }
  } else parts.push("type=unknown");
  return parts.join(" ");
}

// Shows the safe message and leaves a credential-free trace in the console.
export function reportTelegramAuthError(
  error: unknown,
  stage: TelegramAuthStage = "authentication",
): string {
  console.warn(`[telegram-auth] ${telegramAuthDiagnostic(error, stage)}`);
  return safeTelegramAuthError(error, stage);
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
    detail.includes("AUTH_KEY_INVALID") ||
    detail.includes("SESSION_REVOKED") ||
    detail.includes("SESSION_EXPIRED") ||
    detail.includes("USER_DEACTIVATED")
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
  if (detail.includes("UPDATE_APP_TO_LOGIN"))
    return "Telegram requires a newer app version for this sign-in. This cannot be fixed by retrying.";
  if (detail.includes("SEND_CODE_UNAVAILABLE"))
    return "Telegram cannot send a verification code to this number right now. Wait a while, then try once.";
  if (detail.includes("AUTH_KEY_DUPLICATED"))
    return "Telegram closed this connection because it was used from two places. Close other tabs of this app, then sign in again.";
  if (detail.includes("SRP_ID_INVALID") || detail.includes("SRP_PASSWORD_CHANGED"))
    return "Telegram could not check the two-step verification password. Sign in again and enter it once more.";
  const code = telegramErrorCode(error);
  if (code) return `Telegram refused this sign-in (${code}). Do not retry repeatedly.`;
  switch (telegramAuthReason(error)) {
    case "CONNECTION_LOST":
      return "The Telegram connection dropped during sign-in. Switch between Wi-Fi and mobile data or turn off any VPN or ad blocker, then sign in once more.";
    case "CODE_NOT_SENT":
      return "Telegram did not send a verification code. Wait a few minutes, then try once.";
    case "CODE_EMPTY":
      return "Enter the Telegram verification code.";
    case "PASSWORD_EMPTY":
      return "Enter your Telegram two-step verification password.";
    case "KEY_EXCHANGE_FAILED":
      return "Telegram could not set up a secure connection. Your network may be blocking Telegram; try another connection.";
    case "BROWSER_RUNTIME":
      return "This browser could not run Telegram sign-in. Update it or open the app in Chrome, then try again.";
    default:
  }
  return "Telegram sign-in failed. Check your connection and setup, then try again.";
}

export type TelegramConnectionState = "connected" | "offline" | "reconnecting" | "rejected" | "disconnected";

/** One clear state for the header and Settings: offline, reconnecting and a rejected login never share wording. */
export function telegramConnectionState(input: {
  connected: boolean;
  online: boolean;
  reconnecting: boolean;
  rejected: boolean;
}): { state: TelegramConnectionState; label: string; detail: string } {
  if (input.rejected)
    return {
      state: "rejected",
      label: "Telegram sign-in needed",
      detail: "Telegram rejected the saved login (signed out or session ended). Sign in again.",
    };
  if (!input.online)
    return {
      state: "offline",
      label: "Offline",
      detail: "You are offline. Telegram will reconnect automatically when the internet returns.",
    };
  if (input.reconnecting)
    return { state: "reconnecting", label: "Reconnecting Telegram…", detail: "Reconnecting to Telegram automatically…" };
  if (input.connected)
    return { state: "connected", label: "Telegram connected", detail: "Connected in this tab" };
  return { state: "disconnected", label: "", detail: "" };
}
