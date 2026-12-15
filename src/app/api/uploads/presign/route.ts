//api/uploads/presign/route.ts
import { z } from "zod";
import { route, body, ok, HttpError } from "@/lib/route";
import { canUpload, createPresignedUpload, validateUploadMeta } from "@/lib/storage";

const schema = z.object({
  filename: z.string().min(1).max(255),
  mimeType: z.string().min(3).max(150),
  size: z.number().int().positive(),
  kind: z.enum(["image", "video", "document"]).optional(),
});

// قيود الطالب: صور ومستندات بس (من غير فيديو)، وبحد أقصى للحجم
const STUDENT_MAX_BYTES = 10 * 1024 * 1024; // 10MB
const STUDENT_ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
]);

// Returns a presigned PUT URL when UPLOAD_DRIVER=s3 (Cloudflare R2 / AWS S3),
// or directs the client to POST multipart/form-data to /api/uploads when UPLOAD_DRIVER=local.
export const POST = route(["admin", "teacher", "student"], async (req, { user }) => {
  const data = await body(req, schema);

  if (user.role === "student") {
    const mime = data.mimeType.toLowerCase();
    if (data.kind === "video" || mime.startsWith("video/")) {
      throw new HttpError(403, "مينفعش ترفع فيديو. ارفع صورة أو ملف بس", "UPLOAD_TYPE_NOT_ALLOWED");
    }
    if (!STUDENT_ALLOWED_MIME.has(mime)) {
      throw new HttpError(400, "نوع الملف غير مسموح. المسموح: صور، PDF، Word", "UPLOAD_TYPE_NOT_ALLOWED");
    }
    if (data.size > STUDENT_MAX_BYTES) {
      throw new HttpError(400, "حجم الملف أكبر من 10 ميجا", "UPLOAD_TOO_LARGE");
    }
  } else if (!canUpload(user)) {
    throw new HttpError(403, "مش معاك صلاحية رفع ملفات");
  }

  const meta = validateUploadMeta(data);
  if (user.role === "student" && meta.kind === "video") {
    throw new HttpError(403, "مينفعش ترفع فيديو. ارفع صورة أو ملف بس", "UPLOAD_TYPE_NOT_ALLOWED");
  }

  const presigned = await createPresignedUpload({
    key: meta.key,
    mimeType: meta.mimeType,
    size: data.size,
  });
  return ok({ ...presigned, kind: meta.kind, mimeType: meta.mimeType });
});