import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { apiFetch } from "../src/lib/api";
import {
  beginLoading,
  classifyMethod,
  getLoadingSnapshot,
  pulseLoading,
  resetLoadingBus,
  subscribeLoading,
  updateLoadingLabel,
  type LoadingSnapshot,
} from "../src/lib/loadingBus";

const originalFetch = globalThis.fetch;

describe("loadingBus", () => {
  afterEach(() => {
    resetLoadingBus();
    globalThis.fetch = originalFetch;
  });

  it("classifies read vs mutation HTTP methods accurately", () => {
    assert.equal(classifyMethod(undefined), "fetch");
    assert.equal(classifyMethod("GET"), "fetch");
    assert.equal(classifyMethod("post"), "action");
    assert.equal(classifyMethod("PATCH"), "action");
    assert.equal(classifyMethod("PUT"), "action");
    assert.equal(classifyMethod("DELETE"), "action");
  });

  it("tracks concurrent fetch/action counts and prioritizes action kind", () => {
    const seen: LoadingSnapshot[] = [];
    const unsub = subscribeLoading((s) => seen.push(s));

    const stopFetch = beginLoading("fetch", "Loading students...");
    let snap = getLoadingSnapshot();
    assert.equal(snap.active, true);
    assert.equal(snap.kind, "fetch");
    assert.equal(snap.fetchCount, 1);
    assert.equal(snap.label, "Loading students...");

    const stopAction = beginLoading("action", "Saving student...");
    snap = getLoadingSnapshot();
    assert.equal(snap.active, true);
    assert.equal(snap.kind, "action");
    assert.equal(snap.fetchCount, 1);
    assert.equal(snap.actionCount, 1);
    assert.equal(snap.label, "Saving student...");

    updateLoadingLabel("Signing in...");
    assert.equal(getLoadingSnapshot().label, "Signing in...");

    stopAction();
    snap = getLoadingSnapshot();
    assert.equal(snap.active, true);
    assert.equal(snap.kind, "fetch");
    assert.equal(snap.actionCount, 0);

    stopFetch();
    assert.ok(seen.length >= 3);
    unsub();
  });

  it("integrates with apiFetch and respects silent and loadingLabel", async () => {
    const snapshots: LoadingSnapshot[] = [];
    const unsub = subscribeLoading((s) => snapshots.push(s));

    globalThis.fetch = (async () => {
      const current = getLoadingSnapshot();
      assert.equal(current.active, true);
      assert.equal(current.kind, "action");
      assert.equal(current.label, "Adding student");
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    await apiFetch("/api/admin/students", {
      method: "POST",
      loadingLabel: "Adding student",
      body: JSON.stringify({ fullName: "Ali" }),
    });

    resetLoadingBus();
    const beforeSilent = snapshots.length;

    globalThis.fetch = (async () => {
      assert.equal(getLoadingSnapshot().active, false);
      return new Response(JSON.stringify({ items: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    await apiFetch("/api/notifications", { silent: true });
    assert.equal(snapshots.length, beforeSilent);

    const stopPulse = pulseLoading("fetch", "Opening Students...", 500);
    assert.equal(getLoadingSnapshot().active, true);
    assert.equal(getLoadingSnapshot().label, "Opening Students...");
    stopPulse();

    unsub();
  });
});
