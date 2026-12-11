import { describe, expect, it } from "vitest";
import {
  canUpload,
  catalogSchema,
  filterStudyItems,
  mediaKind,
  normalizeChannel,
  reorderItem,
  type StudyItem,
} from "@/lib/study-library";

const item = (id: string, kind: StudyItem["kind"], folderId = ""): StudyItem => ({
  id,
  name: `${id}.pdf`,
  kind,
  folderId,
  size: 5 * 1024 ** 2,
  date: Date.UTC(2026, 11, 11),
  caption: "Botany lecture",
  tags: "Genetics",
  notes: "",
  status: "not-started",
  starred: false,
});
const filters = {
  query: "",
  kind: "all",
  folder: "all",
  sort: "custom",
  minMB: "",
  maxMB: "",
  after: "",
  before: "",
};
describe("study library rules", () => {
  it("classifies PDFs, images and lecture videos separately", () => {
    expect(mediaKind("notes.PDF")).toBe("pdf");
    expect(mediaKind("diagram.jpeg")).toBe("image");
    expect(mediaKind("Lecture 01.mp4")).toBe("video");
    expect(mediaKind("random.zip")).toBeNull();
  });
  it("accepts both supplied public channel links without accepting private invites", () => {
    expect(normalizeChannel("https://t.me/tarun_sir_vedantu")).toBe("tarun_sir_vedantu");
    expect(normalizeChannel("https://t.me/VEDANTU_NEET_MANZIL_PRIME_BATCH")).toBe(
      "VEDANTU_NEET_MANZIL_PRIME_BATCH",
    );
    expect(() => normalizeChannel("https://t.me/+private")).toThrow();
  });
  it("filters by media type and custom folder", () => {
    expect(
      filterStudyItems(
        [item("a", "pdf", "Biology"), item("b", "video", "Biology"), item("c", "pdf")],
        { ...filters, kind: "pdf", folder: "Biology" },
      ).map((entry) => entry.id),
    ).toEqual(["a"]);
  });
  it("searches chapter tags and applies exact size/date boundaries", () => {
    expect(
      filterStudyItems([item("a", "image")], {
        ...filters,
        query: "genetics",
        minMB: "5",
        maxMB: "5",
        after: "2026-12-11",
        before: "2026-12-11",
      }),
    ).toHaveLength(1);
    expect(filterStudyItems([item("a", "image")], { ...filters, minMB: "6" })).toHaveLength(0);
  });
  it("reorders selected material without changing folder or source metadata", () => {
    const items = [item("a", "pdf", "Botany"), item("b", "video", "Botany")];
    expect(reorderItem(items, "b", -1, ["a", "b"]).map((entry) => entry.id)).toEqual(["b", "a"]);
    expect(items[0]?.id).toBe("a");
    expect(reorderItem(items, "b", -1, ["a", "b"])[0]?.folderId).toBe("Botany");
  });
  it("enforces the user's 2 GB target with oversized and empty files rejected", () => {
    expect(canUpload(2 * 1024 ** 3)).toBe(true);
    expect(canUpload(2 * 1024 ** 3 + 1)).toBe(false);
    expect(canUpload(0)).toBe(false);
  });
  it("exports metadata without embedding local files, handles or credentials", () => {
    const parsed = catalogSchema.parse({
      version: 1,
      folders: [],
      items: [{ ...item("a", "pdf"), file: "bytes", handle: {}, session: "secret" }],
    });
    expect(Object.keys(parsed.items[0] ?? {})).not.toContain("file");
    expect(JSON.stringify(parsed)).not.toContain("secret");
  });
});
