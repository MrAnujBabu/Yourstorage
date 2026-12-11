import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { StudyHub } from "@/components/study-hub";

const pdfSearchSchema = z.object({
  q: z.string().default("").catch(""),
  sort: z.string().default("name").catch("name"),
  page: z.number().int().default(1).catch(1),
});

export const Route = createFileRoute("/")({
  validateSearch: pdfSearchSchema,
  head: () => ({
    meta: [
      { title: "Study Library — Local notes & Telegram media" },
      {
        name: "description",
        content:
          "Organize local notes and accessible Telegram media in custom folders, with filters and direct PDF and image opening.",
      },
      { property: "og:title", content: "Study Library — Local notes & Telegram media" },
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
  return <StudyHub />;
}
