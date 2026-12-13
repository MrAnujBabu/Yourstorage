import { describe, expect, it } from "vitest";
import { Workbook } from "exceljs";
import { createLibrarySpreadsheet, defaultSpreadsheetPreferences, selectSpreadsheetItems, type SpreadsheetPreferences } from "@/lib/library-spreadsheet";
import { type StudyCatalog, type StudyItem } from "@/lib/study-library";
const base: StudyItem = { id: "one", name: "Botany.pdf", kind: "pdf", size: 1024, date: 0, caption: "Cell biology", folderId: "folder", tags: "NEET", notes: "Revise cell", status: "in-progress", starred: true, remote: { channel: "biology", messageId: 42, protected: false } };
const items: StudyItem[] = [base, { ...base, id: "two", name: "Physics.pdf", remote: { channel: "physics", messageId: 43, protected: false } }, { ...base, id: "three", name: "Voice.ogg", kind: "audio" }];
const catalog: StudyCatalog = { version: 1, items, folders: [{ id: "folder", name: "NEET", parentId: "" }], channels: [{ id: "biology", name: "Biology Notes", username: "biology", private: false, owned: false }, { id: "physics", name: "Physics Notes", username: "physics", private: false, owned: false }] };
const downloaded = new Set(["one"]);
const preferences: SpreadsheetPreferences = { ...defaultSpreadsheetPreferences, scope: "all" };
describe("Library spreadsheet export rules", () => {
  it("exports only selected files when requested, never an unrelated file", () => { expect(selectSpreadsheetItems(catalog, items, ["one"], downloaded, { ...preferences, scope: "selected" }).map((item) => item.id)).toEqual(["one"]); });
  it("combines channel, PDF type and content search", () => { expect(selectSpreadsheetItems(catalog, items, [], downloaded, { ...preferences, channel: "biology", kind: "pdf", query: "Cell" }).map((item) => item.id)).toEqual(["one"]); });
  it("exports all files independently of visible results", () => { expect(selectSpreadsheetItems(catalog, [base], [], downloaded, preferences)).toHaveLength(3); });
  it("exports current filtered results rather than a visible page", () => { expect(selectSpreadsheetItems(catalog, [items[1]!, items[2]!], [], downloaded, { ...preferences, scope: "filtered" }).map((item) => item.id)).toEqual(["two", "three"]); });
  it("restricts downloaded scope to saved copies", () => { expect(selectSpreadsheetItems(catalog, items, [], downloaded, { ...preferences, scope: "downloaded" }).map((item) => item.id)).toEqual(["one"]); });
  it("produces an XLSX with complete data and clickable View Notes Telegram hyperlinks", async () => {
    const blob = await createLibrarySpreadsheet(catalog, [base], downloaded, preferences, new Date("2026-12-13T00:00:00Z"));
    const bytes = await new Promise<ArrayBuffer>((resolve, reject) => { const reader = new FileReader(); reader.addEventListener("load", () => { if (reader.result instanceof ArrayBuffer) resolve(reader.result); else reject(new Error("Expected bytes")); }); reader.addEventListener("error", reject); reader.readAsArrayBuffer(blob); });
    const workbook = new Workbook(); await workbook.xlsx.load(bytes);
    const sheet = workbook.getWorksheet("My Library");
    expect(workbook.worksheets.map((worksheet) => worksheet.name)).toEqual(["Summary", "My Library"]);
    expect(sheet?.getCell("D6").value).toBe("Biology Notes");
    expect(sheet?.getCell("N6").value).toBe("Revise cell");
    expect(sheet?.getCell("R6").value).toMatchObject({ text: "View Notes", hyperlink: "https://t.me/biology/42" });
    expect(sheet?.getCell("I6").value).toBe("Yes");
    expect(sheet?.columnCount).toBe(20);
    expect(sheet?.views[0]).toMatchObject({ state: "frozen", ySplit: 5 });
  });
});
