import { beforeEach, describe, expect, it, vi } from "vitest";
import { safeTelegramOperationError } from "@/lib/telegram-security";

const transport = vi.hoisted(() => ({
  connected: true,
  connect: vi.fn(),
  disconnect: vi.fn(),
  getInputEntity: vi.fn(),
  getDialogs: vi.fn(),
  iterMessages: vi.fn(),
}));
vi.mock("telegram", () => ({
  TelegramClient: class {
    get connected() { return transport.connected; }
    setLogLevel() {}
    connect = transport.connect;
    disconnect = transport.disconnect;
    getInputEntity = transport.getInputEntity;
    getDialogs = transport.getDialogs;
    iterMessages = transport.iterMessages;
    addEventHandler() {}
    removeEventHandler() {}
  },
  Api: {},
}));
vi.mock("telegram/sessions", () => ({ StringSession: class { className = "TestRequest"; } }));
import { TelegramBridge } from "@/lib/telegram-bridge";

const emptyPage = async function* () { yield* [];};
function scan(bridge = new TelegramBridge(12345, "a".repeat(32)), signal = new AbortController().signal) {
  return bridge.scan("-1001234567890", 0, signal, () => {});
}

beforeEach(() => {
  vi.resetAllMocks();
  transport.connected = true;
  transport.connect.mockImplementation(async () => { transport.connected = true; return true; });
  transport.disconnect.mockResolvedValue(undefined);
  transport.getInputEntity.mockResolvedValue({ authorized: true });
  transport.getDialogs.mockResolvedValue([]);
  transport.iterMessages.mockImplementation(emptyPage);
});

describe("Channel scan recovery", () => {
  it("reconnects before reading a page when the transport is disconnected", async () => {
    transport.connected = false;
    await expect(scan()).resolves.toMatchObject({ items: [], exhausted: true });
    expect(transport.connect).toHaveBeenCalledTimes(1);
    expect(transport.iterMessages).toHaveBeenCalledTimes(1);
  });
  it("hydrates a restored numeric channel from the account's own dialogs", async () => {
    const entity = { authorizedChannel: true };
    transport.getInputEntity.mockRejectedValueOnce(new Error("Could not find the input entity for private peer"));
    transport.getDialogs.mockResolvedValue([{ id: "-1001234567890", entity }]);
    await expect(scan()).resolves.toMatchObject({ exhausted: true });
    expect(transport.getDialogs).toHaveBeenCalledWith({ limit: 1000 });
    expect(transport.getInputEntity).toHaveBeenLastCalledWith(entity);
  });
  it("does not guess an access hash when the channel is absent", async () => {
    transport.getInputEntity.mockRejectedValueOnce(new Error("Could not find the input entity"));
    await expect(scan()).rejects.toThrow("Search and select it again before scanning.");
    expect(transport.iterMessages).not.toHaveBeenCalled();
  });
  it("retries a read-only scan page once after an interrupted socket", async () => {
    transport.iterMessages.mockImplementationOnce(async function* () { yield* [];
      throw new Error("Cannot send requests while disconnected");
    });
    await expect(scan()).resolves.toMatchObject({ exhausted: true });
    expect(transport.connect).toHaveBeenCalledTimes(1);
    expect(transport.iterMessages).toHaveBeenCalledTimes(2);
  });
  it("stops after the second interrupted page instead of looping", async () => {
    transport.iterMessages.mockImplementation(async function* () { yield* []; throw new Error("WebSocket was closed"); });
    await expect(scan()).rejects.toThrow("Telegram is reconnecting.");
    expect(transport.connect).toHaveBeenCalledTimes(1);
    expect(transport.iterMessages).toHaveBeenCalledTimes(2);
  });
  it.each(["CHANNEL_PRIVATE", "FLOOD_WAIT", "unknown failure"])("does not retry %s", async (code) => {
    transport.iterMessages.mockImplementation(async function* () { yield* []; throw new Error(code); });
    await expect(scan()).rejects.toThrow();
    expect(transport.connect).not.toHaveBeenCalled();
    expect(transport.iterMessages).toHaveBeenCalledTimes(1);
  });
  it("does not read a page when connection retries return false", async () => {
    transport.connected = false;
    transport.connect.mockResolvedValue(false);
    await expect(scan()).rejects.toThrow("Telegram is reconnecting.");
    expect(transport.iterMessages).not.toHaveBeenCalled();
  });
  it("does not reconnect or read after Stop", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(scan(undefined, controller.signal)).rejects.toThrow("Scan stopped.");
    expect(transport.connect).not.toHaveBeenCalled();
    expect(transport.iterMessages).not.toHaveBeenCalled();
  });
  it("bounds a stalled scan reconnect and closes the late connection", async () => {
    vi.useFakeTimers();
    try {
      transport.connected = false;
      let finish: ((value: boolean) => void) | undefined;
      transport.connect.mockImplementation(() => new Promise<boolean>((resolve) => { finish = resolve; }));
      const result = expect(scan()).rejects.toThrow("Telegram is reconnecting.");
      await vi.advanceTimersByTimeAsync(30_000);
      await result;
      finish?.(true);
      await vi.advanceTimersByTimeAsync(0);
      expect(transport.disconnect).toHaveBeenCalledTimes(2);
      expect(transport.iterMessages).not.toHaveBeenCalled();
    } finally { vi.useRealTimers(); }
  });
  it("maps permission errors without exposing appended credentials", () => {
    const error = Object.assign(new Error("provider phone=synthetic hash=synthetic"), { errorMessage: "CHANNEL_PRIVATE" });
    expect(safeTelegramOperationError(error)).toBe("Your Telegram account cannot read this channel. Check access in Telegram, then try again.");
  });
});
describe("Read-only recovery without a connected event", () => {
  it("retries once as soon as the socket is open instead of timing out as reconnecting", async () => {
    transport.getDialogs
      .mockRejectedValueOnce(new Error("Cannot send requests while disconnected"))
      .mockResolvedValueOnce([]);
    await expect(new TelegramBridge(12345, "a".repeat(32)).destinations()).resolves.toBeDefined();
    expect(transport.getDialogs).toHaveBeenCalledTimes(2);
  });
});
