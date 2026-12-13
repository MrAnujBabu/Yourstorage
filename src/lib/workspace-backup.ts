import { z } from "zod";
import { catalogSchema, type StudyCatalog } from "@/lib/study-library";

// A workspace backup is the study catalog (names, folders, tags, notes, My Space,
// channels) as one small JSON document in the user's own Telegram Saved Messages.
// It never holds file bytes, API details or a Telegram login.
export const BACKUP_TAG = "#studywithanuj_backup";
export const BACKUP_KEEP = 3;
export const BACKUP_MAX_BYTES = 10 * 1024 ** 2;
/** Automatic backups wait for a quiet minute and run at most every ten minutes. */
export const AUTO_BACKUP_QUIET_MS = 60_000;
export const AUTO_BACKUP_MIN_INTERVAL_MS = 10 * 60_000;

const BACKUP_NAME = /^studywithanuj-backup-\d{8}-\d{6}\.json$/;
const two = (value: number) => String(value).padStart(2, "0");

export function backupFileName(now: Date): string {
  const day = `${now.getUTCFullYear()}${two(now.getUTCMonth() + 1)}${two(now.getUTCDate())}`;
  const time = `${two(now.getUTCHours())}${two(now.getUTCMinutes())}${two(now.getUTCSeconds())}`;
  return `studywithanuj-backup-${day}-${time}.json`;
}

export function isBackupFileName(name: unknown): name is string {
  return typeof name === "string" && BACKUP_NAME.test(name);
}

export function backupCaption(catalog: StudyCatalog, now: Date): string {
  return `${BACKUP_TAG} · ${catalog.items.length} files · ${catalog.folders.length} folders · ${now.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

const envelopeSchema = z.object({
  app: z.literal("studywithanuj"),
  kind: z.literal("workspace-backup"),
  version: z.literal(1),
  createdAt: z.number(),
  catalog: catalogSchema,
});

/** Parsing through the catalog schema drops every field that is not catalog metadata. */
export function serializeBackup(catalog: StudyCatalog, now: number): string {
  return JSON.stringify({
    app: "studywithanuj",
    kind: "workspace-backup",
    version: 1,
    createdAt: now,
    catalog: catalogSchema.parse(catalog),
  });
}

/** Reads a backup document, or a plain exported catalog, and rejects anything else. */
export function parseBackup(text: string): { catalog: StudyCatalog; createdAt: number | null } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("This backup could not be read.");
  }
  const envelope = envelopeSchema.safeParse(data);
  if (envelope.success)
    return { catalog: envelope.data.catalog, createdAt: envelope.data.createdAt };
  const plain = catalogSchema.safeParse(data);
  if (plain.success) return { catalog: plain.data, createdAt: null };
  throw new Error("This backup could not be read.");
}

export function isCatalogEmpty(catalog: StudyCatalog): boolean {
  return !catalog.items.length && !catalog.folders.length && !catalog.channels.length;
}

/** A short stable signature of the catalog, used only to skip unchanged backups. */
export function catalogFingerprint(catalog: StudyCatalog): string {
  const text = JSON.stringify(catalogSchema.parse(catalog));
  let a = 0x811c9dc5;
  let b = 0x1b873593;
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);
    a = Math.imul(a ^ code, 0x01000193);
    b = Math.imul(b ^ code, 0x85ebca6b) + index;
  }
  return `${text.length.toString(36)}-${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`;
}

export interface BackupRef {
  messageId: number;
  date: number;
  name: string;
  size: number;
}

function newestFirst(list: BackupRef[]): BackupRef[] {
  return [...list].toSorted((a, b) => b.date - a.date || b.messageId - a.messageId);
}

export function newestBackup(list: BackupRef[]): BackupRef | null {
  return newestFirst(list)[0] ?? null;
}

/** Message IDs of the app's own older backups; the newest `keep` are never listed. */
export function backupsToPrune(list: BackupRef[], keep = BACKUP_KEEP): number[] {
  return newestFirst(list.filter((entry) => isBackupFileName(entry.name)))
    .slice(Math.max(1, keep))
    .map((entry) => entry.messageId);
}

export const backupStateSchema = z.object({
  /** null until the user chooses; automatic backup is never on without their tap. */
  auto: z.boolean().nullable().default(null),
  lastAt: z.number().nonnegative().default(0),
  lastFingerprint: z.string().default(""),
  lastItems: z.number().nonnegative().default(0),
  /** Device export of the catalog; optional so older saved settings stay readable. */
  lastExportAt: z.number().nonnegative().optional(),
  lastExportFingerprint: z.string().optional(),
  /** Earliest time the gentle backup reminder may appear again. */
  remindAt: z.number().nonnegative().optional(),
});
export type BackupState = z.infer<typeof backupStateSchema>;
export const emptyBackupState = (): BackupState => ({
  auto: null,
  lastAt: 0,
  lastFingerprint: "",
  lastItems: 0,
});

export const BACKUP_REMINDER_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * A gentle reminder, never an automatic backup: shown only when the catalog has
 * details that neither the last Telegram backup nor the last export contains,
 * and the waiting time since the last backup, export or "Later" has passed.
 */
export function backupReminderDue(input: {
  state: BackupState;
  empty: boolean;
  fingerprint: string;
  now: number;
}): boolean {
  const { state } = input;
  if (input.empty || !input.fingerprint || state.remindAt === undefined) return false;
  if (input.fingerprint === state.lastFingerprint) return false;
  if (input.fingerprint === state.lastExportFingerprint) return false;
  return input.now >= state.remindAt;
}

/** Milliseconds until the next automatic backup, or null when none is due. */
export function autoBackupWait(input: {
  auto: boolean | null;
  connected: boolean;
  busy: boolean;
  empty: boolean;
  fingerprint: string;
  lastFingerprint: string;
  lastAt: number;
  changedAt: number;
  now: number;
}): number | null {
  if (input.auto !== true || !input.connected || input.busy || input.empty) return null;
  if (!input.fingerprint || input.fingerprint === input.lastFingerprint) return null;
  return Math.max(
    0,
    input.changedAt + AUTO_BACKUP_QUIET_MS - input.now,
    input.lastAt + AUTO_BACKUP_MIN_INTERVAL_MS - input.now,
  );
}
