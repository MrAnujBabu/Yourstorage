import { describe, expect, it } from "vitest";
import { canUpload, PREVIEW_LIMIT, catalogSchema, filterStudyItems, itemsInMySpace, itemSchema, resumePdfPage, mergeItems, mediaKind, normalizeChannel, filterChannels, resolveChannelSource, reorderItem, telegramMessageLink, telegramPdfQuickOpen, largeMediaOptions, addItemsToMySpace, moveStudyFolder, moveStudyItems, studyFolderTrail, toggleStudyBookmark, type StudyItem } from "@/lib/study-library";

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
  it("keeps old folder metadata valid and accepts the six My Space colors", () => {
    const folders = [
      { id: "legacy", name: "Legacy", parentId: "" },
      { id: "colored", name: "Colored", parentId: "", color: "magenta", createdAt: 123 },
    ];
    expect(catalogSchema.parse({ version: 1, items: [], folders }).folders).toEqual(folders);
    expect(catalogSchema.safeParse({
      version: 1, items: [], folders: [{ id: "bad", name: "Bad", parentId: "", color: "orange" }],
    }).success).toBe(false);
  });
  it("moves only selected files virtually and preserves their My Space membership", () => {
    const catalog = {
      version: 1 as const,
      folders: [{ id: "target", name: "Target", parentId: "", inMySpace: true }],
      items: [
        { ...item("mine", "pdf"), inMySpace: true },
        { ...item("outside", "pdf"), inMySpace: false },
      ],
      channels: [],
    };
    const moved = moveStudyItems(catalog, ["mine"], "target");
    expect(moved.items).toMatchObject([
      { id: "mine", folderId: "target", inMySpace: true },
      { id: "outside", folderId: "", inMySpace: false },
    ]);
    expect(() => moveStudyItems(catalog, ["mine"], "missing")).toThrow("available destination");
  });
  it("rejects moving a folder into itself or a descendant", () => {
    const catalog = {
      version: 1 as const,
      folders: [
        { id: "parent", name: "Parent", parentId: "" },
        { id: "child", name: "Child", parentId: "parent" },
      ],
      items: [],
      channels: [],
    };
    expect(() => moveStudyFolder(catalog, "parent", "child")).toThrow("inside itself");
    expect(studyFolderTrail(catalog, "child").map((entry) => entry.id)).toEqual(["parent", "child"]);
  });
  it("keeps My Space opt-in while leaving every item available in My Library", () => {
    const existing = { ...item("existing", "pdf"), tags: "" };
    const added = { ...item("added", "pdf"), inMySpace: true };
    expect(itemSchema.parse(existing).inMySpace).toBeUndefined();
    expect(itemsInMySpace([existing, added])).toEqual([added]);
    expect([existing, added]).toHaveLength(2);
  });
  it("preserves explicit My Space membership when merging catalog records", () => {
    const added = { ...item("added", "pdf"), inMySpace: true };
    expect(catalogSchema.parse({ version: 1, items: [item("legacy", "pdf")], folders: [] }).items[0]?.inMySpace).toBeUndefined();
    expect(itemsInMySpace(mergeItems([added], [item("added", "pdf")]))).toEqual([added]);
    expect(itemsInMySpace(mergeItems([{ ...item("existing", "pdf"), tags: "" }], [added]))).toEqual([added]);
  });
  it("puts newly added unfiled My Space files in an automatically created General folder", () => {
    const catalog = { version: 1 as const, folders: [], items: [{ ...item("added", "pdf"), tags: "" }], channels: [] };
    const added = addItemsToMySpace(catalog, ["added"], "general-space");
    expect(added.folders).toEqual([
      { id: "general-space", name: "General", parentId: "", inMySpace: true },
    ]);
    expect(added.items[0]).toMatchObject({ inMySpace: true, folderId: "general-space" });
  });
  it("adds every selected file to the chosen My Study folder instead of General", () => {
    const catalog = {
      version: 1 as const,
      folders: [{ id: "study", name: "My Study", parentId: "", inMySpace: true }],
      items: [{ ...item("new", "pdf"), tags: "" }, { ...item("filed", "pdf", "library"), tags: "" }],
      channels: [],
    };
    const added = addItemsToMySpace(catalog, ["new", "filed"], "unused-general", "study");
    expect(added.items.map((entry) => entry.folderId)).toEqual(["study", "study"]);
    expect(added.folders).toHaveLength(1);
  });
  it("rejects a missing destination without moving selected files", () => {
    const catalog = { version: 1 as const, folders: [], items: [{ ...item("new", "pdf"), tags: "" }], channels: [] };
    expect(() => addItemsToMySpace(catalog, ["new"], "general", "missing")).toThrow("available destination");
    expect(catalog.items[0]?.folderId).toBe("");
  });
  it("bookmarks into General and keeps the file in My Space when the bookmark is removed", () => {
    const catalog = { version: 1 as const, folders: [], items: [{ ...item("saved", "pdf"), tags: "" }], channels: [] };
    const bookmarked = toggleStudyBookmark(catalog, "saved", "general-space");
    expect(bookmarked.items[0]).toMatchObject({ starred: true, inMySpace: true, folderId: "general-space" });
    expect(bookmarked.folders[0]).toMatchObject({ id: "general-space", name: "General", inMySpace: true });
    const unbookmarked = toggleStudyBookmark(bookmarked, "saved", "unused");
    expect(unbookmarked.items[0]).toMatchObject({ starred: false, inMySpace: true, folderId: "general-space" });
  });
  it("reuses the existing My Space General folder and preserves folders already assigned", () => {
    const catalog = {
      version: 1 as const,
      folders: [
        { id: "general", name: "General", parentId: "", inMySpace: true },
        { id: "biology", name: "Biology", parentId: "" },
      ],
      items: [
        { ...item("unfiled", "pdf"), tags: "", folderId: "" },
        { ...item("organized", "pdf", "biology"), tags: "", folderId: "biology" },
      ],
      channels: [],
    };
    const added = addItemsToMySpace(catalog, ["unfiled", "organized"], "unused-id");
    expect(added.folders).toHaveLength(2);
    expect(added.items.map((entry) => entry.folderId)).toEqual(["general", "biology"]);
  });
  it("opens the exact public PDF message in Telegram", () => {
    expect(telegramMessageLink({ channel: "@tarun_sir_vedantu", messageId: 123, protected: false }))
      .toBe("https://t.me/tarun_sir_vedantu/123");
  });
  it("opens private messages using the channel ID without the -100 prefix", () => {
    expect(telegramMessageLink({ channel: "-1001234567890", messageId: 456, protected: false }))
      .toBe("https://t.me/c/1234567890/456");
  });
  it("does not generate Telegram redirects for local files or invalid metadata", () => {
    expect(telegramMessageLink(undefined)).toBeNull();
    expect(telegramMessageLink({ channel: "javascript:alert(1)", messageId: 1, protected: false })).toBeNull();
    expect(telegramMessageLink({ channel: "biology_notes", messageId: 0, protected: false })).toBeNull();
  });
  const channels = [
    { id: "-100123", name: "My Physics", username: "", private: true, owned: true },
    {
      id: "-100456",
      name: "Public Biology",
      username: "biology_notes",
      private: false,
      owned: false,
    },
    { id: "-100789", name: "Private Lectures", username: "", private: true, owned: false },
  ];
  it("searches public Telegram channels by username", () => {
    expect(
      filterChannels(channels, "@biology_notes", "public").map((channel) => channel.id),
    ).toEqual(["-100456"]);
  });
  it("lists private channels separately from public channels", () => {
    expect(filterChannels(channels, "", "private").map((channel) => channel.id)).toEqual([
      "-100123",
      "-100789",
    ]);
  });
  it("limits own-channel results to owned or administered channels", () => {
    expect(filterChannels(channels, "", "own").map((channel) => channel.id)).toEqual(["-100123"]);
  });
  it("allows selected private sources but rejects unknown private IDs and invites", () => {
    expect(resolveChannelSource("-100123", channels)).toBe("-100123");
    expect(() => resolveChannelSource("-100999", channels)).toThrow();
    expect(() => resolveChannelSource("https://t.me/+private", channels)).toThrow();
  });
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
  it("jumps to one local calendar date and excludes both adjacent days", () => {
    const selectedDay = [
      { ...item("before", "pdf"), date: new Date(2026, 11, 12, 23, 59, 59).getTime() },
      { ...item("start", "pdf"), date: new Date(2026, 11, 13, 0, 0, 0).getTime() },
      { ...item("end", "pdf"), date: new Date(2026, 11, 13, 23, 59, 59).getTime() },
      { ...item("after", "pdf"), date: new Date(2026, 11, 14, 0, 0, 0).getTime() },
    ];
    expect(filterStudyItems(selectedDay, { ...filters, after: "2026-12-13", before: "2026-12-13" }).map((entry) => entry.id))
      .toEqual(["start", "end"]);
  });
  it("filters exact tag values without matching partial tag names", () => {
    const tagged = [
      { ...item("cycle", "pdf"), tags: "Cell cycle, Revision" },
      { ...item("cellular", "pdf"), tags: "Cellular" },
    ];
    expect(filterStudyItems(tagged, { ...filters, tag: "cell cycle" }).map((entry) => entry.id)).toEqual(["cycle"]);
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

describe("Large remote media choices", () => {
  const MB = 1024 ** 2;
  const remote = { channel: "biology_notes", messageId: 42, protected: false };
  it("keeps files up to 100 MB on the normal preview path", () => {
    expect(largeMediaOptions({ size: 100 * MB, remote }, false).large).toBe(false);
    expect(largeMediaOptions({ size: 500 * MB }, false).large).toBe(false);
  });
  it("offers Telegram and direct-to-disk saving on desktop, never a memory download", () => {
    expect(largeMediaOptions({ size: 900 * MB, remote }, true)).toEqual({
      large: true,
      telegramLink: "https://t.me/biology_notes/42",
      saveToDisk: true,
      memoryDownload: false,
    });
  });
  it("allows an explicit memory download on mobile only between 100 MB and 200 MB", () => {
    expect(largeMediaOptions({ size: 150 * MB, remote }, false)).toMatchObject({
      saveToDisk: false,
      memoryDownload: true,
    });
    expect(largeMediaOptions({ size: 200 * MB, remote }, false).memoryDownload).toBe(true);
    expect(largeMediaOptions({ size: 200 * MB + 1, remote }, false)).toMatchObject({
      telegramLink: "https://t.me/biology_notes/42",
      saveToDisk: false,
      memoryDownload: false,
    });
  });
});

describe("Telegram PDF quick-open icons", () => {
  const remote = { channel: "biology_notes", messageId: 42, protected: false };
  it("uses the outline icon through the 100 MiB boundary and opens the exact Telegram message", () => {
    expect(telegramPdfQuickOpen({ kind: "pdf", size: PREVIEW_LIMIT, remote })).toEqual({
      href: "https://t.me/biology_notes/42",
      icon: "outline",
    });
  });
  it("uses the filled icon above 100 MiB", () => {
    expect(telegramPdfQuickOpen({ kind: "pdf", size: PREVIEW_LIMIT + 1, remote })).toEqual({
      href: "https://t.me/biology_notes/42",
      icon: "filled",
    });
  });
  it("does not offer Telegram PDF icons for local files or other media", () => {
    expect(telegramPdfQuickOpen({ kind: "pdf", size: 12, remote: undefined })).toBeNull();
    expect(telegramPdfQuickOpen({ kind: "video", size: 12, remote })).toBeNull();
  });
});

describe("Resume reading", () => {
  const base = { id: "local:a", name: "a.pdf", kind: "pdf" as const, size: 1, date: 0 };
  it("reopens a PDF on the remembered page and stays inside the document", () => {
    expect(resumePdfPage({ kind: "pdf", lastPage: 12 })).toBe(12);
    expect(resumePdfPage({ kind: "pdf", lastPage: 12 }, 5)).toBe(5);
    expect(resumePdfPage({ kind: "pdf" })).toBe(1);
    expect(resumePdfPage({ kind: "video", lastPage: 12 })).toBe(1);
  });
  it("keeps older catalog exports readable and rejects an invalid page", () => {
    expect(itemSchema.parse(base).lastPage).toBeUndefined();
    expect(itemSchema.safeParse({ ...base, lastPage: 0 }).success).toBe(false);
  });
  it("keeps the remembered page when a channel or folder is scanned again", () => {
    const old = { ...itemSchema.parse(base), lastPage: 9 };
    expect(mergeItems([old], [itemSchema.parse(base)])[0]?.lastPage).toBe(9);
  });
});
