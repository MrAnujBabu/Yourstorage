import { describe, expect, it, vi } from "vitest";

import {
  createSessionPdfLibrary,
  scanDirectory,
} from "@/lib/local-pdf-store";

describe("local PDF selection", () => {
  it("keeps selected PDFs as disk-backed File objects and ignores other formats", () => {
    const pdfFile = new File(["pdf"], "notes.pdf", {
      type: "application/pdf",
      lastModified: 123,
    });
    const textFile = new File(["ignore"], "notes.txt", { type: "text/plain" });

    const result = createSessionPdfLibrary([pdfFile, textFile]);

    expect(result.files).toHaveLength(1);
    expect(result.files[0]?.file).toBe(pdfFile);
    expect(result.files[0]?.size).toBe(3);
    expect(result.folders[0]?.source).toBe("session");
  });

  it("scans nested PDF metadata without reading non-PDF files", async () => {
    const pdfHandle = {
      kind: "file",
      name: "chapter.pdf",
      getFile: vi.fn().mockResolvedValue(
        new File(["chapter"], "chapter.pdf", { lastModified: 456 }),
      ),
    };
    const textHandle = {
      kind: "file",
      name: "answers.txt",
      getFile: vi.fn(),
    };
    const nestedDirectory = {
      kind: "directory",
      name: "Unit 1",
      values: async function* () {
        yield pdfHandle;
        yield textHandle;
      },
    };
    const rootDirectory = {
      kind: "directory",
      name: "Physics",
      values: async function* () {
        yield nestedDirectory;
      },
    } as unknown as FileSystemDirectoryHandle;

    const result = await scanDirectory(rootDirectory, "physics-root");

    expect(result).toHaveLength(1);
    expect(result[0]?.relativePath).toBe("Unit 1/chapter.pdf");
    expect(result[0]?.rootName).toBe("Physics");
    expect(result[0]?.size).toBe(7);
    expect(textHandle.getFile).not.toHaveBeenCalled();
  });
});
