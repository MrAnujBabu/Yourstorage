import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deliverLibrarySpreadsheet } from "@/lib/library-spreadsheet-deliver";
const mocks = vi.hoisted(() => ({ write: vi.fn(), open: vi.fn(), download: vi.fn() }));
vi.mock("@capacitor/filesystem", () => ({ Filesystem: { writeFile: mocks.write }, Directory: { Documents: "DOCUMENTS" } }));
vi.mock("@capacitor-community/file-opener", () => ({ FileOpener: { open: mocks.open } }));
vi.mock("@/lib/deliver-file", () => ({ downloadBlob: mocks.download }));
beforeEach(() => { vi.clearAllMocks(); mocks.write.mockResolvedValue({ uri: "file:///Documents/Studywithanuj/Notes.xlsx" }); mocks.open.mockResolvedValue(undefined); });
afterEach(() => { Reflect.deleteProperty(window, "Capacitor"); });
const blob = new Blob(["xlsx"], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
describe("Phone spreadsheet delivery", () => {
  it("saves to Documents/Studywithanuj and offers a spreadsheet app chooser", async () => {
    window.Capacitor = { isNativePlatform: () => true };
    expect(await deliverLibrarySpreadsheet(blob, "Notes.xlsx", true)).toEqual({ location: "Documents/Studywithanuj/Notes.xlsx", openFailed: false });
    expect(mocks.write).toHaveBeenCalledWith(expect.objectContaining({ path: "Studywithanuj/Notes.xlsx", directory: "DOCUMENTS", recursive: true }));
    expect(mocks.open).toHaveBeenCalledWith({ filePath: "file:///Documents/Studywithanuj/Notes.xlsx", contentType: blob.type, openWithDefault: false });
  });
  it("does not open an app when the setting is off", async () => { window.Capacitor = { isNativePlatform: () => true }; await deliverLibrarySpreadsheet(blob, "Notes.xlsx", false); expect(mocks.open).not.toHaveBeenCalled(); });
  it("reports a saved file even when no spreadsheet app can open it", async () => { window.Capacitor = { isNativePlatform: () => true }; mocks.open.mockRejectedValueOnce(new Error("No app")); expect(await deliverLibrarySpreadsheet(blob, "Notes.xlsx", true)).toMatchObject({ openFailed: true }); expect(mocks.write).toHaveBeenCalledOnce(); });
  it("downloads without native plugins in a browser", async () => { await deliverLibrarySpreadsheet(blob, "Notes.xlsx", true); expect(mocks.download).toHaveBeenCalledWith(blob, "Notes.xlsx"); expect(mocks.write).not.toHaveBeenCalled(); });
});
