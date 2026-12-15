import { useState } from "react";
import { ArrowDown, ArrowUp, Search, Tags, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LovableIcon } from "@/components/lovable-icon";
import { channelDisplayName, type StudyChannel } from "@/lib/study-library";
import { editChannelOrganization, moveChannel, tagChannels } from "@/lib/channel-organization";
import type { Context } from "./context";

function ChannelEditor({ source, onSave, onCancel }: {
  source: StudyChannel; onSave: (label: string, tags: string) => boolean; onCancel: () => void;
}) {
  const [label, setLabel] = useState(source.label ?? "");
  const [tags, setTags] = useState((source.channelTags ?? []).join(", "));
  return <form className="mt-3 grid gap-3 rounded-md border p-3" onSubmit={(event) => {
    event.preventDefault();
    if (onSave(label, tags)) onCancel();
  }}>
    <label className="text-xs font-medium">Custom label<input aria-label="Channel custom label" className="mt-1 h-11 w-full rounded-md border border-input bg-background px-3 text-sm" maxLength={80} value={label} onChange={(event) => setLabel(event.target.value)} placeholder={source.name} /></label>
    <label className="text-xs font-medium">Tags (comma separated)<input aria-label="Channel tags" className="mt-1 h-11 w-full rounded-md border border-input bg-background px-3 text-sm" value={tags} onChange={(event) => setTags(event.target.value)} placeholder="e.g. Physics, Revision" /></label>
    <p className="text-xs text-muted-foreground">Leave the label empty to use the original name. Telegram names and links stay unchanged.</p>
    <div className="flex flex-wrap gap-2"><Button size="sm" type="submit">Save channel labels</Button><Button size="sm" variant="outline" type="button" onClick={onCancel}>Cancel</Button></div>
  </form>;
}

export function ChannelSources({ ctx }: { ctx: Context }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [groupTags, setGroupTags] = useState("");
  const [error, setError] = useState("");
  const ids = selected.filter((id) => ctx.channelOptions.some((entry) => entry.id === id));
  const busy = Boolean(ctx.busy) || ctx.uploading || ctx.backupBusy || !ctx.ready;
  function run(action: () => void): boolean {
    try { action(); setError(""); return true; }
    catch (err) { setError(err instanceof Error ? err.message : "Could not save channel changes."); return false; }
  }
  if (!ctx.channelOptions.length) return null;
  return <section className="mb-8" aria-label="My sources">
    <div className="section-heading"><h2>My sources</h2><span>{ctx.channelOptions.length} sources</span></div>
    <p className="mb-3 text-xs text-muted-foreground">Set your own labels and tags. Use the arrows to arrange channels; changes stay saved in this app.</p>
    {error && <p role="alert" className="mb-3 text-sm text-destructive">{error}</p>}
    {ids.length > 0 && <div className="mb-3 grid gap-2 rounded-md border p-3">
      <span className="text-sm font-medium">{ids.length} channels selected</span>
      <input aria-label="Channel group tags" className="h-11 min-w-0 rounded-md border border-input bg-background px-3 text-sm" placeholder="Group tags, separated by commas" value={groupTags} onChange={(event) => setGroupTags(event.target.value)} />
      <div className="flex flex-wrap gap-2"><Button size="sm" disabled={busy} onClick={() => run(() => {
        ctx.update(tagChannels(ctx.current.current, ids, groupTags)); setGroupTags("");
        ctx.setNotice(`Group tags added to ${ids.length} channels.`);
      })}><Tags />Add channel group tag</Button><Button variant="outline" size="sm" onClick={() => setSelected([])}>Clear channel selection</Button></div>
    </div>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{ctx.channelOptions.map((entry, index) => {
      const name = channelDisplayName(entry);
      return <article className="channel-tile min-w-0" data-selected={ids.includes(entry.id)} key={entry.id} aria-label={`Channel ${name}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="channel-avatar shrink-0"><LovableIcon name="people" className="size-6" /></div>
          <label className="flex min-h-11 items-center gap-2 text-xs"><input type="checkbox" aria-label={`Select channel for tagging ${name}`} checked={ids.includes(entry.id)} disabled={busy} onChange={(event) => setSelected((previous) => event.target.checked ? [...previous, entry.id] : previous.filter((id) => id !== entry.id))} />Tag selection</label>
        </div>
        <h3 className="mt-3 break-words [overflow-wrap:anywhere] text-sm font-semibold" title={name}>{name}</h3>
        {entry.label && <p className="mt-1 break-words [overflow-wrap:anywhere] text-xs text-muted-foreground">Original: {entry.name}</p>}
        <p className="mt-1 text-xs text-muted-foreground">{entry.private ? "Private" : "Public"} · {entry.count} indexed files</p>
        {!!entry.channelTags?.length && <div className="mt-2 flex flex-wrap gap-1">{entry.channelTags.map((tag) => <span key={tag} className="max-w-full break-words [overflow-wrap:anywhere] rounded-md bg-secondary px-2 py-1 text-xs text-secondary-foreground">{tag}</span>)}</div>}
        <div className="channel-primary-actions mt-3 flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => { ctx.setChannel(entry.id); ctx.setScanOffset(0); ctx.setScanDone(false); }}><Search />Select</Button>
          <Button variant="ghost" size="sm" onClick={() => { void ctx.navigate({ to: "/", search: (prev) => ({ ...prev, source: entry.id, folder: "all", page: 1 }) }); }}>View files</Button>
          <Button variant="ghost" size="icon" className="text-destructive" aria-label={`Remove channel ${name}`} disabled={busy} onClick={() => ctx.removeChannel(entry)}><Trash2 /></Button>
        </div>
        <div className="channel-organize-actions mt-2 flex flex-wrap gap-2">
          <Button variant="outline" size="sm" disabled={busy} onClick={() => setEditing(entry.id)}>Edit label &amp; tags</Button>
          <Button variant="outline" size="icon" aria-label={`Move ${name} up`} disabled={busy || index === 0} onClick={() => run(() => ctx.update(moveChannel(ctx.current.current, entry.id, -1)))}><ArrowUp /></Button>
          <Button variant="outline" size="icon" aria-label={`Move ${name} down`} disabled={busy || index === ctx.channelOptions.length - 1} onClick={() => run(() => ctx.update(moveChannel(ctx.current.current, entry.id, 1)))}><ArrowDown /></Button>
        </div>
        {editing === entry.id && <ChannelEditor key={entry.id} source={entry} onCancel={() => setEditing(null)} onSave={(label, tags) => !busy && run(() => {
          ctx.update(editChannelOrganization(ctx.current.current, entry.id, label, tags)); ctx.setNotice("Channel label and tags saved.");
        })} />}
      </article>;
    })}</div>
  </section>;
}
