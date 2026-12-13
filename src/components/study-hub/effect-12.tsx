
import { useEffect } from "react";

import type { Context } from "./context";

import { useEffectEvent } from "react";
export function useWorkspaceEffect12(ctx: Context) { const runEffect = useEffectEvent(() => {
    if (!ctx.notice) return;
    const timer = window.setTimeout(() => ctx.setNotice(""), 4000);
    return () => window.clearTimeout(timer);
  }); useEffect(() => runEffect(), [ctx.notice]); }