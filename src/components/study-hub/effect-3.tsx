
import { useEffect } from "react";

import type { Context } from "./context";

import { useEffectEvent } from "react";
export function useWorkspaceEffect3(ctx: Context) { const runEffect = useEffectEvent(() => {
    const sync = () => ctx.setOnline(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }); useEffect(() => runEffect(), []); }