import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import path from "node:path";
import {
  canUpload,
  deleteStoredFile,
  isValidStorageKey,
  readLocalFile,
  saveUploadedBuffer,
  validateUploadMeta,
} from "../src/lib/storage";
import { HttpError, safeUrl, type AuthUser } from "../src/lib/route";
import { csvCell } from "../src/lib/csv";

const TEST_UPLOAD_DIR = path.join("storage", "_test_uploads");

describe("storage, safeUrl, and csv helpers", () => {
  after(async () => {
    await rm(path.resolve(process.cwd(), TEST_UPLOAD_DIR), { recursive: true, force: true });
  });

  it("checks upload permissions by role and fine-grained permissions", () => {
    const base = { id: "1", name: "U", username: "u", isSuperAdmin: false };
    assert.equal(canUpload({ ...base, role: "admin", permissions: [] } as AuthUser), true);
    assert.equal(canUpload({ ...base, role: "teacher", permissions: ["media:upload"] } as AuthUser), true);
    assert.equal(canUpload({ ...base, role: "teacher", permissions: ["materials:upload"] } as AuthUser), true);
    assert.equal(canUpload({ ...base, role: "teacher", permissions: [] } as AuthUser), false);
    assert.equal(canUpload({ ...base, role: "student", permissions: ["media:upload"] } as AuthUser), false);
  });

  it("validates upload metadata and rejects unsafe/mismatched files", () => {
    const okMeta = validateUploadMeta({ filename: "photo.jpg", mimeType: "image/jpeg", size: 1024, kind: "image" });
    assert.equal(okMeta.kind, "image");
    assert.equal(isValidStorageKey(okMeta.key), true);

    assert.throws(
      () => validateUploadMeta({ filename: "xss.svg", mimeType: "image/svg+xml", size: 500 }),
      HttpError
    );
    assert.throws(
      () => validateUploadMeta({ filename: "fake.png", mimeType: "image/jpeg", size: 500 }),
      HttpError
    );
    assert.throws(
      () => validateUploadMeta({ filename: "doc.pdf", mimeType: "application/pdf", size: 500, kind: "image" }),
      HttpError
    );
    assert.throws(
      () => validateUploadMeta({ filename: "huge.png", mimeType: "image/png", size: 25 * 1024 * 1024 }),
      HttpError
    );
  });

  it("saves, reads, and deletes local files securely", async () => {
    process.env.UPLOAD_DRIVER = "local";
    process.env.UPLOAD_LOCAL_DIR = TEST_UPLOAD_DIR;

    const meta = validateUploadMeta({ filename: "hello.txt", mimeType: "text/plain", size: 5 });
    const saved = await saveUploadedBuffer({
      key: meta.key,
      buffer: Buffer.from("hello"),
      mimeType: meta.mimeType,
    });
    assert.equal(saved.driver, "local");
    assert.equal(saved.url, `/api/uploads/${meta.key}`);

    const read = await readLocalFile(meta.key);
    assert.equal(read.data.toString("utf8"), "hello");
    assert.equal(read.mimeType, "text/plain");

    await deleteStoredFile(meta.key);
    await assert.rejects(() => readLocalFile(meta.key), HttpError);
  });

  it("validates safeUrl against XSS and traversal", () => {
    const validKey = "image_01234567-89ab-cdef-0123-456789abcdef.png";
    assert.equal(safeUrl.safeParse(`/api/uploads/${validKey}`).success, true);
    assert.equal(safeUrl.safeParse("https://cdn.school.edu/file.pdf").success, true);
    assert.equal(safeUrl.safeParse("javascript:alert(1)").success, false);
    assert.equal(safeUrl.safeParse("/api/uploads/../.env").success, false);
  });

  it("neutralizes CSV formula injection and escapes quotes", () => {
    assert.equal(csvCell('=cmd|"calc"!A0'), `"'=cmd|""calc""!A0"`);
    assert.equal(csvCell("+123"), `"'+123"`);
    assert.equal(csvCell("Ahmed"), `"Ahmed"`);
  });
});
