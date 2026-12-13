import { NextResponse } from "next/server";
import { publicRoute } from "@/lib/route";
import { SESSION_COOKIE, cookieBase } from "@/lib/auth";

// Only the session is cleared. The device binding stays: logging out must not free the account.
export const POST = publicRoute(async () => {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { ...cookieBase, maxAge: 0 });
  return res;
});
