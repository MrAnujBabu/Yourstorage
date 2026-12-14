import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StudyFileEntry } from "@/components/study-file-entry";
import { PREVIEW_LIMIT, type StudyItem } from "@/lib/study-library";

afterEach(cleanup);

function renderEntry(overrides: Partial<StudyItem> = {}, offline = false, grid = true) {
  const item: StudyItem = {
    id: "pdf-1",
    name: "Plant respiration.pdf",
    kind: "pdf",
    size: PREVIEW_LIMIT,
    date: Date.UTC(2026, 11, 12),
    caption: "",
    folderId: "",
    tags: "",
    notes: "",
    status: "not-started",
    starred: false,
    remote: { channel: "biology_notes", messageId: 42, protected: false },
    ...overrides,
  };

  const onSelect = vi.fn();
  const view = render(
    <StudyFileEntry
      item={item}
      grid={grid}
      selected={false}
      disabled={false}
      offline={offline}
      draggable={false}
      canUp={false}
      canDown={false}
      onSelect={onSelect}
      onOpen={vi.fn()}
      onPreview={vi.fn()}
      onDownload={vi.fn()}
      onPrepareForLovable={vi.fn()}
      onOrganize={vi.fn()}
      onToggleMySpace={vi.fn()}
      inMySpace={false}
      onStar={vi.fn()}
      onMove={vi.fn()}
      onRemove={vi.fn()}
      onCopy={vi.fn()}
      onDrop={vi.fn()}
    />,
  );
  return { ...view, onSelect };
}

describe("File selection", () => {
  it.each([true, false])("selects a file directly in %s view without opening the long menu", (grid) => {
    const view = renderEntry({}, false, grid);
    const select = screen.getByRole("button", { name: "Select Plant respiration.pdf" });
    expect(select).toHaveAttribute("aria-pressed", "false");
    select.click();
    expect(view.onSelect).toHaveBeenCalledOnce();
  });
});

describe("Telegram PDF shortcuts in file cards", () => {
  it("shows the supplied outline icon through 100 MiB with a direct Telegram link", () => {
    renderEntry();
    const shortcut = screen.getByRole("link", { name: "Open Plant respiration.pdf in Telegram" });
    expect(shortcut).toHaveAttribute("href", "https://t.me/biology_notes/42");
    expect(shortcut).toHaveAttribute("target", "_blank");
    expect(shortcut.querySelector('[data-telegram-pdf-icon="outline"]')).toBeInTheDocument();
  });

  it("shows the supplied filled icon above 100 MiB", () => {
    renderEntry({ size: PREVIEW_LIMIT + 1 });
    const shortcut = screen.getByRole("link", { name: "Open Plant respiration.pdf in Telegram" });
    expect(shortcut).toHaveAttribute("href", "https://t.me/biology_notes/42");
    expect(shortcut.querySelector('[data-telegram-pdf-icon="filled"]')).toBeInTheDocument();
  });

  it("omits the Telegram icon for local PDFs and non-PDF files", () => {
    renderEntry({ remote: undefined });
    expect(screen.queryByRole("link", { name: /Open .* in Telegram/ })).not.toBeInTheDocument();
    cleanup();
    renderEntry({ kind: "video" });
    expect(screen.queryByRole("link", { name: /Open .* in Telegram/ })).not.toBeInTheDocument();
  });
});
describe("Downloaded green dot", () => {
  it("labels saved items as Downloaded in grid and list, and not otherwise", () => {
    const grid = renderEntry({}, true);
    expect(grid.container.querySelector(".downloaded-dot")).toBeInTheDocument();
    expect(screen.getByText("Downloaded ·")).toBeInTheDocument();
    cleanup();
    const list = renderEntry({}, true, false);
    expect(list.container.querySelector(".downloaded-badge .downloaded-dot")).toBeInTheDocument();
    expect(screen.getByText("Downloaded")).toBeInTheDocument();
    cleanup();
    const plain = renderEntry({}, false);
    expect(plain.container.querySelector(".downloaded-dot")).toBeNull();
    expect(screen.queryByText(/Downloaded/)).toBeNull();
  });
});
