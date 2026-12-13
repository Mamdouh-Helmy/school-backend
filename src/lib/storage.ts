import { randomUUID } from "crypto";
import { mkdir, readFile, stat, unlink, writeFile } from "fs/promises";
import path from "path";
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { HttpError, type AuthUser } from "./route";

export type UploadKind = "image" | "video" | "document";
export type UploadDriver = "local" | "s3";

const MIME_MAP: Record<string, { kind: UploadKind; ext: string }> = {
  "image/jpeg": { kind: "image", ext: ".jpg" },
  "image/png": { kind: "image", ext: ".png" },
  "image/webp": { kind: "image", ext: ".webp" },
  "image/gif": { kind: "image", ext: ".gif" },
  "video/mp4": { kind: "video", ext: ".mp4" },
  "video/webm": { kind: "video", ext: ".webm" },
  "video/quicktime": { kind: "video", ext: ".mov" },
  "application/pdf": { kind: "document", ext: ".pdf" },
  "application/msword": { kind: "document", ext: ".doc" },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": { kind: "document", ext: ".docx" },
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": { kind: "document", ext: ".xlsx" },
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": { kind: "document", ext: ".pptx" },
  "text/plain": { kind: "document", ext: ".txt" },
};

const EXT_TO_MIME: Record<string, string> = Object.fromEntries(
  Object.entries(MIME_MAP).map(([mime, { ext }]) => [ext, mime])
);

const ALLOWED_EXTS_FOR_MIME: Record<string, string[]> = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
  "image/gif": [".gif"],
  "video/mp4": [".mp4"],
  "video/webm": [".webm"],
  "video/quicktime": [".mov"],
  "application/pdf": [".pdf"],
  "application/msword": [".doc"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": [".pptx"],
  "text/plain": [".txt"],
};

const KEY_PATTERN = /^(image|video|document)_[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.[a-z0-9]{2,5}$/;

export function getUploadDriver(): UploadDriver {
  return process.env.UPLOAD_DRIVER === "s3" ? "s3" : "local";
}

export function canUpload(user: AuthUser): boolean {
  if (user.role === "admin") return true;
  if (user.role === "teacher") {
    return user.permissions.includes("media:upload") || user.permissions.includes("materials:upload");
  }
  return false;
}

export function maxBytesForKind(kind: UploadKind): number {
  const mb =
    kind === "image"
      ? Number(process.env.UPLOAD_MAX_IMAGE_MB || 10)
      : kind === "video"
        ? Number(process.env.UPLOAD_MAX_VIDEO_MB || 100)
        : Number(process.env.UPLOAD_MAX_DOC_MB || 20);
  const safeMb = Number.isFinite(mb) && mb > 0 ? mb : 10;
  return safeMb * 1024 * 1024;
}

export function isValidStorageKey(key: string): boolean {
  return KEY_PATTERN.test(key);
}

export function mimeForKey(key: string): string {
  const ext = path.extname(key).toLowerCase();
  return EXT_TO_MIME[ext] ?? "application/octet-stream";
}

export function validateUploadMeta(input: {
  filename: string;
  mimeType: string;
  size: number;
  kind?: UploadKind;
}): { kind: UploadKind; ext: string; mimeType: string; key: string } {
  const mimeType = input.mimeType.split(";")[0].trim().toLowerCase();
  const entry = MIME_MAP[mimeType];
  if (!entry) {
    throw new HttpError(400, "نوع الملف غير مدعوم", "UNSUPPORTED_FILE_TYPE");
  }
  if (input.kind && input.kind !== entry.kind) {
    throw new HttpError(400, "نوع الملف لا يطابق التصنيف المحدد", "KIND_MISMATCH");
  }
  const fileExt = path.extname(input.filename).toLowerCase();
  if (fileExt && !ALLOWED_EXTS_FOR_MIME[mimeType]?.includes(fileExt)) {
    throw new HttpError(400, "امتداد الملف لا يطابق نوعه", "EXTENSION_MISMATCH");
  }
  const maxBytes = maxBytesForKind(entry.kind);
  if (!Number.isFinite(input.size) || input.size <= 0 || input.size > maxBytes) {
    throw new HttpError(400, `حجم الملف لازم يكون بين 1 بايت و ${Math.round(maxBytes / (1024 * 1024))} ميجابايت`, "FILE_TOO_LARGE");
  }

  const key = `${entry.kind}_${randomUUID()}${entry.ext}`;
  return { kind: entry.kind, ext: entry.ext, mimeType, key };
}

function localBaseDir() {
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.UPLOAD_LOCAL_DIR || "storage/uploads");
}

