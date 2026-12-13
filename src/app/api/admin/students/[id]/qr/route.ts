//API//admin/students/[id]/qr/route.ts
import QRCode from "qrcode";
import { route, ok, paramId, HttpError } from "@/lib/route";
import { Student } from "@/models";
import { randomToken } from "@/lib/auth";
import { audit } from "@/lib/audit";

// PNG of the student's QR code (print it on the ID card)
export const GET = route(["admin"], async (_req, { params }) => {
  const s = await Student.findById(paramId(params)).lean();
  if (!s) throw new HttpError(404, "الطالب مش موجود");
  const png = await QRCode.toBuffer(s.qrToken, { width: 480, margin: 2 });
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png", "Cache-Control": "private, no-store" },
  });
});

// Regenerate (lost/compromised card). The old QR stops working immediately.
export const POST = route(["admin"], async (req, { user, params }) => {
  const s = await Student.findByIdAndUpdate(paramId(params), { qrToken: randomToken(24) });
  if (!s) throw new HttpError(404, "الطالب مش موجود");
  await audit(user.id, "qr_regenerated", "Student", s._id, undefined, req);
  return ok({ ok: true });
});
