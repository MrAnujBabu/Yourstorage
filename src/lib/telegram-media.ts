import { mediaKind, type MediaKind } from "./study-library";

/** Telegram voice messages are documents on the wire, not document-reader files. */
export function telegramMediaInfo(id: number, filename: string | undefined, document: { mimeType?: string; attributes?: readonly unknown[] } | undefined, photo = false): { name: string; kind: MediaKind; mime: string } {
  const attributes = document?.attributes ?? [];
  const voice = attributes.some((attribute) => typeof attribute === "object" && attribute !== null && "voice" in attribute && attribute.voice === true);
  const audio = voice || attributes.some((attribute) => typeof attribute === "object" && attribute !== null && "className" in attribute && attribute.className === "DocumentAttributeAudio");
  const mime = document?.mimeType || (photo ? "image/jpeg" : audio ? "audio/ogg" : "application/octet-stream");
  const extension = /mpeg/.test(mime) ? "mp3" : /mp4/.test(mime) ? "m4a" : /wav/.test(mime) ? "wav" : "ogg";
  const name = filename || (photo ? `Image-${id}.jpg` : voice ? `Voice message-${id}.${extension}` : audio || mime.startsWith("audio/") ? `Audio-${id}.${extension}` : `Document-${id}`);
  return { name, kind: photo ? "image" : audio ? "audio" : mediaKind(name, mime) ?? "document", mime };
}
