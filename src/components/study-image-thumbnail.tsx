import { useEffect, useRef, useState } from "react";
import type { StudyItem } from "@/lib/study-library";

// Decode at most two small sources simultaneously; never fetch Telegram media here.
let active = 0;
const queue: Array<() => void> = [];
async function bounded<T>(work: () => Promise<T>): Promise<T> {
  if (active >= 2) await new Promise<void>((resolve) => queue.push(resolve));
  else active++;
  try { return await work(); }
  finally { const next = queue.shift(); if (next) next(); else active--; }
}

export function StudyImageThumbnail({ item, read, fallback }: {
  item: StudyItem;
  read: (item: StudyItem) => Promise<Blob | null>;
  fallback: React.ReactNode;
}) {
  const box = useRef<HTMLSpanElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const element = box.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    let generation = 0;
    let current: string | null = null;
    const release = () => { if (current) URL.revokeObjectURL(current); current = null; };
    const observer = new IntersectionObserver(([entry]) => {
      const token = ++generation;
      release();
      setUrl(null);
      if (!entry?.isIntersecting || item.size > 10 * 1024 * 1024) return;
      void bounded(async () => {
        if (token !== generation) return;
        const blob = await read(item);
        if (!blob || token !== generation || blob.size > 10 * 1024 * 1024) return;
        const bitmap = await createImageBitmap(blob, { resizeWidth: 256, resizeQuality: "low" });
        try {
          if (token !== generation || bitmap.height > 2048) return;
          const canvas = document.createElement("canvas");
          canvas.width = bitmap.width; canvas.height = bitmap.height;
          const context = canvas.getContext("2d");
          if (!context) return;
          context.drawImage(bitmap, 0, 0);
          const thumbnail = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.75));
          if (thumbnail && token === generation) {
            current = URL.createObjectURL(thumbnail);
            setUrl(current);
          }
        } finally { bitmap.close(); }
      }).catch(() => { /* Unavailable files keep their normal icon and open action. */ });
    });
    observer.observe(element);
    return () => { generation++; observer.disconnect(); release(); };
  }, [item.id, item.size, read]);
  return <span ref={box} className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-md">
    {url ? <img src={url} alt={`Preview of ${item.name}`} width={256} height={256} loading="lazy" className="size-full object-cover" /> : fallback}
  </span>;
}
