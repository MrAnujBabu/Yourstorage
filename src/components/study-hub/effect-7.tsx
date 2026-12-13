
import { useEffect } from "react";

import { saveStudyCatalog } from "@/lib/local-pdf-store";

import type { Context } from "./context";
import * as Shared from "./shared";

const message = Shared.message;

import { useEffectEvent } from "react";
export function useWorkspaceEffect7(ctx: Context) { const runEffect = useEffectEvent(() => {
    if (ctx.ready) void saveStudyCatalog(ctx.catalog).catch((err) => ctx.setError(message(err)));
  }); useEffect(() => runEffect(), [ctx.catalog, ctx.ready]); }