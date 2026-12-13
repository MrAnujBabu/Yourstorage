import { setRefValue } from "@/lib/ref-value";

import { useEffect } from "react";

import { catalogFingerprint } from "@/lib/workspace-backup";

import type { Context } from "./context";

import { useEffectEvent } from "react";
export function useWorkspaceEffect8(ctx: Context) { const runEffect = useEffectEvent(() => {
    const fingerprint = catalogFingerprint(ctx.catalog);
    if (fingerprint !== ctx.priorBackupFingerprint.current) {
      setRefValue(ctx.priorBackupFingerprint, fingerprint);
      setRefValue(ctx.backupChangeAt, Date.now());
    }
  }); useEffect(() => runEffect(), [ctx.catalog]); }