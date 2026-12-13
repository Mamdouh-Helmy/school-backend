import { z } from "zod";
import { route, query, ok } from "@/lib/route";
import { Attendance } from "@/models";
import { studentForUser } from "@/lib/access";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const GET = route(["student"], async (req, { user }) => {
  const { from, to } = query(req, z.object({ from: date.optional(), to: date.optional() }));
  const s = await studentForUser(user.id);
  const filter: Record<string, unknown> = { student: s._id };
  if (from || to) filter.date = { ...(from && { $gte: from }), ...(to && { $lte: to }) };
  const items = await Attendance.find(filter).select("date trip status scannedAt note").sort({ date: -1, scannedAt: -1 }).limit(500).lean();
  return ok({ items });
});
