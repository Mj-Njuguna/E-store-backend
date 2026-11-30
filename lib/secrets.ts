import { createCipheriv, createDecipheriv, randomBytes } from "crypto";

/**
 * Encryption for vendor secrets kept in the database (M-Pesa consumer key,
 * consumer secret, passkey). AES-256-GCM with a random 12-byte IV per value;
 * the key is MPESA_CREDENTIALS_KEY (32 bytes, base64) and never leaves the
 * server. Stored as "v1.<iv>.<tag>.<ciphertext>" (base64url parts).
 */

export class SecretsUnavailableError extends Error {
  constructor() {
    super("MPESA_CREDENTIALS_KEY is not set, or isn't a 32-byte base64 key");
    this.name = "SecretsUnavailableError";
  }
}

const key = () => {
  const raw = process.env.MPESA_CREDENTIALS_KEY ?? "";
  const buf = Buffer.from(raw, "base64");
  if (buf.length !== 32) throw new SecretsUnavailableError();
  return buf;
};

/** Whether secrets can be stored here (the key is configured). */
export const secretsAvailable = () => {
  try {
    key();
    return true;
  } catch {
    return false;
  }
};

export const encryptSecret = (plain: string) => {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64url"), tag.toString("base64url"), data.toString("base64url")].join(".");
};

/** Decrypts a value from encryptSecret; throws if it was tampered with or the key changed. */
export const decryptSecret = (stored: string) => {
  const [version, iv, tag, data] = stored.split(".");
  if (version !== "v1" || !iv || !tag || !data) throw new Error("Unreadable secret");
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
};
