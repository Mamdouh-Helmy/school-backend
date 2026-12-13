//api/bus/scan
import { z } from "zod";
import { route, body, ok, HttpError } from "@/lib/route";
import { Bus, Student, Attendance, ScanLog, TRIPS } from "@/models";
import { todayStr } from "@/lib/dates";
import { notifyUsers } from "@/lib/notify";

const schema = z.object({ qrToken: z.string().min(10).max(200), trip: z.enum(TRIPS) });

export const POST = route(["bus_supervisor"], async (req, { user }) => {
  const { qrToken, trip } = await body(req, schema);
  const bus = await Bus.findOne({ supervisor: user.id, active: true }).lean();
  if (!bus) throw new HttpError(403, "مفيش باص مسند لك", "NO_BUS");

  const log = (result: string, student?: unknown) =>
    ScanLog.create({ supervisor: user.id, bus: bus._id, student, trip, result });

  const student = await Student.findOne({ qrToken }).lean();
  if (!student || student.status !== "active") {
    await log("invalid");
    throw new HttpError(404, "QR غير صالح", "INVALID_QR");
  }
  if (!student.bus || String(student.bus) !== String(bus._id)) {
    await log("wrong_bus", student._id);
    throw new HttpError(409, `${student.fullName} مش مسجل على الباص ده`, "WRONG_BUS");
  }
  try {
    const att = await Attendance.create({
      student: student._id, bus: bus._id, supervisor: user.id, date: todayStr(), trip, status: "present",
    });
    await log("ok", student._id);
    await notifyUsers([student.user], {
      type: "attendance", title: trip === "morning_pickup" ? "ركب الباص" : "نزل من الباص", body: student.fullName, link: "/parent/attendance",
    });
    return ok({ student: { fullName: student.fullName, studentCode: student.studentCode }, scannedAt: att.scannedAt }, 201);
  } catch (e) {
    if ((e as { code?: number }).code === 11000) {
      await log("duplicate", student._id);
      throw new HttpError(409, `${student.fullName} اتسجل قبل كده في الرحلة دي`, "DUPLICATE_SCAN");
    }
    throw e;
  }
});
