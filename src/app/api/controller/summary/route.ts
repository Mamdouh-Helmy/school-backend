import { z } from "zod";
import { route, query, ok, oid } from "@/lib/route";
import { computeTermSummary } from "@/lib/summary";

// Totals + percentage + grade per student across all exams of a class/term.
export const GET = route(["controller", "admin"], async (req) => {
  const { schoolClass, term, q } = query(
    req,
    z.object({ schoolClass: oid, term: z.string(), q: z.string().max(100).optional() })
  );
  return ok(await computeTermSummary(schoolClass, term, q));
});
