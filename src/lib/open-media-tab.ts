/** Reserve synchronously during the click, before local reads or Telegram requests. */
export function reserveMediaTab() {
  const tab = window.open("about:blank", "_blank");
  if (!tab) throw new Error("Allow pop-ups for this site, then open the file again.");
  tab.opener = null;
  tab.document.title = "Opening file…";
  tab.document.body.textContent = "Opening file…";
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
      // Keep the bytes available for PDF lazy loading and native viewer downloads.
      const timer = window.setInterval(() => {
        if (tab.closed) {
          window.clearInterval(timer);
          URL.revokeObjectURL(url);
        }
      }, 1000);
    },
    close() { tab.close(); },
  };
}