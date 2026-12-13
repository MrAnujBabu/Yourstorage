import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEVICE_WRITE_CHUNK, openOnDevice } from "@/lib/native-file-open";
import { openTelegramApp, telegramAppUrl, TELEGRAM_APP_OPEN_ERROR } from "@/lib/telegram-app-link";
import { saveImageReaderChoice, savePdfReaderChoice } from "@/lib/local-pdf-store";
import { TelegramMessageAnchor } from "@/components/telegram-message-anchor";

const native = vi.hoisted(() => ({
  writeFile: vi.fn(), appendFile: vi.fn(), stat: vi.fn(), readdir: vi.fn(),
  savedOpen: vi.fn(), deleteFile: vi.fn(), getUri: vi.fn(), open: vi.fn(), openUrl: vi.fn(),
}));
vi.mock("@capacitor/core", () => ({ registerPlugin: () => ({ open: native.savedOpen }) }));
vi.mock("@capacitor/filesystem", () => ({ Filesystem: native, Directory: { Cache: "CACHE" } }));
vi.mock("@capacitor-community/file-opener", () => ({ FileOpener: { open: native.open } }));
vi.mock("@capacitor/app-launcher", () => ({ AppLauncher: { openUrl: native.openUrl } }));
beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  native.readdir.mockResolvedValue({ files: [] });
  native.writeFile.mockResolvedValue({});
  native.appendFile.mockResolvedValue(undefined);
  native.deleteFile.mockResolvedValue(undefined);
  native.getUri.mockResolvedValue({ uri: "file:///cache/opened/notes.pdf" });
  native.open.mockResolvedValue(undefined);
  native.openUrl.mockResolvedValue({ completed: true });
});
afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, "Capacitor");
});
function android() {
  window.Capacitor = { isNativePlatform: () => true };
}
describe("bounded Android file hand-off", () => {
  it("writes sequential small chunks and uses Android's default-aware PDF resolver", async () => {
    const blob = new Blob([new Uint8Array(DEVICE_WRITE_CHUNK * 2 + 7)]);
    native.stat.mockResolvedValue({ size: blob.size });
    await openOnDevice(blob, "pdf", "notes");
    expect(native.writeFile).toHaveBeenCalledWith({ path: "opened/notes.pdf", directory: "CACHE", data: "", recursive: true });
    expect(native.appendFile).toHaveBeenCalledTimes(3);
    for (const [options] of native.appendFile.mock.calls) expect(options.data.length).toBeLessThanOrEqual(DEVICE_WRITE_CHUNK / 3 * 4);
    expect(native.open).toHaveBeenCalledWith({ filePath: "file:///cache/opened/notes.pdf", contentType: "application/pdf", openWithDefault: true });
  });
  it("explicit Open with bypasses the existing default and offers the reader chooser", async () => {
    native.stat.mockResolvedValue({ size: 4 });
    await openOnDevice(new Blob(["%PDF"]), "pdf", "notes.pdf", true);
    expect(native.open).toHaveBeenCalledWith({ filePath: "file:///cache/opened/notes.pdf", contentType: "application/pdf", openWithDefault: false });
  });
  it("keeps the saved PDF reader independent from the image viewer", async () => {
    savePdfReaderChoice({ id: "com.example.pdf/.Reader", name: "PDF reader" });
    saveImageReaderChoice({ id: "com.example.gallery/.Viewer", name: "Gallery" });
    native.stat.mockResolvedValue({ size: 4 });
    await openOnDevice(new Blob(["%PDF"]), "pdf", "notes.pdf");
    expect(native.savedOpen).toHaveBeenCalledWith({ readerId: "com.example.pdf/.Reader", filePath: "file:///cache/opened/notes.pdf", kind: "pdf", mimeType: "application/pdf" });
    expect(native.open).not.toHaveBeenCalled();
  });
  it("uses the saved image viewer for normal opens and bypasses it for Open with", async () => {
    saveImageReaderChoice({ id: "com.example.gallery/.Viewer", name: "Gallery" });
    native.stat.mockResolvedValue({ size: 3 });
    await openOnDevice(new Blob(["img"], { type: "image/png" }), "image", "photo.png");
    expect(native.savedOpen).toHaveBeenCalledWith({ readerId: "com.example.gallery/.Viewer", filePath: "file:///cache/opened/notes.pdf", kind: "image", mimeType: "image/png" });
    expect(native.open).not.toHaveBeenCalled();
    native.savedOpen.mockClear();
    await openOnDevice(new Blob(["img"]), "image", "photo.png", true);
    expect(native.savedOpen).not.toHaveBeenCalled();
    expect(native.open).toHaveBeenCalledWith({ filePath: "file:///cache/opened/notes.pdf", contentType: "image/png", openWithDefault: false });
  });
  it("removes incomplete temporary copies without opening a viewer", async () => {
    native.stat.mockResolvedValue({ size: 2 });
    await expect(openOnDevice(new Blob(["%PDF"]), "pdf", "notes.pdf")).rejects.toThrow("Could not copy");
    expect(native.deleteFile).toHaveBeenCalledWith({ path: "opened/notes.pdf", directory: "CACHE" });
    expect(native.open).not.toHaveBeenCalled();
  });
  it("blocks simultaneous copies and releases the guard after failure", async () => {
    let finish: ((value: { files: never[] }) => void) | undefined;
    native.readdir.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    const first = openOnDevice(new Blob(["%PDF"]), "pdf", "notes.pdf");
    await waitFor(() => expect(finish).toBeDefined());
    await expect(openOnDevice(new Blob(["%PDF"]), "pdf", "other.pdf")).rejects.toThrow("already opening");
    finish?.({ files: [] });
    native.stat.mockResolvedValue({ size: 4 });
    native.open.mockRejectedValueOnce(new Error("No viewer"));
    await expect(first).rejects.toThrow("No viewer");
    await expect(openOnDevice(new Blob(["%PDF"]), "pdf", "notes.pdf")).resolves.toBeUndefined();
  });
});
describe("Telegram application links", () => {
  it("targets the same validated public and private message in Telegram", () => {
    expect(telegramAppUrl("https://t.me/biology_notes/42")).toBe("tg://resolve?domain=biology_notes&post=42");
    expect(telegramAppUrl("https://t.me/c/123456/42")).toBe("tg://privatepost?channel=123456&post=42");
  });
  it.each(["https://evil.test/biology_notes/42", "https://t.me/+invite", "https://t.me/c/123/0", "https://t.me/biology_notes/42?redirect=x", "javascript:alert(1)"])("rejects unsupported destination %s", (href) => {
    expect(telegramAppUrl(href)).toBeNull();
  });
  it("launches Telegram without a browser or any file download", async () => {
    android();
    const fetch = vi.spyOn(window, "fetch");
    const browser = vi.spyOn(window, "open");
    await openTelegramApp("https://t.me/biology_notes/42");
    expect(native.openUrl).toHaveBeenCalledWith({ url: "tg://resolve?domain=biology_notes&post=42" });
    expect(fetch).not.toHaveBeenCalled();
    expect(browser).not.toHaveBeenCalled();
    fetch.mockRestore(); browser.mockRestore();
  });
  it("prevents WebView navigation and reports missing Telegram without a browser fallback", async () => {
    android();
    native.openUrl.mockResolvedValue({ completed: false });
    const error = vi.fn();
    window.addEventListener(TELEGRAM_APP_OPEN_ERROR, error);
    render(<TelegramMessageAnchor href="https://t.me/biology_notes/42">Open in Telegram</TelegramMessageAnchor>);
    expect(fireEvent.click(screen.getByRole("link", { name: "Open in Telegram" }))).toBe(false);
    await waitFor(() => expect(error).toHaveBeenCalledOnce());
    window.removeEventListener(TELEGRAM_APP_OPEN_ERROR, error);
  });
  it("keeps website links unchanged without invoking Android plugins", () => {
    render(<TelegramMessageAnchor href="https://t.me/biology_notes/42">Open in Telegram</TelegramMessageAnchor>);
    expect(screen.getByRole("link", { name: "Open in Telegram" })).toHaveAttribute("href", "https://t.me/biology_notes/42");
    expect(native.openUrl).not.toHaveBeenCalled();
  });
});