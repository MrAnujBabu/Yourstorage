import type { PdfSort } from "@/lib/pdf-utils";
import type { TelegramPlan } from "@/lib/telegram-plan";
import type { z } from "zod";
import { studySearchSchema } from "@/lib/study-search";

import { type ChangeEvent } from "react";
import { type ScanProgress } from "@/lib/local-pdf-store";

import { type PdfFolder, type PdfRecord } from "@/lib/pdf-utils";

import type { Dispatch, SetStateAction, RefObject } from "react";
import type { UseNavigateResult } from "@tanstack/react-router";
export interface Context {
search: z.infer<typeof studySearchSchema>;
navigate: UseNavigateResult<"/">;
folderInputRef: RefObject<HTMLInputElement | null>;
filesInputRef: RefObject<HTMLInputElement | null>;
folders: PdfFolder[];
setFolders: Dispatch<SetStateAction<PdfFolder[]>>;
files: PdfRecord[];
setFiles: Dispatch<SetStateAction<PdfRecord[]>>;
ready: boolean;
setReady: Dispatch<SetStateAction<boolean>>;
directorySupport: boolean;
setDirectorySupport: Dispatch<SetStateAction<boolean>>;
scanning: boolean;
setScanning: Dispatch<SetStateAction<boolean>>;
activeFolderId: string | null;
setActiveFolderId: Dispatch<SetStateAction<string | null>>;
progress: ScanProgress;
setProgress: Dispatch<SetStateAction<ScanProgress>>;
busyAction: string | null;
setBusyAction: Dispatch<SetStateAction<string | null>>;
notice: string;
setNotice: Dispatch<SetStateAction<string>>;
error: string;
setError: Dispatch<SetStateAction<string>>;
planEnabled: boolean;
setPlanEnabled: Dispatch<SetStateAction<boolean>>;
sort: PdfSort;
filteredFiles: PdfRecord[];
totalBytes: number;
transferPlan: TelegramPlan | null;
pageCount: number;
requestedPage: number;
currentPage: number;
visibleFiles: PdfRecord[];
persistSnapshot: (nextFolders: PdfFolder[], nextFiles: PdfRecord[]) => Promise<boolean>;
handleLinkFolder: () => Promise<void>;
handleSessionSelection: (event: ChangeEvent<HTMLInputElement>) => void;
handleRescan: (folder: PdfFolder) => Promise<void>;
handleUnlink: (folder: PdfFolder) => void;
handleFileAction: (record: PdfRecord, action: "open" | "download") => Promise<void>;
handleDownloadPlan: () => void;
}