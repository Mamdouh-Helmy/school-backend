import type { Metadata } from "next";
import { getPublicCampusNotices, getPublicSchoolInfo } from "@/lib/school";
import { LandingPage } from "@/components/LandingPage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default async function HomePage() {
  const [school, notices] = await Promise.all([getPublicSchoolInfo(), getPublicCampusNotices()]);
  return <LandingPage school={school} notices={notices} />;
}