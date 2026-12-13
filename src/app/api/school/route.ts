import { publicRoute, ok } from "@/lib/route";
import { SchoolSettings } from "@/models";

// Public school identity (name, logo, primaryColor) for login page & header.
export const GET = publicRoute(async () => {
  const settings = await SchoolSettings.findById("default")
    .select("schoolName schoolNameEn logoUrl primaryColor academicYear phone address")
    .lean();
  return ok({
    school: settings ?? {
      schoolName: "مدرسة رسالة",
      schoolNameEn: "Resala Academy",
      primaryColor: "#1d4ed8",
    },
  });
});
