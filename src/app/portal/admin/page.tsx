import { getPublicSchoolInfo } from "@/lib/school";
import { AdminPortal } from "@/components/portals/AdminPortal";

export const dynamic = "force-dynamic";

export default async function AdminPortalPage() {
  const school = await getPublicSchoolInfo();
  return <AdminPortal school={school} />;
}
