import { isRecord } from "@/lib/value-guards";

import { useEffect } from "react";

import { NATIVE_OPEN_ERROR } from "@/lib/native-file-open";
import { TELEGRAM_APP_OPEN_ERROR } from "@/lib/telegram-app-link";

import type { Context } from "./context";

import { useEffectEvent } from "react";
export function useWorkspaceEffect2(ctx: Context) { const runEffect = useEffectEvent(() => {
    // Android app only: the phone had no app able to open the file, or the copy failed.
    const onDeviceOpenError = (event: Event) => {
      const raw: unknown = event instanceof CustomEvent ? event.detail : null;
      const detail = isRecord(raw) ? raw : null;
      if (detail?.["kind"] === "pdf" && detail["blob"] instanceof Blob) {
        const blob = detail["blob"];
        ctx.setPdfOpening((previous) => previous ? { ...previous, percent: 100, ready: blob } : previous);
      }
      ctx.setError(
        "This phone could not open the file. Install a PDF reader such as Google Drive, free some storage, then try again.",
      );
    };
    const onTelegramOpenError = () => ctx.setError("Could not open Telegram app. Install or enable Telegram on this phone, then try again.");
    window.addEventListener(NATIVE_OPEN_ERROR, onDeviceOpenError);
    window.addEventListener(TELEGRAM_APP_OPEN_ERROR, onTelegramOpenError);
    return () => {
      window.removeEventListener(NATIVE_OPEN_ERROR, onDeviceOpenError);
      window.removeEventListener(TELEGRAM_APP_OPEN_ERROR, onTelegramOpenError);
    };
  }); useEffect(() => runEffect(), []); }