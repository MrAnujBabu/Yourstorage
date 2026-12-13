
import { useEffect } from "react";

import { fileLooseMySpaceItems } from "@/lib/study-library";

import type { Context } from "./context";

import { useEffectEvent } from "react";
export function useWorkspaceEffect15(ctx: Context) { const runEffect = useEffectEvent(() => {
    if (!ctx.ready || ctx.currentPage !== "/space") return;
    const filed = fileLooseMySpaceItems(ctx.current.current, crypto.randomUUID());
    if (filed !== ctx.current.current) ctx.update(filed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }); useEffect(() => runEffect(), [ctx.ready, ctx.currentPage, ctx.catalog]); }