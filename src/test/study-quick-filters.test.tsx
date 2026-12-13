import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StudyQuickFilters } from "@/components/study-quick-filters";
import { quickLibraryFilterCount, studySearchDefaults } from "@/lib/study-search";
import { loadLibraryFiltersExpanded, saveLibraryFiltersExpanded } from "@/lib/local-pdf-store";

beforeEach(() => window.localStorage.clear());
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("My Library filter preference", () => {
  it("defaults to expanded without a saved preference", () => {
    expect(loadLibraryFiltersExpanded()).toBe(true);
  });
  it("remembers both collapsed and expanded choices", () => {
    saveLibraryFiltersExpanded(false);
    expect(loadLibraryFiltersExpanded()).toBe(false);
    saveLibraryFiltersExpanded(true);
    expect(loadLibraryFiltersExpanded()).toBe(true);
  });
  it("keeps working when browser storage is blocked", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    expect(loadLibraryFiltersExpanded()).toBe(true);
    expect(() => saveLibraryFiltersExpanded(false)).not.toThrow();
    render(<StudyQuickFilters activeCount={0}><input aria-label="Test filter" /></StudyQuickFilters>);
    fireEvent.click(screen.getByRole("button", { name: "Filters" }));
    expect(screen.getByRole("button", { name: "Filters" })).toHaveAttribute("aria-expanded", "false");
  });
  it("restores collapsed state after remount without clearing filter values", () => {
    const { unmount } = render(<StudyQuickFilters activeCount={2}><input aria-label="Test filter" defaultValue="pdf" /></StudyQuickFilters>);
    fireEvent.click(screen.getByRole("button", { name: "Filters" }));
    expect(screen.getByRole("button", { name: "Filters (2)" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByLabelText("Test filter")).toHaveValue("pdf");
    unmount();
    render(<StudyQuickFilters activeCount={2}><input aria-label="Test filter" defaultValue="pdf" /></StudyQuickFilters>);
    expect(screen.getByRole("button", { name: "Filters (2)" })).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(screen.getByRole("button", { name: "Filters (2)" }));
    expect(screen.getByRole("button", { name: "Filters" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByLabelText("Test filter")).toHaveValue("pdf");
    expect(loadLibraryFiltersExpanded()).toBe(true);
  });
});

describe("Six quick-filter group count", () => {
  it("counts no defaults", () => { expect(quickLibraryFilterCount(studySearchDefaults)).toBe(0); });
  it.each([
    { source: "local" }, { kind: "pdf" }, { range: "7" },
    { folder: "biology" }, { folder: "" }, { tag: "Revision" },
    { minMB: "10", maxMB: "50" },
  ])("counts each active group once: %j", (filter) => {
    expect(quickLibraryFilterCount({ ...studySearchDefaults, ...filter })).toBe(1);
  });
  it("counts six groups and excludes search, sort, view and pagination", () => {
    const filters = { ...studySearchDefaults, q: "notes", sort: "largest", view: "list", page: 3 };
    expect(quickLibraryFilterCount(filters)).toBe(0);
    expect(quickLibraryFilterCount({ ...filters, source: "local", kind: "pdf", range: "30", folder: "biology", tag: "Revision", minMB: "10", maxMB: "50" })).toBe(6);
  });
});