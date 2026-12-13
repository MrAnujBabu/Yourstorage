export interface PdfReaderChoice { id: string; name: string }
export function validatePdfReader(value: unknown): PdfReaderChoice | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  if (typeof item["id"] !== "string" || !/^[a-zA-Z][\w.]*(?:\/[a-zA-Z.][\w.$]*)$/.test(item["id"]) || item["id"].length > 300 || typeof item["name"] !== "string") return null;
  const name = item["name"].trim().slice(0, 100);
  return name ? { id: item["id"], name } : null;
}
export function selectedPdfReader(saved: PdfReaderChoice | null, forceChooser: boolean, kind: "pdf" | "image"): PdfReaderChoice | null {
  return kind === "pdf" && !forceChooser ? saved : null;
}
export async function nativePdfReaders(): Promise<PdfReaderChoice[]> {
  const { registerPlugin } = await import("@capacitor/core");
  const plugin = registerPlugin<{ listReaders(): Promise<{ readers: unknown[] }> }>("StudyPdfReader");
  const result = await plugin.listReaders();
  return result.readers.map(validatePdfReader).filter((item): item is PdfReaderChoice => item !== null);
}
export async function openWithSavedPdfReader(reader: PdfReaderChoice, filePath: string): Promise<void> {
  const { registerPlugin } = await import("@capacitor/core");
  const plugin = registerPlugin<{ open(options: { readerId: string; filePath: string }): Promise<void> }>("StudyPdfReader");
  try { await plugin.open({ readerId: reader.id, filePath }); }
  catch { throw new Error("Saved PDF reader is unavailable or could not open this file. Change or remove it in Settings."); }
}
