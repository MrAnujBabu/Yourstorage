

import { Button } from "@/components/ui/button";

import { StudyGlyph } from "@/components/study-glyph";

import type { Context } from "./context";

export function renderconnectionControl(ctx: Context) { return (<Button variant={ctx.connected ? "secondary" : "outline"} size="sm" aria-label={ctx.connectionLabel} title={ctx.connectionLabel} className="connection-button" disabled={ctx.reconnectStatus === "reconnecting"} onClick={() => { ctx.setAuthOpen(true); if (ctx.deviceSession && !ctx.connected) ctx.setReconnectNonce((nonce) => nonce + 1); }}><StudyGlyph name="share" /><span className="hidden sm:inline">{ctx.connectionLabel}</span></Button>); }