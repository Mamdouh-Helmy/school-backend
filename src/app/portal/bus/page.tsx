import { getPublicSchoolInfo } from "@/lib/school";
import { BusPortal } from "@/components/portals/BusPortal";

export const dynamic = "force-dynamic";

export default async function BusPortalPage() {
  const school = await getPublicSchoolInfo();
  return <BusPortal school={school} />;
}
