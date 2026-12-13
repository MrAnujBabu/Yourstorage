

import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

import { StudyGlyph } from "@/components/study-glyph";

import type { Context } from "./context";
import * as Shared from "./shared";
const field = Shared.field;

export function renderSection2(ctx: Context) { return (<form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                if (ctx.authStep === "code" || ctx.authStep === "password") {
                  ctx.authAnswer.current?.resolve(ctx.answer);
                  ctx.authAnswer.current = null;
                  ctx.setAnswer("");
                  ctx.setAuthStep("connecting");
                } else if (ctx.vault) void ctx.unlock();
                else if (ctx.deviceSession) {
                  ctx.setAuthOpen(false);
                  ctx.setReconnectNonce((nonce) => nonce + 1);
                } else void ctx.login();
              }}
            >
              {ctx.authStep === "idle" && !ctx.vault && !ctx.deviceSession && (
                <>
                  <label className="block text-sm">
                    API ID
                    <input
                      aria-label="Telegram API ID"
                      className={`${field} mt-1`}
                      inputMode="numeric"
                      value={ctx.apiId}
                      onChange={(event) => ctx.setApiId(event.target.value)}
                      required
                    />
                  </label>
                  <label className="block text-sm">
                    API Hash
                    <input
                      aria-label="Telegram API Hash"
                      className={`${field} mt-1`}
                      type="password"
                      autoComplete="off"
                      value={ctx.apiHash}
                      onChange={(event) => ctx.setApiHash(event.target.value)}
                      required
                    />
                  </label>
                  <label className="block text-sm">
                    Phone number
                    <input
                      aria-label="Telegram phone number"
                      className={`${field} mt-1`}
                      type="password"
                      inputMode="tel"
                      autoComplete="off"
                      placeholder="+91…"
                      value={ctx.phone}
                      onChange={(event) => ctx.setPhone(event.target.value)}
                      required
                    />
                  </label>
                  <a
                    href="https://my.telegram.org"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-primary underline"
                  >
                    Get your API ID and Hash from Telegram
                  </a>
                  <fieldset className="space-y-2">
                    <legend className="mb-1 text-sm font-medium">After refresh</legend>
                    <label className="flex items-start gap-2 text-sm">
                      <input type="radio" name="telegram-save-choice" aria-label="Stay connected on this device" checked={ctx.stayConnected} onChange={() => { ctx.setStayConnected(true); ctx.setRemember(false); }} />
                      <span>Stay connected on this device (recommended)</span>
                    </label>
                    <label className="flex items-start gap-2 text-sm">
                      <input type="radio" name="telegram-save-choice" aria-label="Use a passphrase after refresh" checked={ctx.remember} onChange={() => { ctx.setRemember(true); ctx.setStayConnected(false); }} />
                      <span>Use a passphrase instead; ask me to unlock after refresh</span>
                    </label>
                    <label className="flex items-start gap-2 text-sm">
                      <input type="radio" name="telegram-save-choice" aria-label="Do not keep this login" checked={!ctx.remember && !ctx.stayConnected} onChange={() => { ctx.setRemember(false); ctx.setStayConnected(false); }} />
                      <span>Don’t keep this login</span>
                    </label>
                  </fieldset>
                  {ctx.remember && (
                    <label className="block text-sm">
                      Local unlock passphrase (not your Telegram password)
                      <input
                        aria-label="Unlock passphrase"
                        type="password"
                        autoComplete="new-password"
                        minLength={12}
                        className={`${field} mt-1`}
                        value={ctx.passphrase}
                        onChange={(event) => ctx.setPassphrase(event.target.value)}
                        required
                      />
                    </label>
                  )}
                </>
              )}
              {ctx.authStep === "idle" && ctx.vault && (
                <>
                  <p className="text-sm">An encrypted Telegram session is saved in this browser.</p>
                  <p className="text-xs leading-5 text-muted-foreground">
                    Unlock to reuse it without entering your API ID, API Hash or OTP while Telegram
                    still accepts the session. If it expires, forget the saved session and sign in
                    again.
                  </p>
                  <label className="block text-sm">
                    Unlock passphrase
                    <input
                      aria-label="Unlock passphrase"
                      type="password"
                      className={`${field} mt-1`}
                      value={ctx.passphrase}
                      onChange={(event) => ctx.setPassphrase(event.target.value)}
                      required
                    />
                  </label>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      void ctx.forgetStoredLogins();
                    }}
                  >
                    Forget saved session
                  </Button>
                </>
              )}
              {ctx.authStep === "idle" && ctx.deviceSession && (
                <div className="space-y-3">
                  <p className="text-sm">Your login is saved on this browser profile. The app will reconnect automatically when Telegram and the internet are available.</p>
                  <Button type="button" variant="outline" onClick={() => { ctx.setAuthOpen(false); ctx.setReconnectNonce((nonce) => nonce + 1); }}>Retry reconnect now</Button>
                  <Button type="button" variant="ghost" onClick={() => void ctx.forgetStoredLogins()}>Forget saved login and sign in again</Button>
                </div>
              )}
              {(ctx.authStep === "code" || ctx.authStep === "password") && (
                <label className="block text-sm">
                  {ctx.authStep === "code"
                    ? "Code sent by Telegram"
                    : "Telegram two-step verification password"}
                  <input
                    autoFocus
                    aria-label="Telegram verification"
                    type="password"
                    inputMode={ctx.authStep === "code" ? "numeric" : "text"}
                    autoComplete="off"
                    className={`${field} mt-1`}
                    value={ctx.answer}
                    onChange={(event) => ctx.setAnswer(event.target.value)}
                    required
                  />
                </label>
              )}
              {ctx.authStep === "connecting" && (
                <p className="flex items-center gap-2 text-sm">
                  <LoaderCircle className="size-4 animate-spin" />
                  Connecting to Telegram…
                </p>
              )}
              {ctx.error && (
                <p role="alert" className="text-sm text-destructive">
                  {ctx.error}
                </p>
              )}
              <p className="text-xs leading-5 text-muted-foreground">
                Use only material you are authorized to access. Protected content and channel
                restrictions are not bypassed. Device-saved sessions reconnect automatically on this
                browser; passphrase-saved sessions ask for their local passphrase after reload.
                Browser data deletion removes saved sessions. Telegram can expire or revoke
                a session; lifetime connection is not guaranteed.
              </p>
              <div className="sticky -bottom-6 -mx-6 -mb-6 flex flex-wrap gap-2 border-t border-border bg-background px-6 py-3">
                <Button type="submit" disabled={ctx.authStep === "connecting"}>
                  <StudyGlyph name="telegram" />
                  {ctx.authStep === "idle"
                    ? ctx.vault
                      ? "Unlock"
                      : ctx.deviceSession
                        ? "Reconnect"
                        : "Connect"
                    : ctx.authStep === "connecting"
                      ? "Connecting…"
                      : "Continue"}
                </Button>
                {ctx.authStep === "connecting" && (
                  <Button type="button" variant="outline" onClick={ctx.closeAuth}>
                    Cancel
                  </Button>
                )}
              </div>
            </form>); }