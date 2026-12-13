export type PdfSource = "directory" | "session";

export interface PdfRecord {
  id: string;
  rootId: string;
  rootName: string;
  name: string;
  relativePath: string;
  size: number;
  lastModified: number;
  source: PdfSource;
  handle?: FileSystemFileHandle;
  file?: File;
}

export interface PdfFolder {
  id: string;
  name: string;
  addedAt: number;
  source: PdfSource;
  handle?: FileSystemDirectoryHandle;
}

export type PdfSort = "name" | "newest" | "largest";

export function isPdfName(name: string): boolean {
  return name.toLocaleLowerCase().endsWith(".pdf");
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";

  const units = ["B", "KB", "MB", "GB", "TB"];
  const unitIndex = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  );
  const value = bytes / 1024 ** unitIndex;
  const maximumFractionDigits = unitIndex === 0 || value >= 100 ? 0 : value >= 10 ? 1 : 2;

  return `${value.toLocaleString("en", { maximumFractionDigits })} ${units[unitIndex] ?? "B"}`;
}

export function normalizePdfSort(value: string): PdfSort {
  if (value === "newest" || value === "largest") return value;
  return "name";
}

export function filterAndSortPdfs(
  files: PdfRecord[],
  query: string,
  sort: PdfSort,
): PdfRecord[] {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const filtered = normalizedQuery
    ? files.filter((file) =>
        `${file.name} ${file.rootName} ${file.relativePath}`
          .toLocaleLowerCase()
          .includes(normalizedQuery),
      )
    : [...files];

  return filtered.toSorted((left, right) => {
    if (sort === "largest") {
      return right.size - left.size || left.name.localeCompare(right.name);
    }
    if (sort === "newest") {
      return right.lastModified - left.lastModified || left.name.localeCompare(right.name);
    }
    return left.name.localeCompare(right.name);
  });
}
