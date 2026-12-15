//api/controller/exams/route.ts
import { z } from "zod";
import { route, body, query, ok, oid, HttpError } from "@/lib/route";
import { Exam, SchoolClass, Subject, Student } from "@/models";
import { audit } from "@/lib/audit";
import { notifyUsers } from "@/lib/notify";

const schema = z.object({
  title: z.string().min(1),
  subject: oid,
  schoolClass: oid,
  term: z.string().min(1),
  date: z.coerce.date(),
  maxScore: z.number().positive(),
});

export const POST = route(["controller", "admin"], async (req, { user }) => {
  const data = await body(req, schema);
  if (!(await SchoolClass.exists({ _id: data.schoolClass })) || !(await Subject.exists({ _id: data.subject }))) {
    throw new HttpError(404, "الفصل أو المادة مش موجودة");
  }
  const exam = await Exam.create({ ...data, createdBy: user.id });
  const students = await Student.find({ schoolClass: data.schoolClass, status: "active" }).select("user").lean();
  await notifyUsers(students.map((s) => s.user), {
    type: "exam",
    title: "موعد امتحان جديد",
    body: data.title,
    link: "/parent/exams",
    // بنربط الإشعار بالامتحان عشان يتمسح معاه
    entity: "Exam",
    entityId: String(exam._id),
  });
  await audit(user.id, "exam_created", "Exam", exam._id, { after: data }, req);
  return ok({ exam }, 201);
});

export const GET = route(["controller", "admin"], async (req) => {
  const { schoolClass, term } = query(req, z.object({ schoolClass: oid.optional(), term: z.string().optional() }));
  const filter: Record<string, unknown> = {};
  if (schoolClass) filter.schoolClass = schoolClass;
  if (term) filter.term = term;
  return ok({ items: await Exam.find(filter).populate("subject schoolClass", "name").sort({ date: -1 }).lean() });
});