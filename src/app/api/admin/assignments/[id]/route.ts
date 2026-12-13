//api/admin/assignments/[id]/route.ts
import { route, ok, paramId, HttpError } from "@/lib/route";
import { TeacherAssignment } from "@/models";
import { audit } from "@/lib/audit";

export const DELETE = route(["admin"], async (req, { user, params }) => {
  const a = await TeacherAssignment.findByIdAndDelete(paramId(params));
  if (!a) throw new HttpError(404, "التكليف مش موجود");
  await audit(user.id, "assignment_deleted", "TeacherAssignment", a._id, { before: a }, req);
  return ok({ ok: true });
});
