import { describe, expect, it } from "vitest";

import {
  filterAndSortPdfs,
  formatBytes,
  isPdfName,
  type PdfRecord,
} from "@/lib/pdf-utils";

function pdf(overrides: Partial<PdfRecord>): PdfRecord {
  return {
    id: "root:document.pdf",
    rootId: "root",
    rootName: "Study material",
    name: "document.pdf",
    relativePath: "document.pdf",
    size: 1024,
    lastModified: 1,
    source: "session",
    ...overrides,
  };
}

describe("PDF library utilities", () => {
  it("formats a 40 GiB folder without converting it to a smaller unit", () => {
    expect(formatBytes(40 * 1024 ** 3)).toBe("40 GB");
  });

  it("recognises PDF extensions without regard to letter case", () => {
    expect(isPdfName("CHAPTER-1.PDF")).toBe(true);
    expect(isPdfName("chapter-1.pdf.backup")).toBe(false);
  });

  it("searches file names and nested folder paths case-insensitively", () => {
    const files = [
      pdf({ id: "1", name: "Physics.pdf", relativePath: "Class 12/Physics.pdf" }),
      pdf({ id: "2", name: "Chemistry.pdf", relativePath: "Class 11/Chemistry.pdf" }),
    ];

    expect(filterAndSortPdfs(files, "class 12", "name").map((file) => file.id)).toEqual(["1"]);
  });

  it("sorts the largest PDFs first while leaving the source array unchanged", () => {
    const files = [
      pdf({ id: "small", size: 10 }),
      pdf({ id: "large", size: 40 * 1024 ** 3 }),
    ];

    expect(filterAndSortPdfs(files, "", "largest").map((file) => file.id)).toEqual([
      "large",
      "small",
    ]);
    expect(files.map((file) => file.id)).toEqual(["small", "large"]);
  });
});
