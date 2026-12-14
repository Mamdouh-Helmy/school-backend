//api/admin/homework - GET
import { z } from "zod";
import { route, query, ok, oid, pagination } from "@/lib/route";
import { Homework } from "@/models";
import { withCounts } from "@/lib/homework";

const listSchema = pagination.extend({
  schoolClass: oid.optional(),
  subject: oid.optional(),
  teacher: oid.optional(),
});

export const GET = route(["admin"], async (req) => {
  const { page, limit, schoolClass, subject, teacher } = query(req, listSchema);
  const filter: Record<string, unknown> = {};
  if (schoolClass) filter.schoolClass = schoolClass;
  if (subject) filter.subject = subject;
  if (teacher) filter.teacher = teacher;

  const [items, total] = await Promise.all([
    Homework.find(filter)
      .populate("subject schoolClass", "name")
      .populate("teacher", "name")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Homework.countDocuments(filter),
  ]);
  return ok({ items: await withCounts(items), total, page, limit });
});