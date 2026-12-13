// api/bus/absence
import { z } from "zod";
import { route, body, ok, oid, HttpError } from "@/lib/route";
import { Bus, Student, Attendance, TRIPS } from "@/models";
import { todayStr } from "@/lib/dates";
import { notifyUsers } from "@/lib/notify";
import { audit } from "@/lib/audit";

const schema = z.object({
  student: oid,
  trip: z.enum(TRIPS),
  status: z.enum(["absent", "no_ride"]),
  note: z.string().trim().max(300).optional(),
});

// Manual mark (student absent / didn't ride) — only for students on the supervisor's own bus
export const POST = route(["bus_supervisor"], async (req, { user }) => {
  const data = await body(req, schema);
  const note = data.note || undefined; // نص فاضي = من غير ملاحظة

  const bus = await Bus.findOne({ supervisor: user.id, active: true }).lean();
  if (!bus) throw new HttpError(403, "مفيش باص مسند لك", "NO_BUS");

  const student = await Student.findOne({ _id: data.student, bus: bus._id }).lean();
  if (!student) throw new HttpError(404, "الطالب مش على الباص ده");

  let att;
  try {
    att = await Attendance.create({
      student: student._id,
      bus: bus._id,
      supervisor: user.id,
      date: todayStr(),
      trip: data.trip,
      status: data.status,
      note,
      manual: true,
    });
  } catch (e) {
    if ((e as { code?: number }).code === 11000) {
      throw new HttpError(409, `${student.fullName} اتسجل قبل كده في الرحلة دي`, "DUPLICATE_ATTENDANCE");
    }
    throw e;
  }

  await notifyUsers([student.user], {
    type: "attendance",
    title: data.status === "absent" ? "تم تسجيل غياب" : "لم يركب الباص",
    body: note ? `${student.fullName} — ${note}` : student.fullName,
    link: "/parent/attendance",
  });
  await audit(user.id, "attendance_manual", "Attendance", att._id, { after: { ...data, note } }, req);
  return ok({ attendance: att }, 201);
});