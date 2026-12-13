import { getPublicSchoolInfo } from "@/lib/school";
import { TeacherPortal } from "@/components/portals/TeacherPortal";

export const dynamic = "force-dynamic";

export default async function TeacherPortalPage() {
  const school = await getPublicSchoolInfo();
  return <TeacherPortal school={school} />;
}
