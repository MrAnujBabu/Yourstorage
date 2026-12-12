import { describe, expect, it, vi } from "vitest";
import {
  safeTelegramAuthError,
  telegramAuthDiagnostic,
  reportTelegramAuthError,
  safeTelegramOperationError,
  safeTelegramRequest,
  requireSecureTelegramBrowser,
  telegramSessionRejected,
  withTelegramConnectionDeadline,
} from "@/lib/telegram-security";

describe("Telegram credential privacy", () => {
  it("bounds an unresponsive connection to 30 seconds", async () => {
    vi.useFakeTimers();
    try {
      const pending = withTelegramConnectionDeadline(() => new Promise<never>(() => {}));
      const rejection = expect(pending).rejects.toThrow("TELEGRAM_CONNECTION_TIMEOUT");
      await vi.advanceTimersByTimeAsync(30_000);
      await rejection;
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
  it("clears the connection deadline after success", async () => {
    vi.useFakeTimers();
    try {
      await expect(withTelegramConnectionDeadline(() => Promise.resolve(true))).resolves.toBe(true);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
  it("tells the user how long Telegram's sign-in limit lasts", () => {
    const flood = Object.assign(
      new Error("A wait of 3540 seconds is required (caused by auth.SendCode)"),
      { seconds: 3540, errorMessage: "FLOOD" },
    );
    expect(safeTelegramAuthError(flood)).toBe(
      "Telegram is limiting sign-in attempts after repeated tries. Wait about 59 minutes without retrying, then sign in once.",
    );
    expect(safeTelegramOperationError(flood)).toBe(
      "Telegram is limiting requests. Wait about 59 minutes before trying again.",
    );
  });
  it("shows Telegram's fixed error code but never a code carrying digits", () => {
    const known = Object.assign(new Error("400: SOME_NEW_RULE (caused by auth.SendCode)"), {
      errorMessage: "SOME_NEW_RULE",
    });
    expect(safeTelegramAuthError(known)).toBe(
      "Telegram refused this sign-in (SOME_NEW_RULE). Do not retry repeatedly.",
    );
    const digits = Object.assign(new Error("failed for +919876543210"), {
      errorMessage: "PHONE_919876543210",
    });
    expect(safeTelegramAuthError(digits)).toBe(
      "Telegram sign-in failed. Check your connection and setup, then try again.",
    );
  });
  it("names a dropped connection instead of the generic sign-in failure", () => {
    for (const raw of [
      "Cannot send requests while disconnected. Please reconnect.",
      "Not connected",
      "WebSocket was closed",
      "Request was unsuccessful 5 time(s)",
    ])
      expect(safeTelegramAuthError(new Error(raw))).toBe(
        "The Telegram connection dropped during sign-in. Switch between Wi-Fi and mobile data or turn off any VPN or ad blocker, then sign in once more.",
      );
  });
  it("explains reconnecting and warns before repeating writes", () => {
    expect(safeTelegramOperationError(new Error("Cannot send requests while disconnected"))).toBe(
      "Telegram is reconnecting. Wait for it to recover. Before retrying an upload, forward, or delete, check Telegram to see whether it already completed.",
    );
  });
  it("names an empty code, an unsent code and a browser fault", () => {
    expect(safeTelegramAuthError(new Error("Code is empty"))).toBe(
      "Enter the Telegram verification code.",
    );
    expect(safeTelegramAuthError(new Error("Failed to retrieve phone code hash"))).toBe(
      "Telegram did not send a verification code. Wait a few minutes, then try once.",
    );
    expect(safeTelegramAuthError(new TypeError("x is not a function +15555550123"))).toBe(
      "This browser could not run Telegram sign-in. Update it or open the app in Chrome, then try again.",
    );
  });
  it("shows a single-word Telegram code", () => {
    const forbidden = Object.assign(new Error("403: FORBIDDEN"), { errorMessage: "FORBIDDEN" });
    expect(safeTelegramAuthError(forbidden)).toBe(
      "Telegram refused this sign-in (FORBIDDEN). Do not retry repeatedly.",
    );
  });
  it("logs only fixed tokens, never the phone, hash, OTP or session", () => {
    class RPCError extends Error {}
    const raw = Object.assign(
      new RPCError("400: SOME_NEW_RULE phone=+15555550123 hash=synthetic-hash otp=123456"),
      { errorMessage: "SOME_NEW_RULE", code: 400 },
    );
    expect(telegramAuthDiagnostic(raw, "authentication")).toBe(
      "stage=authentication type=RPCError code=SOME_NEW_RULE status=400",
    );
    const secret = Object.assign(new Error("session=synthetic-session +15555550123"), {
      errorMessage: "PHONE_15555550123",
      code: 15555550123,
    });
    expect(telegramAuthDiagnostic(secret, "authentication")).toBe(
      "stage=authentication type=Error",
    );
    expect(telegramAuthDiagnostic(new Error("Not connected"), "authentication")).toBe(
      "stage=authentication type=Error reason=CONNECTION_LOST",
    );
    const fault = new TypeError("Cannot read +15555550123 session=synthetic-session");
    fault.stack = [
      "TypeError: Cannot read +15555550123 session=synthetic-session",
      "    at MTProtoSender._connect (https://example.test/a.js?phone=+15555550123:10:5)",
      "    at async TelegramClient.connect (https://example.test/a.js:20:7)",
      "    at https://example.test/a.js?session=synthetic-session:30:1",
      "    at +15555550123 (https://example.test/a.js:40:1)",
    ].join("\n");
    expect(telegramAuthDiagnostic(fault, "authentication")).toBe(
      "stage=authentication type=TypeError reason=BROWSER_RUNTIME at=MTProtoSender._connect>TelegramClient.connect",
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      reportTelegramAuthError(raw);
      expect(warn).toHaveBeenCalledWith(
        "[telegram-auth] stage=authentication type=RPCError code=SOME_NEW_RULE status=400",
      );
    } finally {
      warn.mockRestore();
    }
  });
  it("identifies rejected API credentials without disclosing them", () => {
    expect(safeTelegramAuthError(new Error("API_ID_INVALID synthetic-hash"))).toBe(
      "Telegram rejected the API ID or API Hash. Copy both from the same application in Telegram’s API settings.",
    );
  });
  it("distinguishes module loading failures without showing their payloads", () => {
    expect(safeTelegramAuthError(new Error("unknown synthetic-session"), "module")).toBe(
      "Could not load Telegram setup. Close and reopen this page, then try again.",
    );
  });
  it("distinguishes a failed connection from rejected login credentials", () => {
    expect(safeTelegramAuthError(new Error("TELEGRAM_CONNECTION_FAILED"))).toBe(
      "Could not establish a Telegram connection. Check your network or try another connection.",
    );
  });
  it("recovers from an unresponsive authorization request without exposing input", () => {
    const result = safeTelegramAuthError(
      new Error("TELEGRAM_AUTHORIZATION_TIMEOUT phone=+15555550123"),
    );
    expect(result).toBe(
      "Telegram did not answer the sign-in request. Check your network, then try once more.",
    );
    expect(result).not.toContain("+15555550123");
  });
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
  it("recognizes only the fixed safe message for a Telegram-rejected saved login", () => {
    expect(telegramSessionRejected(new Error("Telegram no longer accepts this session. Disconnect and sign in again."))).toBe(true);
    expect(telegramSessionRejected(new Error("Telegram could not complete this action. Check your connection and channel permissions, then try again."))).toBe(false);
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
