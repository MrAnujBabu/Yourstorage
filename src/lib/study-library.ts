import { z } from "zod";

export type MediaKind = "pdf" | "image" | "video" | "audio" | "document";
export type StudyStatus = "not-started" | "in-progress" | "completed";
export const UPLOAD_LIMIT = 2 * 1024 ** 3;
export const PREVIEW_LIMIT = 100 * 1024 ** 2;
/** Largest remote file a browser without a disk picker may explicitly buffer for download. */
export const MEMORY_DOWNLOAD_LIMIT = 200 * 1024 ** 2;

export interface ChannelSyncFilters {
  after: string;
  before: string;
  kind: string;
  query: string;
}
/** Match all entered words across metadata, independent of separators or word order. */
export function matchesStudyKeywords(text: string, query: string): boolean {
  
  const haystack = scopedNormalize10(text);
  const words = scopedNormalize10(query).split(/\s+/).filter(Boolean);
  return words.every((word) => haystack.includes(word));
}
// Date inputs represent calendar days in the user's local timezone.
export function syncDateBounds(filters: Pick<ChannelSyncFilters, "after" | "before">) {
  const start = filters.after ? new Date(`${filters.after}T00:00:00`).getTime() : -Infinity;
  const next = filters.before ? new Date(`${filters.before}T00:00:00`) : null;
  if (next) next.setDate(next.getDate() + 1);
  const end = next?.getTime() ?? Infinity;
  if (Number.isNaN(start) || Number.isNaN(end) || start >= end)
    throw new Error("Choose a valid date range with the start before the end.");
  return { start, end };
}
export function matchesChannelSync(item: Pick<StudyItem, "date" | "kind" | "name" | "caption">, filters: ChannelSyncFilters) {
  const { start, end } = syncDateBounds(filters);
  return item.date >= start && item.date < end &&
    (filters.kind === "all" || item.kind === filters.kind) &&
    matchesStudyKeywords(`${item.name} ${item.caption}`, filters.query);
}

