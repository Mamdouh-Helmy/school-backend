/* eslint-disable @typescript-eslint/no-explicit-any */
// app/api/admin/students/route.ts
import { z } from "zod";
import { route, body, query, ok, oid, HttpError, pagination } from "@/lib/route";
import { Student, User, SchoolClass, Bus, nextSeq } from "@/models";
import { hashPassword, generatePassword, randomToken } from "@/lib/auth";
import { encryptSecret } from "@/lib/vault";
import { audit } from "@/lib/audit";
import { rank, tokenize } from "@/lib/search";

const createSchema = z.object({
  fullName: z.string().trim().min(3).max(120),
  schoolClass: oid,
  bus: oid.optional(),
  guardianName: z.string().max(120).optional(),
  guardianPhone: z.string().max(30).optional(),
  dateOfBirth: z.coerce.date().optional(),
});

export const POST = route(["admin"], async (req, { user }) => {
  const data = await body(req, createSchema);
  if (!(await SchoolClass.exists({ _id: data.schoolClass }))) throw new HttpError(404, "الفصل مش موجود");
  if (data.bus && !(await Bus.exists({ _id: data.bus }))) throw new HttpError(404, "الباص مش موجود");

  const year = new Date().getFullYear();
  const seq = await nextSeq(`student-${year}`);
  const studentCode = `ST${year}${String(seq).padStart(3, "0")}`;
  const password = generatePassword();
  const nameTokens = tokenize(data.fullName);

  const account = await User.create({
    username: studentCode.toLowerCase(),
    name: data.fullName,
    nameTokens,
    passwordHash: await hashPassword(password),
    passwordEnc: encryptSecret(password),
    role: "student",
  });
  try {
    const student = await Student.create({ ...data, nameTokens, user: account._id, studentCode, qrToken: randomToken(24) });
    await audit(user.id, "student_created", "Student", student._id, { after: { studentCode, fullName: data.fullName } }, req);
    return ok({ student, credentials: { username: studentCode, password } }, 201);
  } catch (e) {
    await User.deleteOne({ _id: account._id });
    throw e;
  }
});

const listSchema = pagination.extend({
  q: z.string().trim().max(60).optional(),
  schoolClass: oid.optional(),
  bus: oid.optional(),
});

export const GET = route(["admin"], async (req) => {
  const { page, limit, q, schoolClass, bus } = query(req, listSchema);
  const filter: Record<string, unknown> = {};
  if (schoolClass) filter.schoolClass = schoolClass;
  if (bus) filter.bus = bus;
  const skip = (page - 1) * limit;
  const find = (f: Record<string, unknown>) =>
    Student.find(f).select("-qrToken").populate("schoolClass bus", "name grade plate");

  if (!q) {
    const [items, total] = await Promise.all([
      find(filter).sort({ fullName: 1 }).skip(skip).limit(limit).lean(),
      Student.countDocuments(filter),
    ]);
    return ok({ items, total, page, limit });
  }

  // بنجيب حقول البحث بس ونرتّبها في الذاكرة (مش معتمد على nameTokens)
  const light = await Student.find(filter).select("fullName studentCode guardianName guardianPhone").lean();
  const matched = rank<any>(light, q, (s) => ({
    name: s.fullName,
    other: s.guardianName,
    codes: [s.studentCode, s.guardianPhone],
  }));
  const ids = matched.slice(skip, skip + limit).map((s) => String(s._id));
  const docs: any[] = await find({ _id: { $in: ids } }).lean();
  const byId = new Map(docs.map((d) => [String(d._id), d]));
  return ok({ items: ids.map((id) => byId.get(id)).filter(Boolean), total: matched.length, page, limit });
});