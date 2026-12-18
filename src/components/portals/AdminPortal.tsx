// AdminPortal.tsx  (استبدال كامل)
"use client";

import { useState } from "react";
import {
  Activity, Award, BarChart3, BookOpen, Bus, ClipboardCheck, FileText, GraduationCap,
  Image as ImageIcon, LayoutDashboard, Megaphone, NotebookPen, Settings, Smartphone, UserCog,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import type { PublicSchoolInfo } from "@/lib/school";
import { PortalShell, type PortalNavItem } from "@/components/shared/PortalShell";
import { pulseLoading } from "@/lib/loadingBus";
import { AdminOverview } from "./admin/AdminOverview";
import { AdminStudentsSection } from "./admin/AdminStudentsSection";
import { AdminUsersSection } from "./admin/AdminUsersSection";
import { AdminAcademicsSection } from "./admin/AdminAcademicsSection";
import { AdminReportsSection } from "./admin/AdminReportsSection";
import {
  AdminAttendanceSection,
  AdminBusesSection,
  AdminDevicesSection,
  AdminExamsSection,
  AdminLogsSection,
  AdminNotesSection,
} from "./admin/AdminOpsSection";
import { AdminAnnouncementsSection } from "./admin/AdminAnnouncementsSection";
import { AdminMediaSection } from "./admin/AdminMediaSection";
import { AdminSettingsSection } from "./admin/AdminContentSection";
import { AdminHomeworkSection } from "./admin/AdminHomeworkSection";

export function AdminPortal({ school }: { school: PublicSchoolInfo }) {
  const { t, lang } = useLanguage();
  const [activeTab, setActiveTab] = useState("overview");
  const ar = lang === "ar";

  function goTo(tab: string) {
    if (tab !== activeTab) {
      const label = navItems.find((i) => i.id === tab)?.label;
      pulseLoading("fetch", label ? (ar ? `جاري فتح ${label}...` : `Opening ${label}...`) : undefined);
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0 });
  }

  const navItems: PortalNavItem[] = [
    { id: "overview", label: t.admin.nav.overview, icon: <LayoutDashboard size={18} /> },
    { id: "students", label: t.admin.nav.students, icon: <GraduationCap size={18} /> },
    { id: "users", label: t.admin.nav.users, icon: <UserCog size={18} /> },
    { id: "academics", label: t.admin.nav.academics, icon: <BookOpen size={18} /> },
    { id: "homework", label: ar ? "الواجبات" : "Homework", icon: <FileText size={18} /> },
    { id: "buses", label: t.admin.nav.buses, icon: <Bus size={18} /> },
    { id: "attendance", label: t.admin.nav.attendance, icon: <ClipboardCheck size={18} /> },
    { id: "exams", label: t.admin.nav.exams, icon: <Award size={18} /> },
    { id: "reports", label: ar ? "التقارير والنتائج" : "Reports & results", icon: <BarChart3 size={18} /> },
    { id: "notes", label: t.admin.nav.notes, icon: <NotebookPen size={18} /> },
    { id: "announcements", label: t.admin.nav.announcements, icon: <Megaphone size={18} /> },
    { id: "media", label: t.admin.nav.media, icon: <ImageIcon size={18} /> },
    { id: "devices", label: t.admin.nav.devices, icon: <Smartphone size={18} /> },
    { id: "logs", label: t.admin.nav.logs, icon: <Activity size={18} /> },
    { id: "settings", label: t.admin.nav.settings, icon: <Settings size={18} /> },
  ];

  return (
    <PortalShell
      allowedRoles={["admin"]}
      school={school}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {(user) => (
        <div>
          {activeTab === "overview" && <AdminOverview school={school} userName={user.name} onNavigate={goTo} />}
          {activeTab === "students" && <AdminStudentsSection />}
          {activeTab === "users" && <AdminUsersSection currentUserId={user.id} />}
          {activeTab === "academics" && <AdminAcademicsSection />}
          {activeTab === "homework" && <AdminHomeworkSection />}
          {activeTab === "buses" && <AdminBusesSection />}
          {activeTab === "attendance" && <AdminAttendanceSection />}
          {activeTab === "exams" && <AdminExamsSection school={school} />}
          {activeTab === "reports" && <AdminReportsSection school={school} />}
          {activeTab === "notes" && <AdminNotesSection />}
          {activeTab === "announcements" && <AdminAnnouncementsSection />}
          {activeTab === "media" && <AdminMediaSection />}
          {activeTab === "devices" && <AdminDevicesSection />}
          {activeTab === "logs" && <AdminLogsSection />}
          {activeTab === "settings" && <AdminSettingsSection />}
        </div>
      )}
    </PortalShell>
  );
}