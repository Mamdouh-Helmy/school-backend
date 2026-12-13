// api/bus/roster
import { z } from "zod";
import { route, query, ok, HttpError } from "@/lib/route";
import { Bus, Student, Attendance, TRIPS } from "@/models";
import { todayStr } from "@/lib/dates";

type Entry = { status: string; note: string | null };

// Who is on my bus, and who has/hasn't been scanned in this trip today
export const GET = route(["bus_supervisor"], async (req, { user }) => {
  const { trip } = query(req, z.object({ trip: z.enum(TRIPS) }));

  const bus = await Bus.findOne({ supervisor: user.id, active: true }).lean();
  if (!bus) throw new HttpError(403, "مفيش باص مسند لك", "NO_BUS");

  const [students, done] = await Promise.all([
    Student.find({ bus: bus._id, status: "active" }).select("fullName studentCode").sort({ fullName: 1 }).lean(),
    Attendance.find({ bus: bus._id, date: todayStr(), trip }).select("student status note").lean(),
  ]);

  const byStudent = new Map<string, Entry>(
    done.map((a: { student: unknown; status: string; note?: string }): [string, Entry] => [
      String(a.student),
      { status: a.status, note: a.note ?? null },
    ])
  );

  return ok({
    bus: { id: bus._id, name: bus.name },
    rows: students.map((s: { _id: unknown }) => {
      const a = byStudent.get(String(s._id));
      return { student: s, status: a?.status ?? null, note: a?.note ?? null };
    }),
  });
});