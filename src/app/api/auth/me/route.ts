import { route, ok } from "@/lib/route";

export const GET = route("any", async (_req, { user }) => ok({ user }));
