import { renderSection1 } from './section-1';
import { ArrowRight, Check, CloudOff, Download, FileText, Files, FolderInput, FolderOpen, HardDrive, Laptop, ListOrdered, LoaderCircle, LockKeyhole, PackageCheck, Send, ShieldCheck, TriangleAlert, X } from "lucide-react";

import { formatBytes } from "@/lib/pdf-utils";
import type { Context } from "./context";

export function renderSection2(ctx: Context) { return (<main className="mx-auto max-w-[1440px] px-5 pb-16 sm:px-8 lg:px-12">
        <section className="paper-grid -mx-5 border-b border-border px-5 py-12 sm:-mx-8 sm:px-8 sm:py-16 lg:-mx-12 lg:px-12 lg:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(340px,0.8fr)] lg:gap-16">
            <div>
              <div className="mb-5 flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                <LockKeyhole className="size-3.5" />
                Private by design · No uploads
              </div>
              <h1 className="max-w-4xl text-[2.75rem] font-black leading-[0.98] tracking-[-0.055em] sm:text-6xl lg:text-[5.25rem]">
                Your biggest PDF folder.
                <span className="mt-2 block text-primary">Ready in seconds.</span>
              </h1>
              <p className="mt-6 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
                Link a folder from this laptop—even one around 40 GB. PDF Receiver reads file names and sizes, while every PDF stays exactly where it is.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => void ctx.handleLinkFolder()}
                  disabled={ctx.scanning}
                  className="group inline-flex min-h-12 items-center justify-center gap-3 rounded-lg bg-primary px-5 py-3 text-sm font-bold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-wait disabled:opacity-70"
                >
                  {ctx.scanning ? (
                    <LoaderCircle className="size-4 animate-spin" />
                  ) : (
                    <FolderInput className="size-4" />
                  )}
                  {ctx.scanning ? "Reading folder…" : "Link PDF folder"}
                  {!ctx.scanning && (
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => ctx.filesInputRef.current?.click()}
                  disabled={ctx.scanning}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-border bg-card px-5 py-3 text-sm font-bold transition hover:bg-secondary disabled:opacity-60"
                >
                  <Files className="size-4" />
                  Add PDF files
                </button>
              </div>
              <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-muted-foreground">
                <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-primary" />
                {ctx.ready && !ctx.directorySupport
                  ? "This browser supports local file selection for the current visit. Chrome or Edge can also remember folder links."
                  : "Chrome or Edge recommended. Folder access is read-only and can be removed anytime."}
              </p>
            </div>

            <div className="relative overflow-hidden rounded-2xl bg-primary p-6 text-primary-foreground shadow-xl sm:p-8">
              <div className="absolute -right-12 -top-12 size-44 rounded-full border border-primary-foreground/10" />
              <div className="absolute -right-6 -top-6 size-28 rounded-full border border-primary-foreground/10" />
              <div className="relative">
                <div className="flex items-center justify-between gap-4">
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary-foreground/65">
                    Internet data used
                  </span>
                  <CloudOff className="size-5 text-primary-foreground/70" />
                </div>
                <div className="mt-5 text-6xl font-black tracking-[-0.06em] sm:text-7xl">0 B</div>
                <p className="mt-2 text-sm text-primary-foreground/70">for local folder import</p>

                <div className="mt-8 space-y-3 border-t border-primary-foreground/15 pt-6">
                  {[
                    { icon: Laptop, label: "Your laptop", detail: "Original PDF folder" },
                    { icon: HardDrive, label: "This browser", detail: "Names + sizes only" },
                    { icon: FileText, label: "Open locally", detail: "No cloud copy" },
                  ].map((step, index) => (
                    <div key={step.label} className="flex items-center gap-3">
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-foreground/10">
                        <step.icon className="size-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold">{step.label}</div>
                        <div className="text-xs text-primary-foreground/60">{step.detail}</div>
                      </div>
                      {index < 2 && <ArrowRight className="size-3.5 text-primary-foreground/35" />}
                      {index === 2 && <Check className="size-4 text-primary-foreground/75" />}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <input
          ref={ctx.folderInputRef}
          data-testid="pdf-folder-input"
          type="file"
          accept="application/pdf,.pdf"
          multiple
          className="hidden"
          onChange={ctx.handleSessionSelection}
        />
        <input
          ref={ctx.filesInputRef}
          data-testid="pdf-files-input"
          type="file"
          accept="application/pdf,.pdf"
          multiple
          className="hidden"
          onChange={ctx.handleSessionSelection}
        />

        <section aria-label="Library summary" className="grid grid-cols-2 border-b border-border lg:grid-cols-4">
          {[
            { label: "PDFs linked", value: ctx.files.length.toLocaleString("en-IN"), icon: FileText },
            { label: "Total local size", value: formatBytes(ctx.totalBytes), icon: HardDrive },
            { label: "Folders", value: ctx.folders.length.toLocaleString("en-IN"), icon: FolderOpen },
            { label: "Uploaded", value: "0 B", icon: CloudOff },
          ].map((stat) => (
            <div key={stat.label} className="border-r border-border px-4 py-6 last:border-r-0 sm:px-6 lg:py-7">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                <stat.icon className="size-3.5" />
                {stat.label}
              </div>
              <div className="mt-2 truncate text-2xl font-extrabold tracking-[-0.04em] sm:text-3xl">
                {stat.value}
              </div>
            </div>
          ))}
        </section>

        {(ctx.notice || ctx.error) && (
          <div
            role={ctx.error ? "alert" : "status"}
            className={`mt-6 flex items-start gap-3 rounded-lg border px-4 py-3 text-sm leading-6 ${
              ctx.error
                ? "border-destructive/30 bg-destructive/5 text-destructive"
                : "border-primary/20 bg-secondary text-secondary-foreground"
            }`}
          >
            {ctx.error ? <CloudOff className="mt-1 size-4 shrink-0" /> : <Check className="mt-1 size-4 shrink-0" />}
            <span>{ctx.error || ctx.notice}</span>
          </div>
        )}

        {ctx.transferPlan && (
          <section
            aria-labelledby="transfer-plan-heading"
            className="mt-8 overflow-hidden rounded-2xl border border-primary/20 bg-card"
          >
            <div className="grid gap-6 bg-primary p-5 text-primary-foreground sm:p-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
              <div>
                <div className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-primary-foreground/65">
                  <PackageCheck className="size-4" />
                  Mediator · Local preparation
                </div>
                <h2 id="transfer-plan-heading" className="mt-3 text-2xl font-extrabold tracking-[-0.035em] sm:text-3xl">
                  {ctx.transferPlan.arrangedFiles.length.toLocaleString("en-IN")} PDFs arranged for Telegram.
                </h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-primary-foreground/70">
                  Original folder paths and natural chapter order are preserved. This is a send plan only—nothing has connected or uploaded.
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row lg:justify-end">
                <button
                  type="button"
                  onClick={ctx.handleDownloadPlan}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary-foreground px-4 py-2.5 text-sm font-bold text-primary transition hover:opacity-90"
                >
                  <Download className="size-4" />
                  Download plan
                </button>
                <button
                  type="button"
                  onClick={() => ctx.setPlanEnabled(false)}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-primary-foreground/20 px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary-foreground/10"
                >
                  <X className="size-4" />
                  Clear plan
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 border-b border-border lg:grid-cols-4">
              {[
                { label: "Batches", value: ctx.transferPlan.batches.length.toLocaleString("en-IN") },
                { label: "Ready to send", value: formatBytes(ctx.transferPlan.sendableBytes) },
                { label: "Over target", value: ctx.transferPlan.oversizedFiles.length.toLocaleString("en-IN") },
                { label: "Batch target", value: formatBytes(ctx.transferPlan.targetBytes) },
              ].map((stat) => (
                <div key={stat.label} className="border-r border-border px-4 py-4 last:border-r-0 sm:px-6">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    {stat.label}
                  </div>
                  <div className="mt-1 text-xl font-extrabold tracking-tight">{stat.value}</div>
                </div>
              ))}
            </div>

            {ctx.transferPlan.oversizedFiles.length > 0 && (
              <div role="alert" className="flex items-start gap-3 border-b border-destructive/20 bg-destructive/5 px-5 py-4 text-sm text-destructive sm:px-6">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                <div>
                  <strong className="font-bold">
                    {ctx.transferPlan.oversizedFiles.length.toLocaleString("en-IN")} PDFs exceed your {formatBytes(ctx.transferPlan.targetBytes)} target.
                  </strong>
                  <div className="mt-1 text-xs leading-5">
                    {ctx.transferPlan.oversizedFiles.map((file) => file.relativePath).join(", ")}. Split or reduce these files before the future transfer.
                  </div>
                </div>
              </div>
            )}

            <div className="p-5 sm:p-6">
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-sm font-extrabold">Planned send order</h3>
                <span className="font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
                  Folder path → natural file order
                </span>
              </div>
              {ctx.transferPlan.batches.length > 0 ? (
                <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {ctx.transferPlan.batches.map((batch) => (
                    <article key={batch.number} className="rounded-xl border border-border bg-background p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
                          Batch {String(batch.number).padStart(2, "0")}
                        </div>
                        <div className="text-xs font-bold">{formatBytes(batch.totalBytes)}</div>
                      </div>
                      <div className="mt-1 text-[11px] text-muted-foreground">
                        {batch.files.length.toLocaleString("en-IN")} PDFs · send sequentially
                      </div>
                      <ol className="mt-3 space-y-2">
                        {batch.files.slice(0, 4).map((file) => (
                          <li key={file.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 text-xs">
                            <span className="truncate" title={file.relativePath}>{file.relativePath}</span>
                            <span className="text-muted-foreground">{formatBytes(file.size)}</span>
                          </li>
                        ))}
                      </ol>
                      {batch.files.length > 4 && (
                        <div className="mt-3 border-t border-border pt-2 text-[11px] text-muted-foreground">
                          + {(batch.files.length - 4).toLocaleString("en-IN")} more in the downloaded plan
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              ) : (
                <p className="mt-4 rounded-lg bg-secondary p-4 text-sm text-secondary-foreground">
                  No PDFs fit the current target. Reduce the flagged files, then prepare the plan again.
                </p>
              )}
            </div>
          </section>
        )}

        <div className="mt-10 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          {renderSection1(ctx)}

          <aside className="space-y-5 lg:sticky lg:top-6">
            <section className="rounded-2xl bg-primary p-6 text-primary-foreground">
              <div className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-primary-foreground/65">
                <ShieldCheck className="size-4" />
                Local means local
              </div>
              <h2 className="mt-4 text-2xl font-extrabold tracking-[-0.035em]">Your files never leave this laptop.</h2>
              <ul className="mt-5 space-y-4">
                {[
                  "PDFs stay in their original laptop folder.",
                  "Only folder links, names and sizes are remembered.",
                  "Opening a PDF reads it directly from your laptop.",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm leading-6 text-primary-foreground/80">
                    <Check className="mt-1 size-4 shrink-0 text-primary-foreground" />
                    {item}
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-2xl border border-border bg-card p-6">
              <div className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">
                <Send className="size-4" />
                Future MTProto transfer
              </div>
              <h2 className="mt-4 text-xl font-extrabold tracking-tight">Whole folder. One send queue.</h2>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                Prepare every linked PDF around your <strong className="font-bold text-foreground">2 GB target</strong>. The future MTProto sender can process each batch sequentially—no one-by-one selection.
              </p>
              <button
                type="button"
                onClick={() => {
                  ctx.setPlanEnabled(true);
                  ctx.setError("");
                  ctx.setNotice("All linked PDFs were arranged locally. Nothing was uploaded.");
                }}
                disabled={ctx.files.length === 0 || ctx.planEnabled}
                className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ListOrdered className="size-4" />
                {ctx.planEnabled ? "All PDFs planned" : "Prepare all PDFs"}
              </button>
              <div className="mt-4 rounded-lg bg-secondary p-4 text-xs leading-5 text-secondary-foreground">
                No Telegram connection yet. Standard Bot API remains limited to 50 MB; your custom MTProto setup and any real transfer come later.
              </div>
            </section>

            <section className="rounded-2xl border border-border bg-card p-6">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                Good to know
              </div>
              <dl className="mt-4 space-y-4 text-sm">
                <div>
                  <dt className="font-bold">Does unlinking delete PDFs?</dt>
                  <dd className="mt-1 leading-6 text-muted-foreground">Never. It only removes the browser's folder link.</dd>
                </div>
                <div>
                  <dt className="font-bold">Can another device see these?</dt>
                  <dd className="mt-1 leading-6 text-muted-foreground">Not in local mode. That would require a real upload.</dd>
                </div>
              </dl>
            </section>
          </aside>
        </div>
      </main>); }