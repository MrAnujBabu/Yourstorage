import cube from "../../public/icon-512.png";
import { BookOpen, Box, Database, File, Filter, Globe, HardDrive, History, KeyRound, Library, List, LockKeyhole, Plus, Search, Settings2, Shield, TableProperties, Upload, UsersRound, Inbox, type LucideIcon } from "lucide-react";

const icons = {
  file: File,
  upload: Upload,
  grid: TableProperties,
  filter: Filter,
  library: Library,
  people: UsersRound,
  settings: Settings2,
  key: KeyRound,
  shield: Shield,
  database: Database,
  list: List,
  search: Search,
  lock: LockKeyhole,
  globe: Globe,
  tray: Inbox,
  plus: Plus,
  books: BookOpen,
  storage: HardDrive,
  history: History,
  box: Box,
} satisfies Record<string, LucideIcon>;

export type LovableIconName = keyof typeof icons | "cube";

export function LovableIcon({
  name,
  className = "",
}: {
  name: LovableIconName;
  className?: string;
}) {
  if (name === "cube")
    return <img src={cube} alt="" aria-hidden="true" className={`size-4 shrink-0 object-contain ${className}`} />;
  const Icon = icons[name];
  return <Icon aria-hidden="true" className={`size-4 shrink-0 ${className}`} />;
}
