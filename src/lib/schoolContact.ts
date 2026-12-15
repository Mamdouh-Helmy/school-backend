import type { PublicSchoolInfo } from "@/lib/school";

type Lang = "ar" | "en";

/** العنوان حسب اللغة، ولو لغة ناقصة يرجع للتانية */
export function schoolAddress(school: PublicSchoolInfo, lang: Lang): string {
  const ar = school.address?.trim() || "";
  const en = school.addressEn?.trim() || "";
  return lang === "ar" ? ar || en : en || ar;
}

/** الأرقام الموجودة فعلاً (من غير الفاضي) */
export function schoolPhones(school: PublicSchoolInfo): string[] {
  return [school.phone, school.phone2].map((p) => p?.trim() || "").filter(Boolean);
}

/** رابط tel: يقبل مسافات وشرطات في الرقم */
export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}