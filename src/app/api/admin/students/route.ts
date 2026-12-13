import { z } from "zod";
import { route, body, query, ok, oid, HttpError, pagination, escapeRegex } from "@/lib/route";
import { Student, User, SchoolClass, Bus, nextSeq } from "@/models";
import { hashPassword, generatePassword, randomToken } from "@/lib/auth";
import { encryptSecret } from "@/lib/vault";
import { audit } from "@/lib/audit";

const createSchema = z.object({
  fullName: z.string().min(3).max(120),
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

  const account = await User.create({
    username: studentCode.toLowerCase(),
    name: data.fullName,
    passwordHash: await hashPassword(password),
    passwordEnc: encryptSecret(password),
    role: "student",
  });
  try {
    const student = await Student.create({ ...data, user: account._id, studentCode, qrToken: randomToken(24) });
    await audit(user.id, "student_created", "Student", student._id, { after: { studentCode, fullName: data.fullName } }, req);
    return ok({ student, credentials: { username: studentCode, password } }, 201);
  } catch (e) {
    await User.deleteOne({ _id: account._id });
    throw e;
  }
});

const listSchema = pagination.extend({ q: z.string().optional(), schoolClass: oid.optional(), bus: oid.optional() });

export const GET = route(["admin"], async (req) => {
  const { page, limit, q, schoolClass, bus } = query(req, listSchema);
  const filter: Record<string, unknown> = {};
  if (schoolClass) filter.schoolClass = schoolClass;
  if (bus) filter.bus = bus;
  if (q) {
    const rx = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ fullName: rx }, { studentCode: rx }];
  }
  const [items, total] = await Promise.all([
    Student.find(filter).select("-qrToken").populate("schoolClass bus", "name grade plate").sort({ fullName: 1 })
      .skip((page - 1) * limit).limit(limit).lean(),
    Student.countDocuments(filter),
  ]);
  return ok({ items, total, page, limit });
});