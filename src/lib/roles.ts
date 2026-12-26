export const ROLES = ["admin", "teacher", "student", "controller", "bus_supervisor"] as const;
export type Role = (typeof ROLES)[number];

/**
 * الحسابات الثلاثة المخصصة للإدارة العليا.
 * الصلاحية مرتبطة باسم المستخدم + علم superAdmin في قاعدة البيانات + role === "admin"
 * ولا تتأثر بتغيير كلمة المرور.
 */
export const SUPER_ADMIN_USERNAMES = ["mamdouh", "khalid", "wessam"] as const;

export function isSuperAdminUsername(username?: string | null): boolean {
  if (!username) return false;
  return (SUPER_ADMIN_USERNAMES as readonly string[]).includes(username.toLowerCase().trim());
}

export function isSuperAdminUser(
  user?: { role?: string; username?: string | null; superAdmin?: boolean } | null
): boolean {
  return Boolean(
    user &&
      user.role === "admin" &&
      user.superAdmin === true &&
      isSuperAdminUsername(user.username)
  );
}
