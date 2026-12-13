/** Stop waiting immediately without disconnecting unrelated Telegram operations. */
export function withTransferAbort<T>(pending: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return pending;
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const finish = (action: () => void) => {
      if (settled) return;
      settled = true;
      signal.removeEventListener('abort', abort);
      action();
    };
    const abort = () => finish(() => reject(new DOMException('Transfer canceled.', 'AbortError')));
    signal.addEventListener('abort', abort, { once: true });
    // Attach both handlers even if already canceled: late failures are consumed safely.
    pending.then(value => finish(() => resolve(value)), error => finish(() => reject(error)));
    if (signal.aborted) abort();
  });
}

/** Request no further chunks after cancellation; release partial consumers promptly. */
export async function* cancellableChunks<T>(source: AsyncIterable<T>, signal?: AbortSignal): AsyncGenerator<T> {
  const iterator = source[Symbol.asyncIterator]();
  try {
    while (true) {
      if (signal?.aborted) throw new DOMException("Transfer canceled.", "AbortError");
      const result = await withTransferAbort(iterator.next(), signal);
      if (result.done) return;
      if (signal?.aborted) throw new DOMException('Transfer canceled.', 'AbortError');
      yield result.value;
    }
  } finally {
    // Some iterators cannot finish return() until an in-flight request completes.
    // Do not block Cancel on that request; still handle its eventual rejection.
    if (iterator.return) iterator.return().catch(() => undefined);
  }
}
