//api/admin/assignments/route.ts
import { z } from "zod";
import { route, body, query, ok, oid, HttpError } from "@/lib/route";
import { TeacherAssignment, User, SchoolClass, Subject } from "@/models";
import { audit } from "@/lib/audit";

const schema = z.object({ teacher: oid, schoolClass: oid, subject: oid });

export const POST = route(["admin"], async (req, { user }) => {
  const data = await body(req, schema);
  const [t, cls, subj] = await Promise.all([
    User.findById(data.teacher).lean(),
    SchoolClass.exists({ _id: data.schoolClass }),
    Subject.exists({ _id: data.subject }),
  ]);
  if (!t || t.role !== "teacher") throw new HttpError(400, "المستخدم ده مش مدرس");
  if (!cls) throw new HttpError(404, "الفصل مش موجود");
  if (!subj) throw new HttpError(404, "المادة مش موجودة");
  const a = await TeacherAssignment.create(data);
  await audit(user.id, "assignment_created", "TeacherAssignment", a._id, { after: data }, req);
  return ok({ assignment: a }, 201);
});

export const GET = route(["admin"], async (req) => {
  const { teacher, schoolClass } = query(req, z.object({ teacher: oid.optional(), schoolClass: oid.optional() }));
  const filter: Record<string, string> = {};
  if (teacher) filter.teacher = teacher;
  if (schoolClass) filter.schoolClass = schoolClass;
  const items = await TeacherAssignment.find(filter).populate("teacher", "name").populate("schoolClass subject", "name grade").lean();
  return ok({ items });
});
