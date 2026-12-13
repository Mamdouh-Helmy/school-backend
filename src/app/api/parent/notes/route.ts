import { route, ok } from "@/lib/route";
import { Note } from "@/models";
import { studentForUser } from "@/lib/access";

export const GET = route(["student"], async (_req, { user }) => {
  const s = await studentForUser(user.id);
  // only notes the teacher marked as visible; history stays private
  const items = await Note.find({ student: s._id, visibleToParent: true }).select("-history").populate("teacher", "name").sort({ createdAt: -1 }).limit(200).lean();
  return ok({ items });
});
