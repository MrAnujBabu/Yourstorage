import { describe, expect, it } from "vitest";
import { telegramMediaInfo } from "@/lib/telegram-media";
import { itemSchema, mediaKind } from "@/lib/study-library";
describe("Telegram voice media", () => {
  it("treats a Telegram voice document as playable audio and supplies an ogg filename", () => { expect(telegramMediaInfo(3773, undefined, { mimeType: "audio/ogg", attributes: [{ voice: true }] })).toEqual({ name: "Voice message-3773.ogg", kind: "audio", mime: "audio/ogg" }); });
  it("uses voice attributes even if MIME is missing", () => { expect(telegramMediaInfo(1, undefined, { attributes: [{ voice: true }] }).kind).toBe("audio"); });
  it("recognizes audio files without treating real documents as audio", () => { expect(mediaKind("Document-3773", "audio/ogg")).toBe("audio"); expect(mediaKind("notes.docx")).toBe("document"); expect(telegramMediaInfo(2, "notes.docx", { mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }).kind).toBe("document"); });
  it("preserves an explicit audio filename", () => { expect(telegramMediaInfo(3, "Lecture.mp3", { mimeType: "audio/mpeg" }).name).toBe("Lecture.mp3"); });
  it("persists audio entries through catalog validation", () => { expect(itemSchema.parse({ id: "voice", name: "Voice.ogg", kind: "audio", size: 10, date: 0 }).kind).toBe("audio"); });
});
