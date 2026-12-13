
import { useEffect } from "react";

import { BACKUP_REMINDER_MS, isCatalogEmpty } from "@/lib/workspace-backup";

import type { Context } from "./context";

import { useEffectEvent } from "react";
export function useWorkspaceEffect10(ctx: Context) { const runEffect = useEffectEvent(() => {
    // The reminder clock starts the first time this browser holds a library.
    if (!ctx.backupReady || ctx.backupState.remindAt !== undefined || isCatalogEmpty(ctx.catalog)) return;
    ctx.rememberBackupState({ ...ctx.backupState, remindAt: Date.now() + BACKUP_REMINDER_MS });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }); useEffect(() => runEffect(), [ctx.backupReady, ctx.backupState, ctx.catalog]); }