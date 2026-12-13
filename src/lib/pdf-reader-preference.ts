export interface PdfReaderChoice { id: string; name: string }
export function validatePdfReader(value: unknown): PdfReaderChoice | null {
  if (!value || typeof value !== "object") return null;
  if (!("id" in value) || !("name" in value)) return null;
  const item = value;
  if (typeof item["id"] !== "string" || !/^[a-zA-Z][\w.]*(?:\/[a-zA-Z.][\w.$]*)$/.test(item["id"]) || item["id"].length > 300 || typeof item["name"] !== "string") return null;
  const name = item["name"].trim().slice(0, 100);
  return name ? { id: item["id"], name } : null;
}
export function selectedPdfReader(saved: PdfReaderChoice | null, forceChooser: boolean, kind: "pdf" | "image"): PdfReaderChoice | null {
  return (kind === "pdf" || kind === "image") && !forceChooser ? saved : null;
}
export async function nativePdfReaders(kind: "pdf" | "image" = "pdf"): Promise<PdfReaderChoice[]> {
  const { registerPlugin } = await import("@capacitor/core");
  const plugin = registerPlugin<{ listReaders(options: { kind: "pdf" | "image" }): Promise<{ readers: unknown[] }>  }>("StudyPdfReader");
  const result = await plugin.listReaders({ kind });
  return result.readers.map(validatePdfReader).filter((item): item is PdfReaderChoice => item !== null);
}
export async function openWithSavedPdfReader(reader: PdfReaderChoice, filePath: string, kind: "pdf" | "image" = "pdf", mimeType = "application/pdf"): Promise<void> {
  const { registerPlugin } = await import("@capacitor/core");
  const plugin = registerPlugin<{ open(options: { readerId: string; filePath: string; kind: "pdf" | "image"; mimeType: string }): Promise<void> }>("StudyPdfReader");
  try { await plugin.open({ readerId: reader.id, filePath, kind, mimeType }); }
  catch { throw new Error("Saved file viewer is unavailable or could not open this file. Change or remove it in Settings."); }
}
