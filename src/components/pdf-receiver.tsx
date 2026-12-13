
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { type ScanProgress } from "@/lib/local-pdf-store";

import { createTelegramPlan } from "@/lib/telegram-plan";
import { filterAndSortPdfs, normalizePdfSort, type PdfFolder, type PdfRecord } from "@/lib/pdf-utils";
import type { Context } from './pdf-receiver/context';
import { bindActions } from './pdf-receiver/bind-actions';
import * as Shared from './pdf-receiver/shared';
const PAGE_SIZE = Shared.PAGE_SIZE;

import { useWorkspaceEffect1 } from './pdf-receiver/effect-1';
import { renderLayout } from './pdf-receiver/layout';
export function PdfReceiver() {
const ctx: Context = {
get search() { return search; },
get navigate() { return navigate; },
get folderInputRef() { return folderInputRef; },
get filesInputRef() { return filesInputRef; },
get folders() { return folders; },
get setFolders() { return setFolders; },
get files() { return files; },
get setFiles() { return setFiles; },
get ready() { return ready; },
get setReady() { return setReady; },
get directorySupport() { return directorySupport; },
get setDirectorySupport() { return setDirectorySupport; },
get scanning() { return scanning; },
get setScanning() { return setScanning; },
get activeFolderId() { return activeFolderId; },
get setActiveFolderId() { return setActiveFolderId; },
get progress() { return progress; },
get setProgress() { return setProgress; },
get busyAction() { return busyAction; },
get setBusyAction() { return setBusyAction; },
get notice() { return notice; },
get setNotice() { return setNotice; },
get error() { return error; },
get setError() { return setError; },
get planEnabled() { return planEnabled; },
get setPlanEnabled() { return setPlanEnabled; },
get sort() { return sort; },
get filteredFiles() { return filteredFiles; },
get totalBytes() { return totalBytes; },
get transferPlan() { return transferPlan; },
get pageCount() { return pageCount; },
get requestedPage() { return requestedPage; },
get currentPage() { return currentPage; },
get visibleFiles() { return visibleFiles; },
get persistSnapshot() { return persistSnapshot; },
get handleLinkFolder() { return handleLinkFolder; },
get handleSessionSelection() { return handleSessionSelection; },
get handleRescan() { return handleRescan; },
get handleUnlink() { return handleUnlink; },
get handleFileAction() { return handleFileAction; },
get handleDownloadPlan() { return handleDownloadPlan; },
};
const {
persistSnapshot, handleLinkFolder, handleSessionSelection, handleRescan,
handleUnlink, handleFileAction, handleDownloadPlan,
} = bindActions(ctx);
const search = useSearch({ from: "/" });
const navigate = useNavigate({ from: "/" });
const folderInputRef = useRef<HTMLInputElement>(null);
const filesInputRef = useRef<HTMLInputElement>(null);
const [folders, setFolders] = useState<PdfFolder[]>([]);
const [files, setFiles] = useState<PdfRecord[]>([]);
const [ready, setReady] = useState(false);
const [directorySupport, setDirectorySupport] = useState(false);
const [scanning, setScanning] = useState(false);
const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
const [progress, setProgress] = useState<ScanProgress>({ entries: 0, pdfs: 0 });
const [busyAction, setBusyAction] = useState<string | null>(null);
const [notice, setNotice] = useState("");
const [error, setError] = useState("");
const [planEnabled, setPlanEnabled] = useState(false);
useWorkspaceEffect1(ctx);
const sort = normalizePdfSort(search.sort);
const filteredFiles = useMemo(
    () => filterAndSortPdfs(files, search.q, sort),
    [files, search.q, sort],
  );
const totalBytes = useMemo(
    () => files.reduce((total, file) => total + file.size, 0),
    [files],
  );
const transferPlan = useMemo(
    () => (planEnabled ? createTelegramPlan(files) : null),
    [files, planEnabled],
  );
const pageCount = Math.max(1, Math.ceil(filteredFiles.length / PAGE_SIZE));
const requestedPage = Math.max(1, search.page);
const currentPage = Math.min(requestedPage, pageCount);
const visibleFiles = filteredFiles.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
return renderLayout(ctx);
}
