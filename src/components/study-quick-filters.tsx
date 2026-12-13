import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { StudyGlyph } from "@/components/study-glyph";
import { loadLibraryFiltersExpanded, saveLibraryFiltersExpanded } from "@/lib/local-pdf-store";

export function StudyQuickFilters({ activeCount, children, panelId = "quick-library-filter-panel", label = "Filters", sectionLabel = "Library filter controls", regionLabel = "Quick library filters", storageKey }: { activeCount: number; children: ReactNode; panelId?: string; label?: string; sectionLabel?: string; regionLabel?: string; storageKey?: string }) {
  const [expanded, setExpanded] = useState(true);
  const [preferenceReady, setPreferenceReady] = useState(false);
  useEffect(() => {
    setExpanded(loadLibraryFiltersExpanded(storageKey));
    setPreferenceReady(true);
  }, [storageKey]);

  function toggle() {
    const next = !expanded;
    setExpanded(next);
    saveLibraryFiltersExpanded(next, storageKey);
  }

  return <section className="workspace-filter-disclosure" aria-label={sectionLabel}>
    <Button variant="ghost" size="sm" disabled={!preferenceReady} onClick={toggle}
      aria-expanded={expanded} aria-controls={panelId}>
      <StudyGlyph name={expanded ? "down" : "right"} />
      {`${label}${!expanded && activeCount > 0 ? ` (${activeCount})` : ""}`}
    </Button>
    <div id={panelId} className="workspace-filter-panel" data-expanded={expanded}
      role="region" aria-label={regionLabel} aria-hidden={!expanded} inert={!expanded}>
      <div className="workspace-filter-panel-inner">{children}</div>
    </div>
  </section>;
}