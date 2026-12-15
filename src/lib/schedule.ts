// قواعد الجدول: توزيع المدرسين (TeacherAssignment) هو المصدر الوحيد لمدرس أي حصة
import { HttpError } from "./route";
import { SchoolClass, TeacherAssignment, Timetable, User } from "@/models";

export const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

export interface Slot {
  day: number;
  period: number;
}

/** "9:30" -> "09:30" */
export const padTime = (v?: string) => (v && /^\d:\d{2}$/.test(v) ? `0${v}` : v);

export async function assertIsTeacher(teacherId: string) {
  if (!(await User.exists({ _id: teacherId, role: "teacher" }))) {
    throw new HttpError(400, "المستخدم ده مش مدرس");
  }
}

export async function assignedTeacher(schoolClass: string, subject: string): Promise<string> {
  const a = await TeacherAssignment.findOne({ schoolClass, subject }).sort({ createdAt: -1 }).lean();
  if (!a) {
    throw new HttpError(400, "المادة دي ملهاش مدرس في الفصل ده. وزّع المدرس الأول.", "NOT_ASSIGNED");
  }
  return String(a.teacher);
}

/** المدرس مينفعش يبقى في فصلين في نفس اليوم والحصة (في نفس السنة الدراسية) */
export async function assertTeacherFree(teacher: string, schoolClass: string, slots: Slot[]) {
  if (!slots.length) return;
  const [cls, busy] = await Promise.all([
    SchoolClass.findById(schoolClass).select("year").lean(),
    Timetable.find({
      teacher,
      schoolClass: { $ne: schoolClass },
      $or: slots.map(({ day, period }) => ({ day, period })),
    })
      .populate("schoolClass", "name grade year")
      .lean(),
  ]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const clash = busy.find((e: any) => e.schoolClass?.year === cls?.year);
  if (clash) {
    const c = clash.schoolClass;
    throw new HttpError(
      409,
      `المدرس عنده حصة في نفس الوقت مع ${c.grade} · ${c.name} (${DAYS[clash.day]} - حصة ${clash.period})`,
      "TEACHER_BUSY"
    );
  }
}

/** يطبّق مدرس المادة على كل حصصها في الفصل (null = شيل المدرس) */
export async function applyTeacher(schoolClass: unknown, subject: unknown, teacher: unknown) {
  await Timetable.updateMany({ schoolClass, subject }, teacher ? { $set: { teacher } } : { $unset: { teacher: 1 } });
}
