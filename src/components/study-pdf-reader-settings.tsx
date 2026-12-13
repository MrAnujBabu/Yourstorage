import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { loadPdfReaderChoice, savePdfReaderChoice } from "@/lib/local-pdf-store";
import { nativePdfReaders, type PdfReaderChoice } from "@/lib/pdf-reader-preference";

export function StudyPdfReaderSettings() {
  const [readers, setReaders] = useState<PdfReaderChoice[]>([]);
  const [saved, setSaved] = useState<PdfReaderChoice | null>(null);
  const [id, setId] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let alive = true;
    const choice = loadPdfReaderChoice(); setSaved(choice); setId(choice?.id ?? "");
    void nativePdfReaders().then((items) => { if (alive) setReaders(items); })
      .catch(() => { if (alive) setMessage("Could not list PDF readers. Install the latest APK and try again."); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);
  function save(remove = false) {
    const choice = remove || !id ? null : readers.find((entry) => entry.id === id);
    if (choice === undefined) { setMessage("Choose an available reader or Android default."); return; }
    try {
      savePdfReaderChoice(choice); setSaved(choice); setId(choice?.id ?? "");
      setMessage(choice ? "Reader saved. PDF taps will open this app without asking again." : "Saved choice removed. PDF taps will use Android default.");
    } catch { setMessage("Could not save the reader choice. Try again."); }
  }
  return <div className="settings-row"><div><h3>Default PDF reader</h3>
    <p>{saved ? `Saved for this app: ${saved.name}` : "Using Android default"}. Only installed PDF-compatible apps appear. This does not change Android’s system default.</p>
    <label className="mt-3 block text-sm" htmlFor="pdf-reader">PDF reader for this app</label>
    <select id="pdf-reader" className="mt-1 h-11 w-full rounded-md border border-input bg-background px-3 text-base" disabled={loading} value={id} onChange={(event) => setId(event.target.value)}>
      <option value="">Android default</option>
      {saved && !readers.some((entry) => entry.id === saved.id) && <option value={saved.id} disabled>{saved.name} · unavailable</option>}
      {readers.map((reader) => <option key={reader.id} value={reader.id}>{reader.name}</option>)}
    </select>
    {message && <p role="status" className="mt-2">{message}</p>}
    </div><div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" disabled={loading} onClick={() => save()}>Save reader</Button><Button variant="ghost" size="sm" disabled={!saved} onClick={() => save(true)}>Remove saved reader</Button></div></div>;
}
