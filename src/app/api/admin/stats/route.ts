// src/app/api/admin/stats/route.ts  (استبدال كامل) — إحصائيات النظرة العامة (دقيقة + تفصيلية)
import { route, ok } from "@/lib/route";
import {
  User, Student, Attendance, Device, ActivityLog, Bus, SchoolClass, Subject,
  Exam, Result, Announcement, Album, Media, Note, Homework,
} from "@/models";
import { todayStr } from "@/lib/dates";
import { resolveLogs } from "@/lib/auditResolve";
import { SUPER_ADMIN_USERNAMES } from "@/lib/roles";

type Att = { present: number; absent: number; no_ride: number };
const emptyAtt = (): Att => ({ present: 0, absent: 0, no_ride: 0 });
const round1 = (n: number) => Math.round(n * 10) / 10;

// حدود التقديرات (نفس المستخدمة في الواجهة): راسب < 50 · مقبول 50 · جيد 65 · ممتاز 85
const PASS = 50;
const GOOD = 65;
const EXCELLENT = 85;

export const GET = route(["admin"], async (_req, { user }) => {
  const now = new Date();
  const since = new Date(now.getTime() - 7 * 86400_000);
  const today = todayStr();

  // آخر 7 أيام (شامل النهاردة)
  const base = new Date(`${today}T00:00:00Z`);
  const days: string[] = [];
  for (let i = 6; i >= 0; i--) {
    days.push(new Date(base.getTime() - i * 86400_000).toISOString().slice(0, 10));
  }

  const [
    studentsActive,
    studentsSuspended,
    staffAgg,
    classes,
    subjects,
    busesTotal,
    busesActive,
    studentsWithoutBus,
    devicesActive,
    devicesRevoked,
    attToday,
    attWeek,
    examsOpen,
    examsApproved,
    pendingExamIds,
    logins7d,
    failed7d,
    rejected7d,
    locked,
    classList,
    classCounts,
    announcements,
    albums,
    media,
    notes7d,
    homework7d,
    recentActivity,
    recentLogins,
    busList,
    studentsByBus,
    attByBus,
    resFacet,
    uniquePresentIds,
    activeDeviceUsers,
    scheduledAnnouncements,
    authDaily,
    absentRaw,
    upcomingRelease,
    subjectList,
  ] = await Promise.all([
    Student.countDocuments({ status: "active" }),
    Student.countDocuments({ status: "suspended" }),

    User.aggregate([
      {
        $match: {
          role: { $ne: "student" },
          ...(user.isSuperAdmin ? {} : { superAdmin: { $ne: true }, username: { $nin: [...SUPER_ADMIN_USERNAMES] } }),
        },
      },
      { $group: { _id: "$role", total: { $sum: 1 }, active: { $sum: { $cond: [{ $eq: ["$status", "active"] }, 1, 0] } } } },
    ]),

    SchoolClass.countDocuments(),
    Subject.countDocuments(),
    Bus.countDocuments(),
    Bus.countDocuments({ active: true }),
    Student.countDocuments({ status: "active", bus: null }),
    Device.countDocuments({ status: "active" }),
    Device.countDocuments({ status: "revoked" }),

    Attendance.aggregate([
      { $match: { date: today } },
      { $group: { _id: { trip: "$trip", status: "$status" }, n: { $sum: 1 } } },
    ]),
    Attendance.aggregate([
      { $match: { date: { $gte: days[0], $lte: days[6] } } },
      { $group: { _id: { date: "$date", status: "$status" }, n: { $sum: 1 } } },
    ]),

    Exam.countDocuments({ status: "open" }),
    Exam.countDocuments({ status: "approved" }),
    Result.find({ status: "submitted" }).distinct("exam"),

    ActivityLog.countDocuments({ action: "login", createdAt: { $gte: since } }),
    ActivityLog.countDocuments({ action: "login_failed", createdAt: { $gte: since } }),
    ActivityLog.countDocuments({ action: "device_rejected", createdAt: { $gte: since } }),
    User.countDocuments({ lockedUntil: { $gt: now } }),

    SchoolClass.find().sort({ grade: 1, name: 1 }).lean(),
    Student.aggregate([{ $match: { status: "active" } }, { $group: { _id: "$schoolClass", n: { $sum: 1 } } }]),

    Announcement.countDocuments(),
    Album.countDocuments(),
    Media.countDocuments(),
    Note.countDocuments({ createdAt: { $gte: since } }),
    Homework.countDocuments({ createdAt: { $gte: since } }),

    ActivityLog.find().populate("actor", "name username role").sort({ createdAt: -1 }).limit(8).lean(),
    ActivityLog.find({ action: "login" }).populate("actor", "name username role").sort({ createdAt: -1 }).limit(8).lean(),

    Bus.find().sort({ name: 1 }).populate({ path: "supervisor", select: "name", strictPopulate: false }).lean(),
    Student.aggregate([
      { $match: { status: "active", bus: { $ne: null } } },
      { $group: { _id: "$bus", n: { $sum: 1 } } },
    ]),
    // حضور اليوم لكل باص: bus من سجل الحضور، وإلا من الطالب
    Attendance.aggregate([
      { $match: { date: today } },
      { $lookup: { from: "students", localField: "student", foreignField: "_id", as: "s" } },
      { $unwind: { path: "$s", preserveNullAndEmptyArrays: true } },
      { $group: { _id: { bus: { $ifNull: ["$bus", "$s.bus"] }, status: "$status" }, n: { $sum: 1 } } },
    ]),

    // النتائج المعتمدة: النسبة = الدرجة ÷ الدرجة النهائية للامتحان
    Result.aggregate([
      { $match: { status: "approved" } },
      { $lookup: { from: "exams", localField: "exam", foreignField: "_id", as: "e" } },
      { $unwind: "$e" },
      { $match: { "e.maxScore": { $gt: 0 } } },
      {
        $project: {
          pct: { $multiply: [{ $divide: ["$score", "$e.maxScore"] }, 100] },
          subject: "$e.subject",
          cls: "$e.schoolClass",
        },
      },
      {
        $facet: {
          overall: [
            {
              $group: {
                _id: null,
                avg: { $avg: "$pct" },
                n: { $sum: 1 },
                passed: { $sum: { $cond: [{ $gte: ["$pct", PASS] }, 1, 0] } },
              },
            },
          ],
          buckets: [
            { $bucket: { groupBy: "$pct", boundaries: [0, PASS, GOOD, EXCELLENT, 100000], default: "other", output: { n: { $sum: 1 } } } },
          ],
          bySubject: [{ $group: { _id: "$subject", avg: { $avg: "$pct" }, n: { $sum: 1 } } }],
          byClass: [
            {
              $group: {
                _id: "$cls",
                avg: { $avg: "$pct" },
                n: { $sum: 1 },
                passed: { $sum: { $cond: [{ $gte: ["$pct", PASS] }, 1, 0] } },
              },
            },
          ],
        },
      },
    ]),

    // عدد الطلاب المختلفين اللي ركبوا النهاردة (من غير تكرار الرحلتين)
    Attendance.distinct("student", { date: today, status: "present" }),
    Device.distinct("user", { status: "active" }),
    Announcement.countDocuments({ publishAt: { $gt: now } }),

    ActivityLog.aggregate([
      { $match: { action: { $in: ["login", "login_failed"] }, createdAt: { $gte: new Date(base.getTime() - 8 * 86400_000) } } },
      {
        $group: {
          _id: { d: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "Africa/Cairo" } }, a: "$action" },
          n: { $sum: 1 },
        },
      },
    ]),

    Attendance.find({ date: today, status: "absent" })
      .populate({ path: "student", select: "fullName studentCode schoolClass", populate: { path: "schoolClass", select: "name grade" } })
      .populate({ path: "bus", select: "name", strictPopulate: false })
      .sort({ scannedAt: -1 })
      .limit(10)
      .lean(),

    Exam.find({ status: "approved", releaseAt: { $gt: now } }).select("title releaseAt").sort({ releaseAt: 1 }).limit(5).lean(),
    Subject.find().select("name").lean(),
  ]);

  // ---- مرحلة تانية (محتاجة نتايج الأولى) ----
  const pendingIds = pendingExamIds as unknown[];
  const [pendingCount, pendingDocs, submittedAgg, studentsWithoutDevice] = await Promise.all([
    // الامتحان لازم يكون لسه "open" عشان يتحسب منتظر اعتماد
    pendingIds.length ? Exam.countDocuments({ _id: { $in: pendingIds }, status: "open" }) : 0,
    pendingIds.length
      ? Exam.find({ _id: { $in: pendingIds }, status: "open" })
          .populate("subject", "name")
          .populate("schoolClass", "name grade")
          .sort({ date: -1 })
          .limit(6)
          .lean()
      : [],
    pendingIds.length
      ? Result.aggregate([
          { $match: { status: "submitted", exam: { $in: pendingIds } } },
          { $group: { _id: "$exam", n: { $sum: 1 } } },
        ])
      : [],
    Student.countDocuments({ status: "active", user: { $nin: activeDeviceUsers as unknown[] } }),
  ]);

  // ---- حضور اليوم ----
  const todayAtt = { ...emptyAtt(), morning: emptyAtt(), afternoon: emptyAtt() };
  for (const r of attToday as { _id: { trip: string; status: keyof Att }; n: number }[]) {
    if (!(r._id.status in todayAtt)) continue;
    todayAtt[r._id.status] += r.n;
    if (r._id.trip === "morning_pickup") todayAtt.morning[r._id.status] += r.n;
    else if (r._id.trip === "afternoon_dropoff") todayAtt.afternoon[r._id.status] += r.n;
  }

  const weekMap = new Map<string, Att>(days.map((d) => [d, emptyAtt()]));
  for (const r of attWeek as { _id: { date: string; status: keyof Att }; n: number }[]) {
    const row = weekMap.get(r._id.date);
    if (row && r._id.status in row) row[r._id.status] += r.n;
  }

  const staff: Record<string, { total: number; active: number }> = {};
  for (const r of staffAgg as { _id: string; total: number; active: number }[]) {
    staff[r._id] = { total: r.total, active: r.active };
  }

  // ---- الفصول (عدد الطلاب + أداء النتائج المعتمدة) ----
  const facet = (resFacet as {
    overall: { avg: number; n: number; passed: number }[];
    buckets: { _id: number | string; n: number }[];
    bySubject: { _id: unknown; avg: number; n: number }[];
    byClass: { _id: unknown; avg: number; n: number; passed: number }[];
  }[])[0];

  const countByClass = new Map((classCounts as { _id: unknown; n: number }[]).map((c) => [String(c._id), c.n]));
  const perfByClass = new Map((facet?.byClass ?? []).map((c) => [String(c._id), c]));

  const classDistribution = (classList as { _id: unknown; name: string; grade: string }[]).map((c) => {
    const p = perfByClass.get(String(c._id));
    return {
      _id: String(c._id),
      name: c.name,
      grade: c.grade,
      students: countByClass.get(String(c._id)) ?? 0,
      results: p?.n ?? 0,
      average: p ? round1(p.avg) : null,
      passRate: p && p.n ? Math.round((p.passed / p.n) * 100) : null,
    };
  });

  // ---- المواد ----
  const subjectName = new Map((subjectList as { _id: unknown; name: string }[]).map((s) => [String(s._id), s.name]));
  const subjectsPerf = (facet?.bySubject ?? [])
    .map((s) => ({ name: subjectName.get(String(s._id)) ?? "—", average: round1(s.avg), count: s.n }))
    .sort((a, b) => b.average - a.average);

  // ---- الباصات ----
  const studentsByBusMap = new Map((studentsByBus as { _id: unknown; n: number }[]).map((r) => [String(r._id), r.n]));
  const studentsOnBus = Array.from(studentsByBusMap.values()).reduce((a, b) => a + b, 0);

  const attByBusMap = new Map<string, Att>();
  for (const r of attByBus as { _id: { bus?: unknown; status: keyof Att }; n: number }[]) {
    if (!r._id.bus) continue;
    const key = String(r._id.bus);
    const row = attByBusMap.get(key) ?? emptyAtt();
    if (r._id.status in row) row[r._id.status] += r.n;
    attByBusMap.set(key, row);
  }

  const buses = (busList as unknown as {
    _id: unknown; name: string; plate?: string; active?: boolean; supervisor?: { name?: string } | null;
  }[]).map((b) => ({
    _id: String(b._id),
    name: b.name,
    plate: b.plate,
    active: b.active !== false,
    supervisor: b.supervisor?.name ?? null,
    students: studentsByBusMap.get(String(b._id)) ?? 0,
    today: attByBusMap.get(String(b._id)) ?? emptyAtt(),
  }));

  // ---- النتائج ----
  const overall = facet?.overall?.[0];
  const bucketN = (id: number) => facet?.buckets.find((b) => b._id === id)?.n ?? 0;
  const results = {
    approvedCount: overall?.n ?? 0,
    average: round1(overall?.avg ?? 0),
    passRate: overall?.n ? Math.round((overall.passed / overall.n) * 100) : null,
    distribution: {
      excellent: bucketN(EXCELLENT),
      good: bucketN(GOOD),
      pass: bucketN(PASS),
      fail: bucketN(0),
    },
  };

  // ---- امتحانات منتظرة الاعتماد + نتايج هتتنشر ----
  const submittedByExam = new Map((submittedAgg as { _id: unknown; n: number }[]).map((r) => [String(r._id), r.n]));
  const pendingList = (pendingDocs as {
    _id: unknown; title: string; term: string; date: string;
    subject?: { name: string }; schoolClass?: { name: string; grade: string };
  }[]).map((e) => ({
    _id: String(e._id),
    title: e.title,
    term: e.term,
    date: e.date,
    subject: e.subject?.name ?? "—",
    schoolClass: e.schoolClass ? `${e.schoolClass.grade} · ${e.schoolClass.name}` : "—",
    submitted: submittedByExam.get(String(e._id)) ?? 0,
  }));

  // ---- غياب النهاردة ----
  const absentToday = (absentRaw as unknown as {
    _id: unknown; trip: string;
    student?: { fullName: string; studentCode: string; schoolClass?: { name: string; grade: string } } | null;
    bus?: { name?: string } | null;
  }[]).map((a) => ({
    _id: String(a._id),
    trip: a.trip,
    student: a.student ? { fullName: a.student.fullName, studentCode: a.student.studentCode } : null,
    schoolClass: a.student?.schoolClass ? `${a.student.schoolClass.grade} · ${a.student.schoolClass.name}` : null,
    bus: a.bus?.name ?? null,
  }));

  // ---- دخول / دخول فاشل يوم بيوم ----
  const authMap = new Map<string, { logins: number; failed: number }>(days.map((d) => [d, { logins: 0, failed: 0 }]));
  for (const r of authDaily as { _id: { d: string; a: string }; n: number }[]) {
    const row = authMap.get(r._id.d);
    if (!row) continue;
    if (r._id.a === "login") row.logins += r.n;
    else row.failed += r.n;
  }

  const [recentActivityR, recentLoginsR] = user.isSuperAdmin
    ? await Promise.all([resolveLogs(recentActivity), resolveLogs(recentLogins)])
    : [[], []];

  const recorded = todayAtt.present + todayAtt.absent + todayAtt.no_ride;

  return ok({
    // Legacy keys (kept for compatibility)
    students: studentsActive,
    teachers: staff.teacher?.active ?? 0,
    boundDevices: devicesActive,
    presentToday: todayAtt.present,
    logins7d,
    rejectedDeviceAttempts7d: rejected7d,

    generatedAt: now.toISOString(),
    today,

    totals: {
      studentsActive,
      studentsSuspended,
      staff,
      classes,
      subjects,
      buses: busesTotal,
      busesActive,
      busesWithoutSupervisor: buses.filter((b) => b.active && !b.supervisor).length,
      studentsWithoutBus,
      studentsWithoutDevice,
      devicesActive,
      devicesRevoked,
    },

    attendance: {
      today: {
        ...todayAtt,
        recorded,
        // الرحلتين لكل طالب مسجل على باص
        expected: studentsOnBus * 2,
        uniquePresent: (uniquePresentIds as unknown[]).length,
        absentTotal: todayAtt.absent,
      },
      last7: days.map((date) => ({ date, ...weekMap.get(date)! })),
      absentToday,
    },

    exams: {
      open: examsOpen,
      approved: examsApproved,
      pendingApproval: pendingCount,
      pendingList,
      upcomingRelease: (upcomingRelease as { _id: unknown; title: string; releaseAt: string }[]).map((e) => ({
        _id: String(e._id),
        title: e.title,
        releaseAt: e.releaseAt,
      })),
    },

    security: user.isSuperAdmin
      ? {
          logins7d,
          failedLogins7d: failed7d,
          rejectedDevices7d: rejected7d,
          lockedAccounts: locked,
          daily: days.map((date) => ({ date, ...authMap.get(date)! })),
        }
      : {
          logins7d: 0,
          failedLogins7d: 0,
          rejectedDevices7d: 0,
          lockedAccounts: 0,
          daily: [],
        },

    classes: classDistribution,

    content: {
      announcements,
      scheduledAnnouncements,
      albums,
      media,
      notes7d,
      homework7d,
    },

    buses,
    results,
    subjects: subjectsPerf,

    recentActivity: recentActivityR,
    recentLogins: recentLoginsR,
  });
});