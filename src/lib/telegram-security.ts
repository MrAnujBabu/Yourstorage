// Never echo Telegram exceptions: they can include login input or session material.
export function requireSecureTelegramBrowser(secure: boolean, online: boolean): void {
  if (!secure) throw new Error("SECURE_BROWSER_REQUIRED");
  if (!online) throw new Error("BROWSER_OFFLINE");
}
export function safeTelegramAuthError(error: unknown): string {
  const detail = error instanceof Error ? error.message : "";
  if (detail.includes("SECURE_BROWSER_REQUIRED"))
    return "Telegram setup requires a secure HTTPS browser connection.";
  if (detail.includes("BROWSER_OFFLINE"))
    return "Connect to the internet before signing in to Telegram.";
  if (detail.includes("AUTH_USER_CANCEL")) return "Telegram sign-in cancelled.";
  if (detail.includes("PHONE_NUMBER_INVALID")) return "Check your phone number and country code.";
  if (detail.includes("PHONE_CODE_INVALID"))
    return "The Telegram verification code was rejected. Try again.";
  if (detail.includes("PHONE_CODE_EXPIRED"))
    return "The Telegram verification code expired. Sign in again.";
  if (detail.includes("PASSWORD_HASH_INVALID"))
    return "The Telegram two-step verification password was rejected.";
  if (detail.includes("FLOOD_WAIT"))
    return "Telegram is limiting sign-in attempts. Wait before trying again.";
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
  return "Telegram sign-in failed. Check your connection and setup, then try again.";
}
