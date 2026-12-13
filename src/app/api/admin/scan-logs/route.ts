
//api/admin/scan-logs/route.ts
import { z } from "zod";
import { route, query, ok, oid, pagination } from "@/lib/route";
import { ScanLog } from "@/models";

const listSchema = pagination.extend({
  bus: oid.optional(),
  supervisor: oid.optional(),
  student: oid.optional(),
  result: z.enum(["ok", "duplicate", "invalid", "wrong_bus"]).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

export const GET = route(["admin"], async (req) => {
  const { page, limit, bus, supervisor, student, result, from, to } = query(req, listSchema);
  const filter: Record<string, unknown> = {};
  if (bus) filter.bus = bus;
  if (supervisor) filter.supervisor = supervisor;
  if (student) filter.student = student;
  if (result) filter.result = result;
  if (from || to) filter.createdAt = { ...(from && { $gte: from }), ...(to && { $lte: to }) };

  const [items, total] = await Promise.all([
    ScanLog.find(filter)
      .populate("supervisor", "name username")
      .populate("bus", "name")
      .populate("student", "fullName studentCode")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    ScanLog.countDocuments(filter),
  ]);

  return ok({ items, total, page, limit });
});
