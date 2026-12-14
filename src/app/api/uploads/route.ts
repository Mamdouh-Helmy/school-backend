//api/uploads - POST
import { route, ok, HttpError } from "@/lib/route";
import { canUpload, saveUploadedBuffer, validateUploadMeta, type UploadKind } from "@/lib/storage";
import { audit } from "@/lib/audit";

const VALID_KINDS = new Set<UploadKind>(["image", "video", "document"]);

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
const STUDENT_ALLOWED_EXT = new Set(["jpg", "jpeg", "png", "webp", "gif", "pdf", "doc", "docx", "txt"]);

export const POST = route(["admin", "teacher", "student"], async (req, { user }) => {
  const isStudent = user.role === "student";

  // الأدمن والمدرس محتاجين صلاحية رفع. الطالب ليه فرع منفصل بقيود.
  if (!isStudent && !canUpload(user)) {
    throw new HttpError(403, "مش معاك صلاحية رفع ملفات");
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new HttpError(400, "بيانات الرفع لازم تكون multipart/form-data");
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    throw new HttpError(400, "لازم ترفق ملف في حقل file");
  }

  const rawKind = form.get("kind");
  const kind =
    typeof rawKind === "string" && VALID_KINDS.has(rawKind as UploadKind) ? (rawKind as UploadKind) : undefined;

  const mimeType = (file.type || "application/octet-stream").toLowerCase();

  if (isStudent) {
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (kind === "video" || mimeType.startsWith("video/")) {
      throw new HttpError(403, "مينفعش ترفع فيديو. ارفع صورة أو ملف بس", "UPLOAD_TYPE_NOT_ALLOWED");
    }
    if (!STUDENT_ALLOWED_MIME.has(mimeType) || !STUDENT_ALLOWED_EXT.has(ext)) {
      throw new HttpError(400, "نوع الملف غير مسموح. المسموح: صور، PDF، Word", "UPLOAD_TYPE_NOT_ALLOWED");
    }
    if (file.size > STUDENT_MAX_BYTES) {
      throw new HttpError(400, "حجم الملف أكبر من 10 ميجا", "UPLOAD_TOO_LARGE");
    }
  }

  const meta = validateUploadMeta({
    filename: file.name,
    mimeType,
    size: file.size,
    kind,
  });

  if (isStudent && meta.kind === "video") {
    throw new HttpError(403, "مينفعش ترفع فيديو. ارفع صورة أو ملف بس", "UPLOAD_TYPE_NOT_ALLOWED");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (isStudent && buffer.byteLength > STUDENT_MAX_BYTES) {
    throw new HttpError(400, "حجم الملف أكبر من 10 ميجا", "UPLOAD_TOO_LARGE");
  }

  const saved = await saveUploadedBuffer({
    key: meta.key,
    buffer,
    mimeType: meta.mimeType,
  });

  await audit(
    user.id,
    "file_uploaded",
    "Upload",
    saved.key,
    { after: { kind: meta.kind, mimeType: meta.mimeType, size: file.size, driver: saved.driver } },
    req
  );

  return ok(
    {
      key: saved.key,
      url: saved.url,
      driver: saved.driver,
      kind: meta.kind,
      mimeType: meta.mimeType,
      size: file.size,
      originalName: file.name,
    },
    201
  );
});