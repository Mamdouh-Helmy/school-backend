import type { Role } from "./roles";
import type { Lang } from "@/locales/types";
import { beginLoading, classifyMethod } from "./loadingBus";

export interface ApiErrorPayload {
  error?: string;
  code?: string;
  issues?: unknown;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
    public issues?: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface AuthSessionUser {
  id: string;
  name: string;
  username: string;
  role: Role;
  permissions: string[];
  isSuperAdmin?: boolean;
}

export type SessionUser = AuthSessionUser;

export interface UploadedFileResult {
  key: string;
  url: string;
  driver: "local" | "s3";
  kind: "image" | "video" | "document";
  mimeType: string;
  size: number;
  originalName: string;
}

export interface ApiRequestInit extends RequestInit {
  silent?: boolean;
  loadingLabel?: string;
}

export async function apiFetch<T>(path: string, init?: ApiRequestInit): Promise<T> {
  const { silent, loadingLabel, ...fetchInit } = init ?? {};
  const headers = new Headers(fetchInit.headers);
  if (fetchInit.body && !(fetchInit.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const stopLoading = silent
    ? undefined
    : beginLoading(classifyMethod(fetchInit.method), loadingLabel);

  try {
    const res = await fetch(path, {
      ...fetchInit,
      headers,
      credentials: "include",
    });

    const data = (await res.json().catch(() => ({}))) as T & ApiErrorPayload;

    if (!res.ok) {
      throw new ApiError(
        res.status,
        data?.error || `Request failed with status ${res.status}`,
        data?.code,
        data?.issues
      );
    }

    return data;
  } finally {
    stopLoading?.();
  }
}

export function portalPathForRole(role: Role): string {
  switch (role) {
    case "admin":
      return "/portal/admin";
    case "teacher":
      return "/portal/teacher";
    case "controller":
      return "/portal/controller";
    case "bus_supervisor":
      return "/portal/bus";
    case "student":
    default:
      return "/portal/parent";
  }
}

export function formatDate(value: string | Date | undefined | null, lang: Lang): string {
  if (!value) return "—";
  const dt = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(dt.getTime())) return String(value);
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(dt);
}

export function formatDateTime(value: string | Date | undefined | null, lang: Lang): string {
  if (!value) return "—";
  const dt = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(dt.getTime())) return String(value);
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(dt);
}

export async function uploadSchoolFile(
  file: File,
  kind?: "image" | "video" | "document"
): Promise<UploadedFileResult> {
  const presign = await apiFetch<{
    driver: "local" | "s3";
    uploadUrl: string;
    key: string;
    url: string;
    kind: "image" | "video" | "document";
    mimeType: string;
  }>("/api/uploads/presign", {
    method: "POST",
    body: JSON.stringify({
      filename: file.name,
      mimeType: file.type || "application/octet-stream",
      size: file.size,
      kind,
    }),
  });

  if (presign.driver === "s3") {
    const putRes = await fetch(presign.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": presign.mimeType },
      body: file,
    });
    if (!putRes.ok) {
      throw new ApiError(putRes.status, "فشل رفع الملف إلى التخزين السحابي");
    }
    return {
      key: presign.key,
      url: presign.url,
      driver: "s3",
      kind: presign.kind,
      mimeType: presign.mimeType,
      size: file.size,
      originalName: file.name,
    };
  }

  const form = new FormData();
  form.append("file", file);
  if (kind) form.append("kind", kind);

  return apiFetch<UploadedFileResult>("/api/uploads", {
    method: "POST",
    body: form,
  });
}

export const authApi = {
  me: (init?: { silent?: boolean }) => apiFetch<{ user: AuthSessionUser }>("/api/auth/me", init),
  login: (username: string, password: string, init?: { loadingLabel?: string }) =>
    apiFetch<{ user: AuthSessionUser }>("/api/auth/login", {
      method: "POST",
      loadingLabel: init?.loadingLabel,
      body: JSON.stringify({ username, password }),
    }),
  logout: () => apiFetch<{ ok: boolean }>("/api/auth/logout", { method: "POST" }),
};

export const schoolApi = {
  getPublicInfo: () =>
    apiFetch<{
      school: {
        schoolName: string;
        schoolNameEn: string;
        logoUrl?: string;
        primaryColor: string;
        academicYear?: string;
        phone?: string;
        address?: string;
      };
    }>("/api/school"),
};

