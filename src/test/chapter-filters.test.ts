import { describe, expect, it } from "vitest";
import { filterStudyItems, matchesChannelSync, matchesStudyKeywords, type StudyItem } from "@/lib/study-library";

const channel = { id: "-100123456", name: "Tarun Sir Vedantu", username: "tarun_sir_vedantu", private: false, owned: false };
const base = { query: "Molecular Basis of Inheritance practice sheet", kind: "pdf", folder: "all", sort: "custom", minMB: "", maxMB: "", after: "", before: "", source: channel.id, channels: [channel] };
const make = (id: string, patch: Partial<StudyItem> = {}): StudyItem => ({ id, name: "Molecular_Basis_of_Inheritance.pdf", caption: "Practice sheet", kind: "pdf", size: 2 * 1024 ** 2, date: new Date("2026-12-12T12:00:00").getTime(), folderId: "biology", tags: "revision", notes: "", status: "not-started", starred: false, remote: { channel: channel.id, messageId: 1, protected: false }, ...patch });
const rows = [make("filename"), make("caption", { name: "Sheet-02.pdf", caption: "PRACTICE SHEETS\nMolecular Basis of\nInheritance", remote: { channel: "@TARUN_SIR_VEDANTU", messageId: 2, protected: false } }), make("notes", { caption: "Lecture notes" }), make("other-chapter", { name: "Cell_cycle_practice_sheet.pdf", caption: "" }), make("other-source", { remote: { channel: "physics_notes", messageId: 3, protected: false } }), make("video", { kind: "video" })];

describe("chapter and resource dynamic filters", () => {
  it("finds Molecular Basis of Inheritance practice sheets across filename/caption separators and source aliases", () => {
    expect(filterStudyItems(rows, base).map((row) => row.id)).toEqual(["filename", "caption"]);
  });
  it("keeps notes separate when practice sheet is requested and returns all chapter PDFs when it is omitted", () => {
    expect(filterStudyItems(rows, { ...base, query: "Molecular Basis of Inheritance" }).map((row) => row.id)).toEqual(["filename", "caption", "notes"]);
    expect(matchesStudyKeywords("Molecular Basis of Inheritance notes", base.query)).toBe(false);
  });
  it("uses the same metadata keyword matching before channel scan merging", () => {
    const filters = { query: base.query, kind: "pdf", after: "", before: "" };
    expect(rows.filter((row) => matchesChannelSync(row, filters)).map((row) => row.id)).toEqual(["filename", "caption", "other-source"]);
    expect(matchesChannelSync(make("too-old", { date: new Date("2026-12-11T23:59:59").getTime() }), { ...filters, after: "2026-12-12", before: "2026-12-12" })).toBe(false);
  });
  it("combines chapter with date, folder, tag and inclusive file-size bounds", () => {
    const filtered = { ...base, folder: "biology", tag: "revision", minMB: "2", maxMB: "2", after: "2026-12-12", before: "2026-12-12" };
    const variants = [make("valid"), make("wrong-folder", { folderId: "physics" }), make("wrong-tag", { tags: "lecture" }), make("too-small", { size: 2 * 1024 ** 2 - 1 }), make("too-big", { size: 2 * 1024 ** 2 + 1 }), make("before", { date: new Date("2026-12-11T23:59:59").getTime() }), make("after", { date: new Date("2026-12-13T00:00:00").getTime() })];
    expect(filterStudyItems(variants, filtered).map((row) => row.id)).toEqual(["valid"]);
  });
  it("matches case, hyphens, repeated spaces and word order without requiring an exact phrase", () => {
    expect(matchesStudyKeywords("Practice-Sheet Molecular_Basis_of_Inheritance.pdf", "  inheritance MOLECULAR basis of practice sheet  ")).toBe(true);
    expect(matchesStudyKeywords("Molecular Basis notes", "Molecular Basis of Inheritance")).toBe(false);
    expect(matchesStudyKeywords("anything", "")).toBe(true);
  });
});