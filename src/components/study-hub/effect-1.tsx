import { setRefValue } from "@/lib/ref-value";

import { useEffect } from "react";

import type { Context } from "./context";

import { useEffectEvent } from "react";
export function useWorkspaceEffect1(ctx: Context) { const runEffect = useEffectEvent(() => { setRefValue(ctx.interruptedWarning, ctx.error === ctx.reconnectWarning); }); useEffect(() => runEffect(), [ctx.error]); }