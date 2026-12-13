import { NextResponse } from "next/server";
import { route, HttpError } from "@/lib/route";
import { createSignedReadUrl, getUploadDriver, isValidStorageKey, readLocalFile } from "@/lib/storage";

export const GET = route("any", async (_req, { params }) => {
  const key = params.key;
  if (!key || !isValidStorageKey(key)) {
    throw new HttpError(400, "مفتاح الملف غير صالح", "BAD_KEY");
  }

  if (getUploadDriver() === "s3") {
    const signedUrl = await createSignedReadUrl(key);
    return NextResponse.redirect(signedUrl, 302);
  }

  const file = await readLocalFile(key);
  const disposition = file.mimeType.startsWith("image/") || file.mimeType.startsWith("video/")
    ? "inline"
    : `attachment; filename="${key}"`;

  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Length": String(file.size),
      "Content-Disposition": disposition,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=3600",
    },
  });
});
