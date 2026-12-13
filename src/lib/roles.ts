export const ROLES = ["admin", "teacher", "student", "controller", "bus_supervisor"] as const;
export type Role = (typeof ROLES)[number];
