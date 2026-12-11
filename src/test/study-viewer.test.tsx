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

function renderViewer(overrides: Partial<StudyItem> = {}) {
  return render(
    <StudyViewer
      item={{ ...item, ...overrides }}
      blob={new Blob(["test"])}
      offline={false}
      onOffline={() => undefined}
      onClose={() => undefined}
      onNotes={() => undefined}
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
});
