//API//admin/students/[id]/route.ts
import { z } from "zod";
import { route, body, ok, oid, paramId, HttpError } from "@/lib/route";
import { Student, User, SchoolClass, Bus, Device, Notification } from "@/models";
import { audit } from "@/lib/audit";
import { tokenize } from "@/lib/search";

export const GET = route(["admin"], async (_req, { params }) => {
  const s = await Student.findById(paramId(params)).select("-qrToken").populate("schoolClass bus").lean();
  if (!s) throw new HttpError(404, "الطالب مش موجود");
  return ok({ student: s });
});

const patchSchema = z.object({
  fullName: z.string().min(3).max(120).optional(),
  schoolClass: oid.optional(),
  bus: oid.nullable().optional(),
  guardianName: z.string().max(120).optional(),
  guardianPhone: z.string().max(30).optional(),
  status: z.enum(["active", "suspended"]).optional(),
});

export const PATCH = route(["admin"], async (req, { user, params }) => {
  const data = await body(req, patchSchema);
  const id = paramId(params);
  const before = await Student.findById(id).lean();
  if (!before) throw new HttpError(404, "الطالب مش موجود");

  if (data.schoolClass && !(await SchoolClass.exists({ _id: data.schoolClass }))) {
    throw new HttpError(404, "الفصل مش موجود");
  }
  if (data.bus && !(await Bus.exists({ _id: data.bus }))) {
    throw new HttpError(404, "الباص مش موجود");
  }

  const nameTokens = data.fullName ? tokenize(data.fullName) : undefined;
  const after = await Student.findByIdAndUpdate(
    before._id,
    { ...data, ...(nameTokens && { nameTokens }) },
    { returnDocument: "after" }
  ).select("-qrToken").lean();

  if (data.status || data.fullName) {
    await User.updateOne(
      { _id: before.user },
      { ...(data.status && { status: data.status }), ...(data.fullName && { name: data.fullName, nameTokens }) }
    );
  }

  const prevValues = Object.fromEntries(
    Object.keys(data).map((k) => [k, (before as Record<string, unknown>)[k]])
  );
  await audit(user.id, "student_updated", "Student", before._id, { before: prevValues, after: data }, req);
  return ok({ student: after });
});

export const DELETE = route(["admin"], async (req, { user, params }) => {
  const id = paramId(params);
  const student = await Student.findById(id).lean();
  if (!student) throw new HttpError(404, "الطالب مش موجود");

  await Promise.all([
    Device.deleteMany({ user: student.user }),
    Notification.deleteMany({ user: student.user }),
    Student.deleteOne({ _id: student._id }),
    User.deleteOne({ _id: student.user }),
  ]);

  await audit(
    user.id,
    "student_deleted",
    "Student",
    student._id,
    { before: { studentCode: student.studentCode, fullName: student.fullName } },
    req
  );
  return ok({ ok: true });
});