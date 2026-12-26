/* eslint-disable @typescript-eslint/no-explicit-any */
import { Schema } from "mongoose";
import { defineModel, makeSchema } from "@/lib/model";

const ref = (to: string, extra: object = {}) => ({ type: Schema.Types.ObjectId, ref: to, ...extra });

export const Counter = defineModel("Counter", makeSchema({ _id: String, seq: { type: Number, default: 0 } }));

export async function nextSeq(key: string): Promise<number> {
  const c = await Counter.findOneAndUpdate({ _id: key }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: "after" });
  return c.seq;
}

export const Bus = defineModel(
  "Bus",
  makeSchema(
    {
      name: { type: String, required: true, unique: true, trim: true },
      plate: String,
      supervisor: ref("User", { index: true }),
      active: { type: Boolean, default: true },
    },
    { timestamps: true }
  )
);

export const TRIPS = ["morning_pickup", "afternoon_dropoff"] as const;
export const Attendance = defineModel(
  "Attendance",
  makeSchema(
    {
      student: ref("Student", { required: true, index: true }),
      bus: ref("Bus", { required: true, index: true }),
      supervisor: ref("User", { required: true }),
      date: { type: String, required: true, index: true }, // YYYY-MM-DD (school timezone)
      trip: { type: String, enum: TRIPS, required: true },
      status: { type: String, enum: ["present", "absent", "no_ride"], default: "present" },
      note: String,
      manual: { type: Boolean, default: false },
      scannedAt: { type: Date, default: Date.now },
    },
    { timestamps: true }
  )
    .index({ student: 1, date: 1, trip: 1 }, { unique: true }) // no double-registration per trip
    .index({ date: 1, status: 1 })
);

// Every scan attempt is kept, even the rejected ones
export const ScanLog = defineModel(
  "ScanLog",
  makeSchema(
    {
      supervisor: ref("User", { required: true, index: true }),
      bus: ref("Bus"),
      student: ref("Student"),
      trip: String,
      result: { type: String, enum: ["ok", "duplicate", "invalid", "wrong_bus"], required: true },
    },
    { timestamps: true }
  ).index({ createdAt: -1 })
);

export const ANNOUNCEMENT_TYPES = [
  "news", "announcement", "event", "holiday", "calendar", "exam_schedule", "rule", "document", "activity",
] as const;
export const Announcement = defineModel(
  "Announcement",
  makeSchema(
    {
      type: { type: String, enum: ANNOUNCEMENT_TYPES, default: "announcement", index: true },
      title: { type: String, required: true },
      body: String,
      audience: { type: String, enum: ["all", "class"], default: "all" },
      schoolClass: ref("SchoolClass"),
      schoolClasses: [ref("SchoolClass")],
      attachments: [{ title: String, url: String }],
      publishAt: { type: Date, default: Date.now, index: true },
      releaseNotified: { type: Boolean, default: false },
      createdBy: ref("User", { required: true }),
    },
    { timestamps: true }
  )
    .index({ audience: 1, schoolClass: 1, publishAt: -1 })
    .index({ audience: 1, schoolClasses: 1, publishAt: -1 })
);

export const Notification = defineModel(
  "Notification",
  makeSchema(
    {
      user: ref("User", { required: true, index: true }),
      type: { type: String, required: true },
      title: { type: String, required: true },
      body: String,
      link: String,
      // الحاجة اللي الإشعار تابع ليها (مثلاً امتحان)، عشان نمسحه لما تتمسح
      entity: String,
      entityId: String,
      readAt: Date,
    },
    { timestamps: true }
  )
    .index({ user: 1, createdAt: -1 })
    .index({ entity: 1, entityId: 1 })
);

export const ActivityLog = defineModel(
  "ActivityLog",
  makeSchema(
    {
      actor: ref("User", { index: true }),
      action: { type: String, required: true, index: true },
      entity: { type: String, required: true, index: true },
      entityId: String,
      before: Schema.Types.Mixed,
      after: Schema.Types.Mixed,
      meta: Schema.Types.Mixed,
      ip: String,
      userAgent: String,
    },
    { timestamps: { createdAt: true, updatedAt: false } }
  ).index({ createdAt: -1 })
);

export const Album = defineModel(
  "Album",
  makeSchema(
    {
      title: { type: String, required: true },
      section: { type: String, trim: true, index: true },
      date: { type: Date, default: Date.now },
      createdBy: ref("User", { required: true }),
    },
    { timestamps: true }
  ).index({ section: 1, date: -1 })
);

export const Media = defineModel(
  "Media",
  makeSchema(
    {
      album: ref("Album", { index: true }),
      kind: { type: String, enum: ["image", "video", "document"], required: true, index: true },
      section: { type: String, trim: true, index: true },
      title: String,
      url: { type: String, required: true }, // local proxy (/api/uploads/:key) or S3/R2 URL
      storageKey: { type: String, index: true },
      uploadedBy: ref("User", { required: true }),
    },
    { timestamps: true }
  ).index({ kind: 1, createdAt: -1 })
);

export const SchoolSettings = defineModel(
  "SchoolSettings",
  makeSchema(
    {
      _id: { type: String, default: "default" },
      schoolName: { type: String, default: "مدرسة رسالة", trim: true },
      schoolNameEn: { type: String, default: "Resala Academy", trim: true },
      logoUrl: { type: String, trim: true },
      primaryColor: { type: String, default: "#1d4ed8", trim: true },
      academicYear: { type: String, trim: true },
      phone: { type: String, trim: true },
      phone2: { type: String, trim: true },
      email: { type: String, trim: true, lowercase: true },
      address: { type: String, trim: true },
      addressEn: { type: String, trim: true },
    },
    { timestamps: true }
  )
);