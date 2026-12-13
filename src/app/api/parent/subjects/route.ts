import { route, ok } from "@/lib/route";
import { TeacherAssignment, Bus } from "@/models";
import { studentForUser } from "@/lib/access";

// Subjects, assigned teachers, and assigned bus info for the student's parent portal.
export const GET = route(["student"], async (_req, { user }) => {
  const s = await studentForUser(user.id);
  const [assignments, bus] = await Promise.all([
    TeacherAssignment.find({ schoolClass: s.schoolClass })
      .populate("subject", "name code")
      .populate("teacher", "name")
      .lean(),
    s.bus
      ? Bus.findById(s.bus).select("name plate active supervisor").populate("supervisor", "name").lean()
      : null,
  ]);
  return ok({ items: assignments, bus });
});
