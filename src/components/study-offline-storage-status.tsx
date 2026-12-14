import { useEffect, useState } from "react";
import { Button } from "./ui/button";
import { offlineStorageStatus } from "@/lib/local-pdf-store";
import { formatBytes } from "@/lib/pdf-utils";
type Status = Awaited<ReturnType<typeof offlineStorageStatus>>;
export function StudyOfflineStorageStatus({ offlineIds }: { offlineIds: string[] }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setError("");
    void offlineStorageStatus().then((result) => { if (active) setStatus(result); }).catch(() => { if (active) setError("Storage estimate is unavailable. Downloads still use the app’s actual storage limit."); });
    return () => { active = false; };
  }, [offlineIds, revision]);
  return <div className="settings-row"><div><h3>Automatic download budget</h3>
    <p>{status ? `${formatBytes(status.used)} downloaded${status.budget !== null ? ` · ${formatBytes(status.budget)} current total budget · ${formatBytes(status.available ?? 0)} safe space remaining` : " · Storage estimate unavailable; the actual app limit applies."}` : error || "Checking available app storage…"}</p>
    <p>No fixed 500 MB total cap. When an estimate is available, 10% of the browser / Android WebView storage allowance stays unused. This is not total free phone space. Existing downloaded copies are never removed automatically.</p>
    <p>100 MB per offline copy remains for memory safety. For larger files, download to a device folder or link a local folder without duplicating files.</p>
    </div><Button variant="outline" size="sm" onClick={() => setRevision((value) => value + 1)}>Refresh download budget</Button></div>;
}
