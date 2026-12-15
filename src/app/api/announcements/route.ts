//api/announcements/route.ts
import { z } from "zod";
import { route, body, query, ok, oid, safeUrl, HttpError } from "@/lib/route";
import { Announcement, Student, SchoolClass, ANNOUNCEMENT_TYPES } from "@/models";
import { studentForUser, teacherClassIds } from "@/lib/access";
import { notifyUsers } from "@/lib/notify";
import { audit } from "@/lib/audit";

const schema = z.object({
  type: z.enum(ANNOUNCEMENT_TYPES).default("announcement"),
  title: z.string().min(1).max(200),
  body: z.string().max(10000).optional(),
  audience: z.enum(["all", "class"]).default("all"),
  schoolClass: oid.optional(),
  attachments: z.array(z.object({ title: z.string(), url: safeUrl })).max(10).optional(),
  publishAt: z.coerce.date().optional(),
});

export const POST = route(["admin"], async (req, { user }) => {
  const data = await body(req, schema);
  if (data.audience === "class") {
    if (!data.schoolClass || !(await SchoolClass.exists({ _id: data.schoolClass }))) throw new HttpError(400, "لازم تحدد فصل صحيح");
  }
  const immediate = !data.publishAt || data.publishAt <= new Date();
  const a = await Announcement.create({ ...data, releaseNotified: immediate, createdBy: user.id });
  if (immediate) {
    const filter = data.audience === "class" ? { schoolClass: data.schoolClass, status: "active" } : { status: "active" };
    const students = await Student.find(filter).select("user").lean();
    await notifyUsers(students.map((s) => s.user), { type: "announcement", title: data.title, link: "/parent/announcements" });
  }
  await audit(user.id, "announcement_created", "Announcement", a._id, { after: { title: data.title, type: data.type } }, req);
  return ok({ announcement: a }, 201);
});

export const GET = route("any", async (req, { user }) => {
  const { type } = query(req, z.object({ type: z.enum(ANNOUNCEMENT_TYPES).optional() }));
  const filter: Record<string, unknown> = {};
  if (type) filter.type = type;
  if (user.role !== "admin") filter.publishAt = { $lte: new Date() };
  if (user.role === "student") {
    const s = await studentForUser(user.id);
    filter.$or = [{ audience: "all" }, { audience: "class", schoolClass: s.schoolClass }];
  } else if (user.role === "teacher") {
    filter.$or = [{ audience: "all" }, { audience: "class", schoolClass: { $in: await teacherClassIds(user.id) } }];
  }
  return ok({ items: await Announcement.find(filter).sort({ publishAt: -1 }).limit(100).lean() });
});
