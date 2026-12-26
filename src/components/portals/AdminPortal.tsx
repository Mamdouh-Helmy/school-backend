// AdminPortal.tsx  (استبدال كامل)
"use client";

import { useEffect, useState } from "react";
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

const RESTRICTED_ADMIN_TABS = new Set(["exams", "devices", "logs", "settings"]);

export function AdminPortal({ school }: { school: PublicSchoolInfo }) {
  const { t, lang } = useLanguage();
  const [activeTab, setActiveTab] = useState("overview");
  const [currentSchool, setCurrentSchool] = useState<PublicSchoolInfo>(school);
  const ar = lang === "ar";

  useEffect(() => {
    setCurrentSchool(school);
  }, [school]);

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

  function goTo(tab: string) {
    if (tab !== activeTab) {
      const label = navItems.find((i) => i.id === tab)?.label;
      pulseLoading("fetch", label ? (ar ? `جاري فتح ${label}...` : `Opening ${label}...`) : undefined);
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0 });
  }

  return (
    <PortalShell
      allowedRoles={["admin"]}
      school={currentSchool}
      navItems={(user) => (user.isSuperAdmin ? navItems : navItems.filter((i) => !RESTRICTED_ADMIN_TABS.has(i.id)))}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {(user) => {
        const isSuperAdmin = !!user.isSuperAdmin;
        const tab = !isSuperAdmin && RESTRICTED_ADMIN_TABS.has(activeTab) ? "overview" : activeTab;
        return (
          <div>
            {tab === "overview" && (
              <AdminOverview
                school={currentSchool}
                userName={user.name}
                isSuperAdmin={isSuperAdmin}
                onNavigate={(target) => {
                  if (!isSuperAdmin && RESTRICTED_ADMIN_TABS.has(target)) return;
                  goTo(target);
                }}
              />
            )}
            {tab === "students" && <AdminStudentsSection />}
            {tab === "users" && <AdminUsersSection currentUserId={user.id} currentUserIsSuperAdmin={isSuperAdmin} />}
            {tab === "academics" && <AdminAcademicsSection />}
            {tab === "homework" && <AdminHomeworkSection />}
            {tab === "buses" && <AdminBusesSection />}
            {tab === "attendance" && <AdminAttendanceSection />}
            {tab === "exams" && isSuperAdmin && <AdminExamsSection school={currentSchool} />}
            {tab === "reports" && <AdminReportsSection school={currentSchool} />}
            {tab === "notes" && <AdminNotesSection />}
            {tab === "announcements" && <AdminAnnouncementsSection />}
            {tab === "media" && <AdminMediaSection />}
            {tab === "devices" && isSuperAdmin && <AdminDevicesSection />}
            {tab === "logs" && isSuperAdmin && <AdminLogsSection />}
            {tab === "settings" && isSuperAdmin && (
              <AdminSettingsSection
                onSaved={(updated) =>
                  setCurrentSchool((prev) => ({
                    ...prev,
                    ...updated,
                    logoUrl: updated.logoUrl || undefined,
                  }))
                }
              />
            )}
          </div>
        );
      }}
    </PortalShell>
  );
}