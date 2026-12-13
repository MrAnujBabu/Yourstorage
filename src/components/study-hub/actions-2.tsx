

import { saveTelegramVault, saveDeviceSession, requestPersistentStorage } from "@/lib/local-pdf-store";

import { resolveChannelSource, mergeItems, scanChannelPages, type StudyItem, syncDateBounds } from "@/lib/study-library";
import { reportTelegramAuthError, requireSecureTelegramBrowser, type TelegramAuthStage } from "@/lib/telegram-security";

import { createDeviceKey, decryptSession, type DeviceSession } from "@/lib/session-vault";
import { isCatalogEmpty } from "@/lib/workspace-backup";
import { telegramSessionRejected } from "@/lib/telegram-security";
import type { Context } from "./context";
import * as Shared from "./shared";

const message = Shared.message;

export async function login(ctx: Context) {
    const attempt = ++ctx.authAttempt.current;
    let stage: TelegramAuthStage = "authentication";
    let deviceLoginSaved = false;
    ctx.setError("");
    ctx.setAuthStep("connecting");
    try {
      requireSecureTelegramBrowser(window.isSecureContext, navigator.onLine);
      if (
        !Number.isSafeInteger(Number(ctx.apiId)) ||
        Number(ctx.apiId) <= 0 ||
        !/^[a-f0-9]{32}$/i.test(ctx.apiHash.trim())
      )
        throw new Error("Enter a valid numeric API ID and 32-character API Hash.");
      if (ctx.remember && ctx.passphrase.length < 12)
        throw new Error("Use an unlock passphrase with at least 12 characters.");
      stage = "module";
      const { prepareTelegramBrowser } = await import("@/lib/browser-runtime");
      prepareTelegramBrowser();
      const { TelegramBridge } = await import("@/lib/telegram-bridge");
      const client = new TelegramBridge(Number(ctx.apiId), ctx.apiHash.trim());
      ctx.bridge.current = client;
      stage = "authentication";
      await client.login(ctx.phone, (step) => {
        if (attempt !== ctx.authAttempt.current) throw new Error("AUTH_USER_CANCEL");
        ctx.setPhone("");
        ctx.setAuthStep(step);
        ctx.setAnswer("");
        return new Promise((resolve, reject) => {
          ctx.authAnswer.current = { resolve, reject };
        });
      });
      if (attempt !== ctx.authAttempt.current) {
        await client.disconnect();
        return;
      }
      if (ctx.remember) {
        stage = "storage";
        const encrypted = await client.encryptedSession(ctx.passphrase);
        if (attempt !== ctx.authAttempt.current) {
          await client.disconnect();
          return;
        }
        await saveTelegramVault(encrypted);
        await saveDeviceSession(null);
        if (attempt !== ctx.authAttempt.current) {
          await client.disconnect();
          return;
        }
        ctx.setVault(encrypted);
        ctx.setDeviceSession(null);
      } else if (ctx.stayConnected) {
        stage = "storage";
        try {
          const key = await createDeviceKey();
          const sealed: DeviceSession = { key, vault: await client.deviceSession(key) };
          if (attempt !== ctx.authAttempt.current) {
            await client.disconnect();
            return;
          }
          await saveDeviceSession(sealed);
          deviceLoginSaved = true;
          ctx.setDeviceSession(sealed);
          if (attempt !== ctx.authAttempt.current) {
            await saveDeviceSession(null).catch(() => undefined);
            ctx.setDeviceSession(null);
            await client.disconnect();
            return;
          }
          await saveTelegramVault(null);
          ctx.setVault(null);
          void requestPersistentStorage();
        } catch (storageError) {
          ctx.setError(reportTelegramAuthError(storageError, "storage"));
        }
      } else {
        await saveDeviceSession(null);
        await saveTelegramVault(null);
        ctx.setDeviceSession(null);
        ctx.setVault(null);
      }
      ctx.setPassphrase("");
      ctx.setConnected(true);
      ctx.setLoginRejected(false);
      ctx.setAuthOpen(false);
      ctx.setAuthStep("idle");
      ctx.setApiHash("");
      ctx.setPhone("");
      ctx.setAnswer("");
      ctx.setNotice(
        ctx.remember
          ? "Telegram connected. Enter your passphrase after a reload."
          : ctx.stayConnected && deviceLoginSaved
            ? "Telegram connected. This device will reconnect automatically after refresh."
            : "Telegram connected. This login will not be kept after refresh.",
      );
      try {
        ctx.setDestinations(await client.destinations());
      } catch {
        ctx.setNotice(
          "Connected. Saved Messages is available; refresh destinations to list your channels.",
        );
      }
      if (isCatalogEmpty(ctx.current.current)) void ctx.offerAvailableBackups(client);
    } catch (err) {
      if (attempt !== ctx.authAttempt.current) return;
      ctx.setError(reportTelegramAuthError(err, stage));
      ctx.setAuthStep("idle");
      await ctx.bridge.current?.disconnect().catch(() => undefined);
      ctx.bridge.current = null;
    } finally {
      if (attempt === ctx.authAttempt.current) {
        ctx.setApiHash("");
        ctx.setPhone("");
        ctx.setAnswer("");
        ctx.setPassphrase("");
      }
    }
  }
