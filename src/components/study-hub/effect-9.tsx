
import { useEffect } from "react";

import { foldersNeedingAccess } from "@/lib/local-pdf-store";

import type { Context } from "./context";

import { useEffectEvent } from "react";
export function useWorkspaceEffect9(ctx: Context) { const runEffect = useEffectEvent(() => {
    let active = true;
    void foldersNeedingAccess(ctx.localFolders).then((ids) => { if (active) ctx.setNeedAccess(ids); }).catch(() => undefined);
    return () => { active = false; };
  }); useEffect(() => runEffect(), [ctx.localFolders]); }