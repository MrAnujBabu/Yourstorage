
import { useEffect } from "react";

import { autoBackupWait, isCatalogEmpty } from "@/lib/workspace-backup";

import type { Context } from "./context";

import { useEffectEvent } from "react";
export function useWorkspaceEffect11(ctx: Context) { const runEffect = useEffectEvent(() => {
    if (!ctx.backupReady) return;
    const wait = autoBackupWait({
      auto: ctx.backupState.auto,
      connected: ctx.connected,
      busy: Boolean(ctx.busy) || ctx.uploading || ctx.backupBusy,
      empty: isCatalogEmpty(ctx.catalog),
      fingerprint: ctx.backupFingerprint,
      lastFingerprint: ctx.backupState.lastFingerprint,
      lastAt: ctx.backupState.lastAt,
      changedAt: ctx.backupChangeAt.current,
      now: Date.now(),
    });
    if (wait === null) return;
    const timer = window.setTimeout(() => void ctx.createLibraryBackup(true), wait);
    return () => window.clearTimeout(timer);
  }); useEffect(() => runEffect(), [ctx.backupReady, ctx.backupState, ctx.connected, ctx.busy, ctx.uploading, ctx.backupBusy, ctx.backupFingerprint, ctx.catalog]); }