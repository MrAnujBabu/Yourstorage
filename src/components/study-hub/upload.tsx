

import { Pause, Play, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";

import { StudyGlyph } from "@/components/study-glyph";

import { TelegramMessageAnchor } from "@/components/telegram-message-anchor";
import { formatBytes } from "@/lib/pdf-utils";
import { telegramMessageLink } from "@/lib/study-library";

import { LovableIcon } from "@/components/lovable-icon";

import type { Context } from "./context";
import * as Shared from "./shared";
const field = Shared.field;

const message = Shared.message;

const PageHeading = Shared.PageHeading;

export function renderupload(ctx: Context) { return (<>
    <PageHeading icon="upload" title="Telegram Upload" subtitle="From your device to your Telegram."><Button variant="outline" size="sm" onClick={ctx.manageChannels}><LovableIcon name="people" />Manage channels</Button></PageHeading>
    <div className="import-dropzone" aria-label="Local import" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); if (ctx.uploading || ctx.busy) return; void ctx.addDroppedFiles(Array.from(event.dataTransfer.files)); }}>
      <div className="import-icon"><LovableIcon name="upload" className="size-8" /></div><h2 className="mt-4 text-xl font-semibold">Add your study material</h2><p className="mt-2 text-sm text-muted-foreground">Drop files here, or choose them from your device.</p><div className="mt-5 flex flex-wrap justify-center gap-2">{ctx.importActions}</div>
      <label className="mx-auto mt-5 block max-w-xs text-left text-xs text-muted-foreground">Import into<select aria-label="Import destination folder" className={`${field} mt-1`} value={ctx.catalog.folders.some((entry) => entry.id === ctx.folder) ? ctx.folder : "all"} onChange={(event) => ctx.setFolder(event.target.value)}><option value="all">My Library · Unfiled</option>{ctx.catalog.folders.map((entry) => <option key={entry.id} value={entry.id}>{ctx.folderPath(entry.id)}</option>)}</select></label>
    </div>
    <div className="workspace-stats"><div><span>Ready to send</span><strong>{ctx.queue.length}</strong></div><div><span>Total size</span><strong>{formatBytes(ctx.queueSize)}</strong></div><div><span>Confirmed on Telegram</span><strong>{ctx.catalog.items.filter((item) => item.localId && item.remote).length}</strong></div></div>
    <section className="mb-7 border-y border-border py-5" aria-label="Confirmed PDF uploads">
      <div className="section-heading"><h2>Confirmed PDF uploads</h2><span>{ctx.confirmedPdfUploads.length}</span></div>
      {ctx.confirmedPdfUploads.length ? (
        <ul className="divide-y divide-border">
          {ctx.confirmedPdfUploads.map((item) => {
            const telegramLink = telegramMessageLink(item.remote);
            return (
              <li key={item.id} className="flex min-w-0 items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{item.name}</p>
                  <p className="text-xs text-muted-foreground">{formatBytes(item.size)}</p>
                </div>
                {telegramLink ? (
                  <Button asChild size="sm" variant="outline" className="shrink-0">
                    <TelegramMessageAnchor href={telegramLink} aria-label={`Open ${item.name} in Telegram`}>
                      <StudyGlyph name="telegram" />Open in Telegram
                    </TelegramMessageAnchor>
                  </Button>
                ) : (
                  <span className="shrink-0 text-xs text-muted-foreground">Telegram link unavailable</span>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Confirmed PDF uploads will appear here.</p>
      )}
    </section>
    <section className="mb-7 border-y border-border py-5"><div className="section-heading"><h2>Send to Telegram</h2><span>{ctx.telegramStatus.label || "Connection required"}</span></div>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <label htmlFor="telegram-destination" className="text-xs font-semibold">Telegram destination</label>
                  <select
                    id="telegram-destination" aria-label="Telegram destination"
                    className={`${field} max-w-xs`}
                    value={ctx.destination}
                    onChange={(event) => ctx.setDestination(event.target.value)}
                    disabled={ctx.uploading}
                  >
                    {(ctx.destinations.length
                      ? ctx.destinations
                      : [{ id: "me", name: "Saved Messages" }]
                    ).map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.name}
                      </option>
                    ))}
                  </select>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      void ctx.bridge.current
                        ?.destinations()
                        .then(ctx.setDestinations)
                        .catch((err) => ctx.setError(message(err)));
                    }}
                  >
                    Refresh
                  </Button>
                </div>

      {!ctx.connected && <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted-foreground">Connect your Telegram account to choose a destination.</p><Button variant="outline" size="sm" onClick={() => ctx.setAuthOpen(true)}><StudyGlyph name="telegram" />Connect Telegram</Button></div>}
    </section>
    <section aria-label="Upload queue"><div className="section-heading"><h2>Upload queue</h2><div className="flex gap-2"><Button size="sm" variant="ghost" onClick={() => ctx.setSelected(ctx.localQueue.map((item) => item.id))}>Select all</Button><Button size="sm" variant="ghost" onClick={() => ctx.setSelected([])}>Clear selection</Button></div></div>
      {ctx.invalidQueue > 0 && <p className="mb-3 text-sm text-destructive">{ctx.invalidQueue} empty or over-2-GB files will be skipped.</p>}
      {ctx.localQueue.length ? ctx.localQueue.map((item) => ctx.renderEntry(item, false)) : <div className="queue-empty"><LovableIcon name="tray" className="size-9 opacity-40" /><p>No local files waiting to send</p></div>}
    </section>
          <section className="mt-8 border-t border-border pt-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold">Direct Telegram upload</h2>
                <p className="mt-1 max-w-xl text-xs leading-5 text-muted-foreground">
                  2 GB per-file target · Keep this tab and laptop awake. Completed files are
                  remembered; an interrupted file restarts on retry.
                </p>
              </div>
      <Button
                disabled={Boolean(ctx.busy) || ctx.uploading || !ctx.localFiles.length}
                onClick={() => void ctx.uploadQueue()}
              >
                <Upload />
                {ctx.selected.length ? "Upload selected" : "Upload local files"}
              </Button>
            </div>
            {ctx.uploading && (
              <div className="mt-4">
                <p className="mb-2 break-words text-sm">{ctx.transfer.name}</p>
                <progress
                  aria-label="Upload progress"
                  value={ctx.transfer.fraction}
                  max={1}
                  className="h-2 w-full accent-primary"
                />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-muted-foreground">
                    {Math.round(ctx.transfer.fraction * 100)}% · {formatBytes(ctx.transfer.speed)}/s · ~
                    {Math.ceil(ctx.transfer.eta / 60)} min
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        ctx.pauseRef.current = !ctx.pauseRef.current;
                        ctx.setPaused(ctx.pauseRef.current);
                      }}
                    >
                      {ctx.paused ? <Play /> : <Pause />}
                      {ctx.paused ? "Resume" : "Pause"}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        ctx.cancelRef.current = true;
                        ctx.pauseRef.current = false;
                      }}
                    >
                      Stop
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </section>
  </>); }