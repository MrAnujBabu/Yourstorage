import { afterEach, describe, expect, it, vi } from "vitest";
import { reserveMediaTab } from "@/lib/open-media-tab";

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("Direct media tabs", () => {
  it("reserves a tab before bytes arrive and displays PDFs with the native PDF MIME type", () => {
    vi.useFakeTimers();
    const replace = vi.fn();
    const tab = { opener: window, document: { title: "", body: { textContent: "" } }, location: { replace }, closed: false, close: vi.fn() };
    vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    const create = vi.fn((_blob: Blob) => "blob:pdf");
    const revoke = vi.fn();
    vi.stubGlobal("URL", { createObjectURL: create, revokeObjectURL: revoke });
    const reserved = reserveMediaTab();
    expect(window.open).toHaveBeenCalledWith("about:blank", "_blank");
    expect(create).not.toHaveBeenCalled();
    expect(tab.opener).toBeNull();
    reserved.show(new Blob(["%PDF"], { type: "application/octet-stream" }), "pdf", "notes.pdf");
    expect(create.mock.calls[0]?.[0]).toHaveProperty("type", "application/pdf");
    expect(replace).toHaveBeenCalledWith("blob:pdf");
    vi.advanceTimersByTime(30_000);
    expect(revoke).not.toHaveBeenCalled();
    tab.closed = true;
    vi.advanceTimersByTime(1000);
    expect(revoke).toHaveBeenCalledWith("blob:pdf");
  });

  it("reports blocked tabs rather than fetching media with nowhere to show it", () => {
    vi.spyOn(window, "open").mockReturnValue(null);
    expect(() => reserveMediaTab()).toThrow("Allow pop-ups for this site");
  });

  it("opens image bytes directly and closes the reserved tab on cancellation", () => {
    vi.useFakeTimers();
    const tab = { opener: window, document: { title: "", body: { textContent: "" } }, location: { replace: vi.fn() }, closed: false, close: vi.fn() };
    vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    const create = vi.fn((_blob: Blob) => "blob:image");
    vi.stubGlobal("URL", { createObjectURL: create, revokeObjectURL: vi.fn() });
    const reserved = reserveMediaTab();
    reserved.show(new Blob(["image"]), "image", "photo.png");
    expect(create.mock.calls[0]?.[0].type).toBe("image/png");
    expect(tab.location.replace).toHaveBeenCalledWith("blob:image");
    reserved.close();
    expect(tab.close).toHaveBeenCalledOnce();
  });

  it("releases bytes and polling immediately on explicit close, even when closed is not updated yet", () => {
    vi.useFakeTimers();
    const tab = { opener: null, document: { title: "", body: { textContent: "" } }, location: { replace: vi.fn() }, closed: false, close: vi.fn() };
    vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    const revoke = vi.fn();
    vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:closing"), revokeObjectURL: revoke });
    const reserved = reserveMediaTab();
    reserved.show(new Blob(["image"]), "image", "photo.png");
    reserved.close();
    reserved.close();
    expect(revoke).toHaveBeenCalledExactlyOnceWith("blob:closing");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("releases replaced bytes while preserving the current reader until it closes", () => {
    vi.useFakeTimers();
    const tab = { opener: null, document: { title: "", body: { textContent: "" } }, location: { replace: vi.fn() }, closed: false, close: vi.fn() };
    vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    const revoke = vi.fn();
    vi.stubGlobal("URL", { createObjectURL: vi.fn().mockReturnValueOnce("blob:first").mockReturnValueOnce("blob:second"), revokeObjectURL: revoke });
    const reserved = reserveMediaTab();
    reserved.show(new Blob(["first"]), "pdf", "first.pdf");
    reserved.show(new Blob(["second"]), "pdf", "second.pdf");
    expect(revoke).toHaveBeenCalledExactlyOnceWith("blob:first");
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(300_000);
    expect(revoke).not.toHaveBeenCalledWith("blob:second");
    tab.closed = true;
    vi.advanceTimersByTime(1000);
    expect(revoke).toHaveBeenCalledWith("blob:second");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("releases a failed navigation's bytes without starting polling", () => {
    vi.useFakeTimers();
    const tab = { opener: null, document: { title: "", body: { textContent: "" } }, location: { replace: vi.fn(() => { throw new Error("Navigation failed"); }) }, closed: false, close: vi.fn() };
    vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    const revoke = vi.fn();
    vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:failed"), revokeObjectURL: revoke });
    const reserved = reserveMediaTab();
    expect(() => reserved.show(new Blob(["image"]), "image", "photo.png")).toThrow("Navigation failed");
    expect(revoke).toHaveBeenCalledExactlyOnceWith("blob:failed");
    expect(vi.getTimerCount()).toBe(0);
  });
});