const remoteSchema = z.object({
  channel: z.string(),
  messageId: z.number().int().positive(),
  protected: z.boolean().default(false),
});
export const itemSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(["pdf", "image", "video", "audio", "document"]),
  size: z.number().nonnegative(),
  date: z.number(),
  caption: z.string().default(""),
  folderId: z.string().default(""),
  tags: z.string().default(""),
  notes: z.string().default(""),
  status: z.enum(["not-started", "in-progress", "completed"]).default("not-started"),
  starred: z.boolean().default(false),
  inMySpace: z.boolean().optional(),
  // Last PDF page read in the in-app reader; older exports simply omit it.
  lastPage: z.number().int().positive().optional(),
  localId: z.string().optional(),
  remote: remoteSchema.optional(),
});
export type StudyItem = z.infer<typeof itemSchema>;
/** Page the in-app reader should open a PDF on: the remembered one, kept inside the document. */
export function resumePdfPage(item: Pick<StudyItem, "kind" | "lastPage">, pageCount?: number): number {
  if (item.kind !== "pdf") return 1;
  const page = item.lastPage ?? 1;
  return pageCount ? Math.min(Math.max(1, pageCount), page) : page;
}
export function telegramMessageLink(remote: StudyItem["remote"]): string | null {
  if (!remote || !Number.isSafeInteger(remote.messageId) || remote.messageId <= 0) return null;
  const channel = remote.channel.trim().replace(/^@/, "");
  if (/^-?\d+$/.test(channel)) {
    const id = channel.replace(/^-100/, "");
    return /^[1-9]\d*$/.test(id) ? `https://t.me/c/${id}/${remote.messageId}` : null;
  }
  return /^[a-zA-Z][a-zA-Z0-9_]{3,31}$/.test(channel)
    ? `https://t.me/${channel}/${remote.messageId}`
    : null;
}
/** One-tap Telegram shortcuts are reserved for PDFs with a validated message link. */
export function telegramPdfQuickOpen(item: Pick<StudyItem, "kind" | "size" | "remote">) {
  if (item.kind !== "pdf") return null;
  const href = telegramMessageLink(item.remote);
  if (!href) return null;
  return { href, icon: item.size <= PREVIEW_LIMIT ? "outline" as const : "filled" as const };
}
/** Choices offered instead of an in-memory preview for remote media above the preview limit. */
export function largeMediaOptions(
  item: Pick<StudyItem, "size" | "remote">,
  canSaveToDisk: boolean,
) {
  const large = Boolean(item.remote) && item.size > PREVIEW_LIMIT;
  return {
    large,
    telegramLink: large ? telegramMessageLink(item.remote) : null,
    saveToDisk: large && canSaveToDisk,
    memoryDownload: large && !canSaveToDisk && item.size <= MEMORY_DOWNLOAD_LIMIT,
  };
}
export const folderSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  parentId: z.string(),
  color: z.enum(["navy", "magenta", "emerald", "teal", "green", "blue"]).optional(),
  createdAt: z.number().nonnegative().optional(),
  /** Set on folders the user created inside My Space. */
  inMySpace: z.boolean().optional(),
});
export type StudyFolder = z.infer<typeof folderSchema>;
export type StudyFolderColor = NonNullable<StudyFolder["color"]>;
export const channelSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  username: z.string().default(""),
  private: z.boolean(),
  owned: z.boolean(),
  label: z.string().trim().max(80).optional(),
  channelTags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  order: z.number().int().nonnegative().optional(),
});
export type StudyChannel = z.infer<typeof channelSchema>;
export function channelDisplayName(channel: StudyChannel): string {
  return channel.label?.trim() || channel.name;
}
export function preserveChannelOrganization(current: StudyChannel | undefined, incoming: StudyChannel): StudyChannel {
  return { ...incoming,
    ...(current?.label !== undefined ? { label: current.label } : {}),
    ...(current?.channelTags !== undefined ? { channelTags: current.channelTags } : {}),
    ...(current?.order !== undefined ? { order: current.order } : {}),
  };
}
export function channelMatchesSource(channel: StudyChannel, source: string): boolean {
  return channel.id === source || Boolean(channel.username && channel.username.toLowerCase() === source.replace(/^@/, "").toLowerCase());
}
export function catalogChannels(catalog: StudyCatalog): (StudyChannel & { count: number })[] {
  const sources = [...catalog.channels];
  for (const item of catalog.items) {
    const source = item.remote?.channel;
    if (source && !sources.some((entry) => channelMatchesSource(entry, source)))
      sources.push({ id: source, name: source, username: "", private: /^-?\d+$/.test(source), owned: false });
  }
  return sources.toSorted((a, b) => (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER)).map((entry) => ({ ...entry, count: catalog.items.filter((item) => item.remote && channelMatchesSource(entry, item.remote.channel)).length }));
}
export function catalogDateRange(range: string, after: string, before: string, now = new Date()): { after: string; before: string } {
  if (range === "custom") return { after, before };
  if (!["today", "7", "30", "month"].includes(range)) return { after: "", before: "" };
  
  const start = new Date(now);
  if (range === "month") start.setDate(1);
  else if (range !== "today") start.setDate(start.getDate() - Number(range) + 1);
  return { after: scopedDateString11(start), before: scopedDateString11(now) };
}
export function filterChannels(
  channels: StudyChannel[],
  query: string,
  scope: string,
): StudyChannel[] {
  const text = query.trim().toLowerCase().replace(/^@/, "");
  return channels.filter(
    (channel) =>
      (!text || `${channel.name} ${channel.username} ${channel.label ?? ""} ${(channel.channelTags ?? []).join(" ")}`.toLowerCase().includes(text)) &&
      (scope === "all" ||
        (scope === "public" && !channel.private) ||
        (scope === "private" && channel.private) ||
        (scope === "own" && channel.owned)),
  );
}
export function resolveChannelSource(input: string, channels: StudyChannel[]): string {
  const source = channels.find((channel) => channel.id === input.trim());
  return source?.id ?? normalizeChannel(input);
}
export const catalogSchema = z.object({
  version: z.literal(1),
  items: z.array(itemSchema),
  folders: z.array(folderSchema),
  channels: z.array(channelSchema).default([]),
});
export type StudyCatalog = z.infer<typeof catalogSchema>;
export const emptyCatalog = (): StudyCatalog => ({
  version: 1,
  folders: [],
  items: [],
  channels: [],
});

