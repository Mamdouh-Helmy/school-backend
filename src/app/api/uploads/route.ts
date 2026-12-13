import { route, ok, HttpError } from "@/lib/route";
import { canUpload, saveUploadedBuffer, validateUploadMeta, type UploadKind } from "@/lib/storage";
import { audit } from "@/lib/audit";

const VALID_KINDS = new Set<UploadKind>(["image", "video", "document"]);

export const POST = route(["admin", "teacher"], async (req, { user }) => {
  if (!canUpload(user)) {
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
  const kind = typeof rawKind === "string" && VALID_KINDS.has(rawKind as UploadKind)
    ? (rawKind as UploadKind)
    : undefined;

  const meta = validateUploadMeta({
    filename: file.name,
    mimeType: file.type || "application/octet-stream",
    size: file.size,
    kind,
  });

  const buffer = Buffer.from(await file.arrayBuffer());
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
