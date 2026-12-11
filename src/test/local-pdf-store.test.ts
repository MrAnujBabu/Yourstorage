import { describe, expect, it, vi } from "vitest";

import { createSessionPdfLibrary, scanDirectory } from "@/lib/local-pdf-store";

describe("local PDF selection", () => {
  it("indexes a 40 GB folder without reading or uploading its contents", async () => {
    const readBytes = vi.fn(() => {
      throw new Error("Must not read file bytes during import");
    });
    const upload = vi.fn();
    vi.stubGlobal("fetch", upload);
    try {
      const directory = {
        kind: "directory",
        name: "Study",
        values: async function* () {
          for (let index = 0; index < 20; index++) {
            yield {
              kind: "file",
              name: `Chapter-${index}.pdf`,
              getFile: async () => ({
                size: 2 * 1024 ** 3,
                lastModified: 456,
                arrayBuffer: readBytes,
              }),
            };
          }
        },
      } as unknown as FileSystemDirectoryHandle;
      const records = await scanDirectory(directory, "study-root");
      expect(records.reduce((total, record) => total + record.size, 0)).toBe(40 * 1024 ** 3);
      expect(records).toHaveLength(20);
      expect(records[0]?.relativePath).toBe("Chapter-0.pdf");
      expect(readBytes).not.toHaveBeenCalled();
      expect(upload).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("includes local PDFs, images and videos only when multimedia is explicitly enabled", () => {
    const files = [
      new File(["pdf"], "notes.pdf"),
      new File(["image"], "diagram.png"),
      new File(["video"], "lecture.mp4"),
      new File(["ignore"], "archive.zip"),
    ];
    expect(createSessionPdfLibrary(files, true).files.map((item) => item.name)).toEqual([
      "notes.pdf",
      "diagram.png",
      "lecture.mp4",
    ]);
    expect(createSessionPdfLibrary(files).files.map((item) => item.name)).toEqual(["notes.pdf"]);
  });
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
      getFile: vi
        .fn()
        .mockResolvedValue(new File(["chapter"], "chapter.pdf", { lastModified: 456 })),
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
