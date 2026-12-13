

import { FolderInput, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

import type { Context } from "./context";

export function renderimportActions(ctx: Context) { return (<><Button variant="outline" size="sm" onClick={() => void ctx.linkFolder()}><FolderInput />Link folder</Button><Button size="sm" onClick={() => ctx.filesInput.current?.click()}><Plus />Add files</Button></>); }