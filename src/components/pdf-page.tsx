import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";

export function PdfPage({
  url,
  page,
  zoom,
  onCount,
}: {
  url: string;
  page: number;
  zoom: number;
  onCount: (count: number) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [availableWidth, setAvailableWidth] = useState(0);
  const [rendering, setRendering] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const host = container.current?.parentElement;
    if (!host) return;
    const measure = () => setAvailableWidth(host.clientWidth);
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let active = true;
    let cleanup: (() => void) | undefined;
    setPdf(null);
    setError("");
    setRendering(true);
    Promise.all([import("pdfjs-dist"), import("pdfjs-dist/build/pdf.worker.min.mjs?url")])
      .then(async ([library, worker]) => {
        library.GlobalWorkerOptions.workerSrc = worker.default;
        const task = library.getDocument({ url });
        cleanup = () => {
          void task.destroy();
        };
        const document = await task.promise;
        if (active) {
          setPdf(document);
          onCount(document.numPages);
        }
      })
      .catch(() => {
        if (active) {
          setRendering(false);
          setError("This PDF could not be rendered. Download it to open in another reader.");
        }
      });
    return () => {
      active = false;
      cleanup?.();
    };
  }, [url, onCount]);

  useEffect(() => {
    if (!pdf || !availableWidth) return;
    let active = true;
    let cancel: (() => void) | undefined;
    setRendering(true);
    setError("");
    pdf
      .getPage(Math.min(pdf.numPages, Math.max(1, page)))
      .then(async (documentPage) => {
        const element = canvas.current;
        if (!element || !active) return;
        const base = documentPage.getViewport({ scale: 1 });
        const fit = Math.min(1, Math.max(0.1, (availableWidth - 16) / base.width));
        const viewport = documentPage.getViewport({ scale: fit * (zoom / 100) });
        const ratio = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
        element.width = Math.floor(viewport.width * ratio);
        element.height = Math.floor(viewport.height * ratio);
        element.style.width = `${Math.floor(viewport.width)}px`;
        element.style.height = `${Math.floor(viewport.height)}px`;
        const render = documentPage.render({
          canvas: element,
          viewport,
          transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0],
          background: "#ffffff",
        });
        cancel = () => render.cancel();
        await render.promise;
        if (active) setRendering(false);
      })
      .catch((err: unknown) => {
        if (active && !(err instanceof Error && err.name === "RenderingCancelledException")) {
          setRendering(false);
          setError("Could not render this page.");
        }
      });
    return () => {
      active = false;
      cancel?.();
    };
  }, [pdf, page, zoom, availableWidth]);

  return (
    <div ref={container} className="flex w-max min-w-full justify-center p-2">
      {error ? (
        <p role="alert" className="max-w-md p-4 text-center text-sm text-destructive">
          {error}
        </p>
      ) : (
        <>
          {rendering && (
            <p
              role="status"
              className="absolute top-3 left-3 rounded bg-background/90 px-2 py-1 text-xs shadow-sm"
            >
              Rendering page {page}…
            </p>
          )}
          <canvas
            ref={canvas}
            aria-label={`PDF page ${page}`}
            className="block shrink-0 bg-white shadow-sm"
          />
        </>
      )}
    </div>
  );
}
