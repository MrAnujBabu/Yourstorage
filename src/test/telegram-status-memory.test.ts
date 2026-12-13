import { describe, expect, it } from "vitest";
import { telegramConnectionState } from "@/lib/telegram-security";
import { MediaMemoryCache } from "@/lib/media-memory-cache";

const base = { connected: false, online: true, reconnecting: false, rejected: false };

describe("Telegram connection messages", () => {
  it("offline, reconnecting and rejected login each get their own message", () => {
    const offline = telegramConnectionState({ ...base, online: false });
    const reconnecting = telegramConnectionState({ ...base, reconnecting: true });
    const rejected = telegramConnectionState({ ...base, rejected: true });
    expect([offline.state, reconnecting.state, rejected.state]).toEqual(["offline", "reconnecting", "rejected"]);
    expect(new Set([offline.detail, reconnecting.detail, rejected.detail]).size).toBe(3);
    expect(new Set([offline.label, reconnecting.label, rejected.label]).size).toBe(3);
  });
  it("a rejected login wins over offline so the user knows to sign in again", () => {
    expect(telegramConnectionState({ ...base, online: false, rejected: true }).state).toBe("rejected");
  });
  it("shows reconnecting instead of a stale connected flag", () => {
    expect(telegramConnectionState({ ...base, connected: true, reconnecting: true }).state).toBe("reconnecting");
  });
  it("shows offline instead of a stale connected flag", () => {
    expect(telegramConnectionState({ ...base, connected: true, online: false }).state).toBe("offline");
  });
  it("shows connected only when the app is online and the transport is stable", () => {
    expect(telegramConnectionState({ ...base, connected: true }).state).toBe("connected");
  });
});

describe("temporary file memory", () => {
  it("removing one file drops only its copy", () => {
    const cache = new MediaMemoryCache();
    cache.put("a", new Blob(["a"]));
    cache.put("b", new Blob(["b"]));
    cache.delete("a");
    expect(cache.get("a")).toBeNull();
    expect(cache.get("b")).not.toBeNull();
  });
  it("clear (used on logout) empties every copy", () => {
    const cache = new MediaMemoryCache();
    cache.put("a", new Blob(["a"]));
    cache.clear();
    expect(cache.size).toBe(0);
  });
});
