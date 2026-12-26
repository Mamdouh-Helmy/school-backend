// src/models/people.ts — Device: لوكيشن دقيق (GPS) + موديل الجهاز
/* eslint-disable @typescript-eslint/no-explicit-any */
import { Schema } from "mongoose";
import { defineModel, makeSchema } from "@/lib/model";
import { ROLES } from "@/lib/roles";

const userSchema = makeSchema(
  {
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    // نسخة مشفّرة (AES-256-GCM) من الباسورد، للعرض للأدمن فقط. اللوجين بيعتمد على passwordHash.
    passwordEnc: { type: String, select: false },
    role: { type: String, enum: ROLES, required: true, index: true },
    superAdmin: { type: Boolean, default: false },
    status: { type: String, enum: ["active", "suspended"], default: "active" },
    // fine-grained extras, e.g. "media:upload", "materials:upload"
    permissions: { type: [String], default: [] },
    failedAttempts: { type: Number, default: 0 },
    lockedUntil: { type: Date, default: null },
    lastLoginAt: Date,
    // كلمات الاسم بعد التطبيع، للبحث السريع (prefix) باستخدام index
    nameTokens: { type: [String], default: undefined, select: false, index: true },
  },
  { timestamps: true }
);
export const User = defineModel("User", userSchema);

const studentSchema = makeSchema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    studentCode: { type: String, required: true, unique: true },
    fullName: { type: String, required: true, trim: true, index: true },
    schoolClass: { type: Schema.Types.ObjectId, ref: "SchoolClass", required: true, index: true },
    bus: { type: Schema.Types.ObjectId, ref: "Bus", default: null, index: true },
    guardianName: String,
    guardianPhone: String,
    dateOfBirth: Date,
    qrToken: { type: String, required: true, unique: true },
    status: { type: String, enum: ["active", "suspended"], default: "active" },
    // كلمات الاسم بعد التطبيع، للبحث السريع (prefix) باستخدام index
    nameTokens: { type: [String], default: undefined, select: false, index: true },
  },
  { timestamps: true }
);
export const Student = defineModel("Student", studentSchema);

const deviceSchema = makeSchema(
  {
    // من غير index: true — الـ index بتاع user معرّف تحت (partial unique) وهو اللي بيغطي الاستعلامات
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    tokenHash: { type: String, required: true, index: true },
    userAgent: String,
    status: { type: String, enum: ["active", "revoked"], default: "active" },
    boundAt: { type: Date, default: Date.now },
    revokedAt: Date,
    revokedBy: { type: Schema.Types.ObjectId, ref: "User" },

    // نوع الجهاز كما أبلغ عنه المتصفح (Client Hints على أندرويد / تخمين من الشاشة على آيفون)
    deviceModel: String,
    deviceModelApprox: Boolean,
    screen: String, // "393x852@3"

    // where the device was bound from
    ip: String,
    country: String,
    city: String,
    region: String,
    lat: Number,
    lng: Number,
    accuracy: Number, // متر
    geoSource: { type: String, enum: ["gps", "header", "ip", "none"] },

    // last successful sign-in from this device
    lastLoginAt: Date,
    lastIp: String,
    lastCountry: String,
    lastCity: String,
    lastRegion: String,
    lastLat: Number,
    lastLng: Number,
    lastAccuracy: Number,
    lastGeoSource: { type: String, enum: ["gps", "header", "ip", "none"] },
    loginCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);
// only ONE active device per account, enforced by the database
deviceSchema.index({ user: 1 }, { unique: true, partialFilterExpression: { status: "active" } });
export const Device = defineModel("Device", deviceSchema);