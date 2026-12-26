//api/admin/devices/[userId]/reset/route.ts
import { route, ok, paramId } from "@/lib/route";
import { Device } from "@/models";
import { audit } from "@/lib/audit";

// Phone changed / lost: unbind. The next login from the NEW phone binds it.
export const POST = route(["admin"], async (req, { user, params }) => {
  const userId = paramId(params, "userId");
  const r = await Device.updateMany(
    { user: userId, status: "active" },
    { status: "revoked", revokedAt: new Date(), revokedBy: user.id }
  );
  await audit(user.id, "device_reset", "Device", userId, { meta: { revoked: r.modifiedCount } }, req);
  return ok({ revoked: r.modifiedCount });
}, { superAdmin: true });
