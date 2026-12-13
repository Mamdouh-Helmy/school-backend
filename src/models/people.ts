// src/models/people.ts  (استبدال) — الجديد: حقول IP والموقع وآخر دخول في Device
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
    status: { type: String, enum: ["active", "suspended"], default: "active" },
    // fine-grained extras, e.g. "media:upload", "materials:upload"
    permissions: { type: [String], default: [] },
    failedAttempts: { type: Number, default: 0 },
    lockedUntil: { type: Date, default: null },
    lastLoginAt: Date,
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
  },
  { timestamps: true }
);
export const Student = defineModel("Student", studentSchema);

const deviceSchema = makeSchema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    tokenHash: { type: String, required: true, index: true },
    userAgent: String,
    status: { type: String, enum: ["active", "revoked"], default: "active" },
    boundAt: { type: Date, default: Date.now },
    revokedAt: Date,
    revokedBy: { type: Schema.Types.ObjectId, ref: "User" },

    // where the device was bound from (approximate location, derived from the IP)
    ip: String,
    country: String,
    city: String,
    region: String,

    // last successful sign-in from this device
    lastLoginAt: Date,
    lastIp: String,
    lastCountry: String,
    lastCity: String,
    loginCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);
// only ONE active device per account, enforced by the database
deviceSchema.index({ user: 1 }, { unique: true, partialFilterExpression: { status: "active" } });
export const Device = defineModel("Device", deviceSchema);