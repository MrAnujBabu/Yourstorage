import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { PdfReceiver } from "@/components/pdf-receiver";

const pdfSearchSchema = z.object({
  q: z.string().default("").catch(""),
  sort: z.string().default("name").catch("name"),
  page: z.number().int().default(1).catch(1),
});

export const Route = createFileRoute("/")({
  validateSearch: pdfSearchSchema,
  head: () => ({
    meta: [
      { title: "PDF Receiver — Large local folders, zero uploads" },
      {
        name: "description",
        content: "Link, search and open large PDF folders from your laptop without uploading file contents.",
      },
      { property: "og:title", content: "PDF Receiver — Large local folders, zero uploads" },
      {
        property: "og:description",
        content: "Link, search and open large PDF folders from your laptop without uploading file contents.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PdfReceiverPage,
});

function PdfReceiverPage() {
  return <PdfReceiver />;
}
