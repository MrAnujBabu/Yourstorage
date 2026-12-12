import { describe, expect, it, vi } from "vitest";
import { MediaMemoryCache } from "@/lib/media-memory-cache";
import { emptyCatalog, localItemsInFolder, moveStudyFolder, renameStudyFolder, studyFolderPath, type StudyItem } from "@/lib/study-library";
import { listOfflineMediaIds } from "@/lib/local-pdf-store";
import { studySearchSchema } from "@/lib/study-search";

const item: StudyItem = {
  id: "local:chapter", localId: "chapter", name: "chapter.pdf", kind: "pdf",
  size: 16, date: 100, caption: "Original/chapter.pdf", folderId: "", tags: "",
  notes: "", status: "not-started", starred: false,
};
const catalog = { ...emptyCatalog(), folders: [{ id: "biology", name: "Biology", parentId: "" }], items: [item] };

describe("workspace organization", () => {
  it("imports local metadata into the selected virtual folder without changing the original reference", () => {
    const result = localItemsInFolder([item], catalog, "biology");
    expect(result[0]).toEqual({ ...item, folderId: "biology" });
    expect(item.folderId).toBe("");
    expect(result[0]?.localId).toBe("chapter");
    expect(result[0]?.caption).toBe("Original/chapter.pdf");
  });
  it("renames a virtual folder while preserving file and source metadata", () => {
    const result = renameStudyFolder(catalog, "biology", "  Botany  ");
    expect(result.folders[0]?.name).toBe("Botany");
    expect(result.items).toBe(catalog.items);
    expect(catalog.folders[0]?.name).toBe("Biology");
  });
  it("builds full folder paths and re-parents folders without changing file assignments", () => {
    const nested = {
      ...catalog,
      folders: [
        { id: "biology", name: "Biology", parentId: "" },
        { id: "cycle", name: "Cell cycle", parentId: "biology" },
        { id: "mitosis", name: "Mitosis", parentId: "cycle" },
      ],
      items: [{ ...item, folderId: "mitosis" }],
    };
    expect(studyFolderPath(nested, "mitosis")).toBe("Biology / Cell cycle / Mitosis");
    const moved = moveStudyFolder(nested, "cycle", "");
    expect(studyFolderPath(moved, "mitosis")).toBe("Cell cycle / Mitosis");
    expect(moved.items[0]?.folderId).toBe("mitosis");
    expect(nested.folders[1]?.parentId).toBe("biology");
  });
  it("prevents moving a folder inside itself or one of its descendants", () => {
    const nested = {
      ...catalog,
      folders: [
        { id: "biology", name: "Biology", parentId: "" },
        { id: "cycle", name: "Cell cycle", parentId: "biology" },
      ],
    };
    expect(() => moveStudyFolder(nested, "biology", "cycle")).toThrow("inside itself");
  });
  it("keeps folder, size and view selection in validated route state", () => {
    const state = studySearchSchema.parse({ folder: "biology", tag: "Revision", minMB: "10", maxMB: "50", view: "list", page: 2 });
    expect(state).toMatchObject({ folder: "biology", tag: "Revision", minMB: "10", maxMB: "50", view: "list", page: 2 });
  });
});

describe("bounded repeated opening", () => {
  it("reuses the same completed preview without copying its bytes", () => {
    const cache = new MediaMemoryCache();
    const blob = new Blob(["%PDF-1.7"]);
    cache.put("chapter", blob);
    expect(cache.get("chapter")).toBe(blob);
  });
  it("never retains more than 100 MiB of completed previews", () => {
    const cache = new MediaMemoryCache();
    const blob = new Blob(["bounded"]);
    Object.defineProperty(blob, "size", { value: 60 * 1024 ** 2 });
    cache.put("first", blob); cache.put("second", blob);
    expect(cache.get("first")).toBeNull();
    expect(cache.get("second")).toBe(blob);
  });
  it("does not retain a preview larger than 100 MiB", () => {
    const cache = new MediaMemoryCache();
    const blob = new Blob(["oversize"]);
    Object.defineProperty(blob, "size", { value: 116 * 1024 ** 2 });
    cache.put("large", blob);
    expect(cache.get("large")).toBeNull();
  });
  it("reuses a 57 MiB completed note for the whole active app session", () => {
    const cache = new MediaMemoryCache();
    const blob = new Blob(["PDF"]);
    Object.defineProperty(blob, "size", { value: 57 * 1024 ** 2 });
    vi.useFakeTimers();
    try {
      cache.put("tg:biology:cell-cycle", blob);
      vi.advanceTimersByTime(60 * 60 * 1000);
      expect(cache.get("tg:biology:cell-cycle")).toBe(blob);
    } finally {
      vi.useRealTimers();
    }
  });
  it("lists offline IDs on startup without reading file bytes", async () => {
    const read = vi.fn();
    vi.stubGlobal("caches", { open: async () => ({ keys: async () => [{ url: `${location.origin}/__study_offline/local%3Achapter` }], match: read }) });
    try {
      expect(await listOfflineMediaIds()).toEqual(["local:chapter"]);
      expect(read).not.toHaveBeenCalled();
    } finally { vi.unstubAllGlobals(); }
  });
});