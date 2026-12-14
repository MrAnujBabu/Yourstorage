
import { type ReactNode } from "react";

import { Button } from "@/components/ui/button";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import { StudyGlyph } from "@/components/study-glyph";

import { type PdfRecord } from "@/lib/pdf-utils";
import { mediaKind, type StudyItem, type StudyFolderColor } from "@/lib/study-library";

import { LovableIcon } from "@/components/lovable-icon";

export const field =
  "w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";
export const labels = { pdf: "PDFs", image: "Images", video: "Videos", audio: "Audio / Voice", document: "Documents" };
export const folderColorNames: Record<StudyFolderColor, string> = {
  navy: "Navy",
  magenta: "Magenta",
  emerald: "Emerald",
  teal: "Teal",
  green: "Green",
  blue: "Blue",
};
export function message(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}
export function fromLocal(record: PdfRecord): StudyItem {
  return {
    id: `local:${record.id}`,
    localId: record.id,
    name: record.name,
    kind: mediaKind(record.name) ?? "document",
    size: record.size,
    date: record.lastModified,
    caption: `${record.rootName}/${record.relativePath}`,
    folderId: "",
    tags: "",
    notes: "",
    status: "not-started",
    starred: false,
  };
}
export function PageHeading({ icon, title, subtitle, children }: { icon: Parameters<typeof LovableIcon>[0]["name"]; title: string; subtitle: string; children?: ReactNode }) {
  return <div className="workspace-page-heading"><div className="min-w-0"><div className="mb-3 flex items-center gap-2 text-xs text-muted-foreground"><LovableIcon name={icon} />Workspace / {title}</div><h1 className="text-3xl font-semibold">{title}</h1><p className="mt-2 text-sm text-muted-foreground">{subtitle}</p></div><div className="flex flex-wrap gap-2">{children}</div></div>;
}
export function FilterControl({ label, icon, children, calendar = false }: { label: string; icon: Parameters<typeof LovableIcon>[0]["name"]; children: ReactNode; calendar?: boolean }) {
  return <Popover><PopoverTrigger asChild><Button variant="outline" size="sm" className="filter-chip"><LovableIcon name={icon} />{label}<StudyGlyph name="down" className="size-3 opacity-50" /></Button></PopoverTrigger><PopoverContent align="start" className={calendar ? "w-80 max-w-[calc(100vw-1rem)] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto space-y-3 p-3" : "w-64 space-y-3"}>{children}</PopoverContent></Popover>;
}