//api/admin/homework/[id]/submissions - GET
import { route, ok, paramId } from "@/lib/route";
import { submissionRows } from "@/lib/homework";

export const GET = route(["admin"], async (_req, { params }) => {
  return ok(await submissionRows(paramId(params)));
});