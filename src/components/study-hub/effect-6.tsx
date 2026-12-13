
import { useEffect } from "react";

import type { Context } from "./context";

import { useEffectEvent } from "react";
export function useWorkspaceEffect6(ctx: Context) { const runEffect = useEffectEvent(() => {
    if (!ctx.ready || !ctx.connected) return;
    const client = ctx.bridge.current;
    if (!client) return;
    let active = true;
    let fallbackTimer: number | null = null;
    const clearFallback = () => {
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
    };
    const startFreshRestore = () => {
      if (!active || ctx.bridge.current !== client) return;
      active = false;
      clearFallback();
      ctx.bridge.current = null;
      void client.disconnect().catch(() => undefined);
      ctx.setConnected(false);
    };
    const unsubscribe = client.onConnectionState((transportState) => {
      if (!active || ctx.bridge.current !== client) return;
      if (transportState === "connected") {
        clearFallback();
        ctx.setReconnectStatus("idle");
        ctx.setConnected(true);
        if (ctx.interruptedWarning.current) {
          ctx.interruptedWarning.current = false;
          ctx.setError((previous) => previous === ctx.reconnectWarning ? "" : previous);
          ctx.setNotice("Telegram reconnected. Before repeating an upload, forward, or delete, check Telegram to avoid duplicates.");
        }
        return;
      }
      if (transportState === "broken") {
        startFreshRestore();
        return;
      }
      ctx.setReconnectStatus("reconnecting");
      if (fallbackTimer === null) {
        fallbackTimer = window.setTimeout(startFreshRestore, 60_000);
      }
    });
    return () => {
      active = false;
      clearFallback();
      unsubscribe();
    };
  }); useEffect(() => runEffect(), [ctx.ready, ctx.connected]); }