
import { useEffect } from "react";

import type { Context } from "./context";

import { useEffectEvent } from "react";
export function useWorkspaceEffect13(ctx: Context) { const runEffect = useEffectEvent(() => {
    ctx.setScanOffset(0);
    ctx.setScanDone(false);
  }); useEffect(() => runEffect(), [ctx.channel, ctx.syncAfter, ctx.syncBefore, ctx.syncKind, ctx.syncQuery]); }