import { renderSection1 } from './section-1';

import { ChannelSources } from "./channel-sources";
import { Button } from "@/components/ui/button";

import { StudyGlyph } from "@/components/study-glyph";



import type { Context } from "./context";
import * as Shared from "./shared";

const PageHeading = Shared.PageHeading;

export function renderchannels(ctx: Context) { return (<>
    <PageHeading icon="people" title="Channels" subtitle="Your Telegram sources, all in one place."><Button variant="outline" size="sm" onClick={() => ctx.setAuthOpen(true)}><StudyGlyph name="telegram" />{ctx.connected ? "Manage connection" : "Connect Telegram"}</Button></PageHeading>
    <div className="workspace-stats"><div><span>Added channels</span><strong>{ctx.catalog.channels.length}</strong></div><div><span>Indexed media</span><strong>{ctx.catalog.items.filter((item) => item.remote).length}</strong></div><div><span>Connection</span><strong className="text-base">{ctx.telegramStatus.label || (ctx.vault ? "Saved · locked" : "Not connected")}</strong></div></div>
    <ChannelSources ctx={ctx} />
            {renderSection1(ctx)}
  </>); }