//api/admin/attendance/route.ts
import { z } from "zod";
import { route, body, query, ok, oid, pagination, HttpError } from "@/lib/route";
import { Attendance, Student, TRIPS } from "@/models";
import { todayStr } from "@/lib/dates";
import { notifyUsers } from "@/lib/notify";
import { audit } from "@/lib/audit";

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const listSchema = pagination.extend({
  date: z.string().regex(dateRegex).optional(),
  from: z.string().regex(dateRegex).optional(),
  to: z.string().regex(dateRegex).optional(),
  bus: oid.optional(),
  student: oid.optional(),
  trip: z.enum(TRIPS).optional(),
  status: z.enum(["present", "absent", "no_ride"]).optional(),
});

export const GET = route(["admin"], async (req) => {
  const { page, limit, date, from, to, bus, student, trip, status } = query(req, listSchema);
  const filter: Record<string, unknown> = {};
  if (date) {
    filter.date = date;
  } else if (from || to) {
    filter.date = { ...(from && { $gte: from }), ...(to && { $lte: to }) };
  } else {
    filter.date = todayStr();
  }
  if (bus) filter.bus = bus;
  if (student) filter.student = student;
  if (trip) filter.trip = trip;
  if (status) filter.status = status;

  const [items, total, grouped] = await Promise.all([
    Attendance.find(filter)
      .populate("student", "fullName studentCode")
      .populate("bus", "name")
      .populate("supervisor", "name")
      .sort({ date: -1, scannedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Attendance.countDocuments(filter),
    Attendance.aggregate([
      { $match: filter },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
  ]);

  const counts = Object.fromEntries(grouped.map((g) => [String(g._id), g.count as number]));
  const summary = {
    present: counts.present ?? 0,
    absent: counts.absent ?? 0,
    no_ride: counts.no_ride ?? 0,
  };

  return ok({ date: typeof filter.date === "string" ? filter.date : null, items, total, page, limit, summary });
});

const upsertSchema = z.object({
  student: oid,
  date: z.string().regex(dateRegex).optional(),
  trip: z.enum(TRIPS),
  status: z.enum(["present", "absent", "no_ride"]),
  note: z.string().max(300).optional(),
});

export const POST = route(["admin"], async (req, { user }) => {
  const data = await body(req, upsertSchema);
  const student = await Student.findById(data.student).lean();
  if (!student) throw new HttpError(404, "الطالب مش موجود");
  if (!student.bus) throw new HttpError(400, "الطالب مش مسجل على باص");

  const date = data.date ?? todayStr();
  const att = await Attendance.findOneAndUpdate(
    { student: student._id, date, trip: data.trip },
    {
      student: student._id,
      bus: student.bus,
      supervisor: user.id,
      date,
      trip: data.trip,
      status: data.status,
      note: data.note,
      manual: true,
      scannedAt: new Date(),
    },
    { upsert: true, returnDocument: "after" }
  ).lean();

  if (data.status === "absent") {
    await notifyUsers([student.user], {
      type: "attendance",
      title: "تم تسجيل غياب",
      body: student.fullName,
      link: "/parent/attendance",
    });
  }

  await audit(user.id, "attendance_admin_set", "Attendance", att._id, { after: { ...data, date } }, req);
  return ok({ attendance: att }, 201);
});
