//API//admin/settings/route.ts
import { z } from "zod";
import { route, body, ok, safeUrl } from "@/lib/route";
import { SchoolSettings } from "@/models";
import { audit } from "@/lib/audit";

const schema = z.object({
  schoolName: z.string().min(1).max(200).optional(),
  schoolNameEn: z.string().min(1).max(200).optional(),
  logoUrl: safeUrl.nullable().optional(), // null = احذف اللوجو
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "لون غير صالح").optional(),
  academicYear: z.string().max(50).optional(),
  phone: z.string().max(30).optional(),
  address: z.string().max(300).optional(),
});

export const GET = route(["admin"], async () => {
  const settings = await SchoolSettings.findById("default").lean();
  return ok({
    settings: settings ?? {
      _id: "default",
      schoolName: "مدرسة رسالة",
      schoolNameEn: "Resala Academy",
      primaryColor: "#1d4ed8",
    },
  });
});

export const PATCH = route(["admin"], async (req, { user }) => {
  const data = await body(req, schema);

  // logoUrl = null معناها مسح الحقل نهائياً ($unset) بدل تخزين null
  const { logoUrl, ...rest } = data;
  const set = { ...rest, ...(logoUrl ? { logoUrl } : {}) };
  const update: Record<string, unknown> = {};
  if (Object.keys(set).length) update.$set = set;
  if (logoUrl === null) update.$unset = { logoUrl: 1 };

  const settings = await SchoolSettings.findOneAndUpdate(
    { _id: "default" },
    update,
    { upsert: true, returnDocument: "after" }
  ).lean();

  await audit(user.id, "settings_updated", "SchoolSettings", "default", { after: data }, req);
  return ok({ settings });
});