"use client";

import { useEffect, useState, useCallback, type FormEvent } from "react";
import {
  BookOpen,
  CalendarClock,
  Edit3,
  EyeOff,
  FileText,
  History,
  Image as ImageIcon,
  Megaphone,
  NotebookPen,
  Plus,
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
  schoolClass?: { _id: string; name: string };
  subject?: { _id: string; name: string };
  attachments?: { title: string; url: string }[];
}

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
  const [hwSubjectId, setHwSubjectId] = useState("");
  const [hwTitle, setHwTitle] = useState("");
  const [hwDesc, setHwDesc] = useState("");
  const [hwDueDate, setHwDueDate] = useState("");
  const [hwAttachments, setHwAttachments] = useState<{ title: string; url: string }[]>([]);
  const [editingHw, setEditingHw] = useState<TeacherHomeworkItem | null>(null);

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
      // قيم افتراضية من غير ما تبقى dependencies (عشان ما يحصلش إعادة تحميل مع كل اختيار)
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

  const uniqueClasses = Array.from(new Map(assignments.map((a) => [a.schoolClass._id, a.schoolClass])).values());
  const subjectsForClass = assignments.filter((a) => a.schoolClass._id === selectedClassId).map((a) => a.subject);

  function selectClass(id: string) {
    setSelectedClassId(id);
    setSelectedStudent(null);
    setEditingNote(null);
    setEditingHw(null);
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
    setHwAttachments([]);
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
    try {
      if (editingHw) {
        await apiFetch(`/api/teacher/homework/${editingHw._id}`, {
          method: "PATCH",
          body: JSON.stringify({
            title: hwTitle,
            description: hwDesc || undefined,
            dueDate: hwDueDate || null,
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
            attachments: hwAttachments,
          }),
        });
      }
      resetHwForm();
      setSuccess(t.common.successSaved);
      await loadHomework();
    } catch (err) {
      fail(err);
    }
  }

  async function deleteHomework(hw: TeacherHomeworkItem) {
    if (!window.confirm(`${t.common.confirmDelete}\n${hw.title}`)) return;
    setError(null);
    try {
      await apiFetch(`/api/teacher/homework/${hw._id}`, { method: "DELETE" });
      if (editingHw?._id === hw._id) resetHwForm();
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

  const currentClass = uniqueClasses.find((c) => c._id === selectedClassId);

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

        return (
          <div>
            {error && <div className="alert-box alert-box--error" role="alert">{error}</div>}
            {success && <div className="alert-box alert-box--success" role="status">{success}</div>}

            {/* Class selector */}
            {(activeTab === "classes" || activeTab === "notes" || activeTab === "homework") && (
              <div className="panel-card">
                <div className="panel-head">
                  <div style={{ minWidth: 0 }}>
                    <h2 className="panel-title">{t.teacher.myClasses}</h2>
                    {currentClass && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", marginTop: "0.55rem" }}>
                        <span className="badge badge-green">
                          {ar ? `${students.length} طالب` : `${students.length} students`}
                        </span>
                        {subjectsForClass.map((s) => (
                          <span key={s._id} className="badge badge-blue">{s.name}</span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {uniqueClasses.length === 0 ? (
                  <div className="empty-state">{t.common.noData}</div>
                ) : (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                    {uniqueClasses.map((cls) => (
                      <button
                        key={cls._id}
                        type="button"
                        className={selectedClassId === cls._id ? "btn-pill-blue" : "btn-outline"}
                        style={{ padding: "0.45rem 1rem", fontSize: "0.84rem" }}
                        aria-pressed={selectedClassId === cls._id}
                        onClick={() => selectClass(cls._id)}
                      >
                        {cls.grade} · {cls.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ------------------------------ Classes ------------------------------ */}
            {activeTab === "classes" && (
              <div className="panel-card">
                <div className="panel-head">
                  <h2 className="panel-title">
                    {t.teacher.studentsInClass} ({students.length})
                  </h2>
                  <div className="filters-row">
                    <input
                      type="search"
                      className="form-input"
                      placeholder={t.teacher.searchStudent}
                      aria-label={t.teacher.searchStudent}
                      value={studentQuery}
                      onChange={(e) => setStudentQuery(e.target.value)}
                    />
                  </div>
                </div>

                {students.length === 0 ? (
                  <div className="empty-state">{t.common.noData}</div>
                ) : (
                  <div className="table-scroll">
                    <table className="data-table data-table--compact">
                      <thead>
                        <tr>
                          <th>{t.admin.students.fullName}</th>
                          <th>{t.parent.studentCode}</th>
                          <th>{t.admin.students.guardianName}</th>
                          <th>{t.admin.students.guardianPhone}</th>
                          <th>{t.common.actions}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {students.map((st) => (
                          <tr key={st._id}>
                            <td className="cell-wrap">
                              <div className="stu-cell">
                                <span className="stu-avatar" aria-hidden="true">{Array.from(st.fullName)[0]}</span>
                                <div className="stu-name">{st.fullName}</div>
                              </div>
                            </td>
                            <td><span className="code-chip">{st.studentCode}</span></td>
                            <td className="cell-wrap">{st.guardianName || "—"}</td>
                            <td dir="ltr" style={{ textAlign: ar ? "right" : "left" }}>{st.guardianPhone || "—"}</td>
                            <td>
                              <div className="row-actions">
                                <button
                                  type="button"
                                  className="btn-outline btn-chip"
                                  onClick={() => {
                                    setSelectedStudent(st);
                                    resetNoteForm();
                                    setActiveTab("notes");
                                    window.scrollTo({ top: 0 });
                                  }}
                                >
                                  <NotebookPen size={14} />
                                  <span>{t.teacher.addNote}</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* ------------------------------- Notes ------------------------------- */}
            {activeTab === "notes" && (
              <div className="split-layout">
                {/* Student picker + note form */}
                <div className="panel-card">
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
                        <label className="form-label">{t.teacher.noteType}</label>
                        <Select className="form-select" value={noteType} onChange={(e) => setNoteType(e.target.value as NoteType)}>
                          <option value="positive">{t.common.noteTypeLabels.positive}</option>
                          <option value="academic">{t.common.noteTypeLabels.academic}</option>
                          <option value="behavioral">{t.common.noteTypeLabels.behavioral}</option>
                          <option value="follow_up">{t.common.noteTypeLabels.follow_up}</option>
                        </Select>
                      </div>

                      <div className="form-field">
                        <label className="form-label" htmlFor="note-content">{t.teacher.noteContent}</label>
                        <textarea
                          id="note-content"
                          rows={4}
                          required
                          className="form-textarea"
                          value={noteContent}
                          onChange={(e) => setNoteContent(e.target.value)}
                        />
                      </div>

                      <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1rem", fontSize: "0.88rem", fontWeight: 700, color: "var(--navy)" }}>
                        <input type="checkbox" checked={noteVisible} onChange={(e) => setNoteVisible(e.target.checked)} />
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

                {/* Notes list + edit history */}
                <div className="panel-card">
                  <h2 className="panel-title" style={{ marginBottom: "1rem" }}>
                    {selectedStudent ? selectedStudent.fullName : t.teacher.nav.notes}
                  </h2>

                  {!selectedStudent ? (
                    <div className="empty-state">{t.teacher.studentsInClass}</div>
                  ) : notes.length === 0 ? (
                    <div className="empty-state">{t.common.noData}</div>
                  ) : (
                    <div className="pv-notes" style={{ gridTemplateColumns: "minmax(0, 1fr)" }}>
                      {notes.map((n) => (
                        <article key={n._id} className={`pv-note is-${n.type}`}>
                          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", marginBottom: "0.45rem" }}>
                            <span className="pv-note-type" style={{ margin: 0 }}>
                              {t.common.noteTypeLabels[n.type] ?? n.type}
                            </span>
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
                            <details style={{ marginTop: "0.6rem", fontSize: "0.78rem", color: "var(--ink-2)" }}>
                              <summary style={{ cursor: "pointer", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                                <History size={13} /> {t.teacher.editHistory} ({n.history.length})
                              </summary>
                              <div style={{ display: "grid", gap: "0.5rem", marginTop: "0.5rem", paddingInlineStart: "0.75rem", borderInlineStart: "2px dashed var(--line-strong)" }}>
                                {n.history.map((h, i) => (
                                  <div key={i}>
                                    <div style={{ overflowWrap: "anywhere" }}>{h.content}</div>
                                    {h.editedAt && <small style={{ color: "var(--muted)" }}>{formatDateTime(h.editedAt, lang)}</small>}
                                  </div>
                                ))}
                              </div>
                            </details>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ------------------------------ Homework ----------------------------- */}
            {activeTab === "homework" && (
              <div className="split-layout">
                <div className="panel-card">
                  <h2 className="panel-title" style={{ marginBottom: "1rem" }}>
                    {editingHw ? t.teacher.editHomework : t.teacher.createHomework}
                  </h2>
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
                      <input id="hw-title" type="text" required className="form-input" value={hwTitle} onChange={(e) => setHwTitle(e.target.value)} />
                    </div>

                    <div className="form-field">
                      <label className="form-label" htmlFor="hw-desc">{t.teacher.hwDesc}</label>
                      <textarea id="hw-desc" rows={3} className="form-textarea" value={hwDesc} onChange={(e) => setHwDesc(e.target.value)} />
                    </div>

                    <div className="form-field">
                      <label className="form-label" htmlFor="hw-due">{t.teacher.hwDueDate}</label>
                      <input id="hw-due" type="date" className="form-input" value={hwDueDate} onChange={(e) => setHwDueDate(e.target.value)} />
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
                      {editingHw && (
                        <button type="button" className="btn-outline" onClick={resetHwForm}>
                          {t.common.cancel}
                        </button>
                      )}
                    </div>
                  </form>
                </div>

                <div className="panel-card">
                  <h2 className="panel-title" style={{ marginBottom: "1rem" }}>
                    {t.parent.nav.homework} ({homeworkList.length})
                  </h2>
                  {homeworkList.length === 0 ? (
                    <div className="empty-state">{t.common.noData}</div>
                  ) : (
                    <div className="pp-stack">
                      {homeworkList.map((hw) => {
                        const due = dueInfo(hw.dueDate, ar);
                        return (
                          <article key={hw._id} className={`pp-hw ${due?.state ?? ""}`}>
                            <div className="pp-hw-top">
                              <span className="pp-tag" style={{ background: "var(--accent-soft)" }}>
                                {hw.schoolClass?.name} · {hw.subject?.name}
                              </span>
                              {due && hw.dueDate && (
                                <span className={`pp-due ${due.state}`}>
                                  <CalendarClock size={13} /> {formatDate(hw.dueDate, lang)} · {due.label}
                                </span>
                              )}
                            </div>
                            <h3>{hw.title}</h3>
                            {hw.description && <p>{hw.description}</p>}

                            {hw.attachments && hw.attachments.length > 0 && (
                              <div className="attachment-row" style={{ marginBottom: "0.7rem" }}>
                                {hw.attachments.map((att, i) => (
                                  <a key={i} href={att.url} target="_blank" rel="noreferrer" className="attachment-chip">
                                    <FileText size={12} /> {att.title}
                                  </a>
                                ))}
                              </div>
                            )}

                            <div className="row-actions">
                              <button
                                type="button"
                                className="btn-outline btn-chip"
                                onClick={() => {
                                  setEditingHw(hw);
                                  setHwTitle(hw.title);
                                  setHwDesc(hw.description ?? "");
                                  setHwDueDate(hw.dueDate ? hw.dueDate.slice(0, 10) : "");
                                  setHwAttachments(hw.attachments ?? []);
                                  window.scrollTo({ top: 0, behavior: "smooth" });
                                }}
                              >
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
                </div>
              </div>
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