import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "البوابة المدرسية",
  alternates: {},
  robots: { index: false, follow: false },
};

export default function PortalLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
