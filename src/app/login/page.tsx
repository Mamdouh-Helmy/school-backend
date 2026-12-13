import { getPublicSchoolInfo } from "@/lib/school";
import { LoginView } from "@/components/LoginView";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const school = await getPublicSchoolInfo();
  return <LoginView school={school} />;
}
