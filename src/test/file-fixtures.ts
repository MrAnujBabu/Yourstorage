import { vi } from 'vitest';
import { isRecord } from '@/lib/value-guards';
export function sizedBlob(size: number): Blob {
  const blob = new Blob([]);
  Object.defineProperty(blob, 'size', { value: size });
  return blob;
}
export async function browserBlob(blob: { type: string; arrayBuffer(): Promise<ArrayBuffer> }): Promise<Blob> {
  return new Blob([await blob.arrayBuffer()], { type: blob.type });
}
interface TestWriter {
  write: (data: FileSystemWriteChunkType) => Promise<void>;
  close: () => Promise<void>;
  abort: () => Promise<void>;
}
class TestWritable extends WritableStream {
  constructor(private writer: TestWriter) { super(); }
  write(data: FileSystemWriteChunkType) { return this.writer.write(data); }
  override close() { return this.writer.close(); }
  override abort() { return this.writer.abort(); }
  async seek() { /* No disk in a unit test. */ }
  async truncate() { /* No disk in a unit test. */ }
}
export function fileHandle(source: {
  name?: string; getFile?: () => Promise<unknown>; createWritable?: () => Promise<TestWriter>;
  queryPermission?: (options: { mode: 'read' }) => Promise<PermissionState>;
  requestPermission?: (options: { mode: 'read' }) => Promise<PermissionState>;
} = {}) {
  const name = source.name ?? 'chapter.pdf';
  return {
    kind: 'file', name, isSameEntry: async () => false,
    ...(source.queryPermission ? { queryPermission: source.queryPermission } : {}),
    ...(source.requestPermission ? { requestPermission: source.requestPermission } : {}),
    getFile: vi.fn(async () => {
      const value = await source.getFile?.();
      if (value instanceof File) return value;
      const file = new File([], name);
      if (isRecord(value)) for (const key of ['size', 'lastModified', 'arrayBuffer']) {
        if (key in value) Object.defineProperty(file, key, { value: value[key] });
      }
      return file;
    }),
    createWritable: async () => {
      const writer = await source.createWritable?.();
      if (!writer) throw new Error('Missing test writable');
      return new TestWritable(writer);
    },
  } satisfies FileSystemFileHandle;
}
function isAsyncIterable(value: unknown): value is AsyncIterable<unknown> {
  return isRecord(value) && Symbol.asyncIterator in value && typeof value[Symbol.asyncIterator] === 'function';
}
export function directoryHandle(source: {
  kind?: string; name?: string; values?: () => AsyncIterable<unknown>;
  queryPermission?: (options: { mode: 'read' }) => Promise<PermissionState>;
  requestPermission?: (options: { mode: 'read' }) => Promise<PermissionState>;
} = {}): FileSystemDirectoryHandle {
  const handle: FileSystemDirectoryHandle = {
    kind: 'directory', name: source.name ?? 'Study', isSameEntry: async () => false,
    ...(source.queryPermission ? { queryPermission: source.queryPermission } : {}),
    ...(source.requestPermission ? { requestPermission: source.requestPermission } : {}),
    getDirectoryHandle: async () => { throw new Error('Unused directory lookup'); },
    getFileHandle: async () => { throw new Error('Unused file lookup'); },
    removeEntry: async () => {}, resolve: async () => null,
    [Symbol.asyncIterator]() { return handle.entries(); },
    async *entries(): AsyncGenerator<[string, FileSystemDirectoryHandle | FileSystemFileHandle], undefined, unknown> {
      for await (const entry of handle.values()) yield [entry.name, entry];
      return undefined;
    },
    async *keys(): AsyncGenerator<string, undefined, unknown> {
      for await (const entry of handle.values()) yield entry.name;
      return undefined;
    },
    async *values(): AsyncGenerator<FileSystemDirectoryHandle | FileSystemFileHandle, undefined, unknown> {
      if (!source.values) return undefined;
      for await (const entry of source.values()) {
        if (!isRecord(entry)) continue;
        const name = typeof entry['name'] === 'string' ? entry['name'] : 'test';
        const getFile = entry['getFile'];
        const values = entry['values'];
        if (entry['kind'] === 'directory' && typeof values === 'function') {
          yield directoryHandle({ name, async *values() {
            const result: unknown = values();
            if (isAsyncIterable(result)) yield* result;
          } });
        } else if (typeof getFile === 'function') yield fileHandle({ name, getFile: async () => getFile() });
      }
      return undefined;
    },
  };
  return handle;
}
