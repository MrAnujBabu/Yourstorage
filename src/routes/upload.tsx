import { createFileRoute } from "@tanstack/react-router";
import { useStudyWorkspace } from "@/components/study-workspace-context";

export const Route = createFileRoute("/upload")({
  head: () => ({
    meta: [
      { title: "Telegram Upload — Studywithanuj" },
      { name: "description", content: "Import local files and send selected study material directly to your Telegram destinations." },
      { property: "og:title", content: "Telegram Upload — Studywithanuj" },
      { property: "og:description", content: "Import local files and send selected study material directly to your Telegram destinations." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WorkspacePage,
});

function WorkspacePage() {
  return <>{useStudyWorkspace().upload}</>;
}
