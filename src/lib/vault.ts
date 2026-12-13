import { createCipheriv, createDecipheriv, randomBytes } from "crypto";

function key(): Buffer {
  const k = process.env.PASSWORD_VAULT_KEY;
  if (!k) throw new Error("PASSWORD_VAULT_KEY is not set");
  const b = Buffer.from(k, "base64");
  if (b.length !== 32) throw new Error("PASSWORD_VAULT_KEY must be 32 bytes (base64)");
  return b;
}

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64")).join(".");
}

export function decryptSecret(payload: string): string {
  const [iv, tag, enc] = payload.split(".").map((s) => Buffer.from(s, "base64"));
  const d = createDecipheriv("aes-256-gcm", key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
}