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
  checkAuthorization: vi.fn<() => Promise<boolean>>(),
  disconnect: vi.fn<() => Promise<void>>(),
}));
vi.mock("telegram", () => ({
  TelegramClient: class {
    connected = false;
    connect = client.connect;
    start = client.start;
    checkAuthorization = client.checkAuthorization;
    disconnect = client.disconnect;
    setLogLevel() {}
  },
  Api: {},
}));
vi.mock("telegram/sessions", () => ({ StringSession: class {} }));
import { TelegramBridge } from "@/lib/telegram-bridge";

describe("Telegram authentication connection gate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    client.disconnect.mockResolvedValue();
    client.start.mockResolvedValue();
    client.checkAuthorization.mockResolvedValue(true);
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
      client.checkAuthorization.mockImplementation(() => new Promise<boolean>(() => {}));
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
