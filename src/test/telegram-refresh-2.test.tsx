

import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { StudyItem } from "@/lib/study-library";

import { state, signIn } from "./telegram-refresh-fixture";
describe("Telegram login across refresh 2", () => {
it("opens a finished PDF in a browser tab only after all bytes arrive", async () => {
    state.items = [{
      id: "tg:study:65", name: "progress.pdf", kind: "pdf", size: 6,
      date: 1, caption: "", folderId: "", tags: "", notes: "", status: "not-started",
      starred: false, remote: { channel: "study", messageId: 65, protected: false },
    }];
    let progress: (fraction: number) => void = scopedProgress4;
    let finish: (blob: Blob) => void = scopedFinish5;
    state.preview.mockImplementation((_item: StudyItem, report: (fraction: number) => void) => {
      progress = report;
      return new Promise<Blob>((resolve) => { finish = resolve; });
    });
    const tab = {
      opener: window, document: { title: "", body: { textContent: "" } },
      location: { replace: vi.fn() }, closed: false, close: vi.fn(),
    };
    const open = vi.fn(() => tab);
    vi.stubGlobal("open", open);
    vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:ready-pdf"), revokeObjectURL: vi.fn() });
    await signIn();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(await screen.findByRole("button", { name: "Open progress.pdf" }));
    await waitFor(() => expect(state.preview).toHaveBeenCalledOnce());
    progress(0.65);
    await waitFor(() => expect(screen.getByRole("progressbar", { name: "Loading progress.pdf" })).toHaveAttribute("aria-valuenow", "65"));
    progress(1);
    await waitFor(() => expect(screen.getByRole("progressbar", { name: "Loading progress.pdf" })).toHaveAttribute("aria-valuenow", "99"));
    expect(open).not.toHaveBeenCalled();
    finish(new Blob(["%PDF-1.7"]));
    await waitFor(() => expect(tab.location.replace).toHaveBeenCalledWith("blob:ready-pdf"));
    expect(screen.queryByRole("progressbar", { name: "Loading progress.pdf" })).not.toBeInTheDocument();
    expect(screen.queryByTestId("telegram-preview-viewer")).not.toBeInTheDocument();
    expect(open).toHaveBeenCalledOnce();
    expect(tab.opener).toBeNull();
    expect(state.preview).toHaveBeenCalledOnce();
    tab.closed = true;
  });
it("retains ready PDF bytes for a browser Open PDF tap when the automatic tab is blocked", async () => {
    state.items = [{
      id: "tg:study:67", name: "blocked.pdf", kind: "pdf", size: 6,
      date: 1, caption: "", folderId: "", tags: "", notes: "", status: "not-started",
      starred: false, remote: { channel: "study", messageId: 67, protected: false },
    }];
    state.preview.mockResolvedValue(new Blob(["%PDF-1.7"]));
    const tab = {
      opener: window, document: { title: "", body: { textContent: "" } },
      location: { replace: vi.fn() }, closed: false, close: vi.fn(),
    };
    const open = vi.fn().mockReturnValueOnce(null).mockReturnValue(tab);
    vi.stubGlobal("open", open);
    vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:blocked-pdf"), revokeObjectURL: vi.fn() });
    await signIn();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(await screen.findByRole("button", { name: "Open blocked.pdf" }));
    const ready = await screen.findByRole("button", { name: "Open PDF" });
    expect(screen.getByRole("progressbar", { name: "Loading blocked.pdf" })).toHaveAttribute("aria-valuenow", "100");
    expect(screen.queryByTestId("telegram-preview-viewer")).not.toBeInTheDocument();
    fireEvent.click(ready);
    expect(tab.location.replace).toHaveBeenCalledWith("blob:blocked-pdf");
    expect(open).toHaveBeenCalledTimes(2);
    expect(state.preview).toHaveBeenCalledOnce();
    expect(screen.queryByRole("progressbar", { name: "Loading blocked.pdf" })).not.toBeInTheDocument();
    tab.closed = true;
  });
it("does not open a PDF when opening is canceled before the final bytes arrive", async () => {
    state.items = [{
      id: "tg:study:66", name: "cancel-opening.pdf", kind: "pdf", size: 6,
      date: 1, caption: "", folderId: "", tags: "", notes: "", status: "not-started",
      starred: false, remote: { channel: "study", messageId: 66, protected: false },
    }];
    let finish: (blob: Blob) => void = scopedFinish6;
    state.preview.mockImplementation(() => new Promise<Blob>((resolve) => { finish = resolve; }));
    const open = vi.spyOn(window, "open");
    await signIn();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(await screen.findByRole("button", { name: "Open cancel-opening.pdf" }));
    await waitFor(() => expect(state.preview).toHaveBeenCalledOnce());
    fireEvent.click(screen.getByRole("button", { name: "Cancel opening" }));
    // Cancel must finish even while the provider promise has not settled.
    await screen.findByText("Opening canceled. Incomplete data was discarded.");
    expect(screen.queryByRole("progressbar", { name: "Loading cancel-opening.pdf" })).not.toBeInTheDocument();
    finish(new Blob(["%PDF-1.7"]));
    await act(async () => { await Promise.resolve(); });
    expect(open).not.toHaveBeenCalled();
    expect(state.preview.mock.calls[0]?.[2]).toHaveProperty("aborted", true);
  });
it("opens a Telegram video in the app without opening a tab or saving to the device", async () => {
    state.items = [
      {
        id: "tg:study:10",
        name: "preview-chapter.mp4",
        kind: "video",
        size: 6,
        date: Date.UTC(2026, 11, 12),
        caption: "",
        folderId: "",
        tags: "",
        notes: "",
        status: "not-started",
        starred: false,
        remote: { channel: "biology", messageId: 10, protected: false },
      },
    ];
    state.preview.mockResolvedValue(new Blob(["%PDF-1.7"]));
    const openTab = vi.spyOn(window, "open");

    await signIn();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    const actions = await screen.findByRole("button", {
      name: "File actions for preview-chapter.mp4",
    });
    fireEvent.keyDown(actions, { key: "Enter", code: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Watch video" }));

    expect(await screen.findByTestId("telegram-downloaded-video")).toHaveTextContent(
      "preview-chapter.mp4",
    );
    expect(state.preview).toHaveBeenCalledOnce();
    expect(openTab).not.toHaveBeenCalled();
    expect(screen.queryByRole("region", { name: "Download ready" })).not.toBeInTheDocument();
  });
it("reuses a Telegram video after closing its reader while the app stays open", async () => {
    state.items = [
      {
        id: "tg:study:57",
        name: "cell-cycle-notes.mp4",
        kind: "video",
        size: 57 * 1024 ** 2,
        date: Date.UTC(2026, 11, 12),
        caption: "",
        folderId: "",
        tags: "",
        notes: "",
        status: "not-started",
        starred: false,
        remote: { channel: "biology", messageId: 57, protected: false },
      },
    ];
    state.preview.mockResolvedValue(new Blob(["%PDF-1.7"]));
    await signIn();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    const actions = await screen.findByRole("button", { name: "File actions for cell-cycle-notes.mp4" });
    fireEvent.keyDown(actions, { key: "Enter", code: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Watch video" }));
    expect(await screen.findByTestId("telegram-downloaded-video")).toHaveTextContent("cell-cycle-notes.mp4");
    fireEvent.click(screen.getByRole("button", { name: "Close reader" }));
    await waitFor(() => expect(screen.queryByTestId("telegram-downloaded-video")).not.toBeInTheDocument());

    fireEvent.keyDown(actions, { key: "Enter", code: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Watch video" }));

    expect(await screen.findByTestId("telegram-downloaded-video")).toHaveTextContent("cell-cycle-notes.mp4");
    expect(state.preview).toHaveBeenCalledOnce();
  });
it("reopens a Telegram PDF in a browser tab without downloading it again", async () => {
    state.items = [
      {
        id: "tg:study:57-direct",
        name: "cell-cycle-direct.pdf",
        kind: "pdf",
        size: 57 * 1024 ** 2,
        date: Date.UTC(2026, 11, 12),
        caption: "",
        folderId: "",
        tags: "",
        notes: "",
        status: "not-started",
        starred: false,
        remote: { channel: "biology", messageId: 57, protected: false },
      },
    ];
    state.preview.mockResolvedValue(new Blob(["%PDF-1.7"]));
    const tabs = Array.from({ length: 2 }, () => ({
      opener: window, document: { title: "", body: { textContent: "" } },
      location: { replace: vi.fn() }, closed: false, close: vi.fn(),
    }));
    const firstTab = tabs[0];
    const secondTab = tabs[1];
    if (!firstTab || !secondTab) throw new Error("Missing test tabs");
    const openTab = vi.fn().mockReturnValueOnce(firstTab).mockReturnValueOnce(secondTab);
    vi.stubGlobal("open", openTab);
    vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:cached-pdf"), revokeObjectURL: vi.fn() });

    await signIn();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    const openFile = await screen.findByRole("button", { name: "Open cell-cycle-direct.pdf" });
    fireEvent.click(openFile);
    await waitFor(() => expect(firstTab.location.replace).toHaveBeenCalledWith("blob:cached-pdf"));
    firstTab.closed = true;

    fireEvent.click(openFile);
    await waitFor(() => expect(secondTab.location.replace).toHaveBeenCalledWith("blob:cached-pdf"));

    expect(state.preview).toHaveBeenCalledOnce();
    expect(openTab).toHaveBeenCalledTimes(2);
    expect(screen.queryByTestId("telegram-preview-viewer")).not.toBeInTheDocument();
    secondTab.closed = true;
  });
it("keeps a large Telegram PDF in the app until download completes, then offers Save and Open", async () => {
    state.items = [
      {
        id: "tg:study:9",
        name: "large-chapter.pdf",
        kind: "pdf",
        size: 116 * 1024 ** 2,
        date: Date.UTC(2026, 11, 12),
        caption: "",
        folderId: "",
        tags: "",
        notes: "",
        status: "not-started",
        starred: false,
        remote: { channel: "biology", messageId: 9, protected: false },
      },
    ];
    let finishDownload: () => void = scopedFinishDownload7;
    state.downloadChunks.mockImplementation(async function* (
      _item: StudyItem,
      onProgress?: (fraction: number) => void,
    ) {
      onProgress?.(0.5);
      await new Promise<void>((resolve) => {
        finishDownload = resolve;
      });
      onProgress?.(1);
      yield new Uint8Array([37, 80, 68, 70]);
    });
    const tab = {
      opener: window,
      document: { title: "", body: { textContent: "" } },
      location: { replace: vi.fn() },
      closed: false,
      close: vi.fn(),
    };
    vi.stubGlobal("open", vi.fn(() => tab));
    vi.stubGlobal("URL", {
      createObjectURL: vi.fn(() => "blob:large-telegram-pdf"),
      revokeObjectURL: vi.fn(),
    });

    await signIn();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    const actions = await screen.findByRole("button", {
      name: "File actions for large-chapter.pdf",
    });
    fireEvent.keyDown(actions, { key: "Enter", code: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Download" }));
    const largeFileDialog = await screen.findByRole("dialog");
    fireEvent.click(
      within(largeFileDialog).getByRole("button", { name: "Download PDF for Lovable" }),
    );

    await waitFor(() => expect(state.downloadChunks).toHaveBeenCalledOnce());
    expect(window.open).not.toHaveBeenCalled();
    finishDownload();

    const ready = await screen.findByRole("region", { name: "Download ready" });
    expect(within(ready).getByRole("button", { name: "Save PDF" })).toBeInTheDocument();
    const openButton = within(ready).getByRole("button", { name: "Open file" });
    expect(openButton).toBeInTheDocument();
    expect(window.open).not.toHaveBeenCalled();

    fireEvent.click(openButton);
    await waitFor(() =>
      expect(tab.location.replace).toHaveBeenCalledWith("blob:large-telegram-pdf"),
    );
    expect(window.open).toHaveBeenCalledOnce();
  });
it("cancels a Telegram file download and discards the incomplete file", async () => {
    state.items = [
      {
        id: "tg:study:14",
        name: "chapter.pdf",
        kind: "pdf",
        size: 12 * 1024 ** 2,
        date: Date.UTC(2026, 11, 12),
        caption: "",
        folderId: "",
        tags: "",
        notes: "",
        status: "not-started",
        starred: false,
        remote: { channel: "biology", messageId: 14, protected: false },
      },
    ];
    state.downloadChunks.mockImplementation(async function* (
      _item: StudyItem,
      onProgress?: (fraction: number) => void,
      signal?: AbortSignal,
    ) {
      onProgress?.(0.35);
      await new Promise<void>((resolve) => signal?.addEventListener("abort", () => resolve(), { once: true }));
      if (signal?.aborted) throw new DOMException("Download canceled.", "AbortError");
      yield new Uint8Array([37, 80, 68, 70]);
    });
    vi.stubGlobal("open", vi.fn(() => ({
      opener: window,
      document: { title: "", body: { textContent: "" } },
      location: { replace: vi.fn() },
      closed: false,
      close: vi.fn(),
    })));

    await signIn();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    const actions = await screen.findByRole("button", { name: "File actions for chapter.pdf" });
    fireEvent.keyDown(actions, { key: "Enter", code: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Download" }));
    await waitFor(() => expect(state.downloadChunks).toHaveBeenCalledOnce());
    const cancelButton = screen.getByText("Cancel download").closest("button");
    if (!cancelButton) throw new Error("Cancel download control is not a button.");
    fireEvent.click(cancelButton);

    expect(await screen.findByText("Download canceled. Incomplete data was discarded.")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Download ready" })).not.toBeInTheDocument();
  });
it("previews a 116 MiB Telegram PDF in app memory without saving a device copy", async () => {
    state.items = [
      {
        id: "tg:study:11",
        name: "large-preview.pdf",
        kind: "pdf",
        size: 116 * 1024 ** 2,
        date: Date.UTC(2026, 11, 12),
        caption: "",
        folderId: "",
        tags: "",
        notes: "",
        status: "not-started",
        starred: false,
        remote: { channel: "biology", messageId: 11, protected: false },
      },
    ];
    let finishPreview: () => void = scopedFinishPreview8;
    state.downloadChunks.mockImplementation(async function* (
      _item: StudyItem,
      onProgress?: (fraction: number) => void,
    ) {
      onProgress?.(0.5);
      await new Promise<void>((resolve) => {
        finishPreview = resolve;
      });
      onProgress?.(1);
      yield new Uint8Array([37, 80, 68, 70]);
    });
    const openTab = vi.spyOn(window, "open");

    await signIn();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    const actions = await screen.findByRole("button", {
      name: "File actions for large-preview.pdf",
    });
    fireEvent.keyDown(actions, { key: "Enter", code: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Open file" }));
    const largeFileDialog = await screen.findByRole("dialog");
    expect(largeFileDialog).toHaveTextContent("Preview and Download load the whole file into memory");
    fireEvent.click(within(largeFileDialog).getByRole("button", { name: "Preview in app" }));

    await waitFor(() => expect(state.downloadChunks).toHaveBeenCalledOnce());
    expect(openTab).not.toHaveBeenCalled();
    expect(screen.queryByTestId("telegram-preview-viewer")).not.toBeInTheDocument();
    finishPreview();

    expect(await screen.findByTestId("telegram-preview-viewer")).toHaveTextContent(
      "large-preview.pdf",
    );
    expect(openTab).not.toHaveBeenCalled();
    expect(screen.queryByRole("region", { name: "Download ready" })).not.toBeInTheDocument();
  });
it("opens a Telegram video in the reader when its bounded download finishes", async () => {
    state.items = [
      {
        id: "tg:study:8",
        name: "lecture.mp4",
        kind: "video",
        size: 12,
        date: Date.UTC(2026, 11, 12),
        caption: "",
        folderId: "",
        tags: "",
        notes: "",
        status: "not-started",
        starred: false,
        remote: { channel: "biology", messageId: 8, protected: false },
      },
    ];
    state.downloadChunks.mockImplementation(async function* (
      _item: StudyItem,
      onProgress?: (fraction: number) => void,
    ) {
      onProgress?.(1);
      yield new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112]);
    });
    await signIn();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    const actions = await screen.findByRole("button", { name: "File actions for lecture.mp4" });
    fireEvent.keyDown(actions, { key: "Enter", code: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Download" }));

    expect(await screen.findByTestId("telegram-downloaded-video")).toHaveTextContent("lecture.mp4");
  });
});
function scopedProgress4() {}
function scopedFinish5() {}
function scopedFinish6() {}
function scopedFinishDownload7() {
      throw new Error("Large Telegram download did not start.");
    }
function scopedFinishPreview8() {
      throw new Error("Large preview download did not start.");
    }
