/* eslint-disable @typescript-eslint/no-explicit-any */
import { Schema } from "mongoose";
import { defineModel, makeSchema } from "@/lib/model";

const ref = (to: string, extra: object = {}) => ({ type: Schema.Types.ObjectId, ref: to, ...extra });

export const SchoolClass = defineModel(
  "SchoolClass",
  makeSchema(
    {
      name: { type: String, required: true, trim: true },
      grade: { type: String, required: true, trim: true },
      year: { type: String, required: true },
    },
    { timestamps: true }
  ).index({ name: 1, year: 1 }, { unique: true })
);

export const Subject = defineModel(
  "Subject",
  makeSchema(
    { name: { type: String, required: true, unique: true, trim: true }, code: { type: String, trim: true } },
    { timestamps: true }
  )
);

export const TeacherAssignment = defineModel(
  "TeacherAssignment",
  makeSchema(
    {
      teacher: ref("User", { required: true, index: true }),
      schoolClass: ref("SchoolClass", { required: true, index: true }),
      subject: ref("Subject", { required: true }),
    },
    { timestamps: true }
  ).index({ teacher: 1, schoolClass: 1, subject: 1 }, { unique: true })
);

export const Timetable = defineModel(
  "Timetable",
  makeSchema(
    {
      schoolClass: ref("SchoolClass", { required: true, index: true }),
      subject: ref("Subject", { required: true }),
      teacher: ref("User"),
      day: { type: Number, min: 0, max: 6, required: true }, // 0 = Sunday
      period: { type: Number, required: true },
      startTime: String,
      endTime: String,
    },
    { timestamps: true }
  ).index({ schoolClass: 1, day: 1, period: 1 }, { unique: true })
);

export const Homework = defineModel(
  "Homework",
  makeSchema(
    {
      schoolClass: ref("SchoolClass", { required: true, index: true }),
      subject: ref("Subject", { required: true }),
      teacher: ref("User", { required: true }),
      title: { type: String, required: true },
      description: String,
      dueDate: Date,
      maxScore: { type: Number, min: 1, default: null }, // الدرجة النهائية للواجب (اختياري)
      attachments: [{ title: String, url: String }],
    },
    { timestamps: true }
  ).index({ schoolClass: 1, createdAt: -1 })
);

// تسليم الطالب للواجب: تسليم واحد لكل (واجب + طالب)
export const HomeworkSubmission = defineModel(
  "HomeworkSubmission",
  makeSchema(
    {
      homework: ref("Homework", { required: true, index: true }),
      student: ref("Student", { required: true, index: true }),
      text: { type: String, maxlength: 5000 },
      attachments: [{ title: String, url: String }],
      submittedAt: { type: Date, default: Date.now },
      late: { type: Boolean, default: false },
      status: { type: String, enum: ["submitted", "graded"], default: "submitted" },
      score: { type: Number, min: 0, default: null },
      teacherNote: { type: String, maxlength: 2000 },
      gradedBy: ref("User"),
      gradedAt: Date,
    },
    { timestamps: true }
  ).index({ homework: 1, student: 1 }, { unique: true })
);

export const NOTE_TYPES = ["academic", "behavioral", "positive", "follow_up"] as const;
export const Note = defineModel(
  "Note",
  makeSchema(
    {
      student: ref("Student", { required: true, index: true }),
      teacher: ref("User", { required: true, index: true }),
      type: { type: String, enum: NOTE_TYPES, required: true },
      content: { type: String, required: true, maxlength: 2000 },
      visibleToParent: { type: Boolean, default: true },
      // every edit keeps the previous version
      history: [
        {
          type: { type: String },
          content: String,
          visibleToParent: Boolean,
          editedAt: Date,
          editedBy: ref("User"),
        },
      ],
    },
    { timestamps: true }
  ).index({ student: 1, visibleToParent: 1, createdAt: -1 })
);

export const Exam = defineModel(
  "Exam",
  makeSchema(
    {
      title: { type: String, required: true },
      subject: ref("Subject", { required: true }),
      schoolClass: ref("SchoolClass", { required: true, index: true }),
      term: { type: String, required: true, index: true },
      date: { type: Date, required: true },
      maxScore: { type: Number, required: true, min: 1 },
      status: { type: String, enum: ["open", "approved"], default: "open" },
      approvedBy: ref("User"),
      approvedAt: Date,
      releaseAt: { type: Date, default: null }, // when parents can see results
      releaseNotified: { type: Boolean, default: false },
      createdBy: ref("User", { required: true }),
    },
    { timestamps: true }
  ).index({ schoolClass: 1, term: 1 })
);

export const Result = defineModel(
  "Result",
  makeSchema(
    {
      exam: ref("Exam", { required: true, index: true }),
      student: ref("Student", { required: true, index: true }),
      score: { type: Number, required: true, min: 0 },
      grade: String,
      status: { type: String, enum: ["draft", "submitted", "approved"], default: "draft" },
      enteredBy: ref("User", { required: true }),
    },
    { timestamps: true }
  ).index({ exam: 1, student: 1 }, { unique: true })
);