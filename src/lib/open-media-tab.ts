import { NATIVE_OPEN_ERROR, isNativeApp, openOnDevice } from "@/lib/native-file-open";

/** Reserve synchronously during the click, before local reads or Telegram requests. */
export function reserveMediaTab(forceChooser = false) {
  // The Android app has no browser tab: ready bytes go to the phone's own viewer apps.
  if (isNativeApp()) {
    return {
      show(blob: Blob, kind: "pdf" | "image", filename: string) {
        void openOnDevice(blob, kind, filename, forceChooser).catch(() => {
          window.dispatchEvent(new CustomEvent(NATIVE_OPEN_ERROR, { detail: { blob, kind, filename } }));
        });
      },
      close() {},
    };
  }
  const tab = window.open("about:blank", "_blank");
  if (!tab) throw new Error("Allow pop-ups for this site, then open the file again.");
  tab.opener = null;
  tab.document.title = "Opening file…";
  tab.document.body.textContent = "Opening file…";
  let activeUrl: string | null = null;
  let timer: number | null = null;
  function release() {
    if (timer !== null) window.clearInterval(timer);
    timer = null;
    if (activeUrl !== null) URL.revokeObjectURL(activeUrl);
    activeUrl = null;
  }
  return {
    show(blob: Blob, kind: "pdf" | "image", filename: string) {
      if (tab.closed) throw new Error("The file tab was closed. Open the file again.");
      const imageTypes: Record<string, string> = {
        jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png",
        webp: "image/webp", gif: "image/gif", avif: "image/avif", bmp: "image/bmp",
      };
      const extension = filename.split(".").pop()?.toLowerCase() ?? "";
      const type = kind === "pdf" ? "application/pdf" : imageTypes[extension] ?? blob.type;
      const url = URL.createObjectURL(blob.slice(0, blob.size, type));
      try {
        tab.location.replace(url);
      } catch (error) {
        URL.revokeObjectURL(url);
        throw error;
      }
      release();
      activeUrl = url;
      // Keep the bytes available for PDF lazy loading and native viewer downloads.
      timer = window.setInterval(() => {
        if (tab.closed) release();
      }, 1000);
    },
    close() {
      tab.close();
      release();
    },
  };
}