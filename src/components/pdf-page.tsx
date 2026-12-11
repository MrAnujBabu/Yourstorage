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
  const canvas = useRef<HTMLCanvasElement>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    let cleanup: (() => void) | undefined;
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
        if (active)
          setError("This PDF could not be rendered. Download it to open in another reader.");
      });
    return () => {
      active = false;
      cleanup?.();
    };
  }, [url]);
  useEffect(() => {
    if (!pdf) return;
    let active = true;
    let cancel: (() => void) | undefined;
    pdf
      .getPage(Math.min(pdf.numPages, Math.max(1, page)))
      .then(async (documentPage) => {
        const element = canvas.current;
        if (!element || !active) return;
        const context = element.getContext("2d");
        if (!context) return;
        const viewport = documentPage.getViewport({ scale: (zoom / 100) * 1.25 });
        element.width = viewport.width;
        element.height = viewport.height;
        const render = documentPage.render({ canvas: element, canvasContext: context, viewport });
        cancel = () => render.cancel();
        await render.promise;
      })
      .catch((err: unknown) => {
        if (active && !(err instanceof Error && err.name === "RenderingCancelledException"))
          setError("Could not render this page.");
      });
    return () => {
      active = false;
      cancel?.();
    };
  }, [pdf, page, zoom]);
  return error ? (
    <p role="alert" className="p-4 text-sm text-destructive">
      {error}
    </p>
  ) : (
    <canvas ref={canvas} aria-label={`PDF page ${page}`} className="shrink-0 bg-card" />
  );
}
