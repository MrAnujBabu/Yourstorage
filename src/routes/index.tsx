import { createFileRoute } from "@tanstack/react-router";
import { useStudyWorkspace } from "@/components/study-workspace-context";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "My Library — Studywithanuj" },
      {
        name: "description",
        content:
          "Organize local notes and accessible Telegram media in custom folders, with filters and direct PDF and image opening.",
      },
      { property: "og:title", content: "My Library — Studywithanuj" },
      {
        property: "og:description",
        content:
          "Organize local notes and accessible Telegram media in custom folders, with filters and direct PDF and image opening.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PdfReceiverPage,
});

function PdfReceiverPage() {
  return <>{useStudyWorkspace().library}</>;
}
