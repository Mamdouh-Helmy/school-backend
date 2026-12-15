//api/announcements/[id]/route.ts
import { z } from "zod";
import { route, body, ok, oid, safeUrl, paramId, HttpError } from "@/lib/route";
import { Announcement, SchoolClass, ANNOUNCEMENT_TYPES } from "@/models";
import { audit } from "@/lib/audit";

const schema = z.object({
  type: z.enum(ANNOUNCEMENT_TYPES).optional(),
  title: z.string().min(1).max(200).optional(),
  body: z.string().max(10000).optional(),
  audience: z.enum(["all", "class"]).optional(),
  schoolClass: oid.nullable().optional(),
  attachments: z.array(z.object({ title: z.string(), url: safeUrl })).max(10).optional(),
  publishAt: z.coerce.date().optional(),
});

export const PATCH = route(["admin"], async (req, { user, params }) => {
  const data = await body(req, schema);
  const id = paramId(params);
  const before = await Announcement.findById(id).lean();
  if (!before) throw new HttpError(404, "الإعلان مش موجود");

  const nextAudience = data.audience ?? before.audience;
  const nextClass = data.schoolClass !== undefined ? data.schoolClass : before.schoolClass;
  if (nextAudience === "class") {
    if (!nextClass || !(await SchoolClass.exists({ _id: nextClass }))) {
      throw new HttpError(400, "لازم تحدد فصل صحيح");
    }
  }

  const a = await Announcement.findByIdAndUpdate(id, data, { returnDocument: "after" }).lean();
  const prevValues = Object.fromEntries(
    Object.keys(data).map((k) => [k, (before as Record<string, unknown>)[k]])
  );
  await audit(user.id, "announcement_updated", "Announcement", id, { before: prevValues, after: data }, req);
  return ok({ announcement: a });
});

export const DELETE = route(["admin"], async (req, { user, params }) => {
  const a = await Announcement.findByIdAndDelete(paramId(params));
  if (!a) throw new HttpError(404, "الإعلان مش موجود");
  await audit(user.id, "announcement_deleted", "Announcement", a._id, { before: { title: a.title } }, req);
  return ok({ ok: true });
});
