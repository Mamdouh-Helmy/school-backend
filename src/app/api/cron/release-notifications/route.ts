import { timingSafeEqual } from "crypto";
import { NextRequest } from "next/server";
import { publicRoute, ok, HttpError } from "@/lib/route";
import { Exam, Result, Student, Announcement } from "@/models";
import { notifyUsers } from "@/lib/notify";

function isValidCronAuth(header: string | null, secret: string | undefined): boolean {
  if (!secret || !header) return false;
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Call every few minutes (Vercel Cron / any scheduler) with: Authorization: Bearer $CRON_SECRET
// Sends notifications for approved exams and scheduled announcements whose release time has arrived.
async function run(req: NextRequest) {
  if (!isValidCronAuth(req.headers.get("authorization"), process.env.CRON_SECRET)) {
    throw new HttpError(401, "Unauthorized");
  }
  const now = new Date();
  const [exams, announcements] = await Promise.all([
    Exam.find({ status: "approved", releaseNotified: false, releaseAt: { $lte: now } }).lean(),
    Announcement.find({ releaseNotified: false, publishAt: { $lte: now } }).lean(),
  ]);

  let releasedExams = 0;
  for (const exam of exams) {
    const claimed = await Exam.findOneAndUpdate(
      { _id: exam._id, status: "approved", releaseNotified: false, releaseAt: { $lte: now } },
      { releaseNotified: true },
      { returnDocument: "after" }
    ).lean();
    if (!claimed) continue;

    const ids = (await Result.find({ exam: claimed._id, status: "approved" }).distinct("student")) as unknown[];
    const students = await Student.find({ _id: { $in: ids } }).select("user").lean();
    await notifyUsers(students.map((s) => s.user), {
      type: "result",
      title: "نتيجة جديدة",
      body: claimed.title,
      link: "/parent/results",
    });
    releasedExams++;
  }

  let releasedAnnouncements = 0;
  for (const ann of announcements) {
    const claimed = await Announcement.findOneAndUpdate(
      { _id: ann._id, releaseNotified: false, publishAt: { $lte: now } },
      { releaseNotified: true },
      { returnDocument: "after" }
    ).lean();
    if (!claimed) continue;

    const targetClasses = Array.isArray(claimed.schoolClasses) && claimed.schoolClasses.length
      ? claimed.schoolClasses
      : claimed.schoolClass
        ? [claimed.schoolClass]
        : [];
    const filter =
      claimed.audience === "class" && targetClasses.length > 0
        ? { schoolClass: { $in: targetClasses }, status: "active" }
        : { status: "active" };
    const students = await Student.find(filter).select("user").lean();
    await notifyUsers(students.map((s) => s.user), {
      type: "announcement",
      title: claimed.title,
      link: "/parent/announcements",
    });
    releasedAnnouncements++;
  }

  return ok({ released: releasedExams, releasedExams, releasedAnnouncements });
}

export const GET = publicRoute(async (req) => run(req));
