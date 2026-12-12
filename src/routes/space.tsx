import { createFileRoute } from "@tanstack/react-router";
import { useStudyWorkspace } from "@/components/study-workspace-context";

export const Route = createFileRoute("/space")({
  head: () => ({
    meta: [
      { title: "My Space — Studywithanuj" },
      {
        name: "description",
        content: "Build a personal reading space by adding only the study files you choose, then organize them in folders.",
      },
      { property: "og:title", content: "My Space — Studywithanuj" },
      {
        property: "og:description",
        content: "Build a personal reading space by adding only the study files you choose, then organize them in folders.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WorkspacePage,
});

function WorkspacePage() {
  return <>{useStudyWorkspace().space}</>;
}