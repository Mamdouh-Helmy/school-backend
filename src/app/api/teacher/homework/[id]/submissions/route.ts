//api/teacher/homework/[id]/submissions - GET
import { route, ok, paramId } from "@/lib/route";
import { submissionRows } from "@/lib/homework";

export const GET = route(["teacher"], async (_req, { user, params }) => {
  return ok(await submissionRows(paramId(params), user.id));
});