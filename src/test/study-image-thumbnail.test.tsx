import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StudyImageThumbnail } from "@/components/study-image-thumbnail";
import { getAvailableLocalFile } from "@/lib/local-pdf-store";
import type { PdfRecord } from "@/lib/pdf-utils";
import type { StudyItem } from "@/lib/study-library";
const item: StudyItem = { id: "img", name: "leaf.png", kind: "image", size: 100, date: 1, caption: "", folderId: "", tags: "", notes: "", status: "not-started", starred: false };
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
function observer() {
  let notify: IntersectionObserverCallback = () => {};
  const disconnect = vi.fn();
  vi.stubGlobal("IntersectionObserver", class { constructor(cb: IntersectionObserverCallback) { notify = cb; } observe() {} disconnect = disconnect; });
  return { disconnect, visible: async (visible: boolean) => { await act(async () => { notify([{ isIntersecting: visible } as IntersectionObserverEntry], {} as IntersectionObserver); }); } };
}
describe("bounded image previews", () => {
  it("reads only visible images and releases thumbnail URLs when hidden", async () => {
    const obs = observer();
    const read = vi.fn(async () => new Blob(["image"]));
    const close = vi.fn();
    vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 256, height: 128, close })));
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((cb) => cb(new Blob(["small"])));
    const create = vi.fn(() => "blob:thumbnail"); const revoke = vi.fn();
    vi.stubGlobal("URL", class extends URL { static override createObjectURL = create; static override revokeObjectURL = revoke; });
    const view = render(<StudyImageThumbnail item={item} read={read} fallback="icon" />);
    expect(read).not.toHaveBeenCalled();
    await obs.visible(true);
    expect(screen.getByRole("img", { name: "Preview of leaf.png" })).toHaveAttribute("src", "blob:thumbnail");
    expect(close).toHaveBeenCalledOnce();
    await obs.visible(false);
    expect(revoke).toHaveBeenCalledWith("blob:thumbnail");
    expect(screen.queryByRole("img")).toBeNull();
    view.unmount(); expect(obs.disconnect).toHaveBeenCalledOnce();
  });
  it("does not read image sources larger than 10 MiB", async () => {
    const obs = observer(); const read = vi.fn();
    render(<StudyImageThumbnail item={{ ...item, size: 10 * 1024 * 1024 + 1 }} read={read} fallback="icon" />);
    await obs.visible(true); expect(read).not.toHaveBeenCalled();
  });
  it("does not prompt or read a local handle that needs permission", async () => {
    const getFile = vi.fn(); const requestPermission = vi.fn();
    const record = { handle: { queryPermission: vi.fn(async () => "prompt"), requestPermission, getFile } } as unknown as PdfRecord;
    expect(await getAvailableLocalFile(record)).toBeNull();
    expect(requestPermission).not.toHaveBeenCalled(); expect(getFile).not.toHaveBeenCalled();
  });
});
