import { HttpError } from "./route";
import { TeacherAssignment, Student } from "@/models";

export async function teacherClassIds(teacherId: string): Promise<string[]> {
  const ids = await TeacherAssignment.find({ teacher: teacherId }).distinct("schoolClass");
  return ids.map(String);
}

// Teachers only touch classes assigned to them (admin override is a separate role check).
export async function assertTeacherHasClass(teacherId: string, classId: unknown, subjectId?: string) {
  const filter: Record<string, unknown> = { teacher: teacherId, schoolClass: classId };
  if (subjectId) filter.subject = subjectId;
  if (!(await TeacherAssignment.exists(filter))) {
    throw new HttpError(403, "الفصل ده مش مسند لك", "NOT_ASSIGNED");
  }
}

export async function studentForUser(userId: string) {
  const s = await Student.findOne({ user: userId, status: "active" }).lean();
  if (!s) throw new HttpError(404, "مفيش طالب مرتبط بالحساب ده");
  return s;
}
