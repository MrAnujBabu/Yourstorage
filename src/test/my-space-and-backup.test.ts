import { webcrypto } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  emptyCatalog,
  isInMySpace,
  itemsInMySpace,
  mergeCatalogs,
  mergeItems,
  mySpaceFolderIds,
  retagStudyItem,
  type StudyCatalog,
  type StudyItem,
} from "@/lib/study-library";
import { isHomeAlias } from "@/lib/study-search";
import {
  AUTO_BACKUP_MIN_INTERVAL_MS,
  AUTO_BACKUP_QUIET_MS,
  autoBackupWait,
  backupFileName,
  backupsToPrune,
  catalogFingerprint,
  isBackupFileName,
  newestBackup,
  parseBackup,
  serializeBackup,
} from "@/lib/workspace-backup";
import { createDeviceKey, openSession, sealSession } from "@/lib/session-vault";
import { telegramReconnectDelay, telegramSessionRejected } from "@/lib/telegram-security";

const file = (id: string, patch: Partial<StudyItem> = {}): StudyItem => ({
  id, name: `${id}.pdf`, kind: "pdf", size: 10, date: 1, caption: "", folderId: "", tags: "",
  notes: "", status: "not-started", starred: false, ...patch,
});

describe("My Space holds only what the user added or tagged", () => {
  it("includes added files and tagged files, and nothing else from the library", () => {
    const plain = file("plain");
    const added = file("added", { inMySpace: true });
    const tagged = file("tagged", { tags: "Revision" });
    expect(itemsInMySpace([plain, added, tagged])).toEqual([added, tagged]);
  });
  it("keeps a removed file out even though it still has a tag", () => {
    expect(isInMySpace(file("removed", { tags: "Revision", inMySpace: false }))).toBe(false);
  });
  it("brings a removed file back only when the user gives it new tags", () => {
    const removed = file("removed", { tags: "Revision", inMySpace: false });
    expect(isInMySpace(retagStudyItem(removed, "Revision"))).toBe(false);
    expect(isInMySpace(retagStudyItem(removed, "Revision, Exam"))).toBe(true);
    expect(isInMySpace(retagStudyItem(removed, ""))).toBe(false);
  });
  it("does not undo a removal when the same file is scanned or imported again", () => {
    const removed = file("same", { tags: "Revision", inMySpace: false });
    expect(itemsInMySpace(mergeItems([removed], [file("same", { inMySpace: true })]))).toEqual([]);
  });
  it("shows only folders created in My Space or holding one of its files, with their parents", () => {
    const catalog: StudyCatalog = {
      ...emptyCatalog(),
      folders: [
        { id: "physics", name: "Physics", parentId: "" },
        { id: "mechanics", name: "Mechanics", parentId: "physics" },
        { id: "chemistry", name: "Chemistry", parentId: "" },
        { id: "mine", name: "My picks", parentId: "", inMySpace: true },
      ],
      items: [
        file("a", { folderId: "mechanics", inMySpace: true }),
        file("b", { folderId: "chemistry" }),
      ],
    };
    expect([...mySpaceFolderIds(catalog)].sort()).toEqual(["mechanics", "mine", "physics"]);
  });
  it("adds a restored catalog without removing or re-organizing current files", () => {
    const current: StudyCatalog = { ...emptyCatalog(), items: [file("a", { tags: "Mine", folderId: "x" })] };
    const incoming: StudyCatalog = { ...emptyCatalog(), items: [file("a", { tags: "Old" }), file("b")] };
    const merged = mergeCatalogs(current, incoming);
    expect(merged.items.map((item) => item.id)).toEqual(["a", "b"]);
    expect(merged.items[0]).toMatchObject({ tags: "Mine", folderId: "x" });
  });
});

describe("/index opens My Library", () => {
  it.each(["/index", "/index/", "/index.html", "/INDEX"])("treats %s as the home page", (path) => {
    expect(isHomeAlias(path)).toBe(true);
  });
  it.each(["/", "/space", "/indexes", "/index/space"])("leaves %s alone", (path) => {
    expect(isHomeAlias(path)).toBe(false);
  });
});

