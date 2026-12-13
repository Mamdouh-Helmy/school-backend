import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { createHash, randomBytes, randomInt } from "crypto";
import type { Role } from "./roles";

export const SESSION_COOKIE = "session";
export const DEVICE_COOKIE = "device_token";
export const SESSION_TTL_SEC = 7 * 24 * 3600;
export const DEVICE_TTL_SEC = 5 * 365 * 24 * 3600;

export const cookieBase = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

function key() {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error("JWT_SECRET must be set (32+ characters)");
  return new TextEncoder().encode(s);
}

export async function signSession(sub: string, role: Role) {
  return new SignJWT({ role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SEC}s`)
    .sign(key());
}

export async function verifySession(token: string): Promise<{ sub: string } | null> {
  try {
    const { payload } = await jwtVerify(token, key());
    return payload.sub ? { sub: payload.sub } : null;
  } catch {
    return null;
  }
}

export const hashPassword = (p: string) => bcrypt.hash(p, 12);
export const verifyPassword = (p: string, hash: string) => bcrypt.compare(p, hash);
export const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function generatePassword(len = 10) {
  let out = "";
  for (let i = 0; i < len; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

// Valid bcrypt hash (cost 12) of a throwaway string. Used so a login for an unknown username
// costs the same time as a real one (prevents timing-based username enumeration).
export const DUMMY_HASH = "$2a$12$SfsepRGPhZubqcn/00E99.ivZby9c5IhnIbK9B1UaW5OR81bSdWu.";
