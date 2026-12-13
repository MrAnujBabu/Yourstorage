import { describe, expect, it, vi } from "vitest";

import {
  createSessionPdfLibrary,
  requestMediaSaveHandle,
  saveMediaToDisk,
  scanDirectory,
  supportsDirectoryPicker,
} from "@/lib/local-pdf-store";

describe("local PDF selection", () => {
  it("avoids showDirectoryPicker inside an embedded preview even when the API exists", () => {
    const previousPicker = Object.getOwnPropertyDescriptor(window, "showDirectoryPicker");
    const previousTop = Object.getOwnPropertyDescriptor(window, "top");
    Object.defineProperty(window, "showDirectoryPicker", { configurable: true, value: vi.fn() });
    Object.defineProperty(window, "top", { configurable: true, value: {} });
    try {
      expect(supportsDirectoryPicker()).toBe(false);
    } finally {
      if (previousPicker) Object.defineProperty(window, "showDirectoryPicker", previousPicker);
      else Reflect.deleteProperty(window, "showDirectoryPicker");
      if (previousTop) Object.defineProperty(window, "top", previousTop);
    }
  });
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

  it("opens the device save picker immediately when requested from a user action", async () => {
    const handle = { createWritable: vi.fn() } as unknown as FileSystemFileHandle;
    const picker = vi.fn().mockResolvedValue(handle);
    const previous = Object.getOwnPropertyDescriptor(window, "showSaveFilePicker");
    Object.defineProperty(window, "showSaveFilePicker", {
      configurable: true,
      value: picker,
    });
    try {
      const request = requestMediaSaveHandle("chapter.pdf");
      expect(picker).toHaveBeenCalledWith({ suggestedName: "chapter.pdf" });
      await expect(request).resolves.toBe(handle);
    } finally {
      if (previous) Object.defineProperty(window, "showSaveFilePicker", previous);
      else Reflect.deleteProperty(window, "showSaveFilePicker");
    }
  });

  it("streams ready chunks to the selected file without copying them", async () => {
    const first = new Uint8Array([1, 2]);
    const second = new Uint8Array([3]);
    const writable = {
      write: vi.fn().mockResolvedValue(undefined),
      close: vi.fn().mockResolvedValue(undefined),
      abort: vi.fn().mockResolvedValue(undefined),
    };
    const handle = {
      createWritable: vi.fn().mockResolvedValue(writable),
      getFile: vi.fn().mockResolvedValue(new File([new Uint8Array([1, 2, 3])], "chapter.pdf")),
    } as unknown as FileSystemFileHandle;
    async function* chunks() {
      yield first;
      yield second;
    }

    await saveMediaToDisk("chapter.pdf", chunks(), handle);

    expect(writable.write).toHaveBeenNthCalledWith(1, first);
    expect(writable.write).toHaveBeenNthCalledWith(2, second);
    expect(writable.close).toHaveBeenCalledOnce();
    expect(handle.getFile).toHaveBeenCalledOnce();
  });
});
