import { beforeEach, describe, expect, it, vi } from "vitest";

const client = vi.hoisted(() => ({
  connect: vi.fn<() => Promise<boolean>>(),
  start:
    vi.fn<
      (params: {
        phoneCode: () => Promise<string>;
        password: () => Promise<string>;
        onError: (error: unknown) => never;
      }) => Promise<void>
    >(),
  invoke: vi.fn<() => Promise<unknown>>(),
  disconnect: vi.fn<() => Promise<void>>(),
}));
vi.mock("telegram", () => ({
  TelegramClient: class {
    connected = false;
    connect = client.connect;
    start = client.start;
    invoke = client.invoke;
    disconnect = client.disconnect;
    setLogLevel() {}
    addEventHandler() {}
    removeEventHandler() {}
  },
  Api: { updates: { GetState: class { className = "TestRequest"; } } },
}));
vi.mock("telegram/sessions", () => ({ StringSession: class { className = "TestRequest"; } }));
import { TelegramBridge } from "@/lib/telegram-bridge";
import { safeTelegramAuthError } from "@/lib/telegram-security";

describe("Telegram authentication connection gate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    client.disconnect.mockResolvedValue();
    client.start.mockResolvedValue();
    client.invoke.mockResolvedValue({});
  });

  it("does not start sign-in when GramJS returns false after connection retries", async () => {
    client.connect.mockResolvedValue(false);
    const bridge = new TelegramBridge(12345, "a".repeat(32));
    await expect(bridge.login("+15555550123", async () => "test-code")).rejects.toThrow(
      "TELEGRAM_CONNECTION_FAILED",
    );
    expect(client.start).not.toHaveBeenCalled();
    expect(client.disconnect).toHaveBeenCalledOnce();
  });

  it("uses the same connected client for sign-in", async () => {
    client.connect.mockResolvedValue(true);
    const bridge = new TelegramBridge(12345, "a".repeat(32));
    await bridge.login("+15555550123", async () => "test-code");
    expect(client.connect).toHaveBeenCalledOnce();
    expect(client.start).toHaveBeenCalledOnce();
  });

  it("also rejects restoring a saved session when connection fails", async () => {
    client.connect.mockResolvedValue(false);
    const bridge = new TelegramBridge(12345, "a".repeat(32));
    await expect(bridge.restore()).rejects.toThrow("TELEGRAM_CONNECTION_FAILED");
  });

  it("never starts sign-in if the user cancels while connecting", async () => {
    let resolveConnection: ((value: boolean) => void) | undefined;
    client.connect.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveConnection = resolve;
        }),
    );
    const bridge = new TelegramBridge(12345, "a".repeat(32));
    const login = bridge.login("+15555550123", async () => "test-code");
    const rejection = expect(login).rejects.toThrow("AUTH_USER_CANCEL");
    await bridge.disconnect();
    resolveConnection?.(true);
    await rejection;
    expect(client.start).not.toHaveBeenCalled();
  });
  it("unblocks Connect when Telegram stalls during authorization", async () => {
    vi.useFakeTimers();
    try {
      client.connect.mockResolvedValue(true);
      client.start.mockImplementation(() => new Promise<void>(() => {}));
      const bridge = new TelegramBridge(12345, "a".repeat(32));
      const login = bridge.login("+15555550123", async () => "test-code");
      const rejection = expect(login).rejects.toThrow("TELEGRAM_AUTHORIZATION_TIMEOUT");
      await vi.advanceTimersByTimeAsync(30_000);
      await rejection;
      expect(client.disconnect).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not count time spent waiting for the user's OTP as network inactivity", async () => {
    vi.useFakeTimers();
    try {
      let resolveCode: ((value: string) => void) | undefined;
      client.connect.mockResolvedValue(true);
      client.start.mockImplementation(async (params) => {
        await params.phoneCode();
        await new Promise<void>(() => {});
      });
      const bridge = new TelegramBridge(12345, "a".repeat(32));
      const login = bridge.login(
        "+15555550123",
        () =>
          new Promise<string>((resolve) => {
            resolveCode = resolve;
          }),
      );
      await vi.advanceTimersByTimeAsync(60_000);
      expect(client.disconnect).not.toHaveBeenCalled();
      resolveCode?.("123456");
      await vi.advanceTimersByTimeAsync(0);
      const rejection = expect(login).rejects.toThrow("TELEGRAM_AUTHORIZATION_TIMEOUT");
      await vi.advanceTimersByTimeAsync(30_000);
      await rejection;
      expect(client.disconnect).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });

  it("unblocks saved-session unlock when Telegram stops answering", async () => {
    vi.useFakeTimers();
    try {
      client.connect.mockResolvedValue(true);
      client.invoke.mockImplementation(() => new Promise<unknown>(() => {}));
      const bridge = new TelegramBridge(12345, "a".repeat(32), "saved-session");
      const restore = bridge.restore();
      const rejection = expect(restore).rejects.toThrow("TELEGRAM_CONNECTION_TIMEOUT");
      await vi.advanceTimersByTimeAsync(30_000);
      await rejection;
      expect(client.disconnect).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });

  it("reports a revoked saved session only when Telegram says so", async () => {
    client.connect.mockResolvedValue(true);
    client.invoke.mockRejectedValue(
      Object.assign(new Error("401: AUTH_KEY_UNREGISTERED (caused by updates.GetState)"), {
        errorMessage: "AUTH_KEY_UNREGISTERED",
      }),
    );
    const bridge = new TelegramBridge(12345, "a".repeat(32), "saved-session");
    const failure = await bridge.restore().catch((error: unknown) => error);
    expect(safeTelegramAuthError(failure)).toBe(
      "Telegram no longer accepts this session. Forget the saved session and sign in again.",
    );
    expect(client.disconnect).toHaveBeenCalledOnce();
  });

  it("does not call a dropped connection during unlock a revoked session", async () => {
    client.connect.mockResolvedValue(true);
    client.invoke.mockRejectedValue(new Error("Not connected"));
    const bridge = new TelegramBridge(12345, "a".repeat(32), "saved-session");
    const failure = await bridge.restore().catch((error: unknown) => error);
    expect(safeTelegramAuthError(failure)).toBe(
      "The Telegram connection dropped during sign-in. Switch between Wi-Fi and mobile data or turn off any VPN or ad blocker, then sign in once more.",
    );
  });

  it("closes a transport that finishes after the 30-second connection deadline", async () => {
    vi.useFakeTimers();
    try {
      let resolveConnection: ((value: boolean) => void) | undefined;
      client.connect.mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveConnection = resolve;
          }),
      );
      const bridge = new TelegramBridge(12345, "a".repeat(32));
      const login = bridge.login("+15555550123", async () => "test-code");
      const rejection = expect(login).rejects.toThrow("TELEGRAM_CONNECTION_TIMEOUT");
      await vi.advanceTimersByTimeAsync(30_000);
      await rejection;
      expect(client.disconnect).toHaveBeenCalledOnce();
      resolveConnection?.(true);
      await vi.advanceTimersByTimeAsync(0);
      expect(client.disconnect).toHaveBeenCalledTimes(2);
      expect(client.start).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});
