//api/admin/users/[id]/route.ts
import { z } from "zod";
import { route, body, ok, paramId, HttpError } from "@/lib/route";
import {
  User, Student, Device, Notification, TeacherAssignment, Timetable, Bus,
  Homework, Note, Result, Exam, Announcement, Album, Media, Attendance, ScanLog,
} from "@/models";
import { audit } from "@/lib/audit";
import { tokenize } from "@/lib/search";
import { isSuperAdminUser } from "@/lib/roles";

const schema = z.object({
  name: z.string().min(2).max(120).optional(),
  status: z.enum(["active", "suspended"]).optional(),
  permissions: z.array(z.string()).optional(),
});

export const PATCH = route(["admin"], async (req, { user, params }) => {
  const data = await body(req, schema);
  const id = paramId(params);
  if (id === user.id && data.status === "suspended") throw new HttpError(400, "مينفعش توقف حسابك");

  const existing = await User.findById(id).lean();
  if (!existing) throw new HttpError(404, "المستخدم مش موجود");
  if (isSuperAdminUser(existing) && !user.isSuperAdmin) {
    throw new HttpError(403, "مش مسموح بتعديل حساب مدير مخصص", "SUPER_ADMIN_PROTECTED");
  }

  const updated = await User.findByIdAndUpdate(
    id,
    { ...data, ...(data.name && { nameTokens: tokenize(data.name) }) },
    { returnDocument: "after" }
  ).lean();
  if (!updated) throw new HttpError(404, "المستخدم مش موجود");
  if (updated.role === "student" && data.status) await Student.updateOne({ user: id }, { status: data.status });
  await audit(user.id, "user_updated", "User", id, { after: data }, req);
  return ok({ user: updated });
});

export const DELETE = route(["admin"], async (req, { user, params }) => {
  const id = paramId(params);
  if (id === user.id) throw new HttpError(400, "مينفعش تمسح حسابك");

  const target = await User.findById(id).lean();
  if (!target) throw new HttpError(404, "المستخدم مش موجود");

  if (isSuperAdminUser(target)) {
    throw new HttpError(403, "مينفعش تمسح حساب مدير مخصص", "SUPER_ADMIN_PROTECTED");
  }

  // الطلاب بيتمسحوا من قسم الطلاب (عشان بيانات الطالب + QR + الجهاز تتمسح مع بعض)
  if (target.role === "student") {
    throw new HttpError(400, "حسابات الطلاب بتتمسح من قسم «الطلاب وبطاقات QR»", "USE_STUDENTS");
  }

  if (target.role === "admin" && target.status === "active") {
    const activeAdmins = await User.countDocuments({ role: "admin", status: "active" });
    if (activeAdmins <= 1) throw new HttpError(400, "ده آخر أدمن نشط في النظام");
  }

  // لو المستخدم ليه شغل متسجل (ملاحظات، درجات، حضور...) المسح هيسيب سجلات يتيمة -> نقترح الإيقاف
  const counts = await Promise.all([
    Note.countDocuments({ teacher: id }),
    Homework.countDocuments({ teacher: id }),
    Result.countDocuments({ enteredBy: id }),
    Exam.countDocuments({ createdBy: id }),
    Announcement.countDocuments({ createdBy: id }),
    Album.countDocuments({ createdBy: id }),
    Media.countDocuments({ uploadedBy: id }),
    Attendance.countDocuments({ supervisor: id }),
    ScanLog.countDocuments({ supervisor: id }),
  ]);
  if (counts.some((n) => n > 0)) {
    throw new HttpError(
      409,
      "المستخدم ده ليه سجلات شغل متسجلة (ملاحظات / درجات / حضور...). وقّف الحساب بدل ما تمسحه.",
      "HAS_RECORDS"
    );
  }

  await Promise.all([
    TeacherAssignment.deleteMany({ teacher: id }),
    Timetable.updateMany({ teacher: id }, { $unset: { teacher: 1 } }),
    Bus.updateMany({ supervisor: id }, { $unset: { supervisor: 1 } }),
    Device.deleteMany({ user: id }),
    Notification.deleteMany({ user: id }),
  ]);
  await User.deleteOne({ _id: id });

  await audit(
    user.id, "user_deleted", "User", id,
    { before: { username: target.username, name: target.name, role: target.role } },
    req
  );
  return ok({ ok: true });
});