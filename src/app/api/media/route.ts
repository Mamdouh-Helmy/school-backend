//api/media - GET, POST
import { z } from "zod";
import { route, body, query, ok, oid, safeUrl, pagination, escapeRegex, HttpError } from "@/lib/route";
import { Media, Album } from "@/models";
import { audit } from "@/lib/audit";
import { canUpload, isValidStorageKey } from "@/lib/storage";

const createSchema = z.object({
  album: oid.optional(),
  kind: z.enum(["image", "video", "document"]),
  section: z.string().max(100).optional(),
  title: z.string().max(200).optional(),
  url: safeUrl,
  storageKey: z.string().refine(isValidStorageKey, "مفتاح الملف غير صالح").optional(),
});

const listSchema = pagination.extend({
  album: oid.optional(),
  kind: z.enum(["image", "video", "document"]).optional(),
  section: z.string().max(100).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  q: z.string().max(100).optional(),
});

export const GET = route("any", async (req) => {
  const { page, limit, album, kind, section, from, to, q } = query(req, listSchema);
  const filter: Record<string, unknown> = {};
  if (album) filter.album = album;
  if (kind) filter.kind = kind;
  if (section) filter.section = section;
  if (from || to) filter.createdAt = { ...(from && { $gte: from }), ...(to && { $lte: to }) };
  if (q) filter.title = new RegExp(escapeRegex(q), "i");

  const [items, total] = await Promise.all([
    Media.find(filter)
      .populate("album", "title section date")
      .populate("uploadedBy", "name")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Media.countDocuments(filter),
  ]);
  return ok({ items, total, page, limit });
});

export const POST = route(["admin", "teacher"], async (req, { user }) => {
  if (!canUpload(user)) throw new HttpError(403, "مش معاك صلاحية رفع ميديا");
  const data = await body(req, createSchema);
  if (data.album && !(await Album.exists({ _id: data.album }))) throw new HttpError(404, "الألبوم مش موجود");

  const derivedKey =
    data.storageKey ??
    (data.url.startsWith("/api/uploads/") ? data.url.slice("/api/uploads/".length) : undefined);

  const m = await Media.create({ ...data, storageKey: derivedKey, uploadedBy: user.id });
  await audit(user.id, "media_uploaded", "Media", m._id, { after: { kind: data.kind, section: data.section } }, req);
  return ok({ media: m }, 201);
});
