import { describe, expect, it, vi } from "vitest";
import type { StudyItem } from "@/lib/study-library";

const { providerFailure } = vi.hoisted(() => ({
  providerFailure: "provider phone=+15555550123 hash=synthetic-hash session=synthetic-session",
}));
vi.mock("telegram", () => {
  const fail = async () => {
    throw new Error(providerFailure);
  };
  return {
    TelegramClient: class {
      connected = true;
      setLogLevel() {}
      getDialogs = fail;
      getInputEntity = fail;
      invoke = fail;
      disconnect = fail;
    },
    Api: { auth: { LogOut: class {} } },
  };
});
vi.mock("telegram/sessions", () => ({ StringSession: class {} }));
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
