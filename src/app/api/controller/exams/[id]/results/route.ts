/* eslint-disable @typescript-eslint/no-explicit-any */
//api/exams/[id]/results - GET, PUT
import { z } from "zod";
import { route, body, query, ok, oid, paramId, escapeRegex, HttpError } from "@/lib/route";
import { Exam, Result, Student } from "@/models";
import { gradeFor, pct } from "@/lib/grades";
import { audit } from "@/lib/audit";
import { assertTeacherHasClass } from "@/lib/access";

export const GET = route(["controller", "admin"], async (req, { params }) => {
  const exam = await Exam.findById(paramId(params)).populate("subject schoolClass", "name").lean();
  if (!exam) throw new HttpError(404, "الامتحان مش موجود");
  const { q } = query(req, z.object({ q: z.string().max(100).optional() }));

  const classId = exam.schoolClass?._id ?? exam.schoolClass;
  const studentFilter: Record<string, unknown> = { schoolClass: classId, status: "active" };
  if (q) {
    const rx = new RegExp(escapeRegex(q), "i");
    studentFilter.$or = [{ fullName: rx }, { studentCode: rx }];
  }

  const students = classId
    ? await Student.find(studentFilter).select("fullName studentCode").sort({ fullName: 1 }).lean()
    : [];
  const results = await Result.find({ exam: exam._id }).lean();
  const byStudent = new Map<string, any>(results.map((r: any) => [String(r.student), r]));
  const rows = students.map((s) => {
    const r = byStudent.get(String(s._id));
    return {
      student: s,
      score: r?.score ?? null,
      percentage: r ? pct(r.score, exam.maxScore) : null,
      grade: r?.grade ?? null,
      status: r?.status ?? null,
    };
  });
  return ok({ exam, rows });
});

const schema = z.object({ entries: z.array(z.object({ student: oid, score: z.number().min(0) })).min(1).max(500) });

// Bulk entry/update. Totals, percentage and grade are computed by the server, never by the client.
export const PUT = route(["controller", "teacher"], async (req, { user, params }) => {
  if (user.role === "teacher" && !user.permissions.includes("results:edit")) {
    throw new HttpError(403, "مش معاك صلاحية تعديل الدرجات");
  }
  const { entries } = await body(req, schema);
  const exam = await Exam.findById(paramId(params));
  if (!exam) throw new HttpError(404, "الامتحان مش موجود");
  if (exam.status === "approved") throw new HttpError(409, "النتيجة معتمدة. الإدارة لازم تعيد فتحها.", "RESULTS_LOCKED");

  if (user.role === "teacher") {
    await assertTeacherHasClass(user.id, exam.schoolClass, String(exam.subject));
  }

  const ids = entries.map((e) => e.student);
  if (new Set(ids).size !== ids.length) throw new HttpError(400, "فيه طالب متكرر");
  if (entries.some((e) => e.score > exam.maxScore)) throw new HttpError(400, `الدرجة لازم متزيدش عن ${exam.maxScore}`);
  const inClass = await Student.countDocuments({ _id: { $in: ids }, schoolClass: exam.schoolClass, status: "active" });
  if (inClass !== ids.length) throw new HttpError(400, "فيه طلاب مش في فصل الامتحان ده أو غير نشطين");

  const existing = await Result.find({ exam: exam._id, student: { $in: ids } }).lean();
  const before = new Map<string, any>(existing.map((r: any) => [String(r.student), r]));
  if (existing.some((r) => r.status === "approved")) throw new HttpError(409, "فيه درجات معتمدة", "RESULTS_LOCKED");

  let changed = 0;
  for (const e of entries) {
    const prev = before.get(e.student);
    if (prev && prev.score === e.score) continue;
    const doc = await Result.findOneAndUpdate(
      { exam: exam._id, student: e.student },
      { score: e.score, grade: gradeFor(pct(e.score, exam.maxScore)), status: "draft", enteredBy: user.id },
      { upsert: true, returnDocument: "after" }
    );
    changed++;
    // who changed which score, from what to what
    await audit(
      user.id,
      prev ? "score_changed" : "score_entered",
      "Result",
      doc._id,
      {
        before: prev ? { score: prev.score } : undefined,
        after: { score: e.score },
        meta: { exam: String(exam._id), student: e.student },
      },
      req
    );
  }
  return ok({ changed });
});
