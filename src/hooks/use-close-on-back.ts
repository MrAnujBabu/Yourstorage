import { useCallback, useEffect, useRef } from "react";

const MARK = "studyViewerOpen";

function marked(): boolean {
  const state: unknown = window.history.state;
  return typeof state === "object" && state !== null && (MARK in state ? state[MARK] : undefined) === true;
}

/**
 * Lets the browser Back button (Android included) close an open reader instead of
 * leaving the page. Opening adds one history step at the same address; Back removes it
 * and closes. The returned function closes through the same step so no entry is left behind.
 */
export function useCloseOnBack(onClose: () => void): () => void {
  const latest = useRef(onClose);
  useEffect(() => { latest.current = onClose; }, [onClose]);

  useEffect(() => {
    if (!marked()) {
      const state: unknown = window.history.state;
      window.history.pushState({ ...(typeof state === "object" && state !== null ? state : {}), [MARK]: true }, "");
    }
    const back = () => {
      if (!marked()) latest.current();
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);

  return useCallback(() => {
    if (marked()) window.history.back();
    else latest.current();
  }, []);
}
