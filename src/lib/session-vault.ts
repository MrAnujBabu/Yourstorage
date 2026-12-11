import { z } from "zod";

export const vaultSchema = z.object({
  version: z.literal(1),
  salt: z.array(z.number()),
  iv: z.array(z.number()),
  ciphertext: z.array(z.number()),
});
export type SessionVault = z.infer<typeof vaultSchema>;
const credentialsSchema = z.object({
  apiId: z.number().int().positive(),
  apiHash: z.string(),
  session: z.string(),
});
export type TelegramCredentials = z.infer<typeof credentialsSchema>;

async function derive(passphrase: string, salt: Uint8Array) {
  if (passphrase.length < 12)
    throw new Error("Use an unlock passphrase with at least 12 characters.");
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: new Uint8Array(salt), iterations: 250000, hash: "SHA-256" },
    key,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function encryptSession(
  credentials: TelegramCredentials,
  passphrase: string,
): Promise<SessionVault> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await derive(passphrase, salt);
  const bytes = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(JSON.stringify(credentialsSchema.parse(credentials))),
  );
  return { version: 1, salt: [...salt], iv: [...iv], ciphertext: [...new Uint8Array(bytes)] };
}
export async function decryptSession(
  vault: SessionVault,
  passphrase: string,
): Promise<TelegramCredentials> {
  const safe = vaultSchema.parse(vault);
  const key = await derive(passphrase, new Uint8Array(safe.salt));
  try {
    const bytes = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: new Uint8Array(safe.iv) },
      key,
      new Uint8Array(safe.ciphertext),
    );
    return credentialsSchema.parse(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    throw new Error(
      "Could not unlock this saved session. Check the passphrase or forget it and log in again.",
    );
  }
}
