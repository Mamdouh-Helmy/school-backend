//api/albums/[id]/route.ts
import { z } from "zod";
import { route, body, ok, paramId, HttpError } from "@/lib/route";
import { Album, Media } from "@/models";
import { audit } from "@/lib/audit";
import { deleteStoredFile } from "@/lib/storage";

const patchSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  section: z.string().max(100).nullable().optional(),
  date: z.coerce.date().optional(),
});

export const GET = route("any", async (_req, { params }) => {
  const id = paramId(params);
  const album = await Album.findById(id).lean();
  if (!album) throw new HttpError(404, "الألبوم مش موجود");
  return ok({ album, media: await Media.find({ album: id }).sort({ createdAt: -1 }).lean() });
});

export const PATCH = route(["admin", "teacher"], async (req, { user, params }) => {
  const id = paramId(params);
  const album = await Album.findById(id);
  if (!album) throw new HttpError(404, "الألبوم مش موجود");
  if (user.role !== "admin" && (String(album.createdBy) !== user.id || !user.permissions.includes("media:upload"))) {
    throw new HttpError(403, "مش مسموح");
  }
  const data = await body(req, patchSchema);
  Object.assign(album, data);
  await album.save();
  await audit(user.id, "album_updated", "Album", id, { after: data }, req);
  return ok({ album });
});

export const DELETE = route(["admin"], async (req, { user, params }) => {
  const id = paramId(params);
  const items = await Media.find({ album: id }).select("storageKey").lean();
  await Promise.all(items.map((m) => deleteStoredFile(m.storageKey)));
  await Media.deleteMany({ album: id });
  const a = await Album.findByIdAndDelete(id);
  if (!a) throw new HttpError(404, "الألبوم مش موجود");
  await audit(user.id, "album_deleted", "Album", id, { before: { title: a.title } }, req);
  return ok({ ok: true });
});
