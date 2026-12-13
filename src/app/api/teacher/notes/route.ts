import { z } from "zod";
import { route, body, query, ok, oid, HttpError } from "@/lib/route";
import { Note, Student, NOTE_TYPES } from "@/models";
import { assertTeacherHasClass } from "@/lib/access";
import { notifyUsers } from "@/lib/notify";
import { audit } from "@/lib/audit";

const schema = z.object({
  student: oid,
  type: z.enum(NOTE_TYPES),
  content: z.string().min(1).max(2000),
  visibleToParent: z.boolean().default(true),
});

export const POST = route(["teacher"], async (req, { user }) => {
  const data = await body(req, schema);
  const student = await Student.findById(data.student).lean();
  if (!student) throw new HttpError(404, "الطالب مش موجود");
  await assertTeacherHasClass(user.id, student.schoolClass);

  const note = await Note.create({ ...data, teacher: user.id }); // teacher + timestamp are automatic
  if (data.visibleToParent) {
    await notifyUsers([student.user], { type: "note", title: "ملاحظة جديدة", body: `من ${user.name}`, link: "/parent/notes" });
  }
  await audit(user.id, "note_created", "Note", note._id, { after: { student: data.student, type: data.type } }, req);
  return ok({ note }, 201);
});

export const GET = route(["teacher"], async (req, { user }) => {
  const { student: studentId } = query(req, z.object({ student: oid }));
  const student = await Student.findById(studentId).lean();
  if (!student) throw new HttpError(404, "الطالب مش موجود");
  await assertTeacherHasClass(user.id, student.schoolClass);
  const items = await Note.find({ student: studentId }).populate("teacher", "name").sort({ createdAt: -1 }).lean();
  return ok({ items });
});
