import { z } from "zod";
import { route, body, ok, HttpError } from "@/lib/route";
import { canUpload, createPresignedUpload, validateUploadMeta } from "@/lib/storage";

const schema = z.object({
  filename: z.string().min(1).max(255),
  mimeType: z.string().min(3).max(150),
  size: z.number().int().positive(),
  kind: z.enum(["image", "video", "document"]).optional(),
});

// Returns a presigned PUT URL when UPLOAD_DRIVER=s3 (Cloudflare R2 / AWS S3),
// or directs the client to POST multipart/form-data to /api/uploads when UPLOAD_DRIVER=local.
export const POST = route(["admin", "teacher"], async (req, { user }) => {
  if (!canUpload(user)) {
    throw new HttpError(403, "مش معاك صلاحية رفع ملفات");
  }
  const data = await body(req, schema);
  const meta = validateUploadMeta(data);
  const presigned = await createPresignedUpload({
    key: meta.key,
    mimeType: meta.mimeType,
    size: data.size,
  });
  return ok({ ...presigned, kind: meta.kind, mimeType: meta.mimeType });
});