/** Remove a source from this catalog only; preserve originals and local-file entries. */
export function removeCatalogChannel(catalog: StudyCatalog, source: StudyChannel): StudyCatalog {
  return {
    ...catalog,
    channels: catalog.channels.filter((entry) => !channelMatchesSource(source, entry.id) &&
      !(entry.username && channelMatchesSource(source, entry.username))),
    items: catalog.items.flatMap((item) => {
      if (!item.remote || !channelMatchesSource(source, item.remote.channel)) return [item];
      if (!item.localId) return [];
      const { remote: _remote, ...localItem } = item;
      return [localItem];
    }),
  };
}

export function parseStudyTags(value: string): string[] {
  const seen = new Set<string>();
  return value.split(/[;,]/).map((tag) => tag.trim()).filter((tag) => {
    const key = tag.toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function studyFolderTrail(catalog: StudyCatalog, id: string): StudyFolder[] {
  const byId = new Map(catalog.folders.map((folder) => [folder.id, folder]));
  const trail: StudyFolder[] = [];
  const visited = new Set<string>();
  let folder = byId.get(id);
  while (folder && !visited.has(folder.id)) {
    visited.add(folder.id);
    trail.unshift(folder);
    folder = folder.parentId ? byId.get(folder.parentId) : undefined;
  }
  return trail;
}

export function studyFolderPath(catalog: StudyCatalog, id: string): string {
  return studyFolderTrail(catalog, id).map((folder) => folder.name).join(" / ") || "Unfiled";
}

export function moveStudyFolder(catalog: StudyCatalog, id: string, parentId: string): StudyCatalog {
  const folder = catalog.folders.find((entry) => entry.id === id);
  if (!folder) throw new Error("This folder is no longer available.");
  if (parentId && !catalog.folders.some((entry) => entry.id === parentId))
    throw new Error("Choose an available parent folder.");
  if (parentId && studyFolderTrail(catalog, parentId).some((entry) => entry.id === id))
    throw new Error("A folder can't be moved inside itself or one of its subfolders.");
  if (catalog.folders.some((entry) => entry.id !== id && entry.parentId === parentId && entry.name.toLowerCase() === folder.name.toLowerCase()))
    throw new Error("A folder with that name already exists here.");
  return {
    ...catalog,
    folders: catalog.folders.map((entry) => entry.id === id ? { ...entry, parentId } : entry),
  };
}

/** Moves selected catalog entries without changing My Space membership or original files. */
export function moveStudyItems(
  catalog: StudyCatalog,
  itemIds: string[],
  folderId: string,
): StudyCatalog {
  const selectedIds = new Set(itemIds);
  if (folderId && !catalog.folders.some((folder) => folder.id === folderId))
    throw new Error("Choose an available destination folder.");
  if (!selectedIds.size) return catalog;
  return {
    ...catalog,
    items: catalog.items.map((item) =>
      selectedIds.has(item.id) ? { ...item, folderId } : item,
    ),
  };
}

export function renameStudyFolder(catalog: StudyCatalog, id: string, input: string): StudyCatalog {
  const folder = catalog.folders.find((entry) => entry.id === id);
  if (!folder) throw new Error("This folder is no longer available.");
  const name = input.trim();
  if (!name || name.length > 80) throw new Error("Enter a folder name of 1–80 characters.");
  if (catalog.folders.some((entry) => entry.id !== id && entry.parentId === folder.parentId && entry.name.toLowerCase() === name.toLowerCase()))
    throw new Error("A folder with that name already exists here.");
  return { ...catalog, folders: catalog.folders.map((entry) => entry.id === id ? { ...entry, name } : entry) };
}

export function localItemsInFolder(items: StudyItem[], catalog: StudyCatalog, folder: string): StudyItem[] {
  const folderId = catalog.folders.some((entry) => entry.id === folder) ? folder : "";
  return items.map((item) => ({ ...item, folderId }));
}

// My Space holds only what the user put there: files they added, and files they
// tagged. Removing a file is remembered (false), so a tag alone never brings it back.
export function isInMySpace(item: Pick<StudyItem, "inMySpace" | "tags">): boolean {
  if (item.inMySpace !== undefined) return item.inMySpace;
  return parseStudyTags(item.tags).length > 0;
}

export function itemsInMySpace(items: StudyItem[]): StudyItem[] {
  return items.filter(isInMySpace);
}

/** New tags from the user count as adding the file again after an earlier removal. */
export function retagStudyItem(item: StudyItem, tags: string): StudyItem {
  const before = parseStudyTags(item.tags).join("\n").toLowerCase();
  const after = parseStudyTags(tags);
  const readd = item.inMySpace === false && after.length > 0 && after.join("\n").toLowerCase() !== before;
  return { ...item, tags, inMySpace: readd ? undefined : item.inMySpace };
}

/**
 * Adds one or more tags to many files at once, keeping the tags each file already has.
 * Tagging follows the My Space rule above; folders and original files are untouched.
 */
export function tagStudyItems(catalog: StudyCatalog, ids: string[], tags: string): StudyCatalog {
  const added = parseStudyTags(tags);
  if (!added.length) return catalog;
  const wanted = new Set(ids);
  return {
    ...catalog,
    items: catalog.items.map((item) =>
      wanted.has(item.id)
        ? retagStudyItem(item, parseStudyTags([item.tags, ...added].join(",")).join(", "))
        : item,
    ),
  };
}

/** Folders shown in My Space: created there, or holding a My Space file, plus their parents. */
export function mySpaceFolderIds(catalog: StudyCatalog): Set<string> {
  const direct = new Set<string>();
  for (const folder of catalog.folders) if (folder.inMySpace === true) direct.add(folder.id);
  for (const item of catalog.items) if (item.folderId && isInMySpace(item)) direct.add(item.folderId);
  const ids = new Set<string>();
  for (const id of direct) for (const folder of studyFolderTrail(catalog, id)) ids.add(folder.id);
  return ids;
}

/** Adds selected files to My Space, keeping their folders and putting unfiled ones in General. */
export function addItemsToMySpace(
  catalog: StudyCatalog,
  itemIds: string[],
  newGeneralFolderId: string,
  destinationFolderId = "",
): StudyCatalog {
  const selectedIds = new Set(itemIds);
  const selectedItems = catalog.items.filter((item) => selectedIds.has(item.id));
  if (!selectedItems.length) return catalog;
  if (destinationFolderId && !catalog.folders.some((folder) => folder.id === destinationFolderId))
    throw new Error("Choose an available destination folder.");

  const spaceFolders = mySpaceFolderIds(catalog);
  const existingGeneral = catalog.folders.find(
    (folder) => folder.name.trim().toLowerCase() === "general" && spaceFolders.has(folder.id),
  );
  const needsGeneral = !destinationFolderId && selectedItems.some((item) => !item.folderId);
  const generalId = existingGeneral?.id ?? (needsGeneral ? newGeneralFolderId : "");
  const createGeneral = needsGeneral && !existingGeneral;
  if (createGeneral && catalog.folders.some((folder) => folder.id === newGeneralFolderId))
    throw new Error("This folder is no longer available.");

  return {
    ...catalog,
    folders: createGeneral
      ? [...catalog.folders, { id: generalId, name: "General", parentId: "", inMySpace: true }]
      : catalog.folders,
    items: catalog.items.map((item) =>
      selectedIds.has(item.id)
        ? { ...item, inMySpace: true, folderId: destinationFolderId || item.folderId || generalId }
        : item,
    ),
  };
}

/** Bookmarks also add a file to My Space, preserving its current folder or using General. */
/**
 * My Space shows files only inside folders: any My Space file without a folder is
 * placed in General (created when missing). Returns the same catalog when nothing is loose.
 */
export function fileLooseMySpaceItems(catalog: StudyCatalog, newGeneralFolderId: string): StudyCatalog {
  const loose = catalog.items.filter((item) => !item.folderId && isInMySpace(item)).map((item) => item.id);
  return loose.length ? addItemsToMySpace(catalog, loose, newGeneralFolderId) : catalog;
}

export function toggleStudyBookmark(
  catalog: StudyCatalog,
  itemId: string,
  newGeneralFolderId: string,
): StudyCatalog {
  const item = catalog.items.find((entry) => entry.id === itemId);
  if (!item) return catalog;
  const next = {
    ...catalog,
    items: catalog.items.map((entry) => entry.id === itemId ? { ...entry, starred: !entry.starred } : entry),
  };
  return item.starred ? next : addItemsToMySpace(next, [itemId], newGeneralFolderId);
}

/**
 * Adds an imported or restored catalog to the current one. Files already here keep
 * their folder, tags, notes, status and My Space choice; nothing is removed.
 */
export function mergeCatalogs(current: StudyCatalog, incoming: StudyCatalog): StudyCatalog {
  return {
    version: 1,
    channels: [
      ...new Map([...current.channels, ...incoming.channels.map((entry) => preserveChannelOrganization(current.channels.find((existing) => existing.id === entry.id), entry))].map((entry) => [entry.id, entry])).values(),
    ],
    items: mergeItems(current.items, incoming.items),
    folders: [
      ...new Map([...current.folders, ...incoming.folders].map((entry) => [entry.id, entry])).values(),
    ],
  };
}

export function mediaKind(name: string, mime = ""): MediaKind | null {
  if (/\.pdf$/i.test(name) || mime === "application/pdf") return "pdf";
  if (/\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(name) || mime.startsWith("image/")) return "image";
  if (/\.(mp4|webm|mkv|mov|m4v|avi)$/i.test(name) || mime.startsWith("video/")) return "video";
  if (/\.(mp3|m4a|aac|ogg|oga|opus|wav|flac)$/i.test(name) || mime.startsWith("audio/")) return "audio";
  if (/\.(docx?|pptx?|xlsx?|txt|epub)$/i.test(name)) return "document";
  return null;
}

export function normalizeChannel(input: string): string {
  const text = input.trim();
  const match = /^(?:https?:\/\/)?t\.me\/(?:s\/)?([a-zA-Z][a-zA-Z0-9_]{3,31})\/?$/.exec(text);
  const result = match?.[1] ?? text.replace(/^@/, "");
  if (!/^[a-zA-Z][a-zA-Z0-9_]{3,31}$/.test(result))
    throw new Error(
      "Enter a public channel username or t.me/channel link, not a message or invite link.",
    );
  return result;
}

export function filterStudyItems(
  items: StudyItem[],
  filters: {
    query: string;
    kind: string;
    folder: string;
    sort: string;
    minMB: string;
    maxMB: string;
    after: string;
    before: string;
    tag?: string;
    source?: string;
    channels?: StudyChannel[];
    /** "downloaded" keeps only items listed in `downloaded`. */
    saved?: string;
    downloaded?: ReadonlySet<string>;
  },
): StudyItem[] {
  const tag = filters.tag?.trim().toLowerCase() ?? "";
  const min = filters.minMB ? Number(filters.minMB) * 1024 ** 2 : 0;
  const max = filters.maxMB ? Number(filters.maxMB) * 1024 ** 2 : Infinity;
  let bounds;
  try { bounds = syncDateBounds(filters); } catch { return []; }
  const result = items.filter(
    (item) =>
      matchesStudyKeywords(`${item.name} ${item.caption} ${item.tags}`, filters.query) &&
      (!tag || parseStudyTags(item.tags).some((entry) => entry.toLowerCase() === tag)) &&
      (filters.kind === "all" || item.kind === filters.kind) &&
      (filters.folder === "all" ||
        (filters.folder === "starred" ? item.starred : item.folderId === filters.folder)) &&
      item.size >= min &&
      item.size <= max &&
      item.date >= bounds.start &&
      item.date < bounds.end &&
      (filters.saved !== "downloaded" || Boolean(filters.downloaded?.has(item.id))) &&
      (!filters.source || filters.source === "all" || (filters.source === "local" ? !item.remote :
        Boolean(item.remote && (item.remote.channel === filters.source || filters.channels?.some((channel) => channelMatchesSource(channel, filters.source ?? "") && channelMatchesSource(channel, item.remote?.channel ?? "")))))),
  );
  if (filters.sort === "name")
    return result.toSorted((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  if (filters.sort === "newest") return result.toSorted((a, b) => b.date - a.date);
  if (filters.sort === "largest") return result.toSorted((a, b) => b.size - a.size);
  return result;
}

export function reorderItem(
  items: StudyItem[],
  id: string,
  direction: -1 | 1,
  visibleIds: string[],
): StudyItem[] {
  const index = visibleIds.indexOf(id);
  const other = visibleIds[index + direction];
  if (index < 0 || !other) return items;
  const a = items.findIndex((item) => item.id === id);
  const b = items.findIndex((item) => item.id === other);
  const first = items[a];
  const second = items[b];
  if (!first || !second) return items;
  const next = [...items];
  next[a] = second;
  next[b] = first;
  return next;
}

export function mergeItems(current: StudyItem[], incoming: StudyItem[]): StudyItem[] {
  const byId = new Map(current.map((item) => [item.id, item]));
  for (const item of incoming) {
    const old = byId.get(item.id);
    byId.set(
      item.id,
      old
        ? {
            ...item,
            folderId: old.folderId,
            tags: old.tags,
            notes: old.notes,
            status: old.status,
            starred: old.starred,
            inMySpace: old.inMySpace ?? item.inMySpace,
            ...(old.lastPage ? { lastPage: old.lastPage } : {}),
          }
        : item,
    );
  }
  return [...byId.values()];
}

export interface ChannelScanPage<T> {
  items: T[];
  nextOffset: number;
  exhausted: boolean;
}

export async function scanChannelPages<T>({
  startOffset,
  all,
  signal,
  fetchPage,
  onPage,
}: {
  startOffset: number;
  all: boolean;
  signal: AbortSignal;
  fetchPage: (offset: number) => Promise<ChannelScanPage<T>>;
  onPage?: (page: ChannelScanPage<T>) => void;
}): Promise<ChannelScanPage<T> & { pages: number }> {
  let offset = startOffset;
  let pages = 0;
  const items: T[] = [];
  let exhausted = false;
  do {
    if (signal.aborted) throw new Error("Scan stopped. Previously saved items are unchanged.");
    const page = await fetchPage(offset);
    if (!page.exhausted && page.nextOffset === offset)
      throw new Error("Telegram returned the same scan page. Stop and retry later.");
    items.push(...page.items);
    offset = page.nextOffset;
    exhausted = page.exhausted;
    pages++;
    onPage?.(page);
    if (!all) break;
  } while (!exhausted);
  return { items, nextOffset: offset, exhausted, pages };
}

export function canUpload(size: number): boolean {
  return size > 0 && size <= UPLOAD_LIMIT;
}

function scopedNormalize10(value: string) { return value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim(); }
function scopedDateString11(date: Date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; }
