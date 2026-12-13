import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { loadPdfReaderChoice, savePdfReaderChoice, loadImageReaderChoice, saveImageReaderChoice } from "@/lib/local-pdf-store";
import { nativePdfReaders, type PdfReaderChoice } from "@/lib/pdf-reader-preference";

export function StudyPdfReaderSettings({ kind = "pdf", native = true }: { kind?: "pdf" | "image"; native?: boolean }) {
  const title = kind === "pdf" ? "PDF reader" : "image viewer";
  const label = kind === "pdf" ? "PDF reader for this app" : "Image viewer for this app";
  const controlId = `${kind}-reader`;
  const [readers, setReaders] = useState<PdfReaderChoice[]>([]);
  const [saved, setSaved] = useState<PdfReaderChoice | null>(null);
  const [id, setId] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let alive = true;
    const choice = kind === "pdf" ? loadPdfReaderChoice() : loadImageReaderChoice(); setSaved(choice); setId(choice?.id ?? "");
    if (!native) { setLoading(false); return; }
    void nativePdfReaders(kind).then((items) => { if (alive) setReaders(items); })
      .catch(() => { if (alive) setMessage("Could not list file viewers. Install the latest APK and try again."); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [kind, native]);
  function save(remove = false) {
    const choice = remove || !id ? null : readers.find((entry) => entry.id === id);
    if (choice === undefined) { setMessage("Choose an available reader or Android default."); return; }
    try {
      if (kind === "pdf") savePdfReaderChoice(choice); else saveImageReaderChoice(choice); setSaved(choice); setId(choice?.id ?? "");
      setMessage(choice ? "Viewer saved. Normal file taps will use this app." : "Saved choice removed. File taps will use Android default.");
    } catch { setMessage("Could not save the reader choice. Try again."); }
  }
  if (!native) return <div className="settings-row"><div><h3>Default {title}</h3><p>Installed-app selection is available in the Android APK. This website uses your browser to open files; download a file and use your phone’s Open with option to choose another app.</p></div></div>;
  return <div className="settings-row"><div><h3>Default {title}</h3>
    <p>{saved ? `Saved for this app: ${saved.name}` : "Using Android default"}. Only installed {kind === "pdf" ? "PDF" : "image"}-compatible apps appear. This does not change Android’s system default.</p>
    <label className="mt-3 block text-sm" htmlFor={controlId}>{label}</label>
    <select id={controlId} className="mt-1 h-11 w-full rounded-md border border-input bg-background px-3 text-base" disabled={loading} value={id} onChange={(event) => setId(event.target.value)}>
      <option value="">Android default</option>
      {saved && !readers.some((entry) => entry.id === saved.id) && <option value={saved.id} disabled>{saved.name} · unavailable</option>}
      {readers.map((reader) => <option key={reader.id} value={reader.id}>{reader.name}</option>)}
    </select>
    {message && <p role="status" className="mt-2">{message}</p>}
    </div><div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" disabled={loading} onClick={() => save()}>{kind === "pdf" ? "Save reader" : "Save image viewer"}</Button><Button variant="ghost" size="sm" disabled={!saved} onClick={() => save(true)}>{kind === "pdf" ? "Remove saved reader" : "Remove saved image viewer"}</Button></div></div>;
}
