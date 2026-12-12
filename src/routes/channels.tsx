import { createFileRoute } from "@tanstack/react-router";
import { useStudyWorkspace } from "@/components/study-workspace-context";

export const Route = createFileRoute("/channels")({
  head: () => ({
    meta: [
      { title: "Channels — Studywithanuj" },
      { name: "description", content: "Discover your accessible Telegram channels and sync study media into your library." },
      { property: "og:title", content: "Channels — Studywithanuj" },
      { property: "og:description", content: "Discover your accessible Telegram channels and sync study media into your library." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WorkspacePage,
});

function WorkspacePage() {
  return <>{useStudyWorkspace().channels}</>;
}