function resolveLocalPath(key: string): string {
  if (!isValidStorageKey(key)) throw new HttpError(400, "مفتاح الملف غير صالح", "BAD_KEY");
  const base = localBaseDir();
  const resolved = path.resolve(/*turbopackIgnore: true*/ base, key);
  if (!resolved.startsWith(base + path.sep)) {
    throw new HttpError(400, "مفتاح الملف غير صالح", "BAD_KEY");
  }
  return resolved;
}

function getS3Config() {
  const bucket = process.env.S3_BUCKET;
  const accessKeyId = process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;
  if (!bucket || !accessKeyId || !secretAccessKey) {
    throw new HttpError(500, "إعدادات التخزين السحابي (S3/R2) غير مكتملة", "STORAGE_NOT_CONFIGURED");
  }
  const client = new S3Client({
    region: process.env.S3_REGION || "auto",
    endpoint: process.env.S3_ENDPOINT || undefined,
    credentials: { accessKeyId, secretAccessKey },
  });
  return { client, bucket };
}

export function publicFileUrl(key: string): string {
  if (getUploadDriver() === "s3" && process.env.S3_PUBLIC_URL) {
    return `${process.env.S3_PUBLIC_URL.replace(/\/$/, "")}/${key}`;
  }
  return `/api/uploads/${key}`;
}

export async function saveUploadedBuffer(input: {
  key: string;
  buffer: Buffer;
  mimeType: string;
}): Promise<{ key: string; url: string; driver: UploadDriver }> {
  const driver = getUploadDriver();
  if (driver === "s3") {
    const { client, bucket } = getS3Config();
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: input.key,
        Body: input.buffer,
        ContentType: input.mimeType,
      })
    );
    return { key: input.key, url: publicFileUrl(input.key), driver };
  }

  const filePath = resolveLocalPath(input.key);
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, input.buffer);
  return { key: input.key, url: publicFileUrl(input.key), driver };
}

export async function createPresignedUpload(input: {
  key: string;
  mimeType: string;
  size: number;
}): Promise<{ driver: UploadDriver; uploadUrl: string; key: string; url: string; expiresIn: number }> {
  const driver = getUploadDriver();
  if (driver === "local") {
    return {
      driver: "local",
      uploadUrl: "/api/uploads",
      key: input.key,
      url: publicFileUrl(input.key),
      expiresIn: 300,
    };
  }
  const { client, bucket } = getS3Config();
  const cmd = new PutObjectCommand({
    Bucket: bucket,
    Key: input.key,
    ContentType: input.mimeType,
    ContentLength: input.size,
  });
  const uploadUrl = await getSignedUrl(client, cmd, { expiresIn: 300 });
  return {
    driver: "s3",
    uploadUrl,
    key: input.key,
    url: publicFileUrl(input.key),
    expiresIn: 300,
  };
}

export async function readLocalFile(key: string): Promise<{ data: Buffer; size: number; mimeType: string }> {
  const filePath = resolveLocalPath(key);
  try {
    const [info, data] = await Promise.all([stat(filePath), readFile(filePath)]);
    return { data, size: info.size, mimeType: mimeForKey(key) };
  } catch {
    throw new HttpError(404, "الملف مش موجود");
  }
}

export async function createSignedReadUrl(key: string): Promise<string> {
  if (!isValidStorageKey(key)) throw new HttpError(400, "مفتاح الملف غير صالح", "BAD_KEY");
  const { client, bucket } = getS3Config();
  return getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn: 300 });
}

export async function deleteStoredFile(key?: string | null): Promise<void> {
  if (!key || !isValidStorageKey(key)) return;
  try {
    if (getUploadDriver() === "s3") {
      const { client, bucket } = getS3Config();
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    } else {
      await unlink(resolveLocalPath(key));
    }
  } catch (e) {
    console.error("deleteStoredFile failed", e);
  }
}