export async function saveConnectedLogin(ctx: Context) {
    const client = ctx.bridge.current;
    if (!ctx.connected || !client) return;
    const attempt = ++ctx.authAttempt.current;
    ctx.setAuthStep("connecting");
    ctx.setError("");
    try {
      requireSecureTelegramBrowser(window.isSecureContext, navigator.onLine);
      const encrypted = await client.encryptedSession(ctx.passphrase);
      if (attempt !== ctx.authAttempt.current) return;
      await saveDeviceSession(null);
      ctx.setDeviceSession(null);
      await saveTelegramVault(encrypted);
      // Storage has completed even if the dialog was closed during the write.
      if (ctx.bridge.current === client) ctx.setVault(encrypted);
      if (attempt !== ctx.authAttempt.current) return;
      ctx.setNotice(
        "Login saved encrypted. After refresh, enter only your local unlock passphrase; no API details or OTP unless Telegram revokes the session.",
      );
      ctx.setPassphraseSaveOpen(false);
      ctx.setAuthOpen(false);
    } catch (err) {
      if (attempt === ctx.authAttempt.current) ctx.setError(reportTelegramAuthError(err, "storage"));
    } finally {
      if (attempt === ctx.authAttempt.current) {
        ctx.setPassphrase("");
        ctx.setAuthStep("idle");
      }
    }
  }
export async function saveConnectedDeviceLogin(ctx: Context) {
    const client = ctx.bridge.current;
    if (!ctx.connected || !client) return;
    const attempt = ++ctx.authAttempt.current;
    ctx.setAuthStep("connecting");
    ctx.setError("");
    try {
      const key = await createDeviceKey();
      const sealed: DeviceSession = { key, vault: await client.deviceSession(key) };
      if (attempt !== ctx.authAttempt.current) return;
      await saveDeviceSession(sealed);
      if (attempt !== ctx.authAttempt.current) {
        await saveDeviceSession(null).catch(() => undefined);
        return;
      }
      ctx.setDeviceSession(sealed);
      await saveTelegramVault(null);
      ctx.setVault(null);
      void requestPersistentStorage();
      ctx.setPassphraseSaveOpen(false);
      ctx.setNotice("This device will reconnect to Telegram automatically after refresh.");
      ctx.setAuthOpen(false);
    } catch (err) {
      if (attempt === ctx.authAttempt.current) ctx.setError(reportTelegramAuthError(err, "storage"));
    } finally {
      if (attempt === ctx.authAttempt.current) ctx.setAuthStep("idle");
    }
  }
