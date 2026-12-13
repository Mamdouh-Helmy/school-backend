// src/lib/auditLabels.ts  (استبدال كامل) — بيترجم القيم (present → حاضر) ويكتب جملة مفهومة لكل عملية
import type { Lang } from "@/locales/types";

export interface LogItem {
  _id: string;
  action: string;
  entity: string;
  entityId?: string;
  createdAt: string;
  actor?: { _id?: string; name: string; username?: string; role: string } | null;
  before?: unknown;
  after?: unknown;
  meta?: unknown;
  ip?: string;
  userAgent?: string;
  targetLabel?: string;
}

type L = { ar: string; en: string };

const ACTIONS: Record<string, L> = {
  login: { ar: "سجّل دخول", en: "Signed in" },
  login_failed: { ar: "محاولة دخول فاشلة", en: "Failed sign-in" },
  logout: { ar: "سجّل خروج", en: "Signed out" },
  device_bound: { ar: "ربط جهاز جديد", en: "Device bound" },
  device_rejected: { ar: "رفض جهاز غير مصرّح", en: "Unauthorized device rejected" },
  device_reset: { ar: "فك ربط الجهاز", en: "Device unbound" },
  assignment_created: { ar: "ربط مدرس بفصل ومادة", en: "Teacher assigned" },
  assignment_deleted: { ar: "إلغاء ربط مدرس", en: "Assignment removed" },
  attendance_admin_set: { ar: "تعديل حضور يدوي", en: "Attendance set manually" },
  attendance_deleted: { ar: "حذف سجل حضور", en: "Attendance record deleted" },
  bus_created: { ar: "إضافة باص", en: "Bus created" },
  bus_updated: { ar: "تعديل باص", en: "Bus updated" },
  bus_deleted: { ar: "حذف باص", en: "Bus deleted" },
  class_created: { ar: "إضافة فصل", en: "Class created" },
  class_updated: { ar: "تعديل فصل", en: "Class updated" },
  class_deleted: { ar: "حذف فصل", en: "Class deleted" },
  subject_created: { ar: "إضافة مادة", en: "Subject created" },
  subject_updated: { ar: "تعديل مادة", en: "Subject updated" },
  subject_deleted: { ar: "حذف مادة", en: "Subject deleted" },
  timetable_created: { ar: "إضافة حصة للجدول", en: "Timetable period added" },
  timetable_updated: { ar: "تعديل حصة", en: "Timetable period updated" },
  timetable_deleted: { ar: "حذف حصة", en: "Timetable period deleted" },
  student_created: { ar: "إضافة طالب", en: "Student created" },
  student_updated: { ar: "تعديل بيانات طالب", en: "Student updated" },
  student_deleted: { ar: "حذف طالب", en: "Student deleted" },
  qr_regenerated: { ar: "إعادة توليد QR", en: "QR regenerated" },
  user_created: { ar: "إضافة مستخدم", en: "User created" },
  user_updated: { ar: "تعديل مستخدم", en: "User updated" },
  user_deleted: { ar: "حذف مستخدم", en: "User deleted" },
  password_reset: { ar: "إعادة تعيين كلمة مرور", en: "Password reset" },
  password_changed: { ar: "تغيير كلمة المرور", en: "Password changed" },
  exam_created: { ar: "إنشاء امتحان", en: "Exam created" },
  exam_submitted: { ar: "إرسال درجات للاعتماد", en: "Scores submitted" },
  exam_approved: { ar: "اعتماد نتيجة", en: "Exam approved" },
  exam_reopened: { ar: "إعادة فتح امتحان", en: "Exam reopened" },
  scan_log_deleted: { ar: "حذف سجل مسح", en: "Scan log deleted" },
  scan_logs_pruned: { ar: "تنظيف سجلات المسح القديمة", en: "Old scan logs pruned" },
  album_created: { ar: "إنشاء ألبوم", en: "Album created" },
  album_updated: { ar: "تعديل ألبوم", en: "Album updated" },
  album_deleted: { ar: "حذف ألبوم", en: "Album deleted" },
  announcement_created: { ar: "نشر إعلان", en: "Announcement published" },
  announcement_updated: { ar: "تعديل إعلان", en: "Announcement updated" },
  announcement_deleted: { ar: "حذف إعلان", en: "Announcement deleted" },
  note_created: { ar: "إضافة ملاحظة", en: "Note added" },
  note_updated: { ar: "تعديل ملاحظة", en: "Note edited" },
  homework_created: { ar: "إضافة واجب", en: "Homework created" },
  homework_updated: { ar: "تعديل واجب", en: "Homework updated" },
  homework_deleted: { ar: "حذف واجب", en: "Homework deleted" },
  settings_updated: { ar: "تعديل إعدادات المدرسة", en: "School settings updated" },
};

