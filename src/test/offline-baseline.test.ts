import { sizedBlob, browserBlob } from "./file-fixtures";
import { Blob as NodeBlob } from "node:buffer";
const NativeResponse = Response;
class BlobResponse extends NativeResponse {
  constructor(body?: BodyInit | null, init?: ResponseInit) {
    super(body instanceof Blob ? null : body, init);
    this.browserBlob = body instanceof Blob ? body : null;
  }
  private browserBlob: Blob | null;
  override async text() { return this.browserBlob ? readBlobText(this.browserBlob) : super.text(); }
}
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getOfflineMedia, listOfflineMediaIds, removeOfflineMedia, saveOfflineMedia } from "@/lib/local-pdf-store";
import { MediaMemoryCache } from "@/lib/media-memory-cache";
import { staleDeviceCopies } from "@/lib/native-file-open";

const MiB = 1024 ** 2;

// GitHub's Response returns Node Blobs; the sandbox can return jsdom Blobs.
async function readBlobText(blob: Blob): Promise<string> {
  if (typeof blob.text === "function") return blob.text();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(typeof reader.result === "string" ? reader.result : ""));
    reader.addEventListener("error", () => reject(reader.error));
    reader.readAsText(blob);
  });
}

describe("offline-first baseline limits", () => {
  let entries: Map<string, Response>;
  let match: ReturnType<typeof vi.fn>;
  let put: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    vi.stubGlobal("Response", BlobResponse);
    vi.stubGlobal("navigator", { storage: { estimate: vi.fn(async () => ({ quota: 2 * 1024 ** 3, usage: 0 })) } });
    entries = new Map();
    match = vi.fn(async (request: string | Request) => entries.get(typeof request === "string" ? request : request.url)?.clone());
    put = vi.fn(async (url: string, response: Response) => { const browserBytes = await response.text();
      entries.set(url, new Response(browserBytes, { headers: response.headers })); });
    vi.stubGlobal("caches", { open: vi.fn(async () => ({
      keys: async () => [...entries.keys()].map((url) => new Request(url)),
      match, put,
      delete: async (url: string) => entries.delete(url),
    })) });
    vi.stubGlobal("fetch", vi.fn(() => { throw new Error("Offline: no network allowed"); }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("reads an explicitly saved PDF repeatedly without fetching and removes only that copy", async () => {
    const pdf = new NodeBlob(["%PDF-1.4\nStudy offline\n%%EOF"], { type: "application/pdf" });
    await saveOfflineMedia("saved/pdf", await browserBlob(pdf));
    expect(await listOfflineMediaIds()).toEqual(["saved/pdf"]);
    for (let index = 0; index < 20; index++) {
      const reopened = await getOfflineMedia("saved/pdf");
      expect(reopened).not.toBeNull();
      if (!reopened) throw new Error("Saved PDF was missing");
      const contents = await readBlobText(reopened);
      expect(contents).toBe(await pdf.text());
      expect(reopened?.type).toBe("application/pdf");
    }
    expect(fetch).not.toHaveBeenCalled();
    await removeOfflineMedia("saved/pdf");
    expect(await getOfflineMedia("saved/pdf")).toBeNull();
  });

  it("reads both Node and browser test Blobs without crossing FileReader realms", async () => {
    expect(await readBlobText(await browserBlob(new NodeBlob(["node pdf"])))).toBe("node pdf");
    expect(await readBlobText(new Blob(["browser pdf"]))).toBe("browser pdf");
  });

  it("loads only saved IDs at startup, not PDF bodies", async () => {
    entries.set(`${location.origin}/__study_offline/chapter%201`, new Response("pdf"));
    expect(await listOfflineMediaIds()).toEqual(["chapter 1"]);
    expect(match).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("rejects a file above 100 MiB before writing any bytes", async () => {
    await expect(saveOfflineMedia("large", sizedBlob(100 * MiB + 1))).rejects.toThrow("100 MB per item");
    expect(put).not.toHaveBeenCalled();
  });

  it("allows downloaded totals above the old 500 MiB cap without reading saved bodies", async () => {
    entries.set(`${location.origin}/__study_offline/existing`, new Response(null, { headers: { "content-length": String(600 * MiB) } }));
    await saveOfflineMedia("incoming", await browserBlob(new NodeBlob(["x"])));
    expect(put).toHaveBeenCalledOnce();
  });
  it("rejects a new copy when fresh storage estimates leave no safe space", async () => {
    vi.stubGlobal("navigator", { storage: { estimate: async () => ({ quota: 600 * MiB, usage: 600 * MiB }) } });
    entries.set(`${location.origin}/__study_offline/existing`, new Response(null, { headers: { "content-length": String(500 * MiB) } }));
    await expect(saveOfflineMedia("incoming", await browserBlob(new NodeBlob(["x"])))).rejects.toThrow("Not enough safe storage");
    expect(put).not.toHaveBeenCalled();
    expect(entries.size).toBe(1);
  });
  it("allows a smaller replacement even when storage is full", async () => {
    vi.stubGlobal("navigator", { storage: { estimate: async () => ({ quota: 600 * MiB, usage: 600 * MiB }) } });
    entries.set(`${location.origin}/__study_offline/incoming`, new Response(null, { headers: { "content-length": String(100 * MiB) } }));
    await saveOfflineMedia("incoming", await browserBlob(new NodeBlob(["x"])));
    expect(put).toHaveBeenCalledOnce();
  });
  it("reports actual quota failure without deleting existing downloads", async () => {
    vi.stubGlobal("navigator", { storage: { estimate: async () => { throw new Error("Unavailable"); } } });
    entries.set(`${location.origin}/__study_offline/existing`, new Response("original"));
    put.mockRejectedValueOnce(new DOMException("Full", "QuotaExceededError"));
    await expect(saveOfflineMedia("incoming", await browserBlob(new NodeBlob(["x"])))).rejects.toThrow("storage is full");
    expect(await entries.get(`${location.origin}/__study_offline/existing`)?.clone().text()).toBe("original");
    await saveOfflineMedia("retry", await browserBlob(new NodeBlob(["x"])));
    expect(entries.has(`${location.origin}/__study_offline/retry`)).toBe(true);
  });
  it("serializes simultaneous saves before checking their remaining space", async () => {
    vi.stubGlobal("navigator", { storage: { estimate: async () => ({ quota: 100, usage: 0 }) } });
    const results = await Promise.allSettled([saveOfflineMedia("one", await browserBlob(new NodeBlob(["x".repeat(60)]))), saveOfflineMedia("two", await browserBlob(new NodeBlob(["x".repeat(60)])))]);
    expect(results.map((result) => result.status)).toEqual(["fulfilled", "rejected"]);
    expect(put).toHaveBeenCalledOnce();
  });

  it("keeps reading memory at three items through repeated opens", () => {
    const cache = new MediaMemoryCache();
    for (let index = 0; index < 20; index++) {
      cache.put(String(index), new Blob(["pdf"]));
      expect(cache.size).toBeLessThanOrEqual(3);
    }
    expect(cache.get("0")).toBeNull();
    expect(cache.get("19")).not.toBeNull();
  });

  it("keeps reading memory within 100 MiB without allocating large test files", () => {
    const cache = new MediaMemoryCache();
    cache.put("a", sizedBlob(60 * MiB));
    cache.put("b", sizedBlob(60 * MiB));
    expect(cache.get("a")).toBeNull();
    expect(cache.get("b")).not.toBeNull();
    cache.put("oversize", sizedBlob(100 * MiB + 1));
    expect(cache.get("oversize")).toBeNull();
    expect(cache.size).toBe(1);
  });

  it("native viewer cleanup does not touch the explicit offline PDF cache", async () => {
    await saveOfflineMedia("saved", await browserBlob(new NodeBlob(["%PDF"])));
    expect(staleDeviceCopies([
      { name: "old.pdf", mtime: 1 }, { name: "mid.pdf", mtime: 2 }, { name: "new.pdf", mtime: 3 },
    ], "incoming.pdf")).toEqual(["old.pdf"]);
    expect(await listOfflineMediaIds()).toEqual(["saved"]);
  });
});