import { renderSection2 } from './section-2';

import { LockKeyhole } from "lucide-react";

import type { Context } from "./context";

export function renderLayout(ctx: Context) { return (
    <div className="min-h-screen overflow-hidden bg-background text-foreground">
      <header className="border-b border-border/80">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-5 py-5 sm:px-8 lg:px-12">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs font-bold tracking-[-0.08em] text-primary">PDF/</span>
            <span className="text-sm font-bold tracking-tight">Receiver</span>
          </div>
          <div className="flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            <span className="size-1.5 rounded-full bg-primary" />
            Local mode
          </div>
        </div>
      </header>

      {renderSection2(ctx)}

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-5 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
          <span>PDF Receiver · Read-only local access</span>
          <span className="flex items-center gap-2">
            <LockKeyhole className="size-3.5" />
            No uploads. No cloud copy. No file deletion.
          </span>
        </div>
      </footer>
    </div>
  ); }