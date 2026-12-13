import { z } from "zod";
import { channelMatchesSource, telegramMessageLink, type StudyCatalog, type StudyItem } from "./study-library";

export const spreadsheetPreferencesSchema = z.object({
  name: z.string().trim().min(1).max(80).default("Studywithanuj My Library"),
  scope: z.enum(["all", "filtered", "selected", "downloaded"]).default("filtered"),
  channel: z.string().default("all"),
  kind: z.enum(["all", "pdf", "image", "video", "audio", "document"]).default("all"),
  query: z.string().max(200).default(""),
  openAfter: z.boolean().default(true),
});
export type SpreadsheetPreferences = z.infer<typeof spreadsheetPreferencesSchema>;
export const spreadsheetPreferenceKey = "studywithanuj-library-spreadsheet-v1";
export const defaultSpreadsheetPreferences = spreadsheetPreferencesSchema.parse({});

export function selectSpreadsheetItems(catalog: StudyCatalog, filtered: StudyItem[], selected: string[], downloaded: ReadonlySet<string>, preferences: SpreadsheetPreferences): StudyItem[] {
  const base = preferences.scope === "filtered" ? filtered : preferences.scope === "selected" ? catalog.items.filter((item) => selected.includes(item.id)) : catalog.items;
  if (preferences.scope === "selected") return base;
  return base.filter((item) => (preferences.scope !== "downloaded" || downloaded.has(item.id)) &&
    (preferences.channel === "all" || (preferences.channel === "local" ? !item.remote : Boolean(item.remote && (catalog.channels.find((channel) => channelMatchesSource(channel, preferences.channel)) ? catalog.channels.some((channel) => channelMatchesSource(channel, preferences.channel) && channelMatchesSource(channel, item.remote?.channel ?? "")) : item.remote.channel === preferences.channel)))) &&
    (preferences.kind === "all" || item.kind === preferences.kind) &&
    (!preferences.query || `${item.name} ${item.caption} ${item.tags} ${item.notes}`.toLocaleLowerCase().includes(preferences.query.toLocaleLowerCase())));
}

export async function createLibrarySpreadsheet(catalog: StudyCatalog, items: StudyItem[], downloaded: ReadonlySet<string>, preferences: SpreadsheetPreferences, now = new Date()): Promise<Blob> {
  const { Workbook } = await import("exceljs");
  const workbook = new Workbook();
  workbook.creator = "Studywithanuj";
  workbook.created = now;
  const summary = workbook.addWorksheet("Summary");
  summary.columns = [{ width: 30 }, { width: 60 }];
  summary.addRows([[preferences.name], ["Exported on", now.toISOString()], ["Files", items.length], ["Total size (MB)", items.reduce((total, item) => total + item.size, 0) / 1024 ** 2], ["Scope", preferences.scope], ["Channel", preferences.channel === "all" ? "All channels" : preferences.channel === "local" ? "Local files" : catalog.channels.find((channel) => channel.id === preferences.channel)?.name ?? "Telegram channel"], ["Content type", preferences.kind], ["Content search", preferences.query], ["Downloaded", items.filter((item) => downloaded.has(item.id)).length], ["Privacy", "Metadata only. No file bytes or login details."], [], ["Channel", "Files"]]);
  const counts = new Map<string, number>();
  const sourceName = (item: StudyItem) => !item.remote ? "Local files" : catalog.channels.find((channel) => channelMatchesSource(channel, item.remote?.channel ?? ""))?.name ?? "Telegram channel";
  for (const item of items) counts.set(sourceName(item), (counts.get(sourceName(item)) ?? 0) + 1);
  for (const row of counts) summary.addRow(row);
  const sheet = workbook.addWorksheet("My Library", { views: [{ state: "frozen", ySplit: 5 }] });
  const headers = ["Index", "File Name", "Type", "Channel", "Folder", "Size (MB)", "Size (Bytes)", "Modified On", "Downloaded", "Study Status", "Starred", "My Space", "Tags / Chapters", "Notes", "Caption", "Source", "Telegram Message ID", "Telegram Link", "Last PDF Page", "Library ID", "Telegram URL"];
  sheet.columns = headers.map((header) => ({ width: header === "File Name" || header === "Notes" || header === "Caption" ? 42 : 22 }));
  sheet.mergeCells("A1:U1");
  sheet.getCell("A1").value = preferences.name;
  sheet.getCell("A1").font = { size: 18, bold: true, color: { argb: "FF17365D" } };
  sheet.addRow(["Exported on", now.toISOString()]);
  sheet.addRow(["Files", items.length]);
  sheet.addRow([]);
  sheet.addRow(headers);
  const folderPath = (id: string) => {
    const parts: string[] = [];
    const seen = new Set<string>();
    let current = id;
    while (current && !seen.has(current)) { seen.add(current); const folder = catalog.folders.find((entry) => entry.id === current); if (!folder) break; parts.unshift(folder.name); current = folder.parentId; }
    return parts.join(" / ");
  };
  items.forEach((item, index) => {
    const link = telegramMessageLink(item.remote);
    const row = sheet.addRow([index + 1, item.name, item.kind.toUpperCase(), sourceName(item), folderPath(item.folderId), item.size / 1024 ** 2, item.size, new Date(item.date).toISOString(), downloaded.has(item.id) ? "Yes" : "No", item.status, item.starred ? "Yes" : "No", item.inMySpace ? "Yes" : "No", item.tags, item.notes, item.caption, item.remote ? "Telegram" : "Local", item.remote?.messageId ?? "", link ? { text: "View Notes", hyperlink: link, tooltip: "Open original Telegram message" } : "", item.kind === "pdf" ? item.lastPage ?? "" : "", item.id, link ?? ""]);
    row.alignment = { vertical: "top", wrapText: true };
    row.getCell(6).numFmt = "0.00";
    if (link) row.getCell(18).font = { color: { argb: "FF0563C1" }, underline: true };
  });
  sheet.autoFilter = { from: "A5", to: `U${Math.max(5, items.length + 5)}` };
  for (const worksheet of [sheet, summary]) {
    const header = worksheet.getRow(worksheet === sheet ? 5 : 1);
    header.font = { bold: true, color: { argb: "FFFFFFFF" } };
    header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF17365D" } };
    header.height = 26;
  }
  const buffer = await workbook.xlsx.writeBuffer();
  return new Blob([new Uint8Array(buffer)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

export function spreadsheetFileName(name: string, now = new Date()): string {
  const safe = name.replace(/[<>:"/\\|?*]/g, "_").split("").filter((character) => character.charCodeAt(0) >= 32).join("").replace(/^\.+/, "").trim().slice(0, 80) || "My Library";
  return `${safe}-${now.toISOString().replace(/[:.]/g, "-")}.xlsx`;
}
