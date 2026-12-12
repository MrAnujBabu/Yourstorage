import { describe, expect, it } from "vitest";
import { catalogChannels, catalogDateRange, filterStudyItems, type StudyCatalog, type StudyItem } from "@/lib/study-library";

const item = (id: string, source?: string, kind: StudyItem["kind"] = "pdf", date = "2026-12-11T12:00:00"): StudyItem => ({
  id, name: `${id}.pdf`, kind, size: 10, date: new Date(date).getTime(), caption: "", folderId: "", tags: "", notes: "", status: "not-started", starred: false,
  ...(source ? { remote: { channel: source, messageId: 1, protected: false } } : {}),
});
const catalog: StudyCatalog = { version: 1, folders: [], channels: [
  { id: "-100123", name: "Biology", username: "biology_notes", private: false, owned: false },
  { id: "-100456", name: "Physics", username: "", private: true, owned: false },
  { id: "-100789", name: "Unscanned", username: "", private: true, owned: false },
], items: [item("bio-id", "-100123"), item("bio-name", "biology_notes", "video"), item("physics", "-100456"), item("older-source", "old_notes"), item("local")] };
const filters = { query: "", kind: "all", folder: "all", sort: "custom", minMB: "", maxMB: "", after: "", before: "", channels: catalog.channels };

describe("channel-wise library categorization", () => {
  it("counts ID and username records as one channel and retains older sources and unscanned channels", () => {
    expect(catalogChannels(catalog).map(({ id, count }) => [id, count])).toEqual([["-100123", 2], ["-100456", 1], ["-100789", 0], ["old_notes", 1]]);
  });
  it("shows only the selected channel without changing originals", () => {
    expect(filterStudyItems(catalog.items, { ...filters, source: "-100123" }).map((entry) => entry.id)).toEqual(["bio-id", "bio-name"]);
    expect(catalog.items).toHaveLength(5);
    expect(catalog.items[0]?.remote?.channel).toBe("-100123");
  });
  it("keeps local files separate and restores all sources", () => {
    expect(filterStudyItems(catalog.items, { ...filters, source: "local" }).map((entry) => entry.id)).toEqual(["local"]);
    expect(filterStudyItems(catalog.items, { ...filters, source: "all" })).toHaveLength(5);
  });
  it("combines the selected channel with media type and custom calendar dates", () => {
    expect(filterStudyItems(catalog.items, { ...filters, source: "-100123", kind: "video", after: "2026-12-11", before: "2026-12-11" }).map((entry) => entry.id)).toEqual(["bio-name"]);
  });
  it("includes today plus the previous six days for Last 7 days", () => {
    const bounds = catalogDateRange("7", "", "", new Date("2026-12-11T12:00:00"));
    expect(bounds).toEqual({ after: "2026-12-05", before: "2026-12-11" });
    expect(filterStudyItems([item("start", "biology_notes", "pdf", "2026-12-05T00:00:00"), item("old", "biology_notes", "pdf", "2026-12-04T23:59:59")], { ...filters, ...bounds }).map((entry) => entry.id)).toEqual(["start"]);
  });
  it("uses 30 inclusive days and the current local calendar month", () => {
    const now = new Date("2026-12-11T12:00:00");
    expect(catalogDateRange("30", "", "", now)).toEqual({ after: "2026-11-12", before: "2026-12-11" });
    expect(catalogDateRange("month", "", "", now)).toEqual({ after: "2026-12-01", before: "2026-12-11" });
    expect(catalogDateRange("all", "2026-12-01", "2026-12-11", now)).toEqual({ after: "", before: "" });
  });
});