import { downloadBlob } from "./deliver-file";
import { isNativeApp } from "./native-file-open";

/** Device-local export; no Google credentials or library contents are sent to a server. */
export async function deliverLibrarySpreadsheet(blob: Blob, filename: string, openAfter: boolean): Promise<{ location: string; openFailed: boolean }> {
  if (!isNativeApp()) { downloadBlob(blob, filename); return { location: "Downloads", openFailed: false }; }
  const [{ Filesystem, Directory }, { FileOpener }] = await Promise.all([import("@capacitor/filesystem"), import("@capacitor-community/file-opener")]);
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("error", () => reject(new Error("Could not prepare the spreadsheet.")));
    reader.addEventListener("load", () => { const value = reader.result; if (typeof value !== "string") reject(new Error("Could not prepare the spreadsheet.")); else resolve(value.slice(value.indexOf(",") + 1)); });
    reader.readAsDataURL(blob);
  });
  const path = `Studywithanuj/${filename}`;
  const result = await Filesystem.writeFile({ path, data: base64, directory: Directory.Documents, recursive: true });
  let openFailed = false;
  if (openAfter) try { await FileOpener.open({ filePath: result.uri, contentType: blob.type, openWithDefault: false }); } catch { openFailed = true; }
  return { location: `Documents/${path}`, openFailed };
}
