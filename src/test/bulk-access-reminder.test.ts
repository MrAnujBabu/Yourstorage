import { directoryHandle } from "./file-fixtures";
import { describe, expect, it, vi } from "vitest";
import { foldersNeedingAccess, regrantFolderAccess } from "@/lib/local-pdf-store";
import type { PdfFolder } from "@/lib/pdf-utils";
import { emptyCatalog, fileLooseMySpaceItems, isInMySpace, itemSchema, tagStudyItems } from "@/lib/study-library";
import { BACKUP_REMINDER_MS, backupReminderDue, backupStateSchema, emptyBackupState } from "@/lib/workspace-backup";

function folder(id: string, state: PermissionState, request: PermissionState = "granted"): PdfFolder {
  const handle = {
    queryPermission: vi.fn(async () => state),
    requestPermission: vi.fn(async () => request),
  };
  return { id, name: id, addedAt: 0, source: "directory", handle: directoryHandle(handle) };
}

describe("Bulk tagging", () => {
  
  it("adds a tag to every selected file and keeps the tags they already had", () => {
    const catalog = { ...emptyCatalog(), items: [scopedItem2("a", "physics"), scopedItem2("b"), scopedItem2("c")] };
    const next = tagStudyItems(catalog, ["a", "b"], "Revision");
    expect(next.items.map((entry) => entry.tags)).toEqual(["physics, Revision", "Revision", ""]);
  });
  it("does not repeat a tag a file already has, and ignores an empty tag", () => {
    const catalog = { ...emptyCatalog(), items: [scopedItem2("a", "Revision")] };
    expect(tagStudyItems(catalog, ["a"], "revision").items[0]?.tags).toBe("Revision");
    expect(tagStudyItems(catalog, ["a"], "  ")).toBe(catalog);
  });
  it("puts newly tagged files in My Space, as tagging one file does", () => {
    const catalog = { ...emptyCatalog(), items: [scopedItem2("a")] };
    const tagged = tagStudyItems(catalog, ["a"], "exam").items[0];
    expect(tagged && isInMySpace(tagged)).toBe(true);
  });
});

describe("Folder access after a browser restart", () => {
  it("lists only folders the browser will ask about again, without prompting", async () => {
    const folders = [folder("ok", "granted"), folder("ask", "prompt"), folder("no", "denied")];
    expect(await foldersNeedingAccess(folders)).toEqual(["ask"]);
    for (const entry of folders)
      expect(entry.handle?.requestPermission).not.toHaveBeenCalled();
  });
  it("skips session-only folders that have no saved link", async () => {
    expect(await foldersNeedingAccess([{ id: "s", name: "s", addedAt: 0, source: "session" }])).toEqual([]);
  });
  it("re-grants on a tap and reports folders the user refused", async () => {
    expect(await regrantFolderAccess([folder("yes", "prompt", "granted"), folder("refused", "prompt", "denied")])).toEqual(["refused"]);
  });
});

describe("Backup reminder", () => {
  const now = 1_800_000_000_000;
  const state = { ...emptyBackupState(), remindAt: now - 1 };
  it("stays quiet for an empty library and before the clock has started", () => {
    expect(backupReminderDue({ state, empty: true, fingerprint: "f1", now })).toBe(false);
    expect(backupReminderDue({ state: emptyBackupState(), empty: false, fingerprint: "f1", now })).toBe(false);
  });
  it("appears only after seven days and only when there are changes not yet backed up", () => {
    const fresh = { ...emptyBackupState(), remindAt: now + BACKUP_REMINDER_MS };
    expect(BACKUP_REMINDER_MS).toBe(7 * 24 * 60 * 60 * 1000);
    expect(backupReminderDue({ state: fresh, empty: false, fingerprint: "f1", now: now + BACKUP_REMINDER_MS - 1 })).toBe(false);
    expect(backupReminderDue({ state: fresh, empty: false, fingerprint: "f1", now: now + BACKUP_REMINDER_MS })).toBe(true);
    expect(backupReminderDue({ state: { ...state, lastFingerprint: "f1" }, empty: false, fingerprint: "f1", now })).toBe(false);
    expect(backupReminderDue({ state: { ...state, lastExportFingerprint: "f1" }, empty: false, fingerprint: "f1", now })).toBe(false);
  });
  it("never turns automatic backup on, and reads settings saved before the reminder existed", () => {
    const old = backupStateSchema.parse({ auto: null, lastAt: 5, lastFingerprint: "x", lastItems: 2 });
    expect(old.auto).toBeNull();
    expect(old.remindAt).toBeUndefined();
  });
});

describe("My Space files live inside folders", () => {
  
  it("creates General for a My Space file without a folder and leaves library-only files alone", () => {
    const catalog = { ...emptyCatalog(), items: [scopedItem3("mine", { inMySpace: true }), scopedItem3("tagged", { tags: "exam" }), scopedItem3("library")] };
    const next = fileLooseMySpaceItems(catalog, "g1");
    expect(next.folders).toEqual([{ id: "g1", name: "General", parentId: "", inMySpace: true }]);
    expect(next.items.map((entry) => entry.folderId)).toEqual(["g1", "g1", ""]);
  });
  it("reuses an existing General folder and keeps files that already have a folder", () => {
    const catalog = {
      ...emptyCatalog(),
      folders: [{ id: "g0", name: "General", parentId: "", inMySpace: true }, { id: "bio", name: "Biology", parentId: "", inMySpace: true }],
      items: [scopedItem3("loose", { inMySpace: true }), scopedItem3("filed", { inMySpace: true, folderId: "bio" })],
    };
    const next = fileLooseMySpaceItems(catalog, "g1");
    expect(next.folders).toHaveLength(2);
    expect(next.items.map((entry) => entry.folderId)).toEqual(["g0", "bio"]);
  });
  it("changes nothing when every My Space file is already in a folder", () => {
    const catalog = { ...emptyCatalog(), folders: [{ id: "bio", name: "Biology", parentId: "", inMySpace: true }], items: [scopedItem3("filed", { inMySpace: true, folderId: "bio" })] };
    expect(fileLooseMySpaceItems(catalog, "g1")).toBe(catalog);
  });
});

function scopedItem2(id: string, tags = "") { return itemSchema.parse({ id, name: `${id}.pdf`, kind: "pdf", size: 1, date: 0, tags }); }
function scopedItem3(id: string, extra: Record<string, unknown> = {}) { return itemSchema.parse({ id, name: `${id}.pdf`, kind: "pdf", size: 1, date: 0, ...extra }); }