const ENTITIES: Record<string, L> = {
  User: { ar: "مستخدم", en: "User" },
  Student: { ar: "طالب", en: "Student" },
  Device: { ar: "جهاز", en: "Device" },
  Bus: { ar: "باص", en: "Bus" },
  SchoolClass: { ar: "فصل", en: "Class" },
  Subject: { ar: "مادة", en: "Subject" },
  TeacherAssignment: { ar: "توزيع مدرس", en: "Assignment" },
  Timetable: { ar: "جدول", en: "Timetable" },
  Attendance: { ar: "حضور", en: "Attendance" },
  ScanLog: { ar: "سجل مسح", en: "Scan log" },
  Exam: { ar: "امتحان", en: "Exam" },
  Result: { ar: "نتيجة", en: "Result" },
  Note: { ar: "ملاحظة", en: "Note" },
  Homework: { ar: "واجب", en: "Homework" },
  Announcement: { ar: "إعلان", en: "Announcement" },
  Album: { ar: "ألبوم", en: "Album" },
  Media: { ar: "ميديا", en: "Media" },
  SchoolSettings: { ar: "إعدادات", en: "Settings" },
};

const FIELDS: Record<string, L> = {
  name: { ar: "الاسم", en: "Name" },
  fullName: { ar: "الاسم الكامل", en: "Full name" },
  username: { ar: "اسم المستخدم", en: "Username" },
  title: { ar: "العنوان", en: "Title" },
  status: { ar: "الحالة", en: "Status" },
  role: { ar: "الدور", en: "Role" },
  permissions: { ar: "الصلاحيات", en: "Permissions" },
  bus: { ar: "الباص", en: "Bus" },
  schoolClass: { ar: "الفصل", en: "Class" },
  grade: { ar: "الصف", en: "Grade" },
  year: { ar: "العام", en: "Year" },
  plate: { ar: "اللوحة", en: "Plate" },
  supervisor: { ar: "المشرف", en: "Supervisor" },
  active: { ar: "نشط", en: "Active" },
  guardianName: { ar: "ولي الأمر", en: "Guardian" },
  guardianPhone: { ar: "هاتف ولي الأمر", en: "Guardian phone" },
  studentCode: { ar: "رقم الطالب", en: "Student ID" },
  trip: { ar: "الرحلة", en: "Trip" },
  date: { ar: "التاريخ", en: "Date" },
  day: { ar: "اليوم", en: "Day" },
  period: { ar: "الحصة", en: "Period" },
  startTime: { ar: "من", en: "Start" },
  endTime: { ar: "إلى", en: "End" },
  releaseAt: { ar: "موعد الإظهار", en: "Release at" },
  type: { ar: "النوع", en: "Type" },
  code: { ar: "الكود", en: "Code" },
  teacher: { ar: "المدرس", en: "Teacher" },
  subject: { ar: "المادة", en: "Subject" },
  student: { ar: "الطالب", en: "Student" },
  audience: { ar: "الجمهور", en: "Audience" },
  note: { ar: "ملاحظة", en: "Note" },
  olderThanDays: { ar: "أقدم من (يوم)", en: "Older than (days)" },
  deleted: { ar: "عدد المحذوف", en: "Deleted count" },
  revoked: { ar: "الأجهزة المفكوكة", en: "Revoked devices" },
  unassignedStudents: { ar: "طلاب اتشالوا من الباص", en: "Students unassigned" },
  userAgent: { ar: "الجهاز", en: "Device" },
  country: { ar: "الدولة", en: "Country" },
  city: { ar: "المدينة", en: "City" },
  dateOfBirth: { ar: "تاريخ الميلاد", en: "Date of birth" },
  body: { ar: "المحتوى", en: "Body" },
};

