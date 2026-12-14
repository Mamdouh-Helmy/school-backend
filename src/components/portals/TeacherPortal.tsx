"use client";

import { useEffect, useState, useCallback, type FormEvent, type ReactNode } from "react";
import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  ClipboardCheck,
  Edit3,
  EyeOff,
  FileText,
  Flag,
  GraduationCap,
  History,
  Image as ImageIcon,
  Megaphone,
  NotebookPen,
  Phone,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch, formatDate, formatDateTime, type AuthSessionUser } from "@/lib/api";
import type { PublicSchoolInfo } from "@/lib/school";
import { PortalShell, type PortalNavItem } from "@/components/shared/PortalShell";
import { AnnouncementsView } from "@/components/shared/AnnouncementsView";
import { MediaGalleryView } from "@/components/shared/MediaGalleryView";
import { FileUploader } from "@/components/shared/FileUploader";
import { Select } from "@/components/shared/Select";
import { HomeworkSubmissionsPanel } from "@/components/shared/HomeworkSubmissionsPanel";

interface TeacherAssignmentItem {
  _id: string;
  schoolClass: { _id: string; name: string; grade: string; year: string };
  subject: { _id: string; name: string };
}

interface ClassStudent {
  _id: string;
  fullName: string;
  studentCode: string;
  guardianName?: string;
  guardianPhone?: string;
}

type NoteType = "academic" | "behavioral" | "positive" | "follow_up";

interface TeacherNoteItem {
  _id: string;
  type: NoteType;
  content: string;
  visibleToParent: boolean;
  createdAt: string;
  teacher?: { _id: string; name: string };
  history?: {
    type?: string;
    content?: string;
    visibleToParent?: boolean;
    editedAt?: string;
  }[];
}

interface TeacherHomeworkItem {
  _id: string;
  title: string;
  description?: string;
  dueDate?: string;
  createdAt: string;
  maxScore?: number | null;
  submittedCount?: number;
  gradedCount?: number;
  studentsCount?: number;
  schoolClass?: { _id: string; name: string };
  subject?: { _id: string; name: string };
  attachments?: { title: string; url: string }[];
}

const NOTE_ORDER: NoteType[] = ["positive", "academic", "behavioral", "follow_up"];
const NOTE_ICON: Record<NoteType, ReactNode> = {
  positive: <Sparkles size={16} />,
  academic: <GraduationCap size={16} />,
  behavioral: <AlertTriangle size={16} />,
  follow_up: <Flag size={16} />,
};

/* حالة الموعد النهائي للواجب: متأخر / النهارده / قريب / في الميعاد */
function dueInfo(dueDate: string | undefined, ar: boolean) {
  if (!dueDate) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(`${dueDate.slice(0, 10)}T00:00:00`);
  const diff = Math.round((due.getTime() - today.getTime()) / 86_400_000);
  if (diff < 0) return { state: "is-late", label: ar ? `متأخر ${-diff} يوم` : `${-diff}d overdue` };
  if (diff === 0) return { state: "is-today", label: ar ? "النهارده" : "Due today" };
  if (diff <= 3) return { state: "is-soon", label: ar ? `باقي ${diff} يوم` : `${diff}d left` };
  return { state: "is-ok", label: ar ? `باقي ${diff} يوم` : `${diff}d left` };
}

