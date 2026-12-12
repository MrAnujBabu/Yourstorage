/** Reuse completed previews only while this app session is mounted; never persist or auto-download. */
export class MediaMemoryCache {
  private entries = new Map<string, Blob>();

  get(id: string): Blob | null {
    const blob = this.entries.get(id);
    if (!blob) return null;
    this.entries.delete(id);
    this.entries.set(id, blob);
    return blob;
  }

  put(id: string, blob: Blob): void {
    this.entries.delete(id);
    const budget = 100 * 1024 ** 2;
    if (blob.size > budget) return;
    let total = [...this.entries.values()].reduce((sum, entry) => sum + entry.size, 0);
    while (this.entries.size >= 3 || total + blob.size > budget) {
      const oldest = this.entries.entries().next().value;
      if (!oldest) break;
      total -= oldest[1].size;
      this.entries.delete(oldest[0]);
    }
    this.entries.set(id, blob);
  }

  /** Drop one file's temporary copy, e.g. when its entry is removed from the app. */
  delete(id: string): void { this.entries.delete(id); }

  get size(): number { return this.entries.size; }

  clear(): void { this.entries.clear(); }
}