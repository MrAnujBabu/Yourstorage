import { Blob as NodeBlob } from "node:buffer";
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
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

describe("offline-first baseline limits", () => {
  let entries: Map<string, Response>;
  let match: ReturnType<typeof vi.fn>;
  let put: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    entries = new Map();
    match = vi.fn(async (request: string | Request) => entries.get(typeof request === "string" ? request : request.url)?.clone());
    put = vi.fn(async (url: string, response: Response) => { entries.set(url, response); });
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
    await saveOfflineMedia("saved/pdf", pdf as unknown as Blob);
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
    expect(await readBlobText(new NodeBlob(["node pdf"]) as unknown as Blob)).toBe("node pdf");
    expect(await readBlobText(new Blob(["browser pdf"]))).toBe("browser pdf");
  });

  it("loads only saved IDs at startup, not PDF bodies", async () => {
    entries.set(`${location.origin}/__study_offline/chapter%201`, new Response("pdf"));
    expect(await listOfflineMediaIds()).toEqual(["chapter 1"]);
    expect(match).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("rejects a file above 100 MiB before writing any bytes", async () => {
    await expect(saveOfflineMedia("large", { size: 100 * MiB + 1 } as Blob)).rejects.toThrow("100 MB per item");
    expect(put).not.toHaveBeenCalled();
  });

  it("rejects total storage above 500 MiB without reading saved bodies", async () => {
    entries.set(`${location.origin}/__study_offline/existing`, new Response(null, { headers: { "content-length": String(500 * MiB) } }));
    await expect(saveOfflineMedia("incoming", new NodeBlob(["x"]) as unknown as Blob)).rejects.toThrow("500 MB");
    expect(put).not.toHaveBeenCalled();
  });

  it("allows exactly the total baseline and does not count the replaced copy twice", async () => {
    entries.set(`${location.origin}/__study_offline/other`, new Response(null, { headers: { "content-length": String(500 * MiB - 1) } }));
    entries.set(`${location.origin}/__study_offline/incoming`, new Response(null, { headers: { "content-length": String(100 * MiB) } }));
    await saveOfflineMedia("incoming", new NodeBlob(["x"]) as unknown as Blob);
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
    cache.put("a", { size: 60 * MiB } as Blob);
    cache.put("b", { size: 60 * MiB } as Blob);
    expect(cache.get("a")).toBeNull();
    expect(cache.get("b")).not.toBeNull();
    cache.put("oversize", { size: 100 * MiB + 1 } as Blob);
    expect(cache.get("oversize")).toBeNull();
    expect(cache.size).toBe(1);
  });

  it("native viewer cleanup does not touch the explicit offline PDF cache", async () => {
    await saveOfflineMedia("saved", new NodeBlob(["%PDF"]) as unknown as Blob);
    expect(staleDeviceCopies([
      { name: "old.pdf", mtime: 1 }, { name: "mid.pdf", mtime: 2 }, { name: "new.pdf", mtime: 3 },
    ], "incoming.pdf")).toEqual(["old.pdf"]);
    expect(await listOfflineMediaIds()).toEqual(["saved"]);
  });
});