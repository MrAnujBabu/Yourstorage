import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StudyItem } from "@/lib/study-library";

vi.mock("@/components/pdf-page", () => ({
  PdfPage: () => <div data-testid="pdf-page" />,
}));
import { StudyViewer } from "@/components/study-viewer";

const item: StudyItem = {
  id: "local:test",
  name: "test.pdf",
  kind: "pdf",
  size: 100,
  date: 0,
  caption: "",
  folderId: "",
  tags: "",
  notes: "",
  status: "not-started",
  starred: false,
};

function renderViewer(
  overrides: Partial<StudyItem> = {},
  handlers: { onClose?: () => void; onPage?: (page: number) => void } = {},
) {
  return render(
    <StudyViewer
      item={{ ...item, ...overrides }}
      blob={new Blob(["test"])}
      offline={false}
      onOffline={() => undefined}
      onClose={handlers.onClose ?? (() => undefined)}
      onNotes={() => undefined}
      {...(handlers.onPage ? { onPage: handlers.onPage } : {})}
    />,
  );
}

describe("Study media viewer", () => {
  beforeEach(() => {
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: vi.fn(() => "blob:test"),
      revokeObjectURL: vi.fn(),
    });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("plays old generic Document entries as audio when MIME confirms a voice message", async () => {
    render(<StudyViewer item={{ ...item, kind: "document", name: "Document-3773" }} blob={new Blob(["audio"], { type: "audio/ogg" })} offline={false} onOffline={() => undefined} onClose={() => undefined} onNotes={() => undefined} />);
    const player = await screen.findByLabelText("Audio player");
    fireEvent.change(screen.getByRole("combobox", { name: "Audio playback speed" }), { target: { value: "1.5" } });
    expect(player).toHaveProperty("playbackRate", 1.5);
  });

  it("opens an in-app full view when native fullscreen is rejected", async () => {
    Object.defineProperty(HTMLElement.prototype, "requestFullscreen", {
      configurable: true,
      value: vi.fn().mockRejectedValue(new Error("Not allowed")),
    });
    renderViewer();
    fireEvent.click(screen.getByRole("button", { name: "Fullscreen" }));
    expect(await screen.findByRole("button", { name: "Exit fullscreen" })).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toHaveClass("inset-0!", "h-dvh!", "w-screen!");
    expect(screen.queryByText("Fullscreen is unavailable.")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Exit fullscreen" }));
    expect(screen.getByRole("button", { name: "Fullscreen" })).toBeInTheDocument();
  });

  it("uses in-app full view when the browser has no fullscreen API", async () => {
    Object.defineProperty(HTMLElement.prototype, "requestFullscreen", {
      configurable: true,
      value: undefined,
    });
    renderViewer();
    fireEvent.click(screen.getByRole("button", { name: "Fullscreen" }));
    expect(await screen.findByRole("button", { name: "Exit fullscreen" })).toBeInTheDocument();
  });

  it("keeps image zoom and rotation controls functional", async () => {
    renderViewer({ kind: "image", name: "photo.jpg" });
    const image = await screen.findByRole("img", { name: "photo.jpg" });
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(image).toHaveStyle({ width: "150%", transform: "rotate(0deg)" });
    fireEvent.click(screen.getByRole("button", { name: "Rotate image" }));
    expect(image).toHaveStyle({ width: "150%", transform: "rotate(90deg)" });
  });

  it("requests fullscreen on the video itself before the dialog", async () => {
    const request = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(HTMLVideoElement.prototype, "requestFullscreen", { configurable: true, value: request });
    renderViewer({ kind: "video", name: "lecture.mp4" });
    fireEvent.click(screen.getByRole("button", { name: "Fullscreen" }));
    expect(request).toHaveBeenCalledOnce();
  });

  it("keeps video notes accessible on demand and records a timestamp", async () => {
    const onNotes = vi.fn();
    render(<StudyViewer item={{ ...item, kind: "video" }} blob={new Blob(["video"])} offline={false} onOffline={() => undefined} onClose={() => undefined} onNotes={onNotes} />);
    expect(screen.queryByRole("textbox", { name: "Study notes" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Timestamp" }));
    expect(onNotes).toHaveBeenCalledWith("0:00 — ");
    expect(screen.getByRole("textbox", { name: "Study notes" })).toBeInTheDocument();
  });

  it("closes the reader when the browser Back button is pressed", () => {
    window.history.replaceState({}, "");
    const onClose = vi.fn();
    renderViewer({}, { onClose });
    expect(onClose).not.toHaveBeenCalled();
    // Back removes the step the reader added, so the page itself stays open.
    window.history.replaceState({}, "");
    window.dispatchEvent(new PopStateEvent("popstate"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("reopens a PDF on its last-read page and offers a jump back to page one", () => {
    window.history.replaceState({}, "");
    const onPage = vi.fn();
    renderViewer({ lastPage: 7 }, { onPage });
    expect(screen.getByLabelText("PDF page")).toHaveValue(7);
    fireEvent.click(screen.getByRole("button", { name: "Back to page 1" }));
    expect(screen.getByLabelText("PDF page")).toHaveValue(1);
    expect(onPage).toHaveBeenCalledWith(1);
    expect(screen.queryByRole("button", { name: "Back to page 1" })).not.toBeInTheDocument();
  });
});
