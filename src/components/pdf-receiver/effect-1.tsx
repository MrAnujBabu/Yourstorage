

import { useEffect } from "react";
import { loadLibrary, supportsDirectoryPicker } from "@/lib/local-pdf-store";

import type { Context } from "./context";

import { useEffectEvent } from "react";
export function useWorkspaceEffect1(ctx: Context) { const runEffect = useEffectEvent(() => {
    ctx.setDirectorySupport(supportsDirectoryPicker());
    ctx.folderInputRef.current?.setAttribute("webkitdirectory", "");
    ctx.folderInputRef.current?.setAttribute("directory", "");

    let active = true;
    loadLibrary()
      .then((snapshot) => {
        if (!active) return;
        ctx.setFolders(snapshot.folders);
        ctx.setFiles(snapshot.files);
      })
      .catch(() => {
        if (active) {
          ctx.setNotice("Folder links cannot be remembered in this browser, but local selection still works.");
        }
      })
      .finally(() => {
        if (active) ctx.setReady(true);
      });

    return () => {
      active = false;
    };
  }); useEffect(() => runEffect(), []); }