//api/media/[id]/route.ts
import { z } from "zod";
import { route, body, ok, oid, safeUrl, paramId, HttpError } from "@/lib/route";
import { Media, Album } from "@/models";
import { audit } from "@/lib/audit";
import { deleteStoredFile, isValidStorageKey } from "@/lib/storage";

const patchSchema = z.object({
  album: oid.nullable().optional(),
  kind: z.enum(["image", "video", "document"]).optional(),
  section: z.string().max(100).nullable().optional(),
  url: safeUrl.optional(),
  storageKey: z.string().refine(isValidStorageKey, "مفتاح الملف غير صالح").optional(),
});

// Admin can edit/delete anything; a teacher only what they uploaded.
export const PATCH = route(["admin", "teacher"], async (req, { user, params }) => {
  const m = await Media.findById(paramId(params));
  if (!m) throw new HttpError(404, "الملف مش موجود");
  if (user.role !== "admin" && String(m.uploadedBy) !== user.id) throw new HttpError(403, "مش مسموح");

  const data = await body(req, patchSchema);
  if (data.album && !(await Album.exists({ _id: data.album }))) {
    throw new HttpError(404, "الألبوم مش موجود");
  }

  const oldKey = m.storageKey;
  const replaced = !!data.url && data.url !== m.url;
  Object.assign(m, data);
  if (replaced) {
    m.storageKey =
      data.storageKey ??
      (data.url!.startsWith("/api/uploads/") ? data.url!.slice("/api/uploads/".length) : undefined);
  }
  await m.save();

  // الملف القديم بيتمسح بعد ما الجديد يتحفظ بنجاح
  if (replaced && oldKey && oldKey !== m.storageKey) await deleteStoredFile(oldKey);

  await audit(user.id, "media_updated", "Media", m._id, { after: data }, req);
  return ok({ media: m });
});

export const DELETE = route(["admin", "teacher"], async (req, { user, params }) => {
  const m = await Media.findById(paramId(params));
  if (!m) throw new HttpError(404, "الملف مش موجود");
  if (user.role !== "admin" && String(m.uploadedBy) !== user.id) throw new HttpError(403, "مش مسموح");
  await deleteStoredFile(m.storageKey);
  await m.deleteOne();
  await audit(user.id, "media_deleted", "Media", m._id, undefined, req);
  return ok({ ok: true });
});