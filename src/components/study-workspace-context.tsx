import { createContext, useContext, type ReactNode } from "react";

export interface StudyWorkspacePages {
  library: ReactNode;
  space: ReactNode;
  channels: ReactNode;
  upload: ReactNode;
  settings: ReactNode;
}

export const StudyWorkspaceContext = createContext<StudyWorkspacePages | null>(null);

export function useStudyWorkspace() {
  const workspace = useContext(StudyWorkspaceContext);
  if (!workspace) throw new Error("Study workspace is unavailable.");
  return workspace;
}