describe("workspace backup document", () => {
  const catalog: StudyCatalog = { ...emptyCatalog(), items: [file("a", { tags: "Revision" })] };
  it("names backups so only the app's own documents are recognized", () => {
    const name = backupFileName(new Date(Date.UTC(2026, 11, 12, 9, 5, 7)));
    expect(name).toBe("studywithanuj-backup-20261212-090507.json");
    expect(isBackupFileName(name)).toBe(true);
    expect(isBackupFileName("notes-backup.json")).toBe(false);
    expect(isBackupFileName(undefined)).toBe(false);
  });
  it("round-trips the catalog and never carries login details", () => {
    const withSecrets = { ...catalog, apiHash: "a".repeat(32), session: "secret-session" } as StudyCatalog;
    const text = serializeBackup(withSecrets, 1234);
    expect(text).not.toContain("secret-session");
    expect(text).not.toContain("apiHash");
    expect(parseBackup(text)).toEqual({ catalog, createdAt: 1234 });
  });
  it("accepts a plain exported catalog and rejects anything else", () => {
    expect(parseBackup(JSON.stringify(catalog)).catalog).toEqual(catalog);
    expect(() => parseBackup("not json")).toThrow("could not be read");
    expect(() => parseBackup(JSON.stringify({ hello: "world" }))).toThrow("could not be read");
  });
  it("changes its fingerprint only when the catalog changes", () => {
    const same = catalogFingerprint(catalog);
    expect(catalogFingerprint({ ...catalog })).toBe(same);
    expect(catalogFingerprint({ ...catalog, items: [file("a", { tags: "Exam" })] })).not.toBe(same);
  });
  it("keeps the three newest backups and never lists other documents for removal", () => {
    const backups = [1, 2, 3, 4, 5].map((n) => ({
      messageId: n, date: n * 1000, name: `studywithanuj-backup-2026121${n}-000000.json`, size: 10,
    }));
    const foreign = { messageId: 99, date: 1, name: "my-notes.json", size: 10 };
    expect(newestBackup(backups)?.messageId).toBe(5);
    expect(backupsToPrune([...backups, foreign])).toEqual([2, 1]);
    expect(backupsToPrune(backups.slice(0, 3))).toEqual([]);
  });
  it("backs up automatically only when the user turned it on, connected, and something changed", () => {
    const base = {
      auto: true as boolean | null, connected: true, busy: false, empty: false,
      fingerprint: "new", lastFingerprint: "old", lastAt: 0, changedAt: 1_000_000, now: 1_000_000,
    };
    expect(autoBackupWait(base)).toBe(AUTO_BACKUP_QUIET_MS);
    expect(autoBackupWait({ ...base, now: base.changedAt + AUTO_BACKUP_QUIET_MS })).toBe(0);
    expect(autoBackupWait({ ...base, lastAt: base.now })).toBe(AUTO_BACKUP_MIN_INTERVAL_MS);
    expect(autoBackupWait({ ...base, auto: null })).toBeNull();
    expect(autoBackupWait({ ...base, auto: false })).toBeNull();
    expect(autoBackupWait({ ...base, connected: false })).toBeNull();
    expect(autoBackupWait({ ...base, empty: true })).toBeNull();
    expect(autoBackupWait({ ...base, lastFingerprint: "new" })).toBeNull();
  });
});

describe("login kept on this device", () => {
  afterEach(() => vi.unstubAllGlobals());
  const credentials = { apiId: 12345, apiHash: "a".repeat(32), session: "device-test-session" };
  it("seals the login with a key that cannot be exported and opens it again", async () => {
    vi.stubGlobal("crypto", webcrypto);
    const key = await createDeviceKey();
    expect(key.extractable).toBe(false);
    const vault = await sealSession(credentials, key);
    expect(JSON.stringify(vault)).not.toContain(credentials.session);
    expect(JSON.stringify(vault)).not.toContain(credentials.apiHash);
    expect(await openSession(vault, key)).toEqual(credentials);
  });
  it("refuses an exportable key and cannot be opened with another key", async () => {
    vi.stubGlobal("crypto", webcrypto);
    const exportable = await webcrypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
    await expect(sealSession(credentials, exportable as unknown as CryptoKey)).rejects.toThrow("cannot keep the login");
    const vault = await sealSession(credentials, await createDeviceKey());
    await expect(openSession(vault, await createDeviceKey())).rejects.toThrow("DEVICE_LOGIN_UNREADABLE");
  });
  it("forgets a saved login only when Telegram rejects it, not on a network fault", () => {
    expect(telegramSessionRejected(new Error("401: AUTH_KEY_UNREGISTERED"))).toBe(true);
    expect(telegramSessionRejected(new Error("SESSION_REVOKED"))).toBe(true);
    expect(telegramSessionRejected(new Error("TELEGRAM_CONNECTION_TIMEOUT"))).toBe(false);
    expect(telegramSessionRejected(new Error("Not connected"))).toBe(false);
  });
  it("spaces reconnect attempts 3, 10, 30 and then 60 seconds apart", () => {
    expect([0, 1, 2, 3, 9].map(telegramReconnectDelay)).toEqual([3000, 10000, 30000, 60000, 60000]);
  });
});
