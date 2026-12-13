import { route, paramId, HttpError } from "@/lib/route";
import { User } from "@/models";
import { decryptSecret } from "@/lib/vault";
import { audit } from "@/lib/audit";
import { rateLimit } from "@/lib/rateLimit";

export const GET = route(["admin"], async (req, { user, params }) => {
  rateLimit(`view-password:${user.id}`, 30, 60_000);

  const id = paramId(params);
  const u = await User.findById(id).select("+passwordEnc").lean();
  if (!u) throw new HttpError(404, "المستخدم مش موجود");

  let password: string | null = null;
  if (u.passwordEnc) {
    try {
      password = decryptSecret(u.passwordEnc);
    } catch {
      password = null;
    }
  }

  await audit(user.id, "password_viewed", "User", id, undefined, req);
  return new Response(JSON.stringify({ password }), {
    headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store" },
  });
});