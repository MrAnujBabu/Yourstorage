import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openOnDevice, reusableDeviceCopy } from "@/lib/native-file-open";
import { StudyPdfReaderSettings } from "@/components/study-pdf-reader-settings";
import { loadPdfReaderChoice, savePdfReaderChoice } from "@/lib/local-pdf-store";
import { filterStudyItems, type StudyItem } from "@/lib/study-library";
import { quickLibraryFilterCount } from "@/lib/study-search";

const native = vi.hoisted(() => ({
  writeFile: vi.fn(), appendFile: vi.fn(), stat: vi.fn(), readdir: vi.fn(), deleteFile: vi.fn(),
  getUri: vi.fn(), open: vi.fn(), savedOpen: vi.fn(), listReaders: vi.fn(),
}));
vi.mock("@capacitor/core", () => ({ registerPlugin: () => ({ open: native.savedOpen, listReaders: native.listReaders }) }));
vi.mock("@capacitor/filesystem", () => ({ Filesystem: native, Directory: { Cache: "CACHE" } }));
vi.mock("@capacitor-community/file-opener", () => ({ FileOpener: { open: native.open } }));
beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  native.writeFile.mockResolvedValue({});
  native.appendFile.mockResolvedValue(undefined);
  native.deleteFile.mockResolvedValue(undefined);
  native.getUri.mockResolvedValue({ uri: "file:///cache/opened/notes.pdf" });
  native.open.mockResolvedValue(undefined);
  native.savedOpen.mockResolvedValue(undefined);
});
afterEach(cleanup);

describe("instant re-open of a downloaded PDF", () => {
  it("reuses the complete copy already on the phone without rewriting it", async () => {
    native.readdir.mockResolvedValue({ files: [{ name: "notes.pdf", mtime: 1, size: 4 }] });
    await openOnDevice(new Blob(["test"]), "pdf", "notes.pdf");
    expect(native.writeFile).not.toHaveBeenCalled();
    expect(native.appendFile).not.toHaveBeenCalled();
    expect(native.open).toHaveBeenCalledTimes(1);
  });
  it("writes again when the phone copy is missing or incomplete", async () => {
    native.readdir.mockResolvedValue({ files: [{ name: "notes.pdf", mtime: 1, size: 2 }] });
    native.stat.mockResolvedValue({ size: 4 });
    await openOnDevice(new Blob(["test"]), "pdf", "notes.pdf");
    expect(native.writeFile).toHaveBeenCalledTimes(1);
    expect(reusableDeviceCopy([], "notes.pdf", 4)).toBe(false);
    expect(reusableDeviceCopy([{ name: "notes.pdf", size: 0 }], "notes.pdf", 0)).toBe(false);
  });
});

describe("Default PDF reader setting", () => {
  const drive = { id: "com.google.android.apps.docs/.DriveViewer", name: "Drive PDF Viewer" };
  it("keeps 'Drive PDF Viewer' after an app restart with the exact settings text", async () => {
    native.listReaders.mockResolvedValue({ readers: [drive] });
    savePdfReaderChoice(drive);
    render(<StudyPdfReaderSettings />);
    expect(await screen.findByText("Saved for this app: Drive PDF Viewer. Only installed PDF-compatible apps appear. This does not change Android’s system default.")).toBeInTheDocument();
    expect(loadPdfReaderChoice()).toEqual(drive);
  });
  it("lists only the PDF-compatible apps Android reports, dropping invalid entries", async () => {
    native.listReaders.mockResolvedValue({ readers: [drive, { id: "not a component", name: "Bad" }] });
    render(<StudyPdfReaderSettings />);
    await waitFor(() => expect(screen.getByRole("option", { name: "Drive PDF Viewer" })).toBeInTheDocument());
    expect(native.listReaders).toHaveBeenCalledWith({ kind: "pdf" });
    expect(screen.queryByRole("option", { name: "Bad" })).toBeNull();
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(["Android default", "Drive PDF Viewer"]);
  });
  it("opens with the saved app only inside this app and never changes Android's default", async () => {
    savePdfReaderChoice(drive);
    native.readdir.mockResolvedValue({ files: [] });
    native.stat.mockResolvedValue({ size: 4 });
    await openOnDevice(new Blob(["test"]), "pdf", "notes.pdf");
    expect(native.savedOpen).toHaveBeenCalledWith(expect.objectContaining({ readerId: drive.id, kind: "pdf" }));
    expect(native.open).not.toHaveBeenCalled();
    // The plugin exposes only listReaders and open: no call can set a system default.
    expect(native.listReaders).not.toHaveBeenCalled();
  });
});

describe("Downloaded filter", () => {
  const base = { kind: "pdf" as const, folderId: "", size: 1024, date: 0, caption: "", tags: "", notes: "", status: "not-started" as const, starred: false };
  const items: StudyItem[] = [{ ...base, id: "a", name: "a.pdf" }, { ...base, id: "b", name: "b.pdf" }];
  const filters = { query: "", kind: "all", folder: "all", sort: "custom", minMB: "", maxMB: "", after: "", before: "" };
  it("keeps only items saved in the app and counts as an active filter", () => {
    expect(filterStudyItems(items, { ...filters, saved: "downloaded", downloaded: new Set(["b"]) }).map((item) => item.id)).toEqual(["b"]);
    expect(filterStudyItems(items, { ...filters, saved: "all", downloaded: new Set(["b"]) })).toHaveLength(2);
    const reset = { source: "all", kind: "all", range: "all", folder: "all", tag: "", minMB: "", maxMB: "" };
    expect(quickLibraryFilterCount({ ...reset, saved: "downloaded" })).toBe(1);
    expect(quickLibraryFilterCount({ ...reset, saved: "all" })).toBe(0);
  });
});
