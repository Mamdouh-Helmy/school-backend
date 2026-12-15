//api/albums/route.ts
import { z } from "zod";
import { route, body, query, ok, HttpError, escapeRegex } from "@/lib/route";
import { Album, Media } from "@/models";
import { audit } from "@/lib/audit";
import { canUpload } from "@/lib/storage";

const createSchema = z.object({
  title: z.string().min(1).max(200),
  section: z.string().max(100).optional(),
  date: z.coerce.date().optional(),
});

const listSchema = z.object({
  section: z.string().max(100).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  q: z.string().max(100).optional(),
});

export const GET = route("any", async (req) => {
  const { section, from, to, q } = query(req, listSchema);
  const filter: Record<string, unknown> = {};
  if (section) filter.section = section;
  if (from || to) filter.date = { ...(from && { $gte: from }), ...(to && { $lte: to }) };
  if (q) filter.title = new RegExp(escapeRegex(q), "i");

  const albums = await Album.find(filter).sort({ date: -1 }).limit(100).lean();
  const counts = await Media.aggregate([{ $group: { _id: "$album", n: { $sum: 1 } } }]);
  const byAlbum = new Map(counts.map((c) => [String(c._id), c.n]));
  return ok({ items: albums.map((a) => ({ ...a, mediaCount: byAlbum.get(String(a._id)) ?? 0 })) });
});

export const POST = route(["admin", "teacher"], async (req, { user }) => {
  if (!canUpload(user) || (user.role === "teacher" && !user.permissions.includes("media:upload"))) {
    throw new HttpError(403, "مش معاك صلاحية رفع ميديا");
  }
  const album = await Album.create({ ...(await body(req, createSchema)), createdBy: user.id });
  await audit(user.id, "album_created", "Album", album._id, undefined, req);
  return ok({ album }, 201);
});
