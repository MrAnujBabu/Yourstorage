import { useEffect, useRef, useState } from "react";
import {
  BookmarkPlus,
  Maximize,
  RotateCw,
  SkipBack,
  SkipForward,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import type { StudyItem } from "@/lib/study-library";
import { PdfPage } from "@/components/pdf-page";

export function StudyViewer({
  item,
  blob,
  offline,
  onOffline,
  onClose,
  onNotes,
}: {
  item: StudyItem;
  blob: Blob;
  offline: boolean;
  onOffline: () => void;
  onClose: () => void;
  onNotes: (notes: string) => void;
}) {
  const [url, setUrl] = useState("");
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [error, setError] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="flex max-h-[94dvh] w-[calc(100%-1rem)] max-w-6xl flex-col gap-3 overflow-hidden p-4">
        <DialogTitle className="pr-8 text-base leading-6 break-words">{item.name}</DialogTitle>
        <DialogDescription className="sr-only">Study media reader</DialogDescription>
        <div className="flex flex-wrap items-center gap-2 border-y border-border py-2">
          <Button variant="outline" size="sm" onClick={onOffline}>
            {offline ? "Remove offline copy" : "Save offline copy"}
          </Button>
          {item.kind === "pdf" && (
            <label className="flex items-center gap-2 text-xs">
              Page{" "}
              <input
                aria-label="PDF page"
                className="w-16 rounded border border-input bg-background p-2"
                type="number"
                min={1}
                max={pageCount}
                value={page}
                onChange={(event) =>
                  setPage(Math.min(pageCount, Math.max(1, Number(event.target.value))))
                }
              />{" "}
              / {pageCount}
            </label>
          )}
          {item.kind !== "video" && (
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
          {item.kind === "image" && (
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
          {item.kind === "video" && (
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
          <Button
            className="ml-auto"
            variant="outline"
            size="icon"
            title="Fullscreen"
            aria-label="Fullscreen"
            onClick={() => {
              void screen.current
                ?.requestFullscreen?.()
                .catch(() => setError("Fullscreen is unavailable."));
            }}
          >
            <Maximize />
          </Button>
        </div>
        <div
          ref={screen}
          className="flex h-[55dvh] min-h-48 items-center justify-center overflow-auto bg-muted sm:h-[65dvh]"
        >
          {url && item.kind === "pdf" && (
            <PdfPage url={url} page={page} zoom={zoom} onCount={setPageCount} />
          )}
          {url && item.kind === "image" && (
            <img
              alt={item.name}
              src={url}
              className={`max-h-full max-w-full object-contain ${zoom === 200 ? "scale-200" : zoom === 150 ? "scale-150" : zoom === 50 ? "scale-50" : "scale-100"} ${rotation === 90 ? "rotate-90" : rotation === 180 ? "rotate-180" : rotation === 270 ? "rotate-270" : "rotate-0"}`}
            />
          )}
          {url && item.kind === "video" && (
            <video
              ref={video}
              controls
              playsInline
              src={url}
              className="h-full w-full object-contain"
              onError={() =>
                setError(
                  "This video format is not supported by your browser. Download it and open with a compatible player.",
                )
              }
            />
          )}
          {item.kind === "document" && (
            <p className="p-6 text-sm">
              Download this document to open it with a compatible reader.
            </p>
          )}
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <label className="text-xs font-semibold">
          Study notes
          <textarea
            aria-label="Study notes"
            value={item.notes}
            onChange={(event) => onNotes(event.target.value)}
            className="mt-1 block h-16 w-full resize-y rounded border border-input bg-background p-2 text-sm font-normal"
          />
        </label>
      </DialogContent>
    </Dialog>
  );
}
