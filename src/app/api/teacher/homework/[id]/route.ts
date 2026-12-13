import { z } from "zod";
import { route, body, ok, paramId, safeUrl, HttpError } from "@/lib/route";
import { Homework } from "@/models";

const patchSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  dueDate: z.coerce.date().nullable().optional(),
  attachments: z.array(z.object({ title: z.string(), url: safeUrl })).max(10).optional(),
});

export const PATCH = route(["teacher"], async (req, { user, params }) => {
  const data = await body(req, patchSchema);
  const h = await Homework.findOneAndUpdate(
    { _id: paramId(params), teacher: user.id },
    data,
    { returnDocument: "after" }
  ).lean();
  if (!h) throw new HttpError(404, "الواجب مش موجود");
  return ok({ homework: h });
});

export const DELETE = route(["teacher"], async (_req, { user, params }) => {
  const h = await Homework.findOneAndDelete({ _id: paramId(params), teacher: user.id });
  if (!h) throw new HttpError(404, "الواجب مش موجود");
  return ok({ ok: true });
});
