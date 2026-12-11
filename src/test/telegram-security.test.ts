import { describe, expect, it } from "vitest";
import {
  safeTelegramAuthError,
  safeTelegramOperationError,
  safeTelegramRequest,
  requireSecureTelegramBrowser,
} from "@/lib/telegram-security";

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
  it("removes phone numbers and credentials from errors outside sign-in", async () => {
    const raw = new Error(
      "request phone=+15555550123 hash=synthetic-hash session=synthetic-session",
    );
    await expect(safeTelegramRequest(() => Promise.reject(raw))).rejects.toThrow(
      "Telegram could not complete this action. Check your connection and channel permissions, then try again.",
    );
    try {
      await safeTelegramRequest(() => Promise.reject(raw));
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
      if (!(error instanceof Error)) throw error;
      expect(error.cause).toBeUndefined();
      expect(error.stack).not.toContain("+15555550123");
      expect(error.stack).not.toContain("synthetic-session");
    }
  });
  it("does not allow appended credentials through a recognized safe message", () => {
    expect(
      safeTelegramOperationError(
        new Error("Telegram did not return the media bytes. phone=+15555550123"),
      ),
    ).toBe(
      "Telegram could not complete this action. Check your connection and channel permissions, then try again.",
    );
  });
  it("preserves the safe large-media instruction without provider details", () => {
    const detail =
      "For large media, use Download & open to save directly to disk without filling browser memory.";
    expect(safeTelegramOperationError(new Error(detail))).toBe(detail);
  });
  it("returns successful Telegram results unchanged", async () => {
    await expect(safeTelegramRequest(() => Promise.resolve({ messageId: 42 }))).resolves.toEqual({
      messageId: 42,
    });
  });
});
