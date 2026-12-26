import mongoose from "mongoose";
import { connectDB } from "./db";
import { Announcement, SchoolSettings } from "@/models";

export interface PublicSchoolInfo {
  schoolName: string;
  schoolNameEn: string;
  logoUrl?: string;
  primaryColor: string;
  academicYear?: string;
  phone?: string;
  phone2?: string;
  email?: string;
  address?: string;
  addressEn?: string;
}

export interface PublicNoticeItem {
  id: string;
  type: string;
  title: string;
  publishAt: string;
}

export const DEFAULT_SCHOOL: PublicSchoolInfo = {
  schoolName: "مدارس رسالة",
  schoolNameEn: "Resala National and International Schools",
  primaryColor: "#1d4ed8",
  phone: "+201000355323",
  phone2: "033089777",
  email: "resalaschool2022@gmail.com",
  address: "شارع بالس، شهر العسل، البيطاش، الإسكندرية",
  addressEn: "Bales St, Shahr El Assal, El Bitash, Alexandria",
};

async function tryConnectFast(): Promise<boolean> {
  if (!process.env.MONGODB_URI) return false;
  try {
    await Promise.race([
      connectDB(),
      new Promise((_, reject) => setTimeout(() => reject(new Error("DB timeout")), 700)),
    ]);
    return mongoose.connection.readyState === 1;
  } catch {
    return false;
  }
}

export async function getPublicSchoolInfo(): Promise<PublicSchoolInfo> {
  if (!(await tryConnectFast())) return DEFAULT_SCHOOL;
  try {
    const doc = await SchoolSettings.findById("default")
      .select(
        "schoolName schoolNameEn logoUrl primaryColor academicYear phone phone2 email address addressEn"
      )
      .lean();
    if (!doc) return DEFAULT_SCHOOL;
    return {
      schoolName: doc.schoolName || DEFAULT_SCHOOL.schoolName,
      schoolNameEn: doc.schoolNameEn || DEFAULT_SCHOOL.schoolNameEn,
      logoUrl: doc.logoUrl || undefined,
      primaryColor: doc.primaryColor || DEFAULT_SCHOOL.primaryColor,
      academicYear: doc.academicYear?.trim() || undefined,
      phone: doc.phone || DEFAULT_SCHOOL.phone,
      address: doc.address || DEFAULT_SCHOOL.address,
      addressEn: doc.addressEn || DEFAULT_SCHOOL.addressEn,
      phone2: doc.phone2 ?? DEFAULT_SCHOOL.phone2,
      email: doc.email ?? DEFAULT_SCHOOL.email,
    };
  } catch {
    return DEFAULT_SCHOOL;
  }
}

export async function getPublicCampusNotices(): Promise<PublicNoticeItem[]> {
  if (!(await tryConnectFast())) return [];
  try {
    const items = await Announcement.find({
      audience: "all",
      publishAt: { $lte: new Date() },
    })
      .select("type title publishAt")
      .sort({ publishAt: -1 })
      .limit(4)
      .lean();

    return items.map((item) => ({
      id: String(item._id),
      type: item.type,
      title: item.title,
      publishAt: new Date(item.publishAt).toISOString(),
    }));
  } catch {
    return [];
  }
}