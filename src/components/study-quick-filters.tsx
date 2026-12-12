import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { StudyGlyph } from "@/components/study-glyph";
import { loadLibraryFiltersExpanded, saveLibraryFiltersExpanded } from "@/lib/local-pdf-store";

export function StudyQuickFilters({ activeCount, children }: { activeCount: number; children: ReactNode }) {
  const [expanded, setExpanded] = useState(true);
  const [preferenceReady, setPreferenceReady] = useState(false);
  useEffect(() => {
    setExpanded(loadLibraryFiltersExpanded());
    setPreferenceReady(true);
  }, []);

  function toggle() {
    const next = !expanded;
    setExpanded(next);
    saveLibraryFiltersExpanded(next);
  }

  return <section className="workspace-filter-disclosure" aria-label="Library filter controls">
    <Button variant="ghost" size="sm" disabled={!preferenceReady} onClick={toggle}
      aria-expanded={expanded} aria-controls="quick-library-filter-panel">
      <StudyGlyph name={expanded ? "down" : "right"} />
      {`Filters${!expanded && activeCount > 0 ? ` (${activeCount})` : ""}`}
    </Button>
    <div id="quick-library-filter-panel" className="workspace-filter-panel" data-expanded={expanded}
      role="region" aria-label="Quick library filters" aria-hidden={!expanded} inert={!expanded}>
      <div className="workspace-filter-panel-inner">{children}</div>
    </div>
  </section>;
}