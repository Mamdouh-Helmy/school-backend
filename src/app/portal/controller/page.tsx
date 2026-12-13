import { getPublicSchoolInfo } from "@/lib/school";
import { ControllerPortal } from "@/components/portals/ControllerPortal";

export const dynamic = "force-dynamic";

export default async function ControllerPortalPage() {
  const school = await getPublicSchoolInfo();
  return <ControllerPortal school={school} />;
}
