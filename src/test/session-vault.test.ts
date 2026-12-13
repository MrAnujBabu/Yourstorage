import { webcrypto } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { decryptSession, encryptSession } from "@/lib/session-vault";

describe("encrypted Telegram session", () => {
  it("excludes mobile numbers from saved credentials even when extra fields are provided", async () => {
    vi.stubGlobal("crypto", webcrypto);
    try {
      const credentials = {
        apiId: 12345,
        apiHash: "synthetic-hash",
        session: "synthetic-session",
        phone: "+15555550123",
      };
      const vault = await encryptSession(credentials, "synthetic-passphrase");
      const restored = await decryptSession(vault, "synthetic-passphrase");
      expect(Object.keys(restored).toSorted()).toEqual(["apiHash", "apiId", "session"]);
      expect(JSON.stringify(restored)).not.toContain(credentials.phone);
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("rejects saving a session with a passphrase shorter than 12 characters", async () => {
    vi.stubGlobal("crypto", webcrypto);
    try {
      await expect(
        encryptSession({ apiId: 12345, apiHash: "test-hash", session: "test-session" }, "short"),
      ).rejects.toThrow("at least 12 characters");
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("round-trips without storing plaintext credentials or the unlock passphrase", async () => {
    vi.stubGlobal("crypto", webcrypto);
    const credentials = { apiId: 12345, apiHash: "a-test-hash", session: "a-test-session" };
    const passphrase = "test-only-long-passphrase";
    const vault = await encryptSession(credentials, passphrase);
    expect(JSON.stringify(vault)).not.toContain(credentials.session);
    expect(JSON.stringify(vault)).not.toContain(passphrase);
    expect(await decryptSession(vault, passphrase)).toEqual(credentials);
    await expect(decryptSession(vault, "wrong-test-passphrase")).rejects.toThrow(
      "Could not unlock",
    );
    vi.unstubAllGlobals();
  });
});
