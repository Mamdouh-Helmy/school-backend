//api//teacher/classes/[classId]/students
import { route, ok } from "@/lib/route";
import { TeacherAssignment } from "@/models";

export const GET = route(["teacher"], async (_req, { user }) => {
  const items = await TeacherAssignment.find({ teacher: user.id }).populate("schoolClass", "name grade year").populate("subject", "name").lean();
  return ok({ items });
});
