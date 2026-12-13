import { route, ok } from "@/lib/route";
import { Homework } from "@/models";
import { studentForUser } from "@/lib/access";

export const GET = route(["student"], async (_req, { user }) => {
  const s = await studentForUser(user.id);
  return ok({ items: await Homework.find({ schoolClass: s.schoolClass }).populate("subject", "name").populate("teacher", "name").sort({ createdAt: -1 }).limit(100).lean() });
});
