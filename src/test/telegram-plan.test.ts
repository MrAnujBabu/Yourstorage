import { describe, expect, it } from "vitest";

import {
  arrangePdfsForTransfer,
  createTelegramManifest,
  createTelegramPlan,
  DEFAULT_TELEGRAM_TARGET_BYTES,
} from "@/lib/telegram-plan";
import type { PdfRecord } from "@/lib/pdf-utils";

const TWO_GB = 2 * 1024 ** 3;

function pdf(id: string, relativePath: string, size: number, rootName = "Course"): PdfRecord {
  return {
    id,
    rootId: rootName,
    rootName,
    name: relativePath.split("/").at(-1) ?? relativePath,
    relativePath,
    size,
    lastModified: 1,
    source: "session",
  };
}

describe("Telegram mediator plan", () => {
  it("uses the user's 2 GB target and preserves natural folder ordering", () => {
    expect(DEFAULT_TELEGRAM_TARGET_BYTES).toBe(TWO_GB);

    const arranged = arrangePdfsForTransfer([
      pdf("10", "Unit 10/chapter.pdf", 100),
      pdf("2", "Unit 2/chapter.pdf", 100),
      pdf("1", "Unit 1/chapter.pdf", 100),
    ]);

    expect(arranged.map((file) => file.id)).toEqual(["1", "2", "10"]);
  });

  it("packs all eligible PDFs without one-by-one selection and splits only at the target", () => {
    const result = createTelegramPlan([
      pdf("a", "Unit 1/a.pdf", 1.25 * 1024 ** 3),
      pdf("b", "Unit 1/b.pdf", 0.75 * 1024 ** 3),
      pdf("c", "Unit 2/c.pdf", 128),
    ]);

    expect(result.batches).toHaveLength(2);
    expect(result.batches[0]?.files.map((file) => file.id)).toEqual(["a", "b"]);
    expect(result.batches[0]?.totalBytes).toBe(TWO_GB);
    expect(result.batches[1]?.files.map((file) => file.id)).toEqual(["c"]);
    expect(result.arrangedFiles).toHaveLength(3);
  });

  it("allows an exact 2 GB file and flags only files above the target", () => {
    const result = createTelegramPlan([
      pdf("exact", "exact.pdf", TWO_GB),
      pdf("large", "large.pdf", TWO_GB + 1),
    ]);

    expect(result.batches[0]?.files.map((file) => file.id)).toEqual(["exact"]);
    expect(result.oversizedFiles.map((file) => file.id)).toEqual(["large"]);
  });

  it("exports only the arranged metadata needed by a future sender", () => {
    const plan = createTelegramPlan([pdf("a", "Unit 1/a.pdf", 100)]);
    const manifest = createTelegramManifest(plan, "2026-12-11T00:00:00.000Z");

    expect(manifest.status).toBe("planned-not-connected");
    expect(manifest.batches[0]?.files[0]).toEqual({
      name: "a.pdf",
      rootName: "Course",
      relativePath: "Unit 1/a.pdf",
      size: 100,
      lastModified: 1,
    });
    expect(manifest.batches[0]?.files[0]).not.toHaveProperty("file");
    expect(manifest.batches[0]?.files[0]).not.toHaveProperty("handle");
  });
});
