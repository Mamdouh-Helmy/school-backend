//api//teacher/classes/[classId]/students
import { z } from "zod";
import { route, query, ok, paramId, escapeRegex } from "@/lib/route";
import { Student } from "@/models";
import { assertTeacherHasClass } from "@/lib/access";

export const GET = route(["teacher"], async (req, { user, params }) => {
  const classId = paramId(params, "classId");
  await assertTeacherHasClass(user.id, classId);
  const { q } = query(req, z.object({ q: z.string().optional() }));
  const filter: Record<string, unknown> = { schoolClass: classId, status: "active" };
  if (q) filter.fullName = new RegExp(escapeRegex(q), "i");
  const items = await Student.find(filter).select("fullName studentCode guardianName guardianPhone dateOfBirth").sort({ fullName: 1 }).lean();
  return ok({ items });
});
