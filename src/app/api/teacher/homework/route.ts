//api/teacher/homework - GET, POST
import { z } from "zod";
import { route, body, query, ok, oid, safeUrl } from "@/lib/route";
import { Homework, Student } from "@/models";
import { assertTeacherHasClass } from "@/lib/access";
import { notifyUsers } from "@/lib/notify";
import { withCounts } from "@/lib/homework";

const schema = z.object({
  schoolClass: oid, subject: oid,
  title: z.string().min(1).max(200), description: z.string().max(5000).optional(),
  dueDate: z.coerce.date().optional(),
  maxScore: z.number().positive().max(1000).optional(),
  attachments: z.array(z.object({ title: z.string(), url: safeUrl })).max(10).optional(),
});

export const POST = route(["teacher"], async (req, { user }) => {
  const data = await body(req, schema);
  await assertTeacherHasClass(user.id, data.schoolClass, data.subject);
  const homework = await Homework.create({ ...data, teacher: user.id });
  const students = await Student.find({ schoolClass: data.schoolClass, status: "active" }).select("user").lean();
  await notifyUsers(students.map((s) => s.user), {
    type: "homework",
    title: "واجب جديد",
    body: data.title,
    link: "/parent/homework",
  });
  return ok({ homework }, 201);
});

export const GET = route(["teacher"], async (req, { user }) => {
  const { schoolClass } = query(req, z.object({ schoolClass: oid.optional() }));
  const filter: Record<string, unknown> = { teacher: user.id };
  if (schoolClass) filter.schoolClass = schoolClass;
  const items = await Homework.find(filter).populate("subject schoolClass", "name").sort({ createdAt: -1 }).lean();
  return ok({ items: await withCounts(items) });
});