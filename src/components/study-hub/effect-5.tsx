
import { useEffect } from "react";

import { saveDeviceSession, requestPersistentStorage } from "@/lib/local-pdf-store";

import { requireSecureTelegramBrowser } from "@/lib/telegram-security";

import { openSession } from "@/lib/session-vault";
import type { TelegramBridge } from "@/lib/telegram-bridge";
import { isCatalogEmpty } from "@/lib/workspace-backup";
import { telegramReconnectDelay, telegramSessionRejected } from "@/lib/telegram-security";
import type { Context } from "./context";

import { useEffectEvent } from "react";
export function useWorkspaceEffect5(ctx: Context) { const runEffect = useEffectEvent(() => {
    if (!ctx.ready || !ctx.deviceSession || ctx.connected) {
      ctx.setReconnectStatus("idle");
      return;
    }
    let active = true;
    let failures = 0;
    const clearTimer = () => {
      if (ctx.reconnectTimer.current !== null) {
        window.clearTimeout(ctx.reconnectTimer.current);
        ctx.reconnectTimer.current = null;
      }
    };
    const reconnect = async () => {
      clearTimer();
      if (!active || ctx.connected || !ctx.deviceSession) return;
      if (!navigator.onLine) {
        ctx.setReconnectStatus("waiting");
        return;
      }
      ctx.setReconnectStatus("reconnecting");
      let client: TelegramBridge | null = null;
      try {
        requireSecureTelegramBrowser(window.isSecureContext, navigator.onLine);
        const credentials = await openSession(ctx.deviceSession.vault, ctx.deviceSession.key);
        const { prepareTelegramBrowser } = await import("@/lib/browser-runtime");
        prepareTelegramBrowser();
        const { TelegramBridge } = await import("@/lib/telegram-bridge");
        client = new TelegramBridge(credentials.apiId, credentials.apiHash, credentials.session);
        ctx.bridge.current = client;
        await client.restore();
        if (!active) {
          await client.disconnect().catch(() => undefined);
          return;
        }
        ctx.setConnected(true);
      ctx.setLoginRejected(false);
        ctx.setLoginRejected(false);
        ctx.setReconnectStatus("idle");
        void requestPersistentStorage();
        ctx.setNotice("Telegram reconnected on this device.");
        void client.destinations().then(ctx.setDestinations).catch(() => undefined);
        if (isCatalogEmpty(ctx.current.current)) void ctx.offerAvailableBackups(client);
      } catch (err) {
        await client?.disconnect().catch(() => undefined);
        if (ctx.bridge.current === client) ctx.bridge.current = null;
        if (!active) return;
        if (telegramSessionRejected(err)) {
          await saveDeviceSession(null).catch(() => undefined);
          ctx.setDeviceSession(null);
          ctx.mediaMemory.current.clear();
          ctx.setPdfOpening(null);
          ctx.setLoginRejected(true);
          ctx.setReconnectStatus("failed");
          ctx.setError("Telegram no longer accepts the saved login. Sign in again to stay connected.");
          return;
        }
        const detail = err instanceof Error ? err.message : "";
        if (detail.includes("limiting") || detail === "DEVICE_LOGIN_UNREADABLE") {
          ctx.setReconnectStatus("failed");
          ctx.setError(
            detail.includes("limiting")
              ? detail
              : "This browser could not open the saved login. Keep it saved and try again, or sign in again.",
          );
          return;
        }
        failures += 1;
        ctx.setReconnectStatus("waiting");
        ctx.reconnectTimer.current = window.setTimeout(
          () => void reconnect(),
          telegramReconnectDelay(failures - 1),
        );
      }
    };
    const onOnline = () => void reconnect();
    const onOffline = () => {
      clearTimer();
      if (active) ctx.setReconnectStatus("waiting");
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    void reconnect();
    return () => {
      active = false;
      clearTimer();
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }); useEffect(() => runEffect(), [ctx.ready, ctx.deviceSession, ctx.connected, ctx.reconnectNonce]); }