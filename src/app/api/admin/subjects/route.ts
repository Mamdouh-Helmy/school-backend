//api//admin/subjects/route.ts
import { z } from "zod";
import { route, body, ok } from "@/lib/route";
import { Subject } from "@/models";
import { audit } from "@/lib/audit";

const schema = z.object({ name: z.string().min(1), code: z.string().optional() });

export const GET = route(["admin", "controller"], async () => ok({ items: await Subject.find().sort({ name: 1 }).lean() }));

export const POST = route(["admin"], async (req, { user }) => {
  const s = await Subject.create(await body(req, schema));
  await audit(user.id, "subject_created", "Subject", s._id, { after: s }, req);
  return ok({ subject: s }, 201);
});
