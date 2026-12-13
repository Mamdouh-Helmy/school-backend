//api/admin/notes/route.ts
import { z } from "zod";
import { route, query, ok, oid, pagination } from "@/lib/route";
import { Note, Student, NOTE_TYPES } from "@/models";

const listSchema = pagination.extend({
  student: oid.optional(),
  teacher: oid.optional(),
  schoolClass: oid.optional(),
  type: z.enum(NOTE_TYPES).optional(),
  visibleToParent: z.enum(["true", "false"]).optional(),
});

export const GET = route(["admin"], async (req) => {
  const { page, limit, student, teacher, schoolClass, type, visibleToParent } = query(req, listSchema);
  const filter: Record<string, unknown> = {};
  if (student) filter.student = student;
  if (teacher) filter.teacher = teacher;
  if (type) filter.type = type;
  if (visibleToParent !== undefined) filter.visibleToParent = visibleToParent === "true";

  if (schoolClass && !student) {
    const studentIds = await Student.find({ schoolClass }).distinct("_id");
    filter.student = { $in: studentIds };
  }

  const [items, total] = await Promise.all([
    Note.find(filter)
      .populate("student", "fullName studentCode schoolClass")
      .populate("teacher", "name")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Note.countDocuments(filter),
  ]);

  return ok({ items, total, page, limit });
});
