import { describe, expect, it } from "vitest";
import { safeTelegramAuthError, requireSecureTelegramBrowser } from "@/lib/telegram-security";

describe("Telegram credential privacy", () => {
  it("blocks Telegram setup in an insecure browser context", () => {
    expect(() => requireSecureTelegramBrowser(false, true)).toThrow("SECURE_BROWSER_REQUIRED");
    expect(() => requireSecureTelegramBrowser(true, true)).not.toThrow();
  });
  it("blocks sign-in while offline", () => {
    expect(() => requireSecureTelegramBrowser(true, false)).toThrow("BROWSER_OFFLINE");
  });
  it("never includes phone numbers from authentication exceptions", () => {
    const phone = "+15555550123";
    const result = safeTelegramAuthError(new Error(`PHONE_NUMBER_INVALID ${phone}`));
    expect(result).toBe("Check your phone number and country code.");
    expect(result).not.toContain(phone);
  });
  it("does not expose unknown exception payloads containing credentials", () => {
    const result = safeTelegramAuthError(
      new Error(
        "unknown error phone=+15555550123 hash=synthetic-hash otp=123456 session=synthetic-session",
      ),
    );
    expect(result).toBe(
      "Telegram sign-in failed. Check your connection and setup, then try again.",
    );
  });
  it("provides recovery for revoked sessions without echoing their values", () => {
    expect(safeTelegramAuthError(new Error("SESSION_REVOKED synthetic-session"))).toBe(
      "Telegram no longer accepts this session. Forget the saved session and sign in again.",
    );
  });
});
