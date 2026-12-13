import { afterEach, describe, expect, it, vi } from "vitest";
import {
  NATIVE_OPEN_ERROR,
  deviceFileName,
  deviceMimeType,
  isNativeApp,
  staleDeviceCopies,
} from "@/lib/native-file-open";
import { reserveMediaTab } from "@/lib/open-media-tab";
import { registerOfflineWorker } from "@/lib/register-sw";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete (window as unknown as { Capacitor?: unknown }).Capacitor;
});

function runAsAndroidApp() {
  (window as unknown as { Capacitor: unknown }).Capacitor = { isNativePlatform: () => true };
}

describe("Android app file opening", () => {
  it("is off in a normal browser and on only inside the packaged app", () => {
    expect(isNativeApp()).toBe(false);
    (window as unknown as { Capacitor: unknown }).Capacitor = { isNativePlatform: () => false };
    expect(isNativeApp()).toBe(false);
    runAsAndroidApp();
    expect(isNativeApp()).toBe(true);
  });

  it("never opens a browser tab inside the app", () => {
    runAsAndroidApp();
    const open = vi.spyOn(window, "open");
    const reserved = reserveMediaTab();
    expect(open).not.toHaveBeenCalled();
    expect(() => reserved.close()).not.toThrow();
  });

  it("reports a failed hand-off instead of failing silently", async () => {
    runAsAndroidApp();
    const failed = new Promise<void>((resolve) =>
      window.addEventListener(NATIVE_OPEN_ERROR, () => resolve(), { once: true }),
    );
    // No Android plugins exist in the test browser, so the hand-off must fail.
    reserveMediaTab().show(new Blob(["%PDF"]), "pdf", "notes.pdf");
    await expect(failed).resolves.toBeUndefined();
  });

  it("writes one safe file name and always gives PDFs a .pdf ending", () => {
    expect(deviceFileName("../../secret/Chapter 1", "pdf")).toBe("Chapter 1.pdf");
    expect(deviceFileName("a:b?.PDF", "pdf")).toBe("a_b_.PDF");
    expect(deviceFileName("", "pdf")).toBe("document.pdf");
    const long = deviceFileName(`${"x".repeat(300)}.pdf`, "pdf");
    expect(long).toHaveLength(120);
    expect(long.endsWith(".pdf")).toBe(true);
  });

  it("labels PDFs as PDFs whatever the source type was", () => {
    expect(deviceMimeType("notes.bin", "pdf", "application/octet-stream")).toBe("application/pdf");
    expect(deviceMimeType("photo.PNG", "image")).toBe("image/png");
  });

  it("keeps at most three copies for the phone's viewers, dropping the oldest", () => {
    const files = [
      { name: "a.pdf", mtime: 1 },
      { name: "b.pdf", mtime: 2 },
      { name: "c.pdf", mtime: 3 },
    ];
    expect(staleDeviceCopies(files, "d.pdf")).toEqual(["a.pdf"]);
    expect(staleDeviceCopies(files, "b.pdf")).toEqual([]);
  });

  it("does not register the website's offline worker inside the app", async () => {
    runAsAndroidApp();
    const register = vi.fn();
    vi.stubGlobal("navigator", { serviceWorker: { register, getRegistrations: vi.fn(async () => []) } });
    await registerOfflineWorker();
    expect(register).not.toHaveBeenCalled();
  });
});
