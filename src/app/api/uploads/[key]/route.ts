//api/uploads/[key] - GET
import { NextResponse } from "next/server";
import { route, HttpError } from "@/lib/route";
import { createSignedReadUrl, getUploadDriver, isValidStorageKey, readLocalFile } from "@/lib/storage";

export const GET = route("any", async (req, { params }) => {
  const key = params.key;
  if (!key || !isValidStorageKey(key)) {
    throw new HttpError(400, "مفتاح الملف غير صالح", "BAD_KEY");
  }

  if (getUploadDriver() === "s3") {
    return NextResponse.redirect(await createSignedReadUrl(key), 302);
  }

  const file = await readLocalFile(key);
  const data = new Uint8Array(file.data);
  const total = data.byteLength;
  const inline = /^(image|video)\//.test(file.mimeType);

  const headers: Record<string, string> = {
    "Content-Type": file.mimeType,
    "Content-Disposition": inline ? "inline" : `attachment; filename="${key}"`,
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, max-age=3600",
  };

  const match = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");

  if (match && (match[1] || match[2])) {
    // "bytes=-500" معناها آخر 500 بايت
    const start = match[1] ? Number(match[1]) : Math.max(total - Number(match[2]), 0);
    const end = match[1] && match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;

    if (start > end || start >= total) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } });
    }

    return new Response(data.subarray(start, end + 1), {
      status: 206,
      headers: {
        ...headers,
        "Content-Range": `bytes ${start}-${end}/${total}`,
        "Content-Length": String(end - start + 1),
      },
    });
  }

  return new Response(data, { headers: { ...headers, "Content-Length": String(total) } });
});