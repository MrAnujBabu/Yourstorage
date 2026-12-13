import { describe, expect, it, vi } from "vitest";
import { filterStudyItems, matchesChannelSync, syncDateBounds, type StudyItem } from "@/lib/study-library";

const filters = { after: "2026-12-01", before: "2026-12-11", kind: "pdf", query: "botany" };
const item: StudyItem = { id: "1", name: "Botany.pdf", caption: "notes", date: new Date("2026-12-11T23:59:59").getTime(), kind: "pdf", size: 10, folderId: "", tags: "", notes: "", status: "not-started", starred: false, remote: { channel: "biology", messageId: 1, protected: false } };

describe("Selected channel sync", () => {
  it("includes both selected calendar days and excludes the following day", () => {
    expect(matchesChannelSync(item, filters)).toBe(true);
    expect(matchesChannelSync({ ...item, date: new Date("2026-12-01T00:00:00").getTime() }, filters)).toBe(true);
    expect(matchesChannelSync({ ...item, date: new Date("2026-12-12T00:00:00").getTime() }, filters)).toBe(false);
  });
  it("only imports the requested media type", () => {
    expect(matchesChannelSync({ ...item, kind: "video" }, filters)).toBe(false);
    expect(matchesChannelSync(item, filters)).toBe(true);
  });
  it("matches the filename or caption without case sensitivity", () => {
    expect(matchesChannelSync({ ...item, name: "notes.pdf", caption: "BOTANY chapter 1" }, filters)).toBe(true);
    expect(matchesChannelSync({ ...item, name: "Zoology.pdf", caption: "notes" }, filters)).toBe(false);
  });
  it("rejects reversed dates", () => {
    expect(() => syncDateBounds({ after: "2026-12-12", before: "2026-12-11" })).toThrow("valid date range");
  });
  it("filters indexed items by channel without removing originals", () => {
    const items = [item, { ...item, id: "2", remote: { channel: "physics", messageId: 2, protected: false } }];
    expect(filterStudyItems(items, { query: "", kind: "all", folder: "all", sort: "custom", minMB: "", maxMB: "", after: "", before: "", source: "biology" }).map((entry) => entry.id)).toEqual(["1"]);
    expect(items).toHaveLength(2);
  });
});

const { observed } = vi.hoisted(() => ({ observed: vi.fn() }));
vi.mock("telegram", () => ({
  TelegramClient: class {
    connected = true;
    setLogLevel() {}
    addEventHandler() {}
    removeEventHandler() {}
    async getInputEntity() { return "biology"; }
    async *iterMessages(_entity: unknown, options: unknown) {
      observed(options);
      for (const [id, date] of [[5, "2026-12-11"], [4, "2026-12-01"], [3, "2026-11-30"], [2, "2026-11-29"]] as const) {
        yield { id, date: new Date(`${date}T12:00:00`).getTime() / 1000, document: { mimeType: "application/pdf" }, file: { name: "Botany.pdf", size: 10 }, message: "notes" };
      }
    }
  },
  Api: { InputMessagesFilterDocument: class { className = "TestRequest"; } },
}));
vi.mock("telegram/sessions", () => ({ StringSession: class { className = "TestRequest"; } }));
import { TelegramBridge } from "@/lib/telegram-bridge";

it("starts before the end date and stops as soon as history crosses the start date", async () => {
  const bridge = new TelegramBridge(12345, "a".repeat(32));
  const progress = vi.fn();
  const result = await bridge.scan("biology", 0, new AbortController().signal, progress, filters);
  expect(result.items.map((entry) => entry.remote?.messageId)).toEqual([5, 4]);
  expect(result.exhausted).toBe(true);
  expect(progress).toHaveBeenCalledTimes(3);
  expect(observed).toHaveBeenCalledWith(expect.objectContaining({ offsetDate: syncDateBounds(filters).end / 1000, filter: expect.anything() }));
});