import { describe, expect, it, vi } from "vitest";
import type { StudyItem } from "@/lib/study-library";

const { recordedSizes, sourceChunks } = vi.hoisted(() => ({
  recordedSizes: [] as number[],
  sourceChunks: [] as Uint8Array[],
}));

vi.mock("telegram", () => ({
  TelegramClient: class {
    setLogLevel() {}
    addEventHandler() {}
    removeEventHandler() {}
    getInputEntity = vi.fn(async (channel: string) => ({ channel }));
    getMessages = vi.fn(async () => [
      {
        media: {},
        document: {
          id: 12,
          accessHash: 34n,
          fileReference: new Uint8Array([8]),
          dcId: 2,
          size: 3,
        },
      },
    ]);
    iterDownload = (options: { requestSize: number }) => {
      recordedSizes.push(options.requestSize);
      return (async function* () {
        for (const chunk of sourceChunks) yield chunk;
      })();
    };
  },
  Api: {
    InputDocumentFileLocation: class {
      value: unknown;
      constructor(input: unknown) { this.value = input; }
    },
  },
}));
vi.mock("telegram/sessions", () => ({ StringSession: class { className = "TestRequest"; } }));

import { TelegramBridge } from "@/lib/telegram-bridge";

const item: StudyItem = {
  id: "tg:study:42",
  name: "chapter.pdf",
  kind: "pdf",
  size: 3,
  date: 0,
  caption: "",
  folderId: "",
  tags: "",
  notes: "",
  status: "not-started",
  starred: false,
  remote: { channel: "study", messageId: 42, protected: false },
};

describe("Telegram download chunks", () => {
  it("respects Telegram's 512 KiB ceiling and normalizes partial chunks once", async () => {
    const paddedFirst = new Uint8Array([99, 1, 2, 99]);
    const paddedSecond = new Uint8Array([99, 3, 99]);
    const original = [paddedFirst.subarray(1, 3), paddedSecond.subarray(1, 2)];
    sourceChunks.splice(0, sourceChunks.length, ...original);
    recordedSizes.length = 0;
    const bridge = new TelegramBridge(12345, "a".repeat(32));
    const actual: Uint8Array[] = [];
    const progress: number[] = [];
    for await (const chunk of bridge.downloadChunks(item, (value) => progress.push(value))) {
      actual.push(chunk);
    }

    expect(recordedSizes).toEqual([512 * 1024]);
    expect(actual.map((chunk) => Array.from(chunk))).toEqual([[1, 2], [3]]);
    expect(actual[0]).not.toBe(original[0]);
    expect(actual[0]?.buffer).not.toBe(paddedFirst.buffer);
    expect(progress.at(-1)).toBe(1);
  });
});
