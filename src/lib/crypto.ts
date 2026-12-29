import crypto from "node:crypto";
import { getServerEnv } from "./env";

export function sha256Hex(input: string): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

function getEncryptionKey(): Buffer {
  const env = getServerEnv();
  return crypto
    .createHash("sha256")
    .update(`crm-pii-v1:${env.BETTER_AUTH_SECRET}`)
    .digest();
}

/**
 * Encrypts sensitive banking/payout fields using AES-256-GCM before storing in PostgreSQL.
 */
export function encryptSensitiveField(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptSensitiveField(
  ciphertext: string | null | undefined
): string | null {
  if (!ciphertext) return null;
  const parts = ciphertext.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") {
    return null;
  }
  const [, ivB64, tagB64, dataB64] = parts;
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    getEncryptionKey(),
    Buffer.from(ivB64, "base64")
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export function maskSecret(value: string, visibleLast = 4): string {
  const trimmed = value.trim();
  if (trimmed.length <= visibleLast) return "*".repeat(trimmed.length);
  return `${"*".repeat(Math.max(4, trimmed.length - visibleLast))}${trimmed.slice(-visibleLast)}`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}
