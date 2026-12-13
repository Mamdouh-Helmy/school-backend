import { route, ok } from "@/lib/route";
import { Student } from "@/models";
import { studentForUser } from "@/lib/access";

export const GET = route(["student"], async (_req, { user }) => {
  const s = await studentForUser(user.id);
  const full = await Student.findById(s._id).select("-qrToken").populate("schoolClass", "name grade year").populate("bus", "name").lean();
  return ok({ student: full });
});
