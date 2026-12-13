import { route, ok } from "@/lib/route";
import { Timetable } from "@/models";
import { studentForUser } from "@/lib/access";

export const GET = route(["student"], async (_req, { user }) => {
  const s = await studentForUser(user.id);
  return ok({ items: await Timetable.find({ schoolClass: s.schoolClass }).populate("subject teacher", "name").sort({ day: 1, period: 1 }).lean() });
});
