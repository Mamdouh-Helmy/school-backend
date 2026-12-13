import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { ApiError, apiFetch } from "../src/lib/api";

const originalFetch = globalThis.fetch;

describe("apiFetch client", () => {
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("sends credentials: include and JSON content-type and parses ok payload", async () => {
    let capturedInit: RequestInit | undefined;
    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      capturedInit = init;
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    const res = await apiFetch<{ ok: boolean }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username: "admin", password: "secret" }),
    });

    assert.deepEqual(res, { ok: true });
    assert.equal(capturedInit?.credentials, "include");
    assert.equal(new Headers(capturedInit?.headers).get("Content-Type"), "application/json");
  });

  it("throws typed ApiError with status and code on non-2xx responses", async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ error: "Device mismatch", code: "DEVICE_MISMATCH" }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      })) as typeof fetch;

    await assert.rejects(
      () => apiFetch("/api/auth/login", { method: "POST", body: "{}" }),
      (err: unknown) =>
        err instanceof ApiError &&
        err.status === 403 &&
        err.code === "DEVICE_MISMATCH" &&
        err.message === "Device mismatch"
    );
  });
});
