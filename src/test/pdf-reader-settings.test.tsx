import { fireEvent, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StudyPdfReaderSettings } from "@/components/study-pdf-reader-settings";
import { loadPdfReaderChoice, savePdfReaderChoice, loadImageReaderChoice } from "@/lib/local-pdf-store";
import { selectedPdfReader, validatePdfReader } from "@/lib/pdf-reader-preference";
const reader = { id: "com.example.reader/.PdfActivity", name: "Installed PDF reader" };
vi.mock("@/lib/pdf-reader-preference", async (original) => ({ ...await original<typeof import("@/lib/pdf-reader-preference")>(), nativePdfReaders: vi.fn(async () => [reader]) }));
afterEach(() => { cleanup(); localStorage.clear(); });
describe("saved PDF reader", () => {
 it("saves an installed reader, restores it and allows removal", async () => {
  const view = render(<StudyPdfReaderSettings />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Save reader" })).toBeEnabled());
  fireEvent.change(screen.getByLabelText("PDF reader for this app"), { target: { value: reader.id } });
  fireEvent.click(screen.getByRole("button", { name: "Save reader" }));
  expect(loadPdfReaderChoice()).toEqual(reader);
  view.unmount(); render(<StudyPdfReaderSettings />);
  await waitFor(() => expect(screen.getByLabelText("PDF reader for this app")).toHaveValue(reader.id));
  fireEvent.click(screen.getByRole("button", { name: "Remove saved reader" }));
  expect(loadPdfReaderChoice()).toBeNull();
  expect(screen.getByLabelText("PDF reader for this app")).toHaveValue("");
 });
 it("normal taps use their saved viewer while Open with bypasses it", () => {
  expect(selectedPdfReader(reader, false, "pdf")).toEqual(reader);
  expect(selectedPdfReader(reader, true, "pdf")).toBeNull();
  expect(selectedPdfReader(reader, false, "image")).toEqual(reader);
  expect(selectedPdfReader(reader, true, "image")).toBeNull();
  expect(selectedPdfReader(null, false, "pdf")).toBeNull();
 });
 it("saves an image viewer separately and restores it after remount", async () => {
  savePdfReaderChoice(reader);
  const view = render(<StudyPdfReaderSettings kind="image" />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Save image viewer" })).toBeEnabled());
  fireEvent.change(screen.getByLabelText("Image viewer for this app"), { target: { value: reader.id } });
  fireEvent.click(screen.getByRole("button", { name: "Save image viewer" }));
  expect(loadImageReaderChoice()).toEqual(reader);
  view.unmount(); render(<StudyPdfReaderSettings kind="image" />);
  await waitFor(() => expect(screen.getByLabelText("Image viewer for this app")).toHaveValue(reader.id));
  fireEvent.click(screen.getByRole("button", { name: "Remove saved image viewer" }));
  expect(loadImageReaderChoice()).toBeNull();
  expect(loadPdfReaderChoice()).toEqual(reader);
 });
 it("rejects invalid reader identifiers and does not persist them", () => {
  expect(validatePdfReader({ id: "https://bad", name: "bad" })).toBeNull();
  expect(() => savePdfReaderChoice({ id: "../bad", name: "bad" })).toThrow();
  expect(loadPdfReaderChoice()).toBeNull();
 });
});