// ترجمة القيم النصية الثابتة (present → حاضر ...)
const VALUES: Record<string, L> = {
  present: { ar: "حاضر", en: "Present" },
  absent: { ar: "غائب", en: "Absent" },
  no_ride: { ar: "لم يركب", en: "No ride" },
  morning_pickup: { ar: "الرحلة الصباحية", en: "Morning pickup" },
  afternoon_dropoff: { ar: "رحلة العودة", en: "Afternoon dropoff" },
  active: { ar: "نشط", en: "Active" },
  suspended: { ar: "موقوف", en: "Suspended" },
  revoked: { ar: "مفكوك", en: "Revoked" },
  open: { ar: "مفتوح", en: "Open" },
  approved: { ar: "معتمد", en: "Approved" },
  draft: { ar: "مسودة", en: "Draft" },
  submitted: { ar: "مرسل للاعتماد", en: "Submitted" },
  admin: { ar: "إدارة", en: "Admin" },
  teacher: { ar: "مدرس", en: "Teacher" },
  student: { ar: "طالب / ولي أمر", en: "Student / Parent" },
  controller: { ar: "كنترول", en: "Controller" },
  bus_supervisor: { ar: "مشرف باص", en: "Bus supervisor" },
  all: { ar: "كل المدرسة", en: "Entire school" },
  class: { ar: "فصل محدد", en: "Specific class" },
  academic: { ar: "أكاديمية", en: "Academic" },
  behavioral: { ar: "سلوكية", en: "Behavioral" },
  positive: { ar: "إيجابية", en: "Positive" },
  follow_up: { ar: "متابعة", en: "Follow-up" },
  news: { ar: "أخبار", en: "News" },
  announcement: { ar: "إعلان", en: "Announcement" },
  event: { ar: "فعالية", en: "Event" },
  holiday: { ar: "إجازة", en: "Holiday" },
  calendar: { ar: "تقويم", en: "Calendar" },
  exam_schedule: { ar: "جدول امتحانات", en: "Exam schedule" },
  rule: { ar: "قواعد", en: "Rule" },
  document: { ar: "مستند", en: "Document" },
  activity: { ar: "نشاط", en: "Activity" },
  "media:upload": { ar: "رفع ميديا", en: "Upload media" },
  "materials:upload": { ar: "رفع مواد", en: "Upload materials" },
  "results:edit": { ar: "تعديل الدرجات", en: "Edit results" },
};

const DAYS_AR = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const DAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const SKIP = new Set(["_id", "__v", "createdAt", "updatedAt", "passwordHash", "passwordEnc", "qrToken", "id"]);
const ID_RX = /^[a-f\d]{24}$/i;
const ISO_RX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

