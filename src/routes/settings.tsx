import { createFileRoute } from "@tanstack/react-router";
import { useStudyWorkspace } from "@/components/study-workspace-context";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Studywithanuj" },
      { name: "description", content: "Manage your Telegram connection, encrypted login, catalog backup and offline copies." },
      { property: "og:title", content: "Settings — Studywithanuj" },
      { property: "og:description", content: "Manage your Telegram connection, encrypted login, catalog backup and offline copies." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WorkspacePage,
});

function WorkspacePage() {
  return <>{useStudyWorkspace().settings}</>;
}
