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
  schoolClasses: z.array(oid).max(100).optional(),
  attachments: z.array(z.object({ title: z.string(), url: safeUrl })).max(10).optional(),
  publishAt: z.coerce.date().optional(),
});

export const POST = route(["admin"], async (req, { user }) => {
  const data = await body(req, schema);
  let targetClasses: string[] = [];
  if (data.audience === "class") {
    targetClasses = Array.from(
      new Set([...(data.schoolClasses ?? []), ...(data.schoolClass ? [data.schoolClass] : [])])
    );
    if (targetClasses.length === 0) throw new HttpError(400, "لازم تحدد فصل واحد على الأقل");
    const foundCount = await SchoolClass.countDocuments({ _id: { $in: targetClasses } });
    if (foundCount !== targetClasses.length) throw new HttpError(400, "لازم تحدد فصول صحيحة");
  }
  const immediate = !data.publishAt || data.publishAt <= new Date();
  const docData: Record<string, unknown> = {
    type: data.type,
    title: data.title,
    body: data.body,
    audience: data.audience,
    attachments: data.attachments,
    publishAt: data.publishAt,
    releaseNotified: immediate,
    createdBy: user.id,
    schoolClasses: data.audience === "class" ? targetClasses : [],
  };
  if (data.audience === "class" && targetClasses.length === 1) {
    docData.schoolClass = targetClasses[0];
  }
  const a = await Announcement.create(docData);
  if (immediate) {
    const filter =
      data.audience === "class"
        ? { schoolClass: { $in: targetClasses }, status: "active" }
        : { status: "active" };
    const students = await Student.find(filter).select("user").lean();
    await notifyUsers(students.map((s) => s.user), { type: "announcement", title: data.title, link: "/parent/announcements" });
  }
  await audit(
    user.id,
    "announcement_created",
    "Announcement",
    a._id,
    { after: { title: data.title, type: data.type, audience: data.audience, schoolClasses: targetClasses } },
    req
  );
  return ok({ announcement: a }, 201);
});

export const GET = route("any", async (req, { user }) => {
  const { type } = query(req, z.object({ type: z.enum(ANNOUNCEMENT_TYPES).optional() }));
  const filter: Record<string, unknown> = {};
  if (type) filter.type = type;
  if (user.role !== "admin") filter.publishAt = { $lte: new Date() };
  if (user.role === "student") {
    const s = await studentForUser(user.id);
    filter.$or = [
      { audience: "all" },
      { audience: "class", schoolClass: s.schoolClass },
      { audience: "class", schoolClasses: s.schoolClass },
    ];
  } else if (user.role === "teacher") {
    const classIds = await teacherClassIds(user.id);
    filter.$or = [
      { audience: "all" },
      { audience: "class", schoolClass: { $in: classIds } },
      { audience: "class", schoolClasses: { $in: classIds } },
    ];
  }
  return ok({ items: await Announcement.find(filter).sort({ publishAt: -1 }).limit(100).lean() });
});
