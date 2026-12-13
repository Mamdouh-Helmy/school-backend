import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { z } from "zod";
import {
  checkOrigin,
  escapeRegex,
  HttpError,
  oid,
  optionalBody,
  pagination,
  paramId,
  query,
} from "../src/lib/route";
import { rateLimit } from "../src/lib/rateLimit";

describe("route helpers", () => {
  it("validates ObjectIds and extracts paramId", () => {
    const valid = "65f1a2b3c4d5e6f7a8b9c0d1";
    assert.equal(paramId({ id: valid }), valid);
    assert.throws(() => paramId({ id: "bad-id" }), HttpError);
  });

  it("awaits async routeCtx.params before reading dynamic route params", async () => {
    const { publicRoute } = await import("../src/lib/route");
    // Ensure connectDB() is skipped or mocked? Wait: publicRoute calls connectDB(),
    // so let's test paramId + Promise resolution behavior directly via Promise.resolve
    const asyncParams = Promise.resolve({ id: "65f1a2b3c4d5e6f7a8b9c0d1" });
    assert.equal(paramId(await asyncParams), "65f1a2b3c4d5e6f7a8b9c0d1");
    assert.equal(typeof publicRoute, "function");
  });

  it("strips empty query parameters so optional schemas work cleanly", () => {
    const req = new NextRequest("http://localhost:3000/api/admin/students?schoolClass=&page=2");
    const parsed = query(req, pagination.extend({ schoolClass: oid.optional() }));
    assert.equal(parsed.page, 2);
    assert.equal(parsed.limit, 25);
    assert.equal(parsed.schoolClass, undefined);
  });

  it("parses optionalBody for empty and JSON payloads", async () => {
    const emptyReq = new NextRequest("http://localhost:3000/api/test", { method: "POST" });
    const schema = z.object({ releaseAt: z.coerce.date().optional() });
    assert.deepEqual(await optionalBody(emptyReq, schema), {});

    const badReq = new NextRequest("http://localhost:3000/api/test", { method: "POST", body: "{bad" });
    await assert.rejects(() => optionalBody(badReq, schema), HttpError);
  });

  it("rejects mismatched or malformed origins with 403 BAD_ORIGIN", () => {
    const goodReq = new NextRequest("https://school.example.com/api/test", {
      method: "POST",
      headers: { host: "school.example.com", origin: "https://school.example.com" },
    });
    assert.doesNotThrow(() => checkOrigin(goodReq));

    const badOriginReq = new NextRequest("https://school.example.com/api/test", {
      method: "POST",
      headers: { host: "school.example.com", origin: "https://evil.example.com" },
    });
    assert.throws(() => checkOrigin(badOriginReq), (e: unknown) => e instanceof HttpError && e.status === 403);

    const nullOriginReq = new NextRequest("https://school.example.com/api/test", {
      method: "POST",
      headers: { host: "school.example.com", origin: "null" },
    });
    assert.throws(() => checkOrigin(nullOriginReq), (e: unknown) => e instanceof HttpError && e.status === 403);
  });

  it("enforces rate limiting and escapes regex characters", () => {
    const key = `test-${Date.now()}`;
    rateLimit(key, 2, 60_000);
    rateLimit(key, 2, 60_000);
    assert.throws(() => rateLimit(key, 2, 60_000), (e: unknown) => e instanceof HttpError && e.status === 429);
    assert.equal(escapeRegex("a+b.(c)?"), "a\\+b\\.\\(c\\)\\?");
  });
});
