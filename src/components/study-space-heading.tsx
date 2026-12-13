import { useEffect, useState, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { loadLibraryFiltersExpanded, saveLibraryFiltersExpanded } from "@/lib/local-pdf-store";

const storageKey = "study-space-heading-expanded";

export function StudySpaceHeading({ children }: { children: ReactNode }) {
  const [expanded, setExpanded] = useState(true);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setExpanded(loadLibraryFiltersExpanded(storageKey));
    setReady(true);
  }, []);

  function toggle() {
    const next = !expanded;
    setExpanded(next);
    saveLibraryFiltersExpanded(next, storageKey);
  }

  const label = expanded ? "Hide My Space header" : "Show My Space header";
  return <div className={`relative min-w-0 ${expanded ? "" : "mb-4 min-h-11"}`}>
    <div id="my-space-heading-panel" role="region" aria-label="My Space heading and actions"
      hidden={!expanded} className="min-w-0 pr-14">
      {children}
    </div>
    <Button variant="ghost" size="icon" className="absolute right-0 top-0 size-11 shrink-0"
      disabled={!ready} onClick={toggle} aria-label={label} title={label}
      aria-expanded={expanded} aria-controls="my-space-heading-panel">
      {expanded ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
    </Button>
  </div>;
}