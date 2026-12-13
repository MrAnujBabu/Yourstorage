
import { useEffect } from "react";

import { loadLibrary, loadStudyCatalog, loadTelegramVault, loadDeviceSession, loadBackupState, listOfflineMediaIds, browserStorageUsage } from "@/lib/local-pdf-store";

import { mergeItems } from "@/lib/study-library";
import { loadKeepOpenedPdfs } from "@/lib/offline-preference";

import type { Context } from "./context";
import * as Shared from "./shared";

const fromLocal = Shared.fromLocal;

import { useEffectEvent } from "react";
export function useWorkspaceEffect4(ctx: Context) { const runEffect = useEffectEvent(() => {
    ctx.folderInput.current?.setAttribute("webkitdirectory", "");
    ctx.setKeepOpened(loadKeepOpenedPdfs());
    let active = true;
    Promise.all([
      loadStudyCatalog(),
      loadLibrary(),
      loadTelegramVault(),
      loadDeviceSession(),
      loadBackupState(),
    ])
      .then(([saved, local, storedVault, storedDeviceSession, storedBackupState]) => {
        if (!active) return;
        ctx.setLocalFiles(local.files);
        ctx.setLocalFolders(local.folders);
        ctx.setVault(storedVault);
        ctx.setDeviceSession(storedDeviceSession);
        ctx.setBackupState(storedBackupState);
        ctx.update({ ...saved, items: mergeItems(saved.items, local.files.map(fromLocal)) });
        void listOfflineMediaIds().then((ids) => { if (active) ctx.setOfflineIds(ids); }).catch(() => undefined);
        void browserStorageUsage().then((value) => { if (active) ctx.setStorage(value); }).catch(() => undefined);
      })
      .catch(() => {
        if (active)
          ctx.setError("Browser storage is unavailable. Export your catalog before closing this tab.");
      })
      .finally(() => {
        if (active) {
          // The Telegram dialog opens only from a deliberate user action, never on load.
          ctx.setReady(true);
          ctx.setBackupReady(true);
        }
      });
    return () => {
      active = false;
      ctx.mediaMemory.current.clear();
      ctx.cancelRef.current = true;
      ctx.scanControl.current?.abort();
      ctx.authAttempt.current++;
      ctx.authAnswer.current?.reject(new Error("AUTH_USER_CANCEL"));
      void ctx.bridge.current?.disconnect().catch(() => undefined);
    };
  }); useEffect(() => runEffect(), []); }