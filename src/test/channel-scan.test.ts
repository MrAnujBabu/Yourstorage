import { describe, expect, it, vi } from "vitest";
import { scanChannelPages } from "@/lib/study-library";

describe("Telegram channel page collection", () => {
  it("loads every remaining page when full scanning is requested", async () => {
    const pages = [
      { items: ["new"], nextOffset: 190, exhausted: false },
      { items: ["middle"], nextOffset: 80, exhausted: false },
      { items: ["old"], nextOffset: 20, exhausted: true },
    ];
    const fetchPage = vi.fn(async (offset: number) => {
      const page = pages.shift();
      if (!page) throw new Error(`Unexpected offset ${offset}`);
      return page;
    });
    const onPage = vi.fn();
    const result = await scanChannelPages({
      startOffset: 0,
      all: true,
      signal: new AbortController().signal,
      fetchPage,
      onPage,
    });
    expect(fetchPage.mock.calls.map(([offset]) => offset)).toEqual([0, 190, 80]);
    expect(onPage).toHaveBeenCalledTimes(3);
    expect(result).toEqual({
      items: ["new", "middle", "old"],
      nextOffset: 20,
      exhausted: true,
      pages: 3,
    });
  });

  it("keeps single-page scanning resumable", async () => {
    const fetchPage = vi.fn(async () => ({ items: [1], nextOffset: 190, exhausted: false }));
    const result = await scanChannelPages({
      startOffset: 0,
      all: false,
      signal: new AbortController().signal,
      fetchPage,
    });
    expect(fetchPage).toHaveBeenCalledOnce();
    expect(result.nextOffset).toBe(190);
    expect(result.exhausted).toBe(false);
  });

  it("stops instead of looping forever when Telegram repeats an offset", async () => {
    await expect(
      scanChannelPages({
        startOffset: 100,
        all: true,
        signal: new AbortController().signal,
        fetchPage: async () => ({ items: [], nextOffset: 100, exhausted: false }),
      }),
    ).rejects.toThrow("Telegram returned the same scan page");
  });

  it("preserves completed pages when the user stops a full scan", async () => {
    const controller = new AbortController();
    const saved: number[] = [];
    const fetchPage = vi.fn(async () => ({ items: [1], nextOffset: 190, exhausted: false }));
    await expect(
      scanChannelPages({
        startOffset: 0,
        all: true,
        signal: controller.signal,
        fetchPage,
        onPage: (page) => {
          saved.push(...page.items);
          controller.abort();
        },
      }),
    ).rejects.toThrow("Scan stopped");
    expect(saved).toEqual([1]);
    expect(fetchPage).toHaveBeenCalledOnce();
  });
});
