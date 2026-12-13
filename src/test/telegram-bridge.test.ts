import { beforeEach, describe, expect, it, vi } from "vitest";
import { UpdateConnectionState } from "telegram/network";
import type { StudyItem } from "@/lib/study-library";

const { providerFailure, provider } = vi.hoisted(() => ({
  providerFailure: "provider phone=+15555550123 hash=synthetic-hash session=synthetic-session",
  provider: { getDialogs: vi.fn(), getInputEntity: vi.fn() },
}));
const transport = vi.hoisted(() => ({
  callback: null as ((event: unknown) => void) | null,
}));
vi.mock("telegram", () => {
  
  return {
    TelegramClient: class {
      connected = true;
      setLogLevel() {}
      getDialogs = provider.getDialogs;
      getInputEntity = provider.getInputEntity;
      invoke = scopedFail16;
      disconnect = scopedFail16;
      addEventHandler(callback: (event: unknown) => void) {
        transport.callback = callback;
      }
      removeEventHandler() {}
    },
    Api: { auth: { LogOut: class { className = "TestRequest"; } } },
  };
});
vi.mock("telegram/sessions", () => ({ StringSession: class { className = "TestRequest"; } }));
import { TelegramBridge } from "@/lib/telegram-bridge";

const item: StudyItem = {
  id: "tg:study:42",
  name: "notes.pdf",
  kind: "pdf",
  size: 3,
  date: 0,
  caption: "",
  folderId: "",
  tags: "",
  notes: "",
  status: "not-started",
  starred: false,
  remote: { channel: "study", messageId: 42, protected: false },
};

describe("Telegram adapter privacy boundary", () => {
  beforeEach(() => {
    provider.getDialogs.mockReset().mockRejectedValue(new Error(providerFailure));
    provider.getInputEntity.mockReset().mockRejectedValue(new Error(providerFailure));
    transport.callback = null;
  });

  it("reports GramJS reconnect state and removes its listener", () => {
    const bridge = new TelegramBridge(12345, "a".repeat(32));
    const states: string[] = [];
    const unsubscribe = bridge.onConnectionState((state) => states.push(state));
    transport.callback?.(new UpdateConnectionState(UpdateConnectionState.disconnected));
    transport.callback?.(new UpdateConnectionState(UpdateConnectionState.connected));
    transport.callback?.(new UpdateConnectionState(UpdateConnectionState.broken));

    expect(states).toEqual(["reconnecting", "reconnecting", "connected", "broken"]);
    unsubscribe();
    transport.callback?.(new UpdateConnectionState(UpdateConnectionState.connected));
    expect(states).toHaveLength(4);
  });

  it("retries a read-only request once after GramJS reconnects", async () => {
    provider.getDialogs
      .mockRejectedValueOnce(new Error("Cannot send requests while disconnected"))
      .mockResolvedValueOnce([]);
    const bridge = new TelegramBridge(12345, "a".repeat(32));
    const pending = bridge.destinations();
    await Promise.resolve();
    await Promise.resolve();
    transport.callback?.(new UpdateConnectionState(UpdateConnectionState.connected));

    await expect(pending).resolves.toEqual([{ id: "me", name: "Saved Messages" }]);
    expect(provider.getDialogs).toHaveBeenCalledTimes(2);
  });

  it("does not automatically replay a write action after a transport failure", async () => {
    provider.getInputEntity.mockRejectedValue(new Error("Cannot send requests while disconnected"));
    const bridge = new TelegramBridge(12345, "a".repeat(32));

    await expect(bridge.forward(item, "me")).rejects.toThrow(
      "Telegram is reconnecting. Wait for it to recover. Before retrying an upload, forward, or delete, check Telegram to see whether it already completed.",
    );
    expect(provider.getInputEntity).toHaveBeenCalledOnce();
  });

  it.each([
    "destinations",
    "search",
    "scan",
    "preview",
    "download",
    "upload",
    "forward",
    "logout",
    "disconnect",
  ])("removes raw provider credentials from %s failures", async (operation) => {
    const bridge = new TelegramBridge(12345, "a".repeat(32));
    const run = async () => {
      switch (operation) {
        case "destinations":
          return bridge.destinations();
        case "search":
          return bridge.searchChannels("study");
        case "scan":
          return bridge.scan("study", 0, new AbortController().signal, () => {});
        case "preview":
          return bridge.preview(item, () => {});
        case "download":
          return bridge.downloadChunks(item, () => {}).next();
        case "upload":
          return bridge.upload(new File(["pdf"], "notes.pdf"), "me", "", {
            wait: async () => {},
            progress: () => {},
          });
        case "forward":
          return bridge.forward(item, "me");
        case "logout":
          return bridge.logout();
        case "disconnect":
          return bridge.disconnect();
        default:
          throw new Error("Unknown test operation");
      }
    };
    await expect(run()).rejects.toThrow(
      "Telegram could not complete this action. Check your connection and channel permissions, then try again.",
    );
  });
});

async function scopedFail16() {
    throw new Error(providerFailure);
  }