export function TeacherPortal({ school }: { school: PublicSchoolInfo }) {
  const { lang, t } = useLanguage();
  const ar = lang === "ar";
  const [activeTab, setActiveTab] = useState("classes");

  const [assignments, setAssignments] = useState<TeacherAssignmentItem[]>([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [students, setStudents] = useState<ClassStudent[]>([]);
  const [studentQuery, setStudentQuery] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<ClassStudent | null>(null);

  const [notes, setNotes] = useState<TeacherNoteItem[]>([]);
  const [noteType, setNoteType] = useState<NoteType>("positive");
  const [noteContent, setNoteContent] = useState("");
  const [noteVisible, setNoteVisible] = useState(true);
  const [editingNote, setEditingNote] = useState<TeacherNoteItem | null>(null);

  const [homeworkList, setHomeworkList] = useState<TeacherHomeworkItem[]>([]);
  const [hwFilter, setHwFilter] = useState<"all" | "grading">("all");
  const [hwDrawer, setHwDrawer] = useState(false);
  const [hwSubjectId, setHwSubjectId] = useState("");
  const [hwTitle, setHwTitle] = useState("");
  const [hwDesc, setHwDesc] = useState("");
  const [hwDueDate, setHwDueDate] = useState("");
  const [hwMaxScore, setHwMaxScore] = useState("");
  const [hwAttachments, setHwAttachments] = useState<{ title: string; url: string }[]>([]);
  const [editingHw, setEditingHw] = useState<TeacherHomeworkItem | null>(null);
  const [openHw, setOpenHw] = useState<string | null>(null);

  // Media upload state
  const [albumTitle, setAlbumTitle] = useState("");
  const [albumSection, setAlbumSection] = useState("");
  const [mediaKind, setMediaKind] = useState<"image" | "video" | "document">("image");
  const [mediaTitle, setMediaTitle] = useState("");
  const [mediaSection, setMediaSection] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [mediaKey, setMediaKey] = useState("");
  const [galleryRefresh, setGalleryRefresh] = useState(0);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const fail = useCallback(
    (err: unknown) => setError(err instanceof Error ? err.message : t.common.errorGeneric),
    [t.common.errorGeneric]
  );

  /* ------------------------------ data loading ------------------------------ */

  const loadClasses = useCallback(async () => {
    try {
      const data = await apiFetch<{ items: TeacherAssignmentItem[] }>("/api/teacher/classes");
      const items = data.items || [];
      setAssignments(items);
      if (items.length > 0) {
        setSelectedClassId((p) => p || items[0].schoolClass._id);
        setHwSubjectId((p) => p || items[0].subject._id);
      }
    } catch (err) {
      fail(err);
    }
  }, [fail]);

  const loadStudents = useCallback(async () => {
    if (!selectedClassId) return;
    try {
      const qs = studentQuery.trim() ? `?q=${encodeURIComponent(studentQuery.trim())}` : "";
      const data = await apiFetch<{ items: ClassStudent[] }>(`/api/teacher/classes/${selectedClassId}/students${qs}`);
      setStudents(data.items || []);
    } catch (err) {
      fail(err);
    }
  }, [selectedClassId, studentQuery, fail]);

  const loadHomework = useCallback(async () => {
    try {
      const qs = selectedClassId ? `?schoolClass=${selectedClassId}` : "";
      const data = await apiFetch<{ items: TeacherHomeworkItem[] }>(`/api/teacher/homework${qs}`);
      setHomeworkList(data.items || []);
    } catch (err) {
      fail(err);
    }
  }, [selectedClassId, fail]);

  const loadNotesForStudent = useCallback(
    async (studentId: string) => {
      try {
        const data = await apiFetch<{ items: TeacherNoteItem[] }>(`/api/teacher/notes?student=${studentId}`);
        setNotes(data.items || []);
      } catch (err) {
        fail(err);
      }
    },
    [fail]
  );

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  useEffect(() => {
    loadStudents();
    loadHomework();
  }, [loadStudents, loadHomework]);

  useEffect(() => {
    if (selectedStudent) loadNotesForStudent(selectedStudent._id);
    else setNotes([]);
  }, [selectedStudent, loadNotesForStudent]);

  // Escape يقفل درج الواجب
  useEffect(() => {
    if (!hwDrawer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDrawer();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hwDrawer]);

  const uniqueClasses = Array.from(new Map(assignments.map((a) => [a.schoolClass._id, a.schoolClass])).values());
  const subjectsForClass = assignments.filter((a) => a.schoolClass._id === selectedClassId).map((a) => a.subject);
  const currentClass = uniqueClasses.find((c) => c._id === selectedClassId);

  const toGradeTotal = homeworkList.reduce((s, h) => s + Math.max(0, (h.submittedCount ?? 0) - (h.gradedCount ?? 0)), 0);
  const openHwCount = homeworkList.filter((h) => dueInfo(h.dueDate, ar)?.state !== "is-late").length;
  const visibleHomework =
    hwFilter === "grading" ? homeworkList.filter((h) => (h.submittedCount ?? 0) - (h.gradedCount ?? 0) > 0) : homeworkList;

  function selectClass(id: string) {
    setSelectedClassId(id);
    setSelectedStudent(null);
    setEditingNote(null);
    setOpenHw(null);
    setStudentQuery("");
    setHwSubjectId(assignments.find((a) => a.schoolClass._id === id)?.subject._id ?? "");
  }

  /* -------------------------------- actions -------------------------------- */

  function resetNoteForm() {
    setEditingNote(null);
    setNoteContent("");
    setNoteVisible(true);
  }

  function resetHwForm() {
    setEditingHw(null);
    setHwTitle("");
    setHwDesc("");
    setHwDueDate("");
    setHwMaxScore("");
    setHwAttachments([]);
  }

  function closeDrawer() {
    resetHwForm();
    setHwDrawer(false);
  }

  function openCreateHw() {
    resetHwForm();
    setHwDrawer(true);
  }

  function openEditHw(hw: TeacherHomeworkItem) {
    setEditingHw(hw);
    setHwTitle(hw.title);
    setHwDesc(hw.description ?? "");
    setHwDueDate(hw.dueDate ? hw.dueDate.slice(0, 10) : "");
    setHwMaxScore(hw.maxScore != null ? String(hw.maxScore) : "");
    setHwAttachments(hw.attachments ?? []);
    setHwDrawer(true);
  }

  async function handleNoteSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selectedStudent) return;
    setError(null);
    setSuccess(null);
    try {
      if (editingNote) {
        await apiFetch(`/api/teacher/notes/${editingNote._id}`, {
          method: "PATCH",
          body: JSON.stringify({ type: noteType, content: noteContent, visibleToParent: noteVisible }),
        });
      } else {
        await apiFetch("/api/teacher/notes", {
          method: "POST",
          body: JSON.stringify({
            student: selectedStudent._id,
            type: noteType,
            content: noteContent,
            visibleToParent: noteVisible,
          }),
        });
      }
      resetNoteForm();
      setSuccess(t.common.successSaved);
      await loadNotesForStudent(selectedStudent._id);
    } catch (err) {
      fail(err);
    }
  }

  async function handleHomeworkSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const maxScore = hwMaxScore.trim() ? Number(hwMaxScore) : null;
    if (maxScore !== null && (!Number.isFinite(maxScore) || maxScore <= 0)) {
      setError(ar ? "الدرجة النهائية لازم تكون رقم أكبر من صفر" : "Max score must be a positive number");
      return;
    }

    try {
      if (editingHw) {
        await apiFetch(`/api/teacher/homework/${editingHw._id}`, {
          method: "PATCH",
          body: JSON.stringify({
            title: hwTitle,
            description: hwDesc || undefined,
            dueDate: hwDueDate || null,
            maxScore, // null = مسح الدرجة النهائية
            attachments: hwAttachments,
          }),
        });
      } else {
        await apiFetch("/api/teacher/homework", {
          method: "POST",
          body: JSON.stringify({
            schoolClass: selectedClassId,
            subject: hwSubjectId,
            title: hwTitle,
            description: hwDesc || undefined,
            dueDate: hwDueDate || undefined,
            maxScore: maxScore ?? undefined,
            attachments: hwAttachments,
          }),
        });
      }
      closeDrawer();
      setSuccess(t.common.successSaved);
      await loadHomework();
    } catch (err) {
      fail(err);
    }
  }

  async function deleteHomework(hw: TeacherHomeworkItem) {
    const extra = hw.submittedCount
      ? `\n${ar ? `فيه ${hw.submittedCount} تسليم هيتمسحوا معاه.` : `${hw.submittedCount} submissions will be deleted too.`}`
      : "";
    if (!window.confirm(`${t.common.confirmDelete}\n${hw.title}${extra}`)) return;
    setError(null);
    try {
      await apiFetch(`/api/teacher/homework/${hw._id}`, { method: "DELETE" });
      if (editingHw?._id === hw._id) closeDrawer();
      if (openHw === hw._id) setOpenHw(null);
      await loadHomework();
    } catch (err) {
      fail(err);
    }
  }

  async function handleCreateAlbum(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      await apiFetch("/api/albums", {
        method: "POST",
        body: JSON.stringify({ title: albumTitle, section: albumSection || undefined }),
      });
      setAlbumTitle("");
      setAlbumSection("");
      setSuccess(t.common.successSaved);
      setGalleryRefresh((n) => n + 1);
    } catch (err) {
      fail(err);
    }
  }

  async function handlePublishMedia(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      await apiFetch("/api/media", {
        method: "POST",
        body: JSON.stringify({
          kind: mediaKind,
          title: mediaTitle || undefined,
          section: mediaSection || undefined,
          url: mediaUrl,
          ...(mediaKey && { storageKey: mediaKey }),
        }),
      });
      setMediaTitle("");
      setMediaUrl("");
      setMediaKey("");
      setSuccess(t.common.successSaved);
      setGalleryRefresh((n) => n + 1);
    } catch (err) {
      fail(err);
    }
  }

  const navItems: PortalNavItem[] = [
    { id: "classes", label: t.teacher.nav.classes, icon: <Users size={18} /> },
    { id: "notes", label: t.teacher.nav.notes, icon: <NotebookPen size={18} /> },
    { id: "homework", label: t.teacher.nav.homework, icon: <BookOpen size={18} /> },
    { id: "media", label: t.teacher.nav.media, icon: <ImageIcon size={18} /> },
    { id: "announcements", label: t.teacher.nav.announcements, icon: <Megaphone size={18} /> },
  ];

  return (
    <PortalShell
      allowedRoles={["teacher"]}
      school={school}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {(user: AuthSessionUser) => {
        const canUploadMedia = user.permissions.includes("media:upload") || user.permissions.includes("materials:upload");
        const canCreateAlbum = user.permissions.includes("media:upload");
        const firstName = user.name.split(" ")[0];
        const showClassArea = activeTab === "classes" || activeTab === "notes" || activeTab === "homework";

        return (
          <div className="nx-page">
            {error && <div className="alert-box alert-box--error" role="alert">{error}</div>}
            {success && <div className="alert-box alert-box--success" role="status">{success}</div>}

            {/* ------------------------------ Hero ------------------------------ */}
            {activeTab === "classes" && (
              <section className="nx-hero">
                <div className="nx-hero-text">
                  <small>{ar ? "بوابة المدرس" : "Teacher portal"}</small>
                  <h2>{ar ? `أهلاً يا ${firstName} 👋` : `Welcome, ${firstName} 👋`}</h2>
                  <p>
                    {currentClass
                      ? ar
                        ? `النهارده شغال على ${currentClass.grade} · ${currentClass.name}`
                        : `Working on ${currentClass.grade} · ${currentClass.name}`
                      : ar
                        ? "اختار فصل عشان تبدأ"
                        : "Pick a class to start"}
                  </p>
                </div>
                <div className="nx-hero-stats">
                  <div className="nx-stat">
                    <b>{uniqueClasses.length}</b>
                    <span>{ar ? "فصل" : "Classes"}</span>
                  </div>
                  <div className="nx-stat">
                    <b>{students.length}</b>
                    <span>{ar ? "طالب في الفصل" : "Students"}</span>
                  </div>
                  <button type="button" className="nx-stat is-btn" onClick={() => setActiveTab("homework")}>
                    <b>{openHwCount}</b>
                    <span>{ar ? "واجب مفتوح" : "Open homework"}</span>
                  </button>
                  <button
                    type="button"
                    className={`nx-stat is-btn ${toGradeTotal > 0 ? "is-hot" : ""}`}
                    onClick={() => {
                      setHwFilter("grading");
                      setActiveTab("homework");
                    }}
                  >
                    <b>{toGradeTotal}</b>
                    <span>{ar ? "تسليم محتاج تصحيح" : "To grade"}</span>
                  </button>
                </div>
              </section>
            )}

            {/* --------------------------- Class strip --------------------------- */}
            {showClassArea && (
              <section aria-label={t.teacher.myClasses}>
                {uniqueClasses.length === 0 ? (
                  <div className="empty-state">{t.common.noData}</div>
                ) : (
                  <div className="nx-classes">
                    {uniqueClasses.map((cls) => {
                      const active = selectedClassId === cls._id;
                      const subs = assignments.filter((a) => a.schoolClass._id === cls._id).map((a) => a.subject.name);
                      return (
                        <button
                          key={cls._id}
                          type="button"
                          className={`nx-class ${active ? "is-active" : ""}`}
                          aria-pressed={active}
                          onClick={() => selectClass(cls._id)}
                        >
                          <small>{cls.grade}</small>
                          <b>{cls.name}</b>
                          <span>{subs.join(" · ")}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* ------------------------------ Classes ------------------------------ */}
            {activeTab === "classes" && (
              <section>
                <div className="nx-sec-head">
                  <h2 className="panel-title">
                    {t.teacher.studentsInClass} <span className="nx-count">{students.length}</span>
                  </h2>
                  <label className="nx-search">
                    <Search size={16} aria-hidden="true" />
                    <input
                      type="search"
                      placeholder={t.teacher.searchStudent}
                      aria-label={t.teacher.searchStudent}
                      value={studentQuery}
                      onChange={(e) => setStudentQuery(e.target.value)}
                    />
                  </label>
                </div>

                {students.length === 0 ? (
                  <div className="empty-state">{t.common.noData}</div>
                ) : (
                  <div className="nx-stu-grid">
                    {students.map((st, i) => (
                      <article key={st._id} className="nx-stu">
                        <span className={`nx-av nx-av-${i % 5}`} aria-hidden="true">{Array.from(st.fullName)[0]}</span>
                        <div className="nx-stu-body">
                          <strong>{st.fullName}</strong>
                          <span className="code-chip">{st.studentCode}</span>
                          {(st.guardianName || st.guardianPhone) && (
                            <div className="nx-stu-guardian">
                              {st.guardianName && <span>{st.guardianName}</span>}
                              {st.guardianPhone && (
                                <a href={`tel:${st.guardianPhone}`} dir="ltr">
                                  <Phone size={12} /> {st.guardianPhone}
                                </a>
                              )}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          className="nx-stu-add"
                          title={t.teacher.addNote}
                          aria-label={`${t.teacher.addNote}: ${st.fullName}`}
                          onClick={() => {
                            setSelectedStudent(st);
                            resetNoteForm();
                            setActiveTab("notes");
                            window.scrollTo({ top: 0 });
                          }}
                        >
                          <NotebookPen size={16} />
                        </button>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* ------------------------------- Notes ------------------------------- */}
            {activeTab === "notes" && (
              <div className="split-layout">
                <div className="panel-card nx-composer">
                  <h2 className="panel-title" style={{ marginBottom: "1rem" }}>
                    {editingNote ? t.teacher.editNote : t.teacher.addNote}
                  </h2>

                  <div className="form-field">
                    <label className="form-label">{t.teacher.studentsInClass}</label>
                    <Select
                      className="form-select"
                      value={selectedStudent?._id ?? ""}
                      onChange={(e) => {
                        setSelectedStudent(students.find((s) => s._id === e.target.value) || null);
                        resetNoteForm();
                      }}
                    >
                      <option value="">-- {t.teacher.studentsInClass} --</option>
                      {students.map((s) => (
                        <option key={s._id} value={s._id}>
                          {s.fullName} ({s.studentCode})
                        </option>
                      ))}
                    </Select>
                  </div>

                  {selectedStudent ? (
                    <form onSubmit={handleNoteSubmit}>
                      <div className="form-field">
                        <span className="form-label">{t.teacher.noteType}</span>
                        <div className="nx-types" role="radiogroup" aria-label={t.teacher.noteType}>
                          {NOTE_ORDER.map((ty) => (
                            <button
                              key={ty}
                              type="button"
                              role="radio"
                              aria-checked={noteType === ty}
                              className={`nx-type is-${ty} ${noteType === ty ? "is-active" : ""}`}
                              onClick={() => setNoteType(ty)}
                            >
                              {NOTE_ICON[ty]}
                              <span>{t.common.noteTypeLabels[ty]}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="form-field">
                        <label className="form-label" htmlFor="note-content">{t.teacher.noteContent}</label>
                        <textarea
                          id="note-content"
                          rows={5}
                          required
                          className="form-textarea"
                          value={noteContent}
                          onChange={(e) => setNoteContent(e.target.value)}
                        />
                      </div>

                      <label className="nx-toggle">
                        <input type="checkbox" checked={noteVisible} onChange={(e) => setNoteVisible(e.target.checked)} />
                        <i aria-hidden="true" />
                        <span>{t.teacher.visibleToParent}</span>
                      </label>

                      <div className="form-actions">
                        <button type="submit" className="btn-pill-blue">
                          <Plus size={16} />
                          <span>{editingNote ? t.common.save : t.teacher.addNote}</span>
                        </button>
                        {editingNote && (
                          <button type="button" className="btn-outline" onClick={resetNoteForm}>
                            {t.common.cancel}
                          </button>
                        )}
                      </div>
                    </form>
                  ) : (
                    <div className="empty-state">{ar ? "اختار طالب عشان تضيف ملاحظة." : "Pick a student to add a note."}</div>
                  )}
                </div>

                <div className="panel-card">
                  <h2 className="panel-title" style={{ marginBottom: "1.1rem" }}>
                    {selectedStudent ? selectedStudent.fullName : t.teacher.nav.notes}
                  </h2>

                  {!selectedStudent ? (
                    <div className="empty-state">{t.teacher.studentsInClass}</div>
                  ) : notes.length === 0 ? (
                    <div className="empty-state">{t.common.noData}</div>
                  ) : (
                    <ol className="nx-tl">
                      {notes.map((n) => (
                        <li key={n._id} className={`is-${n.type}`}>
                          <span className="nx-tl-pin" aria-hidden="true">{NOTE_ICON[n.type]}</span>
                          <article className="nx-note">
                            <div className="nx-note-top">
                              <span className={`nx-note-type is-${n.type}`}>{t.common.noteTypeLabels[n.type] ?? n.type}</span>
                              <div className="row-actions">
                                {!n.visibleToParent && (
                                  <span className="badge badge-slate" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                    <EyeOff size={12} /> {ar ? "خاصة" : "Private"}
                                  </span>
                                )}
                                {n.teacher?._id === user.id && (
                                  <button
                                    type="button"
                                    className="btn-outline btn-chip"
                                    onClick={() => {
                                      setEditingNote(n);
                                      setNoteType(n.type);
                                      setNoteContent(n.content);
                                      setNoteVisible(n.visibleToParent);
                                      window.scrollTo({ top: 0, behavior: "smooth" });
                                    }}
                                  >
                                    <Edit3 size={12} />
                                    <span>{t.common.edit}</span>
                                  </button>
                                )}
                              </div>
                            </div>
                            <p>{n.content}</p>
                            <small>
                              {n.teacher?.name} · {formatDateTime(n.createdAt, lang)}
                            </small>

                            {n.history && n.history.length > 0 && (
                              <details className="nx-hist">
                                <summary>
                                  <History size={13} /> {t.teacher.editHistory} ({n.history.length})
                                </summary>
                                <div>
                                  {n.history.map((h, i) => (
                                    <div key={i}>
                                      <div style={{ overflowWrap: "anywhere" }}>{h.content}</div>
                                      {h.editedAt && <small>{formatDateTime(h.editedAt, lang)}</small>}
                                    </div>
                                  ))}
                                </div>
                              </details>
                            )}
                          </article>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </div>
            )}

            {/* ------------------------------ Homework ----------------------------- */}
            {activeTab === "homework" && (
              <>
                <div className="nx-sec-head">
                  <div className="nx-seg" role="tablist">
                    <button type="button" role="tab" aria-selected={hwFilter === "all"} className={hwFilter === "all" ? "is-active" : ""} onClick={() => setHwFilter("all")}>
                      {ar ? "الكل" : "All"} ({homeworkList.length})
                    </button>
                    <button type="button" role="tab" aria-selected={hwFilter === "grading"} className={hwFilter === "grading" ? "is-active" : ""} onClick={() => setHwFilter("grading")}>
                      {ar ? "محتاج تصحيح" : "To grade"} ({toGradeTotal})
                    </button>
                  </div>
                  <button type="button" className="btn-pill-blue" onClick={openCreateHw}>
                    <Plus size={16} />
                    <span>{t.teacher.createHomework}</span>
                  </button>
                </div>

                {visibleHomework.length === 0 ? (
                  <div className="empty-state">{t.common.noData}</div>
                ) : (
                  <div className="nx-hw-grid">
                    {visibleHomework.map((hw) => {
                      const due = dueInfo(hw.dueDate, ar);
                      const total = hw.studentsCount ?? 0;
                      const submitted = hw.submittedCount ?? 0;
                      const graded = hw.gradedCount ?? 0;
                      const pctGraded = total ? (graded / total) * 100 : 0;
                      const pctSubmitted = total ? ((submitted - graded) / total) * 100 : 0;
                      return (
                        <article key={hw._id} className={`nx-hw ${due?.state ?? ""} ${openHw === hw._id ? "is-open" : ""}`}>
                          <div className="nx-hw-top">
                            <span className="nx-hw-tag">{hw.subject?.name}</span>
                            {due && hw.dueDate && (
                              <span className={`pp-due ${due.state}`}>
                                <CalendarClock size={13} /> {formatDate(hw.dueDate, lang)} · {due.label}
                              </span>
                            )}
                          </div>

                          <h3>{hw.title}</h3>
                          {hw.description && <p>{hw.description}</p>}

                          {hw.attachments && hw.attachments.length > 0 && (
                            <div className="attachment-row">
                              {hw.attachments.map((att, i) => (
                                <a key={i} href={att.url} target="_blank" rel="noreferrer" className="attachment-chip">
                                  <FileText size={12} /> {att.title}
                                </a>
                              ))}
                            </div>
                          )}

                          <div className="nx-prog" role="img" aria-label={`${submitted}/${total}`}>
                            <div className="nx-prog-bar">
                              <i className="is-graded" style={{ width: `${pctGraded}%` }} />
                              <i className="is-sub" style={{ width: `${pctSubmitted}%` }} />
                            </div>
                            <div className="nx-prog-legend">
                              <span><i className="is-sub" />{ar ? `سلّم ${submitted} من ${total}` : `${submitted} of ${total} submitted`}</span>
                              <span><i className="is-graded" />{ar ? `اتصحح ${graded}` : `${graded} graded`}</span>
                              {hw.maxScore != null && <b>{ar ? "من" : "/"} {hw.maxScore}</b>}
                            </div>
                          </div>

                          <div className="nx-hw-actions">
                            <button
                              type="button"
                              className="btn-pill-blue btn-chip"
                              onClick={() => {
                                setOpenHw(hw._id);
                                setTimeout(() => document.getElementById("hw-submissions")?.scrollIntoView({ behavior: "smooth" }), 50);
                              }}
                            >
                              <ClipboardCheck size={14} />
                              <span>{ar ? "التسليمات والتصحيح" : "Submissions"}</span>
                            </button>
                            <button type="button" className="btn-outline btn-chip" onClick={() => openEditHw(hw)}>
                              <Edit3 size={13} />
                              <span>{t.common.edit}</span>
                            </button>
                            <button
                              type="button"
                              className="btn-danger-soft btn-icon-sq"
                              title={t.common.delete}
                              aria-label={t.common.delete}
                              onClick={() => deleteHomework(hw)}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}

                {openHw && (
                  <div id="hw-submissions" style={{ marginTop: "1.25rem" }}>
                    <HomeworkSubmissionsPanel
                      key={openHw}
                      homeworkId={openHw}
                      base="/api/teacher"
                      onClose={() => {
                        setOpenHw(null);
                        loadHomework(); // نحدّث العدادات بعد التصحيح
                      }}
                    />
                  </div>
                )}

                {/* --------- Drawer: إنشاء / تعديل واجب --------- */}
                {hwDrawer && (
                  <div className="nx-drawer-back" onMouseDown={(e) => e.target === e.currentTarget && closeDrawer()}>
                    <aside className="nx-drawer" role="dialog" aria-modal="true" aria-labelledby="hw-drawer-title">
                      <div className="modal-head">
                        <h2 id="hw-drawer-title" className="modal-title">
                          {editingHw ? t.teacher.editHomework : t.teacher.createHomework}
                        </h2>
                        <button type="button" className="modal-close" onClick={closeDrawer} aria-label={t.common.close}>
                          <X size={20} />
                        </button>
                      </div>

                      <form onSubmit={handleHomeworkSubmit}>
                        {!editingHw && (
                          <div className="form-field">
                            <label className="form-label">{t.parent.subject}</label>
                            <Select className="form-select" required value={hwSubjectId} onChange={(e) => setHwSubjectId(e.target.value)}>
                              {subjectsForClass.map((s) => (
                                <option key={s._id} value={s._id}>{s.name}</option>
                              ))}
                            </Select>
                          </div>
                        )}

                        <div className="form-field">
                          <label className="form-label" htmlFor="hw-title">{t.teacher.hwTitle}</label>
                          <input id="hw-title" type="text" required autoFocus className="form-input" value={hwTitle} onChange={(e) => setHwTitle(e.target.value)} />
                        </div>

                        <div className="form-field">
                          <label className="form-label" htmlFor="hw-desc">{t.teacher.hwDesc}</label>
                          <textarea id="hw-desc" rows={4} className="form-textarea" value={hwDesc} onChange={(e) => setHwDesc(e.target.value)} />
                        </div>

                        <div className="form-grid-2">
                          <div className="form-field">
                            <label className="form-label" htmlFor="hw-due">{t.teacher.hwDueDate}</label>
                            <input id="hw-due" type="date" className="form-input" value={hwDueDate} onChange={(e) => setHwDueDate(e.target.value)} />
                          </div>
                          <div className="form-field">
                            <label className="form-label" htmlFor="hw-max">
                              {ar ? "الدرجة النهائية (اختياري)" : "Max score (optional)"}
                            </label>
                            <input
                              id="hw-max"
                              type="number"
                              inputMode="decimal"
                              min={1}
                              step="0.5"
                              className="form-input"
                              value={hwMaxScore}
                              onChange={(e) => setHwMaxScore(e.target.value)}
                            />
                          </div>
                        </div>

                        {canUploadMedia && (
                          <div className="form-field">
                            <label className="form-label">{t.parent.attachments}</label>
                            <FileUploader
                              onUploaded={(res) => setHwAttachments((prev) => [...prev, { title: res.originalName, url: res.url }])}
                            />
                            {hwAttachments.length > 0 && (
                              <div className="attachment-row" style={{ marginTop: "0.5rem" }}>
                                {hwAttachments.map((att, i) => (
                                  <span key={i} className="attachment-chip">
                                    <FileText size={12} /> {att.title}
                                    <button
                                      type="button"
                                      aria-label={t.common.delete}
                                      onClick={() => setHwAttachments((prev) => prev.filter((_, idx) => idx !== i))}
                                      style={{ border: "none", background: "transparent", cursor: "pointer", padding: 0 }}
                                    >
                                      <X size={12} />
                                    </button>
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        <div className="form-actions">
                          <button type="submit" className="btn-pill-blue">
                            <Plus size={16} />
                            <span>{editingHw ? t.common.save : t.teacher.createHomework}</span>
                          </button>
                          <button type="button" className="btn-outline" onClick={closeDrawer}>
                            {t.common.cancel}
                          </button>
                        </div>
                      </form>
                    </aside>
                  </div>
                )}
              </>
            )}

            {/* ------------------------------- Media ------------------------------- */}
            {activeTab === "media" && (
              <div>
                {!canUploadMedia ? (
                  <div className="alert-box alert-box--info">{t.teacher.noMediaPerm}</div>
                ) : (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))", gap: "1.25rem", alignItems: "start", marginBottom: "1.25rem" }}>
                    {canCreateAlbum && (
                      <div className="panel-card" style={{ marginBottom: 0 }}>
                        <h3 className="panel-title" style={{ marginBottom: "0.9rem" }}>{t.admin.media.createAlbum}</h3>
                        <form onSubmit={handleCreateAlbum}>
                          <div className="form-field">
                            <label className="form-label" htmlFor="alb-title">{t.admin.media.albumTitle}</label>
                            <input id="alb-title" type="text" required className="form-input" value={albumTitle} onChange={(e) => setAlbumTitle(e.target.value)} />
                          </div>
                          <div className="form-field">
                            <label className="form-label" htmlFor="alb-section">{t.admin.media.section}</label>
                            <input id="alb-section" type="text" className="form-input" value={albumSection} onChange={(e) => setAlbumSection(e.target.value)} />
                          </div>
                          <div className="form-actions">
                            <button type="submit" className="btn-pill-blue">
                              <Plus size={16} />
                              <span>{t.common.create}</span>
                            </button>
                          </div>
                        </form>
                      </div>
                    )}

                    <div className="panel-card" style={{ marginBottom: 0 }}>
                      <h3 className="panel-title" style={{ marginBottom: "0.9rem" }}>{t.admin.media.uploadMedia}</h3>
                      <form onSubmit={handlePublishMedia}>
                        <div className="form-field">
                          <label className="form-label">{t.admin.media.kind}</label>
                          <Select className="form-select" value={mediaKind} onChange={(e) => setMediaKind(e.target.value as typeof mediaKind)}>
                            <option value="image">{t.admin.media.image}</option>
                            <option value="video">{t.admin.media.video}</option>
                            <option value="document">{t.admin.media.document}</option>
                          </Select>
                        </div>
                        <div className="form-grid-2">
                          <div className="form-field">
                            <label className="form-label" htmlFor="med-title">{t.admin.media.mediaTitle}</label>
                            <input id="med-title" type="text" className="form-input" value={mediaTitle} onChange={(e) => setMediaTitle(e.target.value)} />
                          </div>
                          <div className="form-field">
                            <label className="form-label" htmlFor="med-section">{t.admin.media.section}</label>
                            <input id="med-section" type="text" className="form-input" value={mediaSection} onChange={(e) => setMediaSection(e.target.value)} />
                          </div>
                        </div>
                        <div className="form-field">
                          <FileUploader
                            kind={mediaKind}
                            onUploaded={(res) => {
                              setMediaUrl(res.url);
                              setMediaKey(res.key);
                              if (!mediaTitle) setMediaTitle(res.originalName);
                            }}
                          />
                        </div>
                        {mediaUrl && (
                          <div className="alert-box alert-box--success" style={{ padding: "0.55rem 0.8rem" }} dir="ltr">
                            {mediaUrl}
                          </div>
                        )}
                        <div className="form-actions">
                          <button type="submit" disabled={!mediaUrl} className="btn-pill-blue">
                            {t.common.save}
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>
                )}

                <MediaGalleryView key={galleryRefresh} />
              </div>
            )}

            {activeTab === "announcements" && <AnnouncementsView />}
          </div>
        );
      }}
    </PortalShell>
  );
}