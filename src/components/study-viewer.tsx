import { useCallback, useEffect, useRef, useState } from "react";
import { BookmarkPlus, Maximize, Minimize, RotateCw, SkipBack, SkipForward, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { mediaKind, resumePdfPage, type StudyItem } from "@/lib/study-library";
import { useCloseOnBack } from "@/hooks/use-close-on-back";
import { PdfPage } from "@/components/pdf-page";

export function StudyViewer({
  item,
  blob,
  offline,
  onOffline,
  onClose,
  onNotes,
  onPage,
}: {
  item: StudyItem;
  blob: Blob;
  offline: boolean;
  onOffline: () => void;
  onClose: () => void;
  onNotes: (notes: string) => void;
  onPage?: (page: number) => void;
}) {
  const kind = item.kind === "document" && mediaKind(item.name, blob.type) === "audio" ? "audio" : item.kind;
  const audio = useRef<HTMLAudioElement>(null);
  const [url, setUrl] = useState("");
  const [page, setPage] = useState(() => resumePdfPage(item));
  const close = useCloseOnBack(onClose);
  const [pageCount, setPageCount] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState("");
  const [notesOpen, setNotesOpen] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const updatePageCount = useCallback((count: number) => {
    setPageCount(count);
    // A remembered page past the end of a replaced file falls back to the last page.
    setPage((value) => Math.min(value, Math.max(1, count)));
  }, []);
  function goToPage(next: number) {
    const value = Math.min(pageCount, Math.max(1, Math.trunc(next) || 1));
    setPage(value);
    onPage?.(value);
  }

  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);

  useEffect(() => {
    const changed = () => setExpanded(document.fullscreenElement === screen.current || (video.current !== null && document.fullscreenElement === video.current));
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);

  async function toggleFullscreen() {
    setError("");
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        setExpanded(false);
      }
      return;
    }
    if (expanded) {
      setExpanded(false);
      return;
    }
    try {
      if (kind === "video" && video.current?.requestFullscreen) {
        try { await video.current.requestFullscreen(); return; } catch { /* Fall back to the full viewport below. */ }
      }
      if (!screen.current?.requestFullscreen) {
        setExpanded(true);
        return;
      }
      await screen.current.requestFullscreen();
    } catch {
      // Firefox Android and some embedded browsers reject native fullscreen.
      // The fixed full-viewport reader remains available without that API.
      setExpanded(true);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        ref={screen}
        className={`flex h-[94dvh] w-[calc(100%-1rem)] max-w-6xl flex-col gap-3 overflow-hidden p-4 ${
          expanded
            ? "inset-0! h-dvh! max-h-none! w-screen! max-w-none! translate-x-0! translate-y-0! rounded-none!"
            : ""
        }`}
      >
        <div className="flex shrink-0 items-center gap-2 pr-8">
          <DialogTitle className="min-w-0 flex-1 text-base leading-6 break-words">{item.name}</DialogTitle>
          <Button variant="outline" size="icon" title={expanded ? "Exit fullscreen" : "Fullscreen"} aria-label={expanded ? "Exit fullscreen" : "Fullscreen"} onClick={() => void toggleFullscreen()}>
            {expanded ? <Minimize /> : <Maximize />}
          </Button>
        </div>
        <DialogDescription className="sr-only">Study media reader</DialogDescription>
        <div className="flex shrink-0 items-center gap-2 overflow-x-auto border-y border-border py-2 [&>*]:shrink-0">
          <Button variant="outline" size="sm" onClick={onOffline}>
            {offline ? "Remove offline copy" : "Save offline copy"}
          </Button>
          {kind === "pdf" && (
            <label className="flex items-center gap-2 text-xs">
              Page{" "}
              <input
                aria-label="PDF page"
                className="w-16 rounded border border-input bg-background p-2"
                type="number"
                min={1}
                max={pageCount}
                value={page}
                onChange={(event) => goToPage(Number(event.target.value))}
              />{" "}
              / {pageCount}
            </label>
          )}
          {kind === "pdf" && page > 1 && (
            <Button variant="outline" size="sm" onClick={() => goToPage(1)}>
              Back to page 1
            </Button>
          )}
          {(kind === "pdf" || kind === "image") && (
            <>
              <Button
                variant="outline"
                size="icon"
                title="Zoom out"
                aria-label="Zoom out"
                onClick={() => setZoom(Math.max(50, zoom - 50))}
              >
                <ZoomOut />
              </Button>
              <span className="w-12 text-center text-xs">{zoom}%</span>
              <Button
                variant="outline"
                size="icon"
                title="Zoom in"
                aria-label="Zoom in"
                onClick={() => setZoom(Math.min(200, zoom + 50))}
              >
                <ZoomIn />
              </Button>
            </>
          )}
          {kind === "image" && (
            <Button
              variant="outline"
              size="icon"
              title="Rotate image"
              aria-label="Rotate image"
              onClick={() => setRotation((rotation + 90) % 360)}
            >
              <RotateCw />
            </Button>
          )}
          {kind === "video" && (
            <>
              <Button
                variant="outline"
                size="icon"
                aria-label="Back 10 seconds"
                title="Back 10 seconds"
                onClick={() => {
                  if (video.current)
                    video.current.currentTime = Math.max(0, video.current.currentTime - 10);
                }}
              >
                <SkipBack />
              </Button>
              <Button
                variant="outline"
                size="icon"
                aria-label="Forward 10 seconds"
                title="Forward 10 seconds"
                onClick={() => {
                  if (video.current) video.current.currentTime += 10;
                }}
              >
                <SkipForward />
              </Button>
              <select
                aria-label="Playback speed"
                className="rounded border border-input bg-background p-2 text-sm"
                onChange={(event) => {
                  if (video.current) video.current.playbackRate = Number(event.target.value);
                }}
                defaultValue="1"
              >
                {[0.5, 0.75, 1, 1.25, 1.5, 2, 2.5].map((speed) => (
                  <option key={speed} value={speed}>
                    {speed}×
                  </option>
                ))}
              </select>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const seconds = Math.floor(video.current?.currentTime ?? 0);
                  onNotes(
                    `${item.notes}${item.notes ? "\n" : ""}${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} — `,
                  );
                  setNotesOpen(true);
                }}
              >
                <BookmarkPlus />
                Timestamp
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  void video.current
                    ?.requestPictureInPicture?.()
                    .catch(() => setError("Picture-in-picture is unavailable in this browser."));
                }}
              >
                Picture-in-picture
              </Button>
            </>
          )}
        </div>
        <div className="relative min-h-0 flex-1 overflow-auto bg-muted">
          {url && kind === "pdf" && (
            <PdfPage url={url} page={page} zoom={zoom} onCount={updatePageCount} />
          )}
          {url && kind === "image" && (
            <div className="flex min-h-full w-max min-w-full items-center justify-center p-4">
              <img
                alt={item.name}
                src={url}
                draggable={false}
                className="h-auto object-contain"
                style={{
                  width: `${zoom}%`,
                  maxWidth: zoom > 100 ? "none" : "100%",
                  transform: `rotate(${rotation}deg)`,
                }}
              />
            </div>
          )}
          {url && kind === "video" && (
            <video
              ref={video}
              controls
              playsInline
              preload="metadata"
              src={url}
              className="h-full w-full object-contain"
              onError={() =>
                setError(
                  "This video format is not supported by your browser. Download it and open with a compatible player.",
                )
              }
            />
          )}
          {url && kind === "audio" && (
            <div className="flex min-h-full flex-col items-center justify-center gap-4 p-6">
              <p className="text-sm font-medium">Audio / Telegram voice message</p>
              <audio ref={audio} aria-label="Audio player" controls preload="metadata" src={url} className="w-full max-w-lg" onError={() => setError("This audio could not play. Save a copy and open it with an audio player.")} />
              <label className="text-sm">Audio playback speed <select aria-label="Audio playback speed" className="rounded border border-input bg-background p-2" defaultValue="1" onChange={(event) => { if (audio.current) audio.current.playbackRate = Number(event.target.value); }}>{[0.5, 0.75, 1, 1.25, 1.5, 2].map((speed) => <option key={speed} value={speed}>{speed}×</option>)}</select></label>
            </div>
          )}
          {kind === "document" && (
            <p className="p-6 text-sm">
              Download this document to open it with a compatible reader.
            </p>
          )}
        </div>
        {error && (
          <p role="alert" className="shrink-0 text-sm text-destructive">
            {error}
          </p>
        )}
        <Button className="shrink-0 self-start" variant="ghost" size="sm" aria-expanded={notesOpen} onClick={() => setNotesOpen(!notesOpen)}><BookmarkPlus />Study notes</Button>
        {notesOpen && <label className="shrink-0 text-xs font-semibold">
          <textarea
            aria-label="Study notes"
            value={item.notes}
            onChange={(event) => onNotes(event.target.value)}
            className="mt-1 block h-16 w-full resize-y rounded border border-input bg-background p-2 text-sm font-normal"
          />
        </label>}
      </DialogContent>
    </Dialog>
  );
}
