"use client";

import { useCallback, useEffect, useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import { AssignmentsTab } from "./academics/AssignmentsTab";
import { ClassesTab } from "./academics/ClassesTab";
import { SubjectsTab } from "./academics/SubjectsTab";
import { TimetableTab } from "./academics/TimetableTab";
import { NoticeBox, useNotice, type ClassItem, type SubjectItem, type TeacherItem } from "./academics/shared";

type Tab = "classes" | "subjects" | "assignments" | "timetable";

export function AdminAcademicsSection() {
  const { lang, t } = useLanguage();
  const ar = lang === "ar";
  const { notice, run } = useNotice();
  const [tab, setTab] = useState<Tab>("classes");
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [teachers, setTeachers] = useState<TeacherItem[]>([]);

  // القوايم المشتركة بين كل التابات
  const reload = useCallback(async () => {
    await run(async () => {
      const [c, s, u] = await Promise.all([
        apiFetch<{ items: ClassItem[] }>("/api/admin/classes"),
        apiFetch<{ items: SubjectItem[] }>("/api/admin/subjects"),
        apiFetch<{ items: TeacherItem[] }>("/api/admin/users?role=teacher&limit=100"),
      ]);
      setClasses(c.items || []);
      setSubjects(s.items || []);
      setTeachers(u.items || []);
    });
  }, [run]);

  useEffect(() => {
    reload();
  }, [reload]);

  const tabs: { id: Tab; label: string }[] = [
    { id: "classes", label: t.admin.academics.classesTitle },
    { id: "subjects", label: t.admin.academics.subjectsTitle },
    { id: "assignments", label: t.admin.academics.assignmentsTitle },
    { id: "timetable", label: t.admin.academics.timetableTitle },
  ];

  return (
    <div>
      <NoticeBox notice={notice} />
      <div className="filters-row" role="tablist" style={{ marginBottom: "1rem", flexWrap: "wrap" }}>
        {tabs.map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={tab === x.id}
            className={tab === x.id ? "btn-pill-blue" : "btn-outline"}
            onClick={() => setTab(x.id)}
          >
            {x.label}
          </button>
        ))}
      </div>

      {tab === "classes" && <ClassesTab classes={classes} reload={reload} />}
      {tab === "subjects" && <SubjectsTab subjects={subjects} reload={reload} />}
      {tab === "assignments" && <AssignmentsTab classes={classes} subjects={subjects} teachers={teachers} />}
      {tab === "timetable" && <TimetableTab classes={classes} ar={ar} />}
    </div>
  );
}
