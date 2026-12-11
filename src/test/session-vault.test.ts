import { webcrypto } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { decryptSession, encryptSession } from "@/lib/session-vault";

describe("encrypted Telegram session", () => {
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
