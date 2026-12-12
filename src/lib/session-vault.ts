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

// "Stay connected on this device": the login is sealed with a key the browser keeps
// but never lets scripts export, so the stored copy is useless outside this browser
// profile and this website address.
export const deviceVaultSchema = z.object({
  version: z.literal(1),
  iv: z.array(z.number()),
  ciphertext: z.array(z.number()),
});
export type DeviceVault = z.infer<typeof deviceVaultSchema>;
export interface DeviceSession {
  key: CryptoKey;
  vault: DeviceVault;
}

export function createDeviceKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, [
    "encrypt",
    "decrypt",
  ]);
}

/** Only a secret AES-GCM key that cannot be exported is accepted for a saved login. */
export function isDeviceKey(value: unknown): value is CryptoKey {
  if (!value || typeof value !== "object") return false;
  const key = value as Partial<CryptoKey>;
  return (
    key.type === "secret" &&
    key.extractable === false &&
    key.algorithm?.name === "AES-GCM" &&
    Array.isArray(key.usages) &&
    key.usages.includes("decrypt")
  );
}

export async function sealSession(
  credentials: TelegramCredentials,
  key: CryptoKey,
): Promise<DeviceVault> {
  if (!isDeviceKey(key)) throw new Error("This browser cannot keep the login on this device.");
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(JSON.stringify(credentialsSchema.parse(credentials))),
  );
  return { version: 1, iv: [...iv], ciphertext: [...new Uint8Array(bytes)] };
}

export async function openSession(vault: DeviceVault, key: CryptoKey): Promise<TelegramCredentials> {
  try {
    const safe = deviceVaultSchema.parse(vault);
    if (!isDeviceKey(key)) throw new Error("unusable key");
    const bytes = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: new Uint8Array(safe.iv) },
      key,
      new Uint8Array(safe.ciphertext),
    );
    return credentialsSchema.parse(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    throw new Error("DEVICE_LOGIN_UNREADABLE");
  }
}
