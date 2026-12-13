//api/admin/buses/route.ts
import { z } from "zod";
import { route, body, ok, oid, HttpError } from "@/lib/route";
import { Bus, User } from "@/models";
import { audit } from "@/lib/audit";

const schema = z.object({ name: z.string().min(1), plate: z.string().optional(), supervisor: oid.optional() });

export const GET = route(["admin"], async () => ok({ items: await Bus.find().populate("supervisor", "name username").lean() }));

export const POST = route(["admin"], async (req, { user }) => {
  const data = await body(req, schema);
  if (data.supervisor) {
    const s = await User.findById(data.supervisor).lean();
    if (!s || s.role !== "bus_supervisor") throw new HttpError(400, "المستخدم ده مش مشرف باص");
  }
  const b = await Bus.create(data);
  await audit(user.id, "bus_created", "Bus", b._id, { after: data }, req);
  return ok({ bus: b }, 201);
});