export async function unlock(ctx: Context) {
    if (!ctx.vault) return;
    const attempt = ++ctx.authAttempt.current;
    let stage: TelegramAuthStage = "authentication";
    ctx.setAuthStep("connecting");
    ctx.setError("");
    try {
      requireSecureTelegramBrowser(window.isSecureContext, navigator.onLine);
      const saved = await decryptSession(ctx.vault, ctx.passphrase);
      if (attempt !== ctx.authAttempt.current) return;
      stage = "module";
      const { prepareTelegramBrowser } = await import("@/lib/browser-runtime");
      prepareTelegramBrowser();
      const { TelegramBridge } = await import("@/lib/telegram-bridge");
      const client = new TelegramBridge(saved.apiId, saved.apiHash, saved.session);
      ctx.bridge.current = client;
      stage = "authentication";
      await client.restore();
      if (attempt !== ctx.authAttempt.current) {
        await client.disconnect();
        return;
      }
      ctx.setConnected(true);
      ctx.setLoginRejected(false);
      ctx.setAuthOpen(false);
      ctx.setPassphrase("");
      ctx.setNotice("Saved Telegram session unlocked in this tab.");
      try {
        ctx.setDestinations(await client.destinations());
      } catch {
        ctx.setNotice(
          "Session unlocked. Saved Messages is available; refresh destinations to list channels.",
        );
      }
      if (isCatalogEmpty(ctx.current.current)) void ctx.offerAvailableBackups(client);
    } catch (err) {
      if (attempt !== ctx.authAttempt.current) return;
      ctx.setError(reportTelegramAuthError(err, stage));
      if (telegramSessionRejected(err)) {
        await saveTelegramVault(null).catch(() => undefined);
        ctx.setVault(null);
      }
      await ctx.bridge.current?.disconnect().catch(() => undefined);
      ctx.bridge.current = null;
      ctx.setConnected(false);
    } finally {
      if (attempt === ctx.authAttempt.current) {
        ctx.setAuthStep("idle");
        ctx.setPassphrase("");
      }
    }
  }
export function closeAuth(ctx: Context) {
    ctx.authAttempt.current++;
    ctx.authAnswer.current?.reject(new Error("AUTH_USER_CANCEL"));
    ctx.authAnswer.current = null;
    ctx.setAuthOpen(false);
    ctx.setApiHash("");
    ctx.setPhone("");
    ctx.setAuthStep("idle");
    ctx.setAnswer("");
    ctx.setPassphrase("");
    if (!ctx.connected) void ctx.bridge.current?.disconnect().catch(() => undefined);
  }
export async function scan(ctx: Context, all = false) {
    const client = ctx.bridge.current;
    if (!client || !ctx.connected) {
      ctx.setAuthOpen(true);
      return;
    }
    ctx.setError("");
    ctx.setBusy("Scanning channel…");
    const controller = new AbortController();
    ctx.scanControl.current = controller;
    let scannedMessages = 0;
    try {
      const filters = { after: ctx.syncAfter, before: ctx.syncBefore, kind: ctx.syncKind, query: ctx.syncQuery };
      syncDateBounds(filters);
      const name = resolveChannelSource(ctx.channel, ctx.current.current.channels);
      const result = await scanChannelPages<StudyItem>({
        startOffset: ctx.scanOffset,
        all,
        signal: controller.signal,
        fetchPage: async (offset) => {
          let pageMessages = 0;
          const page = await client.scan(name, offset, controller.signal, (count) => {
            pageMessages = count;
            if (count % 10 === 0 || count === 1) ctx.setBusy(`Scanning: ${scannedMessages + count} messages…`);
          }, filters);
          scannedMessages += pageMessages;
          return page;
        },
        onPage: (page) => {
          // Save every completed page before requesting the next one so Stop never
          // discards an entire full-channel run.
          ctx.update({ ...ctx.current.current, items: mergeItems(ctx.current.current.items, page.items) });
          ctx.setScanOffset(page.nextOffset);
          ctx.setScanDone(page.exhausted);
        },
      });
      ctx.setNotice(
        `${result.items.length} matching items indexed.${result.exhausted ? " Selected scan complete." : " More results available."}`,
      );
    } catch (err) {
      ctx.setError(message(err));
    } finally {
      ctx.setBusy("");
      ctx.scanControl.current = null;
    }
  }