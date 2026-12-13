import { describe, expect, it } from "vitest";
import { isOfflineWorkerAllowed as ok } from "@/lib/register-sw";

describe("offline worker guard", () => {
  it("runs only on the published site", () => {
    expect(ok("yourstorange.lovable.app", "", true, false)).toBe(true);
  });
  it("never runs in previews, dev, iframes or with ?sw=off", () => {
    expect(ok("id-preview--be8f9af0.lovable.app", "", true, false)).toBe(false);
    expect(ok("abc.lovableproject.com", "", true, false)).toBe(false);
    expect(ok("yourstorange.lovable.app", "", false, false)).toBe(false);
    expect(ok("yourstorange.lovable.app", "", true, true)).toBe(false);
    expect(ok("yourstorange.lovable.app", "?sw=off", true, false)).toBe(false);
  });
});
