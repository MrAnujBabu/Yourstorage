import { Buffer } from "buffer";
import browserProcess from "process";

// Called before importing GramJS. Never run this during SSR or module evaluation.
export function prepareTelegramBrowser(): void {
  if (typeof window === "undefined") throw new Error("Telegram connections require a browser.");
  Object.assign(globalThis, { Buffer, process: browserProcess, global: globalThis });
}
