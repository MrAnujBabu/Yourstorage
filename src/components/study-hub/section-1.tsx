

import { Check, LoaderCircle, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";

import { StudyGlyph } from "@/components/study-glyph";

import type { Context } from "./context";
import * as Shared from "./shared";
const field = Shared.field;
const labels = Shared.labels;

export function renderSection1(ctx: Context) { return (<section className="channel-workbench border-t border-border pt-6">
              <h2 className="mb-3 text-base font-semibold">Telegram channels</h2>
              <form
                className="mb-3 flex gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  void ctx.searchChannels();
                }}
              >
                <input
                  className={field}
                  aria-label="Search Telegram channels"
                  placeholder="Channel name or @username"
                  value={ctx.channelQuery}
                  onChange={(event) => ctx.setChannelQuery(event.target.value)}
                />
                <Button
                  type="submit"
                  variant="outline"
                  disabled={ctx.channelSearching}
                  aria-label="Find Telegram channels"
                >
                  {ctx.channelSearching ? <LoaderCircle className="animate-spin" /> : <Search />}
                  <span className="hidden sm:inline">Search</span>
                </Button>
              </form>
              <div className="mb-3 flex flex-wrap gap-1" role="group" aria-label="Channel types">
                {[
                  { value: "all", label: "All" },
                  { value: "public", label: "Public" },
                  { value: "private", label: "Private" },
                  { value: "own", label: "My channels" },
                ].map((option) => (
                  <Button
                    key={option.value}
                    variant={ctx.channelScope === option.value ? "secondary" : "ghost"}
                    size="sm"
                    aria-pressed={ctx.channelScope === option.value}
                    onClick={() => ctx.setChannelScope(option.value)}
                  >
                    {option.label}
                  </Button>
                ))}
              </div>
              {!ctx.connected && (
                <p className="mb-3 text-xs text-muted-foreground">
                  Sign in to Telegram to search public channels and channels your account can
                  access.
                </p>
              )}
              {ctx.connected && (
                <p className="mb-3 text-xs text-muted-foreground">
                  Private channels appear only when your account already has access. My channels
                  includes channels you own or administer.
                </p>
              )}
              {ctx.channelResults.length > 0 && (
                <div className="mb-4 max-h-64 overflow-auto divide-y divide-border">
                  {ctx.channelMatches.length === 0 && (
                    <p className="py-3 text-sm text-muted-foreground">No matching channels</p>
                  )}
                  {ctx.channelMatches.map((source) => (
                    <div key={source.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{source.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {source.private ? "Private" : `@${source.username}`}
                          {source.owned ? " · Your channel" : ""}
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => ctx.addChannel(source)}
                        aria-label={`Add ${source.name}`}
                      >
                        {ctx.catalog.channels.some((entry) => entry.id === source.id) ? (
                          <Check />
                        ) : (
                          <Plus />
                        )}
                        {ctx.catalog.channels.some((entry) => entry.id === source.id)
                          ? "Select"
                          : "Add"}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
              {ctx.catalog.channels.length > 0 && (
                <div className="mb-4">
                  <label className="text-xs font-medium">
                    Added channels
                    <select
                      aria-label="Added Telegram channels"
                      className={`${field} mt-1`}
                      value={ctx.catalog.channels.some((entry) => entry.id === ctx.channel) ? ctx.channel : ""}
                      onChange={(event) => {
                        ctx.setChannel(event.target.value);
                        ctx.setScanOffset(0);
                        ctx.setScanDone(false);
                      }}
                    >
                      <option value="">Choose a channel</option>
                      {ctx.catalog.channels.map((source) => (
                        <option key={source.id} value={source.id}>
                          {source.name}
                          {source.private ? " · Private" : " · Public"}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}
              <fieldset disabled={Boolean(ctx.busy)} className="mb-4 grid min-w-0 grid-cols-2 gap-3 border-b border-border pb-4 sm:grid-cols-4">
                <legend className="mb-2 text-sm font-medium">Sync filters</legend>
                <label className="text-xs font-medium">Period
                  <select aria-label="Sync period" className={`${field} mt-1`} value={ctx.syncPeriod} onChange={(event) => {
                    ctx.setSyncPeriod(event.target.value);
                    const days = Number(event.target.value);
                    const today = new Date();
                    
                    if (event.target.value === "custom") return;
                    ctx.setSyncBefore(days ? scopedDateString1(today) : "");
                    today.setDate(today.getDate() - days + 1);
                    ctx.setSyncAfter(days ? scopedDateString1(today) : "");
                  }}>
                    <option value="all">All time</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="custom">Custom dates</option>
                  </select>
                </label>
                <label className="text-xs font-medium">Media type
                  <select aria-label="Sync media type" className={`${field} mt-1`} value={ctx.syncKind} onChange={(event) => ctx.setSyncKind(event.target.value)}>
                    <option value="all">All media</option>{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
                <label className="text-xs font-medium">From date<input aria-label="Sync from date" type="date" className={`${field} mt-1`} value={ctx.syncAfter} onChange={(event) => { ctx.setSyncAfter(event.target.value); ctx.setSyncPeriod("custom"); }} /></label>
                <label className="text-xs font-medium">To date<input aria-label="Sync to date" type="date" className={`${field} mt-1`} value={ctx.syncBefore} onChange={(event) => { ctx.setSyncBefore(event.target.value); ctx.setSyncPeriod("custom"); }} /></label>
                <label className="col-span-2 text-xs font-medium">Filename or caption<input aria-label="Sync keyword" className={`${field} mt-1`} placeholder="Botany, Zoology, short notes…" value={ctx.syncQuery} onChange={(event) => ctx.setSyncQuery(event.target.value)} /></label>
              </fieldset>
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative min-w-0 flex-1">
                  <StudyGlyph name="telegram" className="absolute top-3 left-3 size-4 text-muted-foreground" />
                  <input
                    aria-label="Telegram channel link"
                    className={`${field} pl-9`}
                    placeholder="Public channel link or selected channel"
                    value={ctx.channel}
                    onChange={(event) => {
                      ctx.setChannel(event.target.value);
                      ctx.setScanOffset(0);
                      ctx.setScanDone(false);
                    }}
                    disabled={Boolean(ctx.busy)}
                  />
                </div>
                <Button
                  variant="secondary"
                  disabled={Boolean(ctx.busy) || !ctx.channel.trim() || ctx.scanDone}
                  onClick={() => void ctx.scan(false)}
                >
                  <Search />
                  {ctx.scanOffset ? "Scan next 200" : "Scan channel"}
                </Button>
                <Button
                  variant="outline"
                  disabled={Boolean(ctx.busy) || !ctx.channel.trim() || ctx.scanDone}
                  onClick={() => void ctx.scan(true)}
                >
                  <Search />
                  Scan all remaining
                </Button>
                {ctx.scanControl.current && (
                  <Button variant="outline" onClick={() => ctx.scanControl.current?.abort()}>
                    Stop scan
                  </Button>
                )}
              </div>
            </section>); }
function scopedDateString1(date: Date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; }
