import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import {
  signSession,
  verifySession,
  hashPassword,
  verifyPassword,
  DUMMY_HASH,
  randomToken,
  hashToken,
  generatePassword,
} from "../src/lib/auth";
import { isSuperAdminUser, isSuperAdminUsername } from "../src/lib/roles";

describe("auth utilities", () => {
  before(() => {
    process.env.JWT_SECRET = "test-secret-key-with-more-than-32-characters-1234";
  });

  it("signs and verifies a session JWT", async () => {
    const token = await signSession("65f1a2b3c4d5e6f7a8b9c0d1", "admin");
    const verified = await verifySession(token);
    assert.deepEqual(verified, { sub: "65f1a2b3c4d5e6f7a8b9c0d1" });
  });

  it("returns null for tampered or malformed JWTs", async () => {
    const token = await signSession("65f1a2b3c4d5e6f7a8b9c0d1", "teacher");
    assert.equal(await verifySession(`${token}tampered`), null);
    assert.equal(await verifySession("not-a-jwt"), null);
  });

  it("hashes and verifies passwords and dummy hash", async () => {
    const hash = await hashPassword("StrongPass!123");
    assert.equal(await verifyPassword("StrongPass!123", hash), true);
    assert.equal(await verifyPassword("WrongPass", hash), false);
    assert.equal(await verifyPassword("anything", DUMMY_HASH), false);
  });

  it("generates unique random tokens, sha256 hashes, and safe passwords", () => {
    const t1 = randomToken();
    const t2 = randomToken();
    assert.notEqual(t1, t2);
    assert.equal(hashToken("abc").length, 64);

    const pwd = generatePassword(12);
    assert.equal(pwd.length, 12);
    assert.match(pwd, /^[a-zA-Z0-9]+$/);
  });

  it("recognizes only designated super admin accounts", () => {
    for (const u of ["mamdouh", "khalid", "wessam", " Mamdouh "]) {
      assert.equal(isSuperAdminUsername(u), true);
    }
    for (const u of ["admin", "nadia.admin", "khaled", "wisam", "", null, undefined]) {
      assert.equal(isSuperAdminUsername(u), false);
    }
    assert.equal(isSuperAdminUser({ role: "admin", username: "mamdouh", superAdmin: true }), true);
    assert.equal(isSuperAdminUser({ role: "admin", username: "mamdouh", superAdmin: false }), false);
    assert.equal(isSuperAdminUser({ role: "teacher", username: "mamdouh", superAdmin: true }), false);
    assert.equal(isSuperAdminUser({ role: "admin", username: "nadia.admin", superAdmin: true }), false);
  });
});
