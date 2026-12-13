import { z } from "zod";

// Shared by all workspace pages so navigation never loses catalog filters.
export const studySearchSchema = z.object({
  q: z.string().default("").catch(""),
  tag: z.string().default("").catch(""),
  sort: z.string().default("custom").catch("custom"),
  page: z.number().int().default(1).catch(1),
  kind: z.string().default("all").catch("all"),
  source: z.string().default("all").catch("all"),
  range: z.string().default("all").catch("all"),
  after: z.string().default("").catch(""),
  before: z.string().default("").catch(""),
  folder: z.string().default("all").catch("all"),
  minMB: z.string().default("").catch(""),
  maxMB: z.string().default("").catch(""),
  view: z.string().default("grid").catch("grid"),
  // "downloaded" keeps only files whose bytes are saved in this app.
  saved: z.string().default("all").catch("all"),
});

/** Default filter values; stripped from URLs so pages open on a clean address. */
export const studySearchDefaults = studySearchSchema.parse({});

/** Count active groups in the filter strip, not search, sort or view. */
export function quickLibraryFilterCount(filters: {
  source: string;
  kind: string;
  range: string;
  folder: string;
  tag: string;
  minMB: string;
  maxMB: string;
  saved?: string;
}): number {
  return [
    filters.source !== "all",
    filters.kind !== "all",
    filters.range !== "all",
    filters.folder !== "all",
    Boolean(filters.tag),
    Boolean(filters.minMB || filters.maxMB),
    filters.saved === "downloaded",
  ].filter(Boolean).length;
}

/** "/index" is what the editor's page list and old links open; it is My Library, not a missing page. */
export function isHomeAlias(pathname: string): boolean {
  return /^\/index(\.html?)?\/?$/i.test(pathname);
}
