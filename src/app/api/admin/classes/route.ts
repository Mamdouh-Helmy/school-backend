//api/admin/classes/route.ts
import { z } from "zod";
import { route, body, ok } from "@/lib/route";
import { SchoolClass } from "@/models";
import { audit } from "@/lib/audit";

const schema = z.object({ name: z.string().min(1), grade: z.string().min(1), year: z.string().min(4) });

export const GET = route(["admin", "controller"], async () => ok({ items: await SchoolClass.find().sort({ grade: 1, name: 1 }).lean() }));

export const POST = route(["admin"], async (req, { user }) => {
  const c = await SchoolClass.create(await body(req, schema));
  await audit(user.id, "class_created", "SchoolClass", c._id, { after: c }, req);
  return ok({ class: c }, 201);
});
