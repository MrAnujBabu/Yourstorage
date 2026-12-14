import { channelDisplayName } from "@/lib/study-library";
import { isMediaKind } from "@/lib/value-guards";

import { ListFilter } from "lucide-react";
import { Button } from "@/components/ui/button";

import { StudyDateFilter } from "@/components/study-date-filter";

import type { Context } from "./context";
import * as Shared from "./shared";
const field = Shared.field;
const labels = Shared.labels;

const FilterControl = Shared.FilterControl;
export function renderfilters(ctx: Context) { return (<div className="workspace-filters" aria-label="Quick library filters">
    <Button variant="outline" size="sm" className="filter-chip" aria-pressed={ctx.saved === "downloaded"} title="Show only files saved in this app" onClick={() => ctx.setSaved(ctx.saved === "downloaded" ? "all" : "downloaded")}><span aria-hidden="true" className="downloaded-dot" />Downloaded<span className="tabular-nums opacity-70">{ctx.downloadedCount}</span></Button>
    <FilterControl icon="people" label={(ctx.selectedChannel ? channelDisplayName(ctx.selectedChannel) : undefined) ?? (ctx.sourceFilter === "local" ? "Local files" : "Source")}>
      <label className="text-xs font-medium">Channel<select aria-label="Quick channel filter" className={`${field} mt-2`} value={ctx.selectedChannel?.id ?? ctx.sourceFilter} onChange={(event) => { void ctx.navigate({ to: ".", search: (prev) => ({ ...prev, folder: "all", source: event.target.value, page: 1 }) }); }}><option value="all">All sources · {ctx.catalog.items.length}</option>{ctx.channelOptions.map((entry) => <option key={entry.id} value={entry.id}>{channelDisplayName(entry)} · {entry.count}</option>)}<option value="local">Local files</option>{ctx.sourceFilter !== "all" && ctx.sourceFilter !== "local" && !ctx.selectedChannel && <option value={ctx.sourceFilter}>{ctx.sourceFilter}</option>}</select></label>
    </FilterControl>
    <FilterControl icon="file" label={ctx.kind === "all" ? "Type" : (isMediaKind(ctx.kind) ? labels[ctx.kind] : "All types")}><label className="text-xs font-medium">Media type<select aria-label="Quick media filter" className={`${field} mt-2`} value={ctx.kind} onChange={(event) => ctx.setKind(event.target.value)}><option value="all">All media</option>{Object.entries(labels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label></FilterControl>
    <FilterControl calendar icon="history" label={ctx.period === "all" ? "Date" : ctx.period === "custom" ? ctx.after && ctx.after === ctx.before ? `On ${ctx.after}` : "Custom dates" : ctx.period === "today" ? "Today" : ctx.period === "month" ? "This month" : `Last ${ctx.period} days`}>
      <StudyDateFilter period={ctx.period} after={ctx.after} before={ctx.before} onBounds={ctx.setDateBounds} onPeriod={(value) => { void ctx.navigate({ to: ".", search: (prev) => ({ ...prev, range: value, after: ctx.after, before: ctx.before, page: 1 }) }); }} />
    </FilterControl>
    <FilterControl icon="tray" label={ctx.folder === "all" ? "Folder" : ctx.title}><label className="text-xs font-medium">Folder<select aria-label="Library folder filter" className={`${field} mt-2`} value={ctx.folder} onChange={(event) => ctx.setFolder(event.target.value)}><option value="all">All folders</option><option value="starred">Starred</option><option value="">Unfiled</option>{ctx.catalog.folders.map((entry) => <option key={entry.id} value={entry.id}>{ctx.folderPath(entry.id)}</option>)}</select></label></FilterControl>
    <FilterControl icon="filter" label={ctx.tag || "Tag"}><label className="text-xs font-medium">Tag<select aria-label="Library tag filter" className={`${field} mt-2`} value={ctx.tag} onChange={(event) => ctx.setTag(event.target.value)}><option value="">All tags</option>{ctx.tagOptions.map((entry) => <option key={entry} value={entry}>{entry}</option>)}</select></label></FilterControl>
    <FilterControl icon="storage" label={ctx.minMB || ctx.maxMB ? "Size filtered" : "Size"}><label className="block text-xs">Min size (MB)<input aria-label="Quick min size" type="number" min="0" className={`${field} mt-1`} value={ctx.minMB} onChange={(event) => ctx.setMinMB(event.target.value)} /></label><label className="block text-xs">Max size (MB)<input aria-label="Quick max size" type="number" min="0" className={`${field} mt-1`} value={ctx.maxMB} onChange={(event) => ctx.setMaxMB(event.target.value)} /></label></FilterControl>
    {ctx.filterCount > 0 && <Button variant="ghost" size="icon" className="relative size-11 shrink-0 text-filter-action" onClick={ctx.resetFilters} aria-label="Clear library filters" title={`Clear ${ctx.filterCount} active filters`}><ListFilter className="size-6" /><span aria-hidden="true" className="absolute right-2 top-2 size-2.5 rounded-full bg-filter-indicator ring-2 ring-background" /></Button>}
  </div>); }