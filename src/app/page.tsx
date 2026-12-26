import type { Metadata } from "next";
import { getPublicCampusNotices, getPublicSchoolInfo } from "@/lib/school";
import { LandingPage } from "@/components/LandingPage";
import { schoolJsonLd } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default async function HomePage() {
  const [school, notices] = await Promise.all([getPublicSchoolInfo(), getPublicCampusNotices()]);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schoolJsonLd).replace(/</g, "\\u003c") }}
      />
      <LandingPage school={school} notices={notices} />
    </>
  );
}