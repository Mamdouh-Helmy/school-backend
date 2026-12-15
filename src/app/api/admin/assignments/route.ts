// src/app/api/admin/assignments/route.ts
import { z } from "zod";
import { route, body, query, ok, oid, HttpError } from "@/lib/route";
import { TeacherAssignment, SchoolClass, Subject, Timetable } from "@/models";
import { audit } from "@/lib/audit";
import { applyTeacher, assertIsTeacher, assertTeacherFree } from "@/lib/schedule";

// subject (مادة واحدة) أو subjects (أكتر من مادة لنفس المدرس في نفس الفصل)
const createSchema = z
  .object({
    teacher: oid,
    schoolClass: oid,
    subject: oid.optional(),
    subjects: z.array(oid).min(1).max(20).optional(),
  })
  .refine((d) => d.subject || d.subjects?.length, { message: "اختار مادة واحدة على الأقل" });

// من غير limit بيرجّع الكل (عشان القوايم)، ومعاه بيرجّع صفحة
const listSchema = z.object({
  teacher: oid.optional(),
  schoolClass: oid.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const GET = route(["admin"], async (req) => {
  const { page, limit, ...filter } = query(req, listSchema);

  const find = TeacherAssignment.find(filter)
    .populate("teacher", "name")
    .populate("schoolClass subject", "name grade")
    .sort({ schoolClass: 1, subject: 1, _id: 1 });
  if (limit) find.skip((page - 1) * limit).limit(limit);

  const [items, total] = await Promise.all([find.lean(), TeacherAssignment.countDocuments(filter)]);
  return ok({ items, total });
});

export const POST = route(["admin"], async (req, { user }) => {
  const data = await body(req, createSchema);
  const { teacher, schoolClass } = data;
  const subjectIds = [...new Set(data.subjects ?? [data.subject as string])];

  await assertIsTeacher(teacher);

  const [cls, subjCount, taken] = await Promise.all([
    SchoolClass.exists({ _id: schoolClass }),
    Subject.countDocuments({ _id: { $in: subjectIds } }),
    TeacherAssignment.find({ schoolClass, subject: { $in: subjectIds } })
      .populate("teacher subject", "name")
      .lean(),
  ]);
  if (!cls) throw new HttpError(404, "الفصل مش موجود");
  if (subjCount !== subjectIds.length) throw new HttpError(404, "مادة أو أكتر مش موجودة");

  // مادة واحدة في الفصل = مدرس واحد بس
  if (taken.length) {
    const lines = taken.map((a: any) =>
      String(a.teacher?._id) === teacher
        ? `«${a.subject?.name}» متوزعة على المدرس ده بالفعل`
        : `«${a.subject?.name}» متوزعة على ${a.teacher?.name ?? "مدرس تاني"}`
    );
    throw new HttpError(
      409,
      `${lines.join("، ")}. المادة في الفصل ليها مدرس واحد بس، غيّر المدرس من جدول التوزيع.`,
      "SUBJECT_TAKEN"
    );
  }

  // تعارض مواعيد المدرس لكل مادة (قبل ما نحفظ أي حاجة)
  for (const subject of subjectIds) {
    const slots = await Timetable.find({ schoolClass, subject }).select("day period").lean();
    await assertTeacherFree(teacher, schoolClass, slots);
  }

  const created: any[] = [];
  try {
    for (const subject of subjectIds) {
      created.push(await TeacherAssignment.create({ teacher, schoolClass, subject }));
    }
  } catch (e: any) {
    // يا كله يا ولا حاجة
    if (created.length) await TeacherAssignment.deleteMany({ _id: { $in: created.map((c) => c._id) } });
    if (e?.code === 11000) {
      throw new HttpError(409, "المادة دي اتوزعت لمدرس تاني من لحظات. حدّث الصفحة وجرّب تاني.", "SUBJECT_TAKEN");
    }
    throw e;
  }

  for (const a of created) {
    await applyTeacher(schoolClass, a.subject, teacher);
    await audit(
      user.id,
      "assignment_created",
      "TeacherAssignment",
      a._id,
      { after: { teacher, schoolClass, subject: String(a.subject) } },
      req
    );
  }

  return ok({ assignment: created[0], assignments: created }, 201);
});