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
  schoolClasses: z.array(oid).max(100).optional(),
  attachments: z.array(z.object({ title: z.string(), url: safeUrl })).max(10).optional(),
  publishAt: z.coerce.date().optional(),
});

export const PATCH = route(["admin"], async (req, { user, params }) => {
  const data = await body(req, schema);
  const id = paramId(params);
  const before = await Announcement.findById(id).lean();
  if (!before) throw new HttpError(404, "الإعلان مش موجود");

  const nextAudience = data.audience ?? before.audience;
  const setFields: Record<string, unknown> = { ...data };
  const unsetFields: Record<string, 1> = {};

  if (nextAudience === "class") {
    let nextClasses: string[];
    if (data.schoolClasses !== undefined || data.schoolClass !== undefined) {
      nextClasses = Array.from(
        new Set([...(data.schoolClasses ?? []), ...(data.schoolClass ? [data.schoolClass] : [])])
      );
    } else {
      const legacy = before.schoolClass ? [String(before.schoolClass)] : [];
      const arr = Array.isArray(before.schoolClasses) ? before.schoolClasses.map(String) : [];
      nextClasses = arr.length ? arr : legacy;
    }

    if (nextClasses.length === 0) {
      throw new HttpError(400, "لازم تحدد فصل واحد على الأقل");
    }
    const foundCount = await SchoolClass.countDocuments({ _id: { $in: nextClasses } });
    if (foundCount !== nextClasses.length) {
      throw new HttpError(400, "لازم تحدد فصول صحيحة");
    }
    setFields.schoolClasses = nextClasses;
    if (nextClasses.length === 1) {
      setFields.schoolClass = nextClasses[0];
    } else {
      delete setFields.schoolClass;
      unsetFields.schoolClass = 1;
    }
  } else {
    setFields.schoolClasses = [];
    delete setFields.schoolClass;
    unsetFields.schoolClass = 1;
  }

  const updateOp: Record<string, unknown> = { $set: setFields };
  if (Object.keys(unsetFields).length) updateOp.$unset = unsetFields;

  const a = await Announcement.findByIdAndUpdate(id, updateOp, { returnDocument: "after" }).lean();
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
