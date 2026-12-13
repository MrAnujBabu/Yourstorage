import { renderSection1 } from './section-1';

import { Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

import { StudyGlyph } from "@/components/study-glyph";

import { LovableIcon } from "@/components/lovable-icon";

import type { Context } from "./context";
import * as Shared from "./shared";

const PageHeading = Shared.PageHeading;

export function renderchannels(ctx: Context) { return (<>
    <PageHeading icon="people" title="Channels" subtitle="Your Telegram sources, all in one place."><Button variant="outline" size="sm" onClick={() => ctx.setAuthOpen(true)}><StudyGlyph name="telegram" />{ctx.connected ? "Manage connection" : "Connect Telegram"}</Button></PageHeading>
    <div className="workspace-stats"><div><span>Added channels</span><strong>{ctx.catalog.channels.length}</strong></div><div><span>Indexed media</span><strong>{ctx.catalog.items.filter((item) => item.remote).length}</strong></div><div><span>Connection</span><strong className="text-base">{ctx.telegramStatus.label || (ctx.vault ? "Saved · locked" : "Not connected")}</strong></div></div>
    {ctx.channelOptions.length > 0 && <section className="mb-8"><div className="section-heading"><h2>My sources</h2><span>{ctx.channelOptions.length} sources</span></div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{ctx.channelOptions.map((entry) => <article className="channel-tile" key={entry.id}><div className="channel-avatar"><LovableIcon name="people" className="size-6" /></div><div className="min-w-0"><h3 className="truncate text-sm font-semibold" title={entry.name}>{entry.name}</h3><p className="mt-1 text-xs text-muted-foreground">{entry.private ? "Private" : "Public"} · {entry.count} indexed files</p></div><div className="mt-3 flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={() => { ctx.setChannel(entry.id); ctx.setScanOffset(0); ctx.setScanDone(false); }}><Search />Select</Button><Button variant="ghost" size="sm" onClick={() => { void ctx.navigate({ to: "/", search: (prev) => ({ ...prev, source: entry.id, folder: "all", page: 1 }) }); }}>View files</Button><Button variant="ghost" size="icon" className="text-destructive" title={`Remove channel ${entry.name}`} aria-label={`Remove channel ${entry.name}`} disabled={Boolean(ctx.busy) || ctx.uploading || ctx.backupBusy} onClick={() => ctx.removeChannel(entry)}><Trash2 /></Button></div></article>)}</div></section>}
            {renderSection1(ctx)}
  </>); }