import type { Metadata } from "next";
import {
  Amiri,
  Aref_Ruqaa,
  Cairo,
  Caveat,
  El_Messiri,
  Fraunces,
  IBM_Plex_Sans_Arabic,
  Playfair_Display,
  Plus_Jakarta_Sans,
} from "next/font/google";
import "./globals.css";
import "./portal.css";
import "./media.css";
import "./fields.css";
import { Providers } from "@/components/Providers";
import { ThemeStyle } from "@/components/ThemeStyle";
import { LocationGate } from "@/components/LocationGate";
import { getPublicSchoolInfo } from "@/lib/school";

// اقرا الإعدادات مع كل request عشان اللون مايتثبتش وقت الـ build
export const dynamic = "force-dynamic";

/* Existing fonts (still used by the portals via globals.css) */
const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
  variable: "--font-cairo",
  display: "swap",
});

const amiri = Amiri({
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  variable: "--font-amiri",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-playfair",
  display: "swap",
});

/* New landing-page fonts */
const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-fraunces",
  display: "swap",
});

const elMessiri = El_Messiri({
  subsets: ["arabic", "latin"],
  weight: ["500", "600", "700"],
  variable: "--font-elmessiri",
  display: "swap",
});

const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plexar",
  display: "swap",
});

const caveat = Caveat({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-caveat",
  display: "swap",
});

const arefRuqaa = Aref_Ruqaa({
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  variable: "--font-arefruqaa",
  display: "swap",
});

export const metadata: Metadata = {
  title: "مدرسة رسالة | Resala Academy — School Portal",
  description:
    "منصة مدرسة رسالة المتكاملة للتواصل الذكي مع أولياء الأمور، متابعة الحضور بالـ QR، ملاحظات الفصول، ونتائج الكنترول.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const school = await getPublicSchoolInfo();

  const fontVars = [cairo, amiri, jakarta, playfair, fraunces, elMessiri, plexArabic, caveat, arefRuqaa]
    .map((f) => f.variable)
    .join(" ");

  return (
    <html lang="ar" dir="rtl" className={fontVars} data-scroll-behavior="smooth">
      <body>
        <ThemeStyle color={school.primaryColor} />
        <Providers>
          {children}
          <LocationGate />
        </Providers>
      </body>
    </html>
  );
}