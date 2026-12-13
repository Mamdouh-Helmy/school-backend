// src/lib/auditResolve.ts  (جديد) — بيحوّل ObjectIds جوه before/after/meta لأسماء مقروءة
import { Types } from "mongoose";
import { Student, User, Bus, SchoolClass, Subject } from "@/models";

const ID_RX = /^[a-f\d]{24}$/i;

// المفتاح في الداتا → الموديل اللي بنجيب منه الاسم
const KEY_TO_KIND: Record<string, "student" | "user" | "bus" | "class" | "subject"> = {
  student: "student",
  teacher: "user",
  supervisor: "user",
  actor: "user",
  user: "user",
  bus: "bus",
  schoolClass: "class",
  class: "class",
  subject: "subject",
};

type Kind = "student" | "user" | "bus" | "class" | "subject";

function collect(value: unknown, key: string | null, out: Map<Kind, Set<string>>) {
  if (value == null) return;
  if (Array.isArray(value)) return value.forEach((v) => collect(v, key, out));
  if (value instanceof Types.ObjectId) value = String(value);
  if (typeof value === "string" && key && ID_RX.test(value)) {
    const kind = KEY_TO_KIND[key];
    if (kind) {
      if (!out.has(kind)) out.set(kind, new Set());
      out.get(kind)!.add(value);
    }
    return;
  }
  if (typeof value === "object") {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) collect(v, k, out);
  }
}

function replace(value: unknown, key: string | null, dict: Map<string, string>): unknown {
  if (value == null) return value;
  if (Array.isArray(value)) return value.map((v) => replace(v, key, dict));
  if (value instanceof Types.ObjectId) value = String(value);
  if (typeof value === "string" && key && KEY_TO_KIND[key] && ID_RX.test(value)) {
    return dict.get(`${KEY_TO_KIND[key]}:${value}`) ?? value;
  }
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, replace(v, k, dict)])
    );
  }
  return value;
}

interface RawLog {
  entity?: string;
  entityId?: unknown;
  before?: unknown;
  after?: unknown;
  meta?: unknown;
  [k: string]: unknown;
}

/**
 * بياخد صفحة لوجات وبيرجّعها بنفس الشكل بس الـ IDs جوه before/after/meta اتحولت لأسماء،
 * وبيضيف `targetLabel` = اسم الحاجة اللي العملية اتعملت عليها (طالب / مستخدم / باص / فصل / مادة).
 */
export async function resolveLogs<T extends RawLog>(logs: T[]): Promise<(T & { targetLabel?: string })[]> {
  const ids = new Map<Kind, Set<string>>();
  for (const l of logs) {
    collect(l.before, null, ids);
    collect(l.after, null, ids);
    collect(l.meta, null, ids);
    const eid = l.entityId ? String(l.entityId) : "";
    if (eid && ID_RX.test(eid)) {
      const kind: Kind | null =
        l.entity === "Student" ? "student"
        : l.entity === "User" || l.entity === "Device" ? "user"
        : l.entity === "Bus" ? "bus"
        : l.entity === "SchoolClass" ? "class"
        : l.entity === "Subject" ? "subject"
        : null;
      if (kind) {
        if (!ids.has(kind)) ids.set(kind, new Set());
        ids.get(kind)!.add(eid);
      }
    }
  }

  const dict = new Map<string, string>();
  const get = (k: Kind) => [...(ids.get(k) ?? [])];

  const [students, users, buses, classes, subjects] = await Promise.all([
    get("student").length ? Student.find({ _id: { $in: get("student") } }).select("fullName studentCode").lean() : [],
    get("user").length ? User.find({ _id: { $in: get("user") } }).select("name username").lean() : [],
    get("bus").length ? Bus.find({ _id: { $in: get("bus") } }).select("name").lean() : [],
    get("class").length ? SchoolClass.find({ _id: { $in: get("class") } }).select("name grade").lean() : [],
    get("subject").length ? Subject.find({ _id: { $in: get("subject") } }).select("name").lean() : [],
  ]);

  for (const s of students as { _id: unknown; fullName: string; studentCode: string }[])
    dict.set(`student:${s._id}`, `${s.fullName} (${s.studentCode})`);
  for (const u of users as { _id: unknown; name: string; username: string }[])
    dict.set(`user:${u._id}`, `${u.name} (@${u.username})`);
  for (const b of buses as { _id: unknown; name: string }[]) dict.set(`bus:${b._id}`, b.name);
  for (const c of classes as { _id: unknown; name: string; grade: string }[]) dict.set(`class:${c._id}`, `${c.grade} · ${c.name}`);
  for (const s of subjects as { _id: unknown; name: string }[]) dict.set(`subject:${s._id}`, s.name);

  return logs.map((l) => {
    const eid = l.entityId ? String(l.entityId) : "";
    const kind: Kind | null =
      l.entity === "Student" ? "student"
      : l.entity === "User" || l.entity === "Device" ? "user"
      : l.entity === "Bus" ? "bus"
      : l.entity === "SchoolClass" ? "class"
      : l.entity === "Subject" ? "subject"
      : null;
    return {
      ...l,
      before: replace(l.before, null, dict),
      after: replace(l.after, null, dict),
      meta: replace(l.meta, null, dict),
      targetLabel: kind && eid ? dict.get(`${kind}:${eid}`) : undefined,
    };
  });
}