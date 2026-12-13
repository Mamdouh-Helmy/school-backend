import { getPublicSchoolInfo } from "@/lib/school";
import { ParentPortal } from "@/components/portals/ParentPortal";

export const dynamic = "force-dynamic";

export default async function ParentPortalPage() {
  const school = await getPublicSchoolInfo();
  return <ParentPortal school={school} />;
}
