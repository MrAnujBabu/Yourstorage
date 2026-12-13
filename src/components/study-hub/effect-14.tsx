
import { useEffect } from "react";

import type { Context } from "./context";

import { useEffectEvent } from "react";
export function useWorkspaceEffect14(ctx: Context) { const runEffect = useEffectEvent(() => {
    ctx.setSelected([]);
  }); useEffect(() => runEffect(), [ctx.query, ctx.tag, ctx.kind, ctx.folder, ctx.minMB, ctx.maxMB, ctx.after, ctx.before, ctx.sourceFilter]); }