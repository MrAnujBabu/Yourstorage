import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openOnDevice } from "@/lib/native-file-open";
import { saveImageReaderChoice, savePdfReaderChoice } from "@/lib/local-pdf-store";
import { nativePdfReaders } from "@/lib/pdf-reader-preference";

const mocks = vi.hoisted(() => ({
  listReaders: vi.fn(),
  savedOpen: vi.fn(),
  defaultOpen: vi.fn(),
  writeFile: vi.fn(),
  appendFile: vi.fn(),
}));
vi.mock("@capacitor/core", () => ({ registerPlugin: () => ({ listReaders: mocks.listReaders, open: mocks.savedOpen }) }));
vi.mock("@capacitor/filesystem", () => ({
  Directory: { Cache: "CACHE" },
  Filesystem: {
    readdir: async () => ({ files: [] }),
    writeFile: mocks.writeFile,
    appendFile: mocks.appendFile,
    stat: async () => ({ size: 4 }),
    getUri: async () => ({ uri: "file:///cache/opened/test" }),
    deleteFile: async () => undefined,
  },
}));
vi.mock("@capacitor-community/file-opener", () => ({ FileOpener: { open: mocks.defaultOpen } }));

const pdf = { id: "com.example.pdf/.Reader", name: "PDF viewer" };
const image = { id: "com.example.image/.Viewer", name: "Image viewer" };
const kinds: ("pdf" | "image")[] = ["pdf", "image"];
beforeEach(() => {
  vi.clearAllMocks();
  mocks.savedOpen.mockResolvedValue(undefined);
  mocks.defaultOpen.mockResolvedValue(undefined);
  mocks.listReaders.mockResolvedValue({ readers: [pdf, image, { id: "https://invalid", name: "Invalid" }] });
  savePdfReaderChoice(pdf);
  saveImageReaderChoice(image);
});
afterEach(() => localStorage.clear());

describe("independent Android saved viewer handoffs", () => {
  it("sends a PDF only to the saved PDF viewer", async () => {
    await openOnDevice(new Blob(["test"]), "pdf", "test.pdf");
    expect(mocks.savedOpen).toHaveBeenCalledWith({ readerId: pdf.id, filePath: "file:///cache/opened/test", kind: "pdf", mimeType: "application/pdf" });
    expect(mocks.defaultOpen).not.toHaveBeenCalled();
  });
  it("sends an image only to the saved image viewer with its actual MIME type", async () => {
    await openOnDevice(new Blob(["test"]), "image", "test.png");
    expect(mocks.savedOpen).toHaveBeenCalledWith({ readerId: image.id, filePath: "file:///cache/opened/test", kind: "image", mimeType: "image/png" });
    expect(mocks.defaultOpen).not.toHaveBeenCalled();
  });
  it.each(kinds)("Open with bypasses the saved %s viewer", async (kind) => {
    await openOnDevice(new Blob(["test"]), kind, kind === "pdf" ? "test.pdf" : "test.png", true);
    expect(mocks.savedOpen).not.toHaveBeenCalled();
    expect(mocks.defaultOpen).toHaveBeenCalledWith({ filePath: "file:///cache/opened/test", contentType: kind === "pdf" ? "application/pdf" : "image/png", openWithDefault: false });
  });
  it("uses Android's existing default after removing the saved choice", async () => {
    savePdfReaderChoice(null);
    await openOnDevice(new Blob(["test"]), "pdf", "test.pdf");
    expect(mocks.savedOpen).not.toHaveBeenCalled();
    expect(mocks.defaultOpen).toHaveBeenCalledWith({ filePath: "file:///cache/opened/test", contentType: "application/pdf", openWithDefault: true });
  });
  it("asks the native plugin for the correct file kind and rejects malformed entries", async () => {
    expect(await nativePdfReaders("image")).toEqual([pdf, image]);
    expect(mocks.listReaders).toHaveBeenCalledWith({ kind: "image" });
    await nativePdfReaders("pdf");
    expect(mocks.listReaders).toHaveBeenLastCalledWith({ kind: "pdf" });
  });
  it("reports an unavailable saved viewer without silently replacing the choice", async () => {
    mocks.savedOpen.mockRejectedValue(new Error("Activity unavailable"));
    await expect(openOnDevice(new Blob(["test"]), "pdf", "test.pdf")).rejects.toThrow("Change or remove it in Settings");
    expect(mocks.defaultOpen).not.toHaveBeenCalled();
  });
});