export function prettify(s: string) {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
export function actionLabel(action: string, lang: Lang): string {
  return ACTIONS[action]?.[lang] ?? prettify(action);
}
export function entityLabel(entity: string, lang: Lang): string {
  return ENTITIES[entity]?.[lang] ?? entity;
}
export function fieldLabel(key: string, lang: Lang): string {
  return FIELDS[key]?.[lang] ?? prettify(key);
}

export function actionTone(action: string): "green" | "rose" | "blue" | "amber" | "slate" {
  if (action === "login" || action === "device_bound") return "green";
  if (action === "login_failed" || action === "device_rejected") return "rose";
  if (/deleted|pruned|revoked|reset/.test(action)) return "rose";
  if (/created|approved|set$/.test(action)) return "blue";
  if (/updated|reopened|regenerated/.test(action)) return "amber";
  return "slate";
}

function asObj(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

export function formatValue(v: unknown, lang: Lang, key?: string): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? (lang === "ar" ? "نعم" : "Yes") : lang === "ar" ? "لا" : "No";
  if (key === "day" && typeof v === "number") return (lang === "ar" ? DAYS_AR : DAYS_EN)[v] ?? String(v);
  if (Array.isArray(v)) return v.length ? v.map((x) => formatValue(x, lang)).join("، ") : "—";
  if (typeof v === "object") return JSON.stringify(v);
  const s = String(v);
  if (VALUES[s]) return VALUES[s][lang];
  if (ISO_RX.test(s)) {
    const d = new Date(s);
    if (!Number.isNaN(d.getTime()))
      return new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-US", { dateStyle: "medium", timeStyle: "short" }).format(d);
  }
  if (ID_RX.test(s)) return lang === "ar" ? "(معرّف محذوف)" : "(deleted record)";
  return s.length > 80 ? `${s.slice(0, 77)}…` : s;
}

/** اسم الحاجة اللي العملية اتعملت عليها */
export function logTarget(l: LogItem): string {
  if (l.targetLabel) return l.targetLabel;
  for (const src of [asObj(l.after), asObj(l.before), asObj(l.meta)]) {
    if (!src) continue;
    for (const k of ["student", "fullName", "name", "title", "username"]) {
      const v = src[k];
      if (typeof v === "string" && v && !ID_RX.test(v)) return v;
    }
  }
  return "";
}

export interface Change {
  key: string;
  label: string;
  from?: string;
  to?: string;
}

export function logChanges(l: LogItem, lang: Lang): Change[] {
  const before = asObj(l.before);
  const after = asObj(l.after);
  const meta = asObj(l.meta);
  const out: Change[] = [];

  if (before && after) {
    for (const k of Object.keys(after)) {
      if (SKIP.has(k)) continue;
      if (JSON.stringify(after[k]) !== JSON.stringify(before[k]))
        out.push({ key: k, label: fieldLabel(k, lang), from: formatValue(before[k], lang, k), to: formatValue(after[k], lang, k) });
    }
  } else {
    const single = after ?? before;
    if (single) {
      for (const [k, v] of Object.entries(single)) {
        if (SKIP.has(k) || v === undefined) continue;
        out.push({ key: k, label: fieldLabel(k, lang), to: formatValue(v, lang, k) });
      }
    }
  }
  if (meta) {
    for (const [k, v] of Object.entries(meta)) {
      if (SKIP.has(k) || v === undefined || v === null || k === "userAgent") continue;
      out.push({ key: `meta.${k}`, label: fieldLabel(k, lang), to: formatValue(v, lang, k) });
    }
  }
  return out;
}

/** جملة كاملة مفهومة: "أحمد (ST2026001) · الرحلة الصباحية · حاضر" */
export function logSentence(l: LogItem, lang: Lang): string {
  const ar = lang === "ar";
  const who = l.actor?.name ?? (ar ? "النظام" : "System");
  const what = actionLabel(l.action, lang);
  const target = logTarget(l);
  const changes = logChanges(l, lang).filter((c) => !c.key.startsWith("meta."));
  const detail = changes.map((c) => (c.from !== undefined ? `${c.label}: ${c.from} ← ${c.to}` : `${c.label}: ${c.to}`)).join(" | ");
  return [`${who} — ${what}`, target && `(${target})`, detail && `— ${detail}`].filter(Boolean).join(" ");
}