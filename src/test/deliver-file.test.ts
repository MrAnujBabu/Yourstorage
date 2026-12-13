import { afterEach, describe, expect, it, vi } from "vitest";
import { downloadBlob } from "@/lib/deliver-file";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("device downloads", () => {
  it("starts the named download and keeps large file bytes available while it begins", () => {
    vi.useFakeTimers();
    const create = vi.fn(() => "blob:large-pdf");
    const revoke = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    vi.stubGlobal("URL", { createObjectURL: create, revokeObjectURL: revoke });

    const large = new Blob([]);
    Object.defineProperty(large, "size", { value: 100 * 1024 ** 2 + 1 });
    downloadBlob(large, "chapter.pdf");

    expect(create).toHaveBeenCalledOnce();
    expect(click).toHaveBeenCalledOnce();
    const anchor = click.mock.instances[0];
    expect(anchor).toBeInstanceOf(HTMLAnchorElement);
    if (!(anchor instanceof HTMLAnchorElement)) throw new Error("Download link was not an anchor.");
    expect(anchor.download).toBe("chapter.pdf");
    expect(anchor.href).toBe("blob:large-pdf");
    vi.advanceTimersByTime(5 * 60_000 - 1);
    expect(revoke).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(revoke).toHaveBeenCalledWith("blob:large-pdf");
  });
});