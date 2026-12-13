import { renderSection2 } from './section-2';

import { Button } from "@/components/ui/button";

import { DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

import { StudyGlyph } from "@/components/study-glyph";

import type { Context } from "./context";
import * as Shared from "./shared";
const field = Shared.field;

const message = Shared.message;

export function renderSection3(ctx: Context) { return (<DialogContent
          className="max-h-[90dvh] w-[calc(100%-2rem)] scroll-pb-20 overflow-auto"
          {...(ctx.authFrame ? { style: ctx.authFrame } : {})}
        >
          <DialogTitle>Telegram connection</DialogTitle>
          <DialogDescription>
            Telegram connects directly; remembered sessions are encrypted in this browser.
          </DialogDescription>
          <details className="text-xs leading-5 text-muted-foreground">
            <summary className="cursor-pointer font-medium text-foreground">
              Account safety & privacy
            </summary>
            <div className="mt-2 space-y-2">
              <p>
                Use a trusted device, enable Telegram two-step verification, and review active
                sessions in Telegram Settings → Devices. Never share your API Hash, OTP, password or
                session. A saved login cannot guarantee lifetime access or zero account risk.
              </p>
              <p>
                Your phone number is sent to Telegram for sign-in, not saved in the app catalog or
                encrypted session. Set phone-number visibility to Nobody in Telegram’s privacy
                settings.
              </p>
              <p>
                This app cannot inspect browser extensions, malware or all Telegram account
                activity. If a session looks unfamiliar, terminate it in Telegram Settings → Devices
                and change your two-step verification password.
              </p>
            </div>
          </details>
          {(ctx.connected || ctx.vault || ctx.deviceSession) && (
            <Button
              variant="destructive"
              onClick={() => {
                ctx.cancelRef.current = true;
                ctx.pauseRef.current = false;
                ctx.scanControl.current?.abort();
                ctx.closeAuth();
                const client = ctx.bridge.current;
                ctx.bridge.current = null;
                ctx.setConnected(false);
                ctx.setDestinations([]);
                void ctx.forgetStoredLogins();
                if (client)
                  void client.logout().catch(() => {
                    void client.disconnect().catch(() => undefined);
                    ctx.setError(
                      "Disconnected locally. Telegram logout was not confirmed; terminate this session in Telegram Settings → Devices.",
                    );
                  });
                ctx.setNotice(
                  "Emergency disconnect requested. Review active sessions in Telegram Settings → Devices.",
                );
              }}
            >
              <StudyGlyph name="shield" />
              Emergency disconnect
            </Button>
          )}
          {ctx.connected ? (
            <div className="space-y-4">
              <p className="text-sm">
                Connected. Your account must have access to each source and permission to write to
                the destination.
              </p>
              {ctx.deviceSession && (
                <p className="text-sm">
                  This device will reconnect automatically after refresh. Prefer a passphrase? Save
                  the login with one below instead.
                </p>
              )}
              {ctx.vault && !ctx.deviceSession && (
                <p className="text-sm">
                  Login saved encrypted. After refresh, unlock with your local passphrase instead of
                  signing in again.
                </p>
              )}
              {(!ctx.deviceSession && !ctx.vault) || ctx.passphraseSaveOpen ? (
                <form
                  className="space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void ctx.saveConnectedLogin();
                  }}
                >
                  <label className="block text-sm">
                    Local unlock passphrase (at least 12 characters)
                    <input
                      aria-label="Save login passphrase"
                      type="password"
                      autoComplete="new-password"
                      minLength={12}
                      required
                      className={`${field} mt-1`}
                      value={ctx.passphrase}
                      onChange={(event) => ctx.setPassphrase(event.target.value)}
                      disabled={ctx.authStep === "connecting"}
                    />
                  </label>
                  <Button type="submit" disabled={ctx.authStep === "connecting"}>
                    <StudyGlyph name="shield" />
                    {ctx.authStep === "connecting"
                      ? "Saving encrypted login…"
                      : "Save login for refresh"}
                  </Button>
                  {ctx.error && (
                    <p role="alert" className="text-sm text-destructive">
                      {ctx.error}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Only encrypted login is stored on this browser and website. The passphrase is
                    never saved; refresh requires unlocking, not a new OTP. Keep it private.
                  </p>
                </form>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {ctx.deviceSession && (
                    <Button variant="outline" size="sm" onClick={() => ctx.setPassphraseSaveOpen(true)}>
                      Use passphrase instead
                    </Button>
                  )}
                  {ctx.vault && !ctx.deviceSession && (
                    <Button variant="outline" size="sm" disabled={ctx.authStep === "connecting"} onClick={() => void ctx.saveConnectedDeviceLogin()}>
                      Stay connected on this device
                    </Button>
                  )}
                </div>
              )}
              <Button
                variant="outline"
                disabled={ctx.uploading || ctx.authStep === "connecting"}
                onClick={() => {
                  ctx.setBusy("Disconnecting Telegram…");
                  void ctx.bridge.current
                    ?.logout()
                    .catch((err) => ctx.setError(message(err)))
                    .finally(() => {
                      ctx.bridge.current = null;
                      ctx.setConnected(false);
                      ctx.setAuthOpen(false);
                      ctx.setBusy("");
                      ctx.setDestinations([]);
                      void ctx.forgetStoredLogins();
                    });
                }}
              >
                Log out of this Telegram session
              </Button>
            </div>
          ) : (
            renderSection2(ctx)
          )}
        </DialogContent>); }