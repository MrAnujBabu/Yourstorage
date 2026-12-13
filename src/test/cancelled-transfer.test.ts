import { describe, expect, it, vi } from 'vitest';
import { withTransferAbort, cancellableChunks } from '@/lib/cancelled-transfer';

describe('Cancel stalled transfers', () => {
  it('rejects immediately while a network read remains pending', async () => {
    const controller = new AbortController();
    const pending = withTransferAbort(new Promise<Blob>(() => {}), controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  });
  it('consumes a late failure without restarting or completing a canceled read', async () => {
    const controller = new AbortController();
    let fail: (error: Error) => void = scopedFail17;
    const work = new Promise<Blob>((_resolve, reject) => { fail = reject; });
    const pending = withTransferAbort(work, controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    fail(new Error('late provider failure'));
    await Promise.resolve();
  });
  it('requests no next chunk after cancellation and releases the iterator', async () => {
    const controller = new AbortController();
    const next = vi.fn(() => new Promise<IteratorResult<Uint8Array>>(() => {}));
    const close = vi.fn(async (): Promise<IteratorResult<Uint8Array>> => ({ done: true, value: undefined }));
    const source = { [Symbol.asyncIterator]: () => ({ next, return: close }) };
    const pending = cancellableChunks(source, controller.signal).next();
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(next).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledOnce();
  });
  it('preserves chunks and normal completion when not canceled', async () => {
    const chunk = new Uint8Array([1, 2]);
    const source = { async *[Symbol.asyncIterator]() { yield chunk; } };
    const chunks: Uint8Array[] = [];
    for await (const value of cancellableChunks(source)) chunks.push(value);
    expect(chunks).toEqual([chunk]);
  });
});

function scopedFail17() {}
