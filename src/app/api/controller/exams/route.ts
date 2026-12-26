//api/controller/exams/route.ts
import { z } from "zod";
import { route, body, query, ok, oid, HttpError } from "@/lib/route";
import { Exam, SchoolClass, Subject, Student } from "@/models";
import { audit } from "@/lib/audit";
import { notifyUsers } from "@/lib/notify";

const schema = z
  .object({
    title: z.string().min(1),
    subject: oid,
    schoolClass: oid.optional(),
    schoolClasses: z.array(oid).max(100).optional(),
    allClasses: z.boolean().optional(),
    term: z.string().min(1),
    date: z.coerce.date(),
    maxScore: z.number().positive(),
  })
  .refine((d) => Boolean(d.allClasses || d.schoolClass || (d.schoolClasses && d.schoolClasses.length > 0)), {
    message: "لازم تحدد فصل واحد على الأقل أو كل الفصول",
  });

export const POST = route(["controller", "admin"], async (req, { user }) => {
  const data = await body(req, schema);
  if (!(await Subject.exists({ _id: data.subject }))) {
    throw new HttpError(404, "المادة مش موجودة");
  }

  let targetClassIds: string[] = [];
  if (data.allClasses) {
    const all = await SchoolClass.find().select("_id").lean();
    targetClassIds = all.map((c) => String(c._id));
    if (targetClassIds.length === 0) throw new HttpError(400, "مفيش فصول متسجلة في المدرسة");
  } else {
    targetClassIds = Array.from(
      new Set([...(data.schoolClasses ?? []), ...(data.schoolClass ? [data.schoolClass] : [])])
    );
    const foundCount = await SchoolClass.countDocuments({ _id: { $in: targetClassIds } });
    if (foundCount !== targetClassIds.length) {
      throw new HttpError(404, "الفصل أو المادة مش موجودة");
    }
  }

  const docs = targetClassIds.map((schoolClass) => ({
    title: data.title,
    subject: data.subject,
    schoolClass,
    term: data.term,
    date: data.date,
    maxScore: data.maxScore,
    createdBy: user.id,
  }));
  const exams = await Exam.insertMany(docs);

  const students = await Student.find({ schoolClass: { $in: targetClassIds }, status: "active" })
    .select("user schoolClass")
    .lean();
  const examByClass = new Map<string, string>(exams.map((ex) => [String(ex.schoolClass), String(ex._id)]));

  await Promise.all(
    exams.map(async (ex) => {
      const clsStudents = students.filter((s) => String(s.schoolClass) === String(ex.schoolClass));
      await notifyUsers(
        clsStudents.map((s) => s.user),
        {
          type: "exam",
          title: "موعد امتحان جديد",
          body: data.title,
          link: "/parent/exams",
          // بنربط الإشعار بالامتحان عشان يتمسح معاه
          entity: "Exam",
          entityId: examByClass.get(String(ex.schoolClass)),
        }
      );
      await audit(
        user.id,
        "exam_created",
        "Exam",
        ex._id,
        { after: { title: data.title, subject: data.subject, schoolClass: ex.schoolClass, term: data.term, date: data.date, maxScore: data.maxScore } },
        req
      );
    })
  );

  return ok({ exam: exams[0], exams, count: exams.length }, 201);
});

export const GET = route(["controller", "admin"], async (req) => {
  const { schoolClass, term } = query(req, z.object({ schoolClass: oid.optional(), term: z.string().optional() }));
  const filter: Record<string, unknown> = {};
  if (schoolClass) filter.schoolClass = schoolClass;
  if (term) filter.term = term;
  return ok({ items: await Exam.find(filter).populate("subject schoolClass", "name").sort({ date: -1 }).lean() });
});