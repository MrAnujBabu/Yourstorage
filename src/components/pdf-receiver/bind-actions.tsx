

import { type ChangeEvent } from "react";

import { type PdfFolder, type PdfRecord } from "@/lib/pdf-utils";
import type { Context } from "./context";
import * as Actions1 from './actions-1';
export function bindActions(ctx: Context) {
function persistSnapshot(nextFolders: PdfFolder[], nextFiles: PdfRecord[]) { return Actions1.persistSnapshot(ctx, nextFolders, nextFiles); }
function handleLinkFolder() { return Actions1.handleLinkFolder(ctx); }
function handleSessionSelection(event: ChangeEvent<HTMLInputElement>) { return Actions1.handleSessionSelection(ctx, event); }
function handleRescan(folder: PdfFolder) { return Actions1.handleRescan(ctx, folder); }
function handleUnlink(folder: PdfFolder) { return Actions1.handleUnlink(ctx, folder); }
function handleFileAction(record: PdfRecord, action: "open" | "download") { return Actions1.handleFileAction(ctx, record, action); }
function handleDownloadPlan() { return Actions1.handleDownloadPlan(ctx); }
return { persistSnapshot, handleLinkFolder, handleSessionSelection, handleRescan, handleUnlink, handleFileAction, handleDownloadPlan };
}