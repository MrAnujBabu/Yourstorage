import { createContext, memo, useContext, useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import { ArrowDown, ArrowUp, Bookmark, Download, ExternalLink, FileText, Image, Info, Link, MoreHorizontal, Mic, Play, Trash2, FolderPlus, FolderMinus, CheckSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { formatBytes } from "@/lib/pdf-utils";
import { telegramMessageLink, telegramPdfQuickOpen, type StudyItem } from "@/lib/study-library";
import { LovableIcon } from "@/components/lovable-icon";
import { TelegramMessageAnchor } from "@/components/telegram-message-anchor";
import { StudyImageThumbnail } from "@/components/study-image-thumbnail";
import outlineTelegramPdfIcon from "@/assets/svg-30.png.asset.json";
import filledTelegramPdfIcon from "@/assets/svg-19.png.asset.json";

/** True while a transfer is running. Read by the open controls only, so a busy change never redraws every row. */
export const EntryBusyContext = createContext(false);

function OpenButton({ locked, ...props }: ComponentProps<typeof Button> & { locked: boolean }) {
  const busy = useContext(EntryBusyContext);
  return <Button {...props} disabled={locked || busy} />;
}
function OpenMenuItem({ locked, ...props }: ComponentProps<typeof DropdownMenuItem> & { locked: boolean }) {
  const busy = useContext(EntryBusyContext);
  return <DropdownMenuItem {...props} disabled={locked || busy} />;
}

export interface StudyFileEntryProps {
  item: StudyItem;
  offline: boolean;
  draggable: boolean;
  grid: boolean;
  selected: boolean;
  disabled: boolean;
  canUp: boolean;
  canDown: boolean;
  onSelect: () => void;
  onOpen: () => void;
  onPreview: () => void;
  onDownload: () => void;
  onPrepareForLovable: () => void;
  onOrganize: () => void;
  onMoveTo?: () => void;
  onToggleMySpace: () => void;
  inMySpace: boolean;
  onStar: () => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
  onCopy: () => void;
  onDrop: (id: string) => void;
  openingPercent?: number;
  onOpenReady?: () => void;
  onCancelOpening?: () => void;
  onOffline?: () => void;
  onOpenWith?: () => void;
  readThumbnail?: (item: StudyItem) => Promise<Blob | null>;
}

/**
 * A long library re-renders on every progress tick. The row itself is memoized; this thin
 * wrapper hands it handlers that never change identity and always call the newest ones.
 */
export function StudyFileEntry(props: StudyFileEntryProps) {
  const latest = useRef(props);
  useLayoutEffect(() => { latest.current = props; });
  const [stable] = useState(() => ({
    onSelect: () => latest.current.onSelect(),
    onOpen: () => latest.current.onOpen(),
    onPreview: () => latest.current.onPreview(),
    onDownload: () => latest.current.onDownload(),
    onPrepareForLovable: () => latest.current.onPrepareForLovable(),
    onOrganize: () => latest.current.onOrganize(),
    onToggleMySpace: () => latest.current.onToggleMySpace(),
    onStar: () => latest.current.onStar(),
    onMove: (direction: -1 | 1) => latest.current.onMove(direction),
    onRemove: () => latest.current.onRemove(),
    onCopy: () => latest.current.onCopy(),
    onDrop: (id: string) => latest.current.onDrop(id),
    onMoveTo: () => latest.current.onMoveTo?.(),
    onOpenReady: () => latest.current.onOpenReady?.(),
    onCancelOpening: () => latest.current.onCancelOpening?.(),
    onOffline: () => latest.current.onOffline?.(),
    onOpenWith: () => latest.current.onOpenWith?.(),
  }));
  const { onMoveTo, onOpenReady, onCancelOpening, onOffline, onOpenWith, ...always } = stable;
  return (
    <StudyFileEntryRow
      item={props.item}
      grid={props.grid}
      selected={props.selected}
      disabled={props.disabled}
      offline={props.offline}
      draggable={props.draggable}
      canUp={props.canUp}
      canDown={props.canDown}
      inMySpace={props.inMySpace}
      {...always}
      {...(props.onMoveTo ? { onMoveTo } : {})}
      {...(props.onOpenReady ? { onOpenReady } : {})}
      {...(props.onCancelOpening ? { onCancelOpening } : {})}
      {...(props.onOffline ? { onOffline } : {})}
      {...(props.onOpenWith ? { onOpenWith } : {})}
      {...(props.openingPercent !== undefined ? { openingPercent: props.openingPercent } : {})}
      {...(props.readThumbnail ? { readThumbnail: props.readThumbnail } : {})}
    />
  );
}

const StudyFileEntryRow = memo(function StudyFileEntryRow({
  item,
  grid,
  selected,
  disabled,
  offline,
  draggable,
  canUp,
  canDown,
  onSelect,
  onOpen,
  onDownload,
  onOrganize,
  onMoveTo,
  onToggleMySpace,
  inMySpace,
  onStar,
  onMove,
  onRemove,
  onCopy,
  onDrop,
  openingPercent,
  onOpenReady,
  onCancelOpening,
  onOffline,
  onOpenWith,
  readThumbnail,
}: StudyFileEntryProps) {
  const telegramLink = telegramMessageLink(item.remote);
  const telegramPdfShortcut = telegramPdfQuickOpen(item);
  const telegramPdfIconUrl = telegramPdfShortcut?.icon === "filled"
    ? filledTelegramPdfIcon.url
    : outlineTelegramPdfIcon.url;
  const icon =
    item.kind === "image" ? (
      <Image className="size-5" />
    ) : item.kind === "audio" ? (
      <Mic className="size-5" />
    ) : item.kind === "video" ? (
      <Play className="size-5" />
    ) : (
      <LovableIcon name="file" className="size-5" />
    );
  const tint =
    item.kind === "pdf"
      ? "bg-file-pdf text-file-pdf-foreground"
      : item.kind === "video"
        ? "bg-file-video text-file-video-foreground"
        : "bg-file-image text-file-image-foreground";
  return (
    <div
      draggable={draggable && !disabled}
      onDragStart={(event) => event.dataTransfer.setData("text/plain", item.id)}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        onDrop(event.dataTransfer.getData("text/plain"));
      }}
      data-grid={grid}
      data-selected={selected}
      className={
        grid
          ? "study-entry group min-w-0"
          : "study-entry group grid min-w-0 grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 border-b border-border py-3"
      }
    >
      {grid ? (
        <OpenButton
          variant="ghost"
          aria-label={`Open ${item.name}`}
          locked={disabled}
          onClick={onOpen}
          className="relative mb-2 flex aspect-square h-auto w-full items-center justify-center rounded-md bg-muted hover:bg-secondary"
        >
          {item.kind === "image" && readThumbnail ? <StudyImageThumbnail item={item} read={readThumbnail}
            fallback={<span className={`flex size-12 items-center justify-center rounded-md ${tint}`}>{icon}</span>} /> :
            <span className={`flex size-12 items-center justify-center rounded-md ${tint}`}>{icon}</span>}
          {item.kind === "image" && <span className="absolute bottom-2 left-2 rounded-md bg-background/90 px-2 py-1 text-[11px] font-medium text-foreground shadow-sm">{formatBytes(item.size)}</span>}
          {item.kind === "video" && (
            <span className="absolute bottom-3 left-3 text-xs text-muted-foreground">Video</span>
          )}
          {offline && <span aria-hidden="true" className="downloaded-badge downloaded-badge-floating"><span className="downloaded-dot" />Downloaded</span>}
          {selected && <CheckSquare className="absolute top-3 right-3 text-primary" />}
        </OpenButton>
      ) : (
        <div className={`flex size-10 items-center justify-center rounded-lg ${tint}`}>{icon}</div>
      )}
      <div className={grid ? "grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-1" : "contents"}>
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-1">
            <OpenButton
              variant="ghost"
              className="h-auto min-w-0 flex-1 justify-start p-0 text-left font-medium hover:bg-transparent"
              onClick={onOpen}
              locked={disabled}
              title={item.name}
            >
              {item.remote && item.localId && <span aria-hidden="true" className="downloaded-dot mr-1.5" />}
              <h3 className="min-w-0 truncate text-sm leading-6">{item.name}</h3>
            </OpenButton>
            {telegramPdfShortcut && <Button asChild variant="ghost" size="icon" className="size-8 shrink-0">
              <TelegramMessageAnchor
                href={telegramPdfShortcut.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open ${item.name} in Telegram`}
                title="Open PDF in Telegram"
              >
                <span
                  aria-hidden="true"
                  data-telegram-pdf-icon={telegramPdfShortcut.icon}
                  className="telegram-pdf-link-icon block size-4 shrink-0 bg-foreground"
                  style={{ maskImage: `url("${telegramPdfIconUrl}")`, WebkitMaskImage: `url("${telegramPdfIconUrl}")` }}
                />
              </TelegramMessageAnchor>
            </Button>}
          </div>
          <p className="truncate text-[11px] leading-5 text-muted-foreground">
            {offline && (grid
              ? <span className="sr-only">Downloaded · </span>
              : <><span className="downloaded-badge"><span aria-hidden="true" className="downloaded-dot" />Downloaded</span>{" · "}</>)}
            {item.kind.toUpperCase()} · {formatBytes(item.size)} ·{" "}
            {new Date(item.date).toLocaleDateString("en-IN", { month: "short", day: "numeric" })}
            {item.status === "completed" ? " · Completed" : ""}
            {item.remote && item.localId ? " · Uploaded to Telegram" : ""}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <Button
            variant={selected ? "secondary" : "ghost"}
            size="icon"
            className="size-8"
            title={selected ? "Deselect file" : "Select file"}
            aria-label={`${selected ? "Deselect" : "Select"} ${item.name}`}
            aria-pressed={selected}
            onClick={onSelect}
          >
            <CheckSquare className={selected ? "fill-primary/15 text-primary" : ""} />
          </Button>
          {!grid && (
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              title="Bookmark"
              aria-label={`Star ${item.name}`}
              onClick={onStar}
            >
              <Bookmark
                className={item.starred ? "fill-primary text-primary" : "text-foreground"}
              />
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                aria-label={`File actions for ${item.name}`}
                title="File actions"
              >
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="max-h-[70dvh] w-56 overflow-y-auto rounded-lg p-2">
              <OpenMenuItem onSelect={onOpen} locked={disabled} className="gap-3 py-2.5">
                <FileText />
                {item.kind === "video" ? "Watch video" : item.kind === "audio" ? "Play audio" : "Open file"}
              </OpenMenuItem>
              {telegramLink && (
                <DropdownMenuItem asChild className="gap-3 py-2.5">
                  <TelegramMessageAnchor href={telegramLink}>
                    <ExternalLink />
                    Open in Telegram
                  </TelegramMessageAnchor>
                </DropdownMenuItem>
              )}
              {onOpenWith && (item.kind === "pdf" || item.kind === "image") && <OpenMenuItem onSelect={onOpenWith} locked={disabled} className="gap-3 py-2.5">
                <ExternalLink />Open with…
              </OpenMenuItem>}
              <DropdownMenuItem onSelect={onOrganize} className="gap-3 py-2.5">
                <FolderPlus />
                {onMoveTo ? "File details & notes" : "Add to collection"}
              </DropdownMenuItem>
              {onMoveTo && <DropdownMenuItem onSelect={onMoveTo} className="gap-3 py-2.5"><FolderPlus />Move to folder…</DropdownMenuItem>}
              <DropdownMenuItem onSelect={onToggleMySpace} className="gap-3 py-2.5">
                {inMySpace ? <FolderMinus /> : <FolderPlus />}
                {inMySpace ? "Remove from My Space" : "Add to My Space"}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={onStar} className="gap-3 py-2.5">
                <Bookmark />
                {item.starred ? "Remove bookmark" : "Bookmark"}
              </DropdownMenuItem>
              <OpenMenuItem onSelect={onDownload} locked={disabled} className="gap-3 py-2.5">
                <Download />
                Download
              </OpenMenuItem>
              {onOffline && item.kind === "pdf" && <OpenMenuItem onSelect={onOffline} locked={disabled} className="gap-3 py-2.5">
                {offline ? <Trash2 /> : <Download />}
                {offline ? "Remove offline copy" : "Save offline copy"}
              </OpenMenuItem>}
              <DropdownMenuItem onSelect={onCopy} disabled={!item.remote} className="gap-3 py-2.5">
                <Link />
                Copy Telegram link
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={onOrganize} className="gap-3 py-2.5">
                <Info />
                File info & notes
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={onSelect} className="gap-3 py-2.5">
                <CheckSquare />
                {selected ? "Deselect" : "Select"}
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => onMove(-1)}
                disabled={!canUp}
                className="gap-3 py-2.5"
              >
                <ArrowUp />
                Move up
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => onMove(1)}
                disabled={!canDown}
                className="gap-3 py-2.5"
              >
                <ArrowDown />
                Move down
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={onRemove} className="gap-3 py-2.5 text-destructive">
                <Trash2 />
                Remove library entry
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      {openingPercent !== undefined && (
        <div className={grid ? "mt-2 space-y-2" : "col-span-full mt-2 space-y-2"}>
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>{openingPercent === 100 ? "PDF ready" : "Loading PDF"}</span>
            <span className="tabular-nums">{openingPercent}%</span>
          </div>
          <Progress value={openingPercent} aria-label={`Loading ${item.name}`} />
          {onCancelOpening && <Button variant="outline" size="sm" onClick={onCancelOpening}>Cancel opening</Button>}
          {onOpenReady && <Button variant="outline" size="sm" onClick={onOpenReady}><FileText />Open PDF</Button>}
        </div>
      )}
    </div>
  );
});
