export type LoadingKind = "fetch" | "action";

export interface LoadingSnapshot {
  active: boolean;
  kind: LoadingKind;
  label?: string;
  fetchCount: number;
  actionCount: number;
}

type Listener = (snapshot: LoadingSnapshot) => void;

const MIN_VISIBLE_MS = 420;
const MUTATION_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);

let fetchCount = 0;
let actionCount = 0;
let pulseFetchCount = 0;
let pulseActionCount = 0;
let currentLabel: string | undefined;
let visibleSince = 0;
let hideTimer: ReturnType<typeof setTimeout> | null = null;
let heldSnapshot: LoadingSnapshot | null = null;

const listeners = new Set<Listener>();

function buildSnapshot(): LoadingSnapshot {
  const f = fetchCount + pulseFetchCount;
  const a = actionCount + pulseActionCount;
  const active = f + a > 0;
  return {
    active,
    kind: a > 0 ? "action" : "fetch",
    label: active ? currentLabel : undefined,
    fetchCount: f,
    actionCount: a,
  };
}

function emit(snapshot: LoadingSnapshot) {
  for (const listener of listeners) {
    listener(snapshot);
  }
}

function scheduleUpdate() {
  const next = buildSnapshot();

  if (next.active) {
    if (hideTimer) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
    if (!visibleSince) {
      visibleSince = Date.now();
    }
    heldSnapshot = next;
    emit(next);
    return;
  }

  const elapsed = visibleSince ? Date.now() - visibleSince : MIN_VISIBLE_MS;
  const remaining = Math.max(0, MIN_VISIBLE_MS - elapsed);

  if (remaining === 0 || !heldSnapshot) {
    visibleSince = 0;
    heldSnapshot = null;
    currentLabel = undefined;
    emit(next);
    return;
  }

  if (hideTimer) clearTimeout(hideTimer);
  hideTimer = setTimeout(() => {
    hideTimer = null;
    const latest = buildSnapshot();
    if (!latest.active) {
      visibleSince = 0;
      heldSnapshot = null;
      currentLabel = undefined;
    }
    emit(latest);
  }, remaining);
}

export function classifyMethod(method?: string): LoadingKind {
  return MUTATION_METHODS.has((method || "GET").toUpperCase()) ? "action" : "fetch";
}

export function beginLoading(kind: LoadingKind = "fetch", label?: string): () => void {
  if (kind === "action") actionCount += 1;
  else fetchCount += 1;

  if (label) currentLabel = label;
  scheduleUpdate();

  let ended = false;
  return () => {
    if (ended) return;
    ended = true;
    if (kind === "action") actionCount = Math.max(0, actionCount - 1);
    else fetchCount = Math.max(0, fetchCount - 1);
    scheduleUpdate();
  };
}

export function updateLoadingLabel(label?: string) {
  if (!label) return;
  currentLabel = label;
  const live = buildSnapshot();
  if (live.active) {
    heldSnapshot = live;
    emit(live);
  }
}

export function pulseLoading(kind: LoadingKind = "fetch", label?: string, durationMs = 360): () => void {
  if (kind === "action") pulseActionCount += 1;
  else pulseFetchCount += 1;

  if (label) currentLabel = label;
  scheduleUpdate();

  let ended = false;
  const stop = () => {
    if (ended) return;
    ended = true;
    if (kind === "action") pulseActionCount = Math.max(0, pulseActionCount - 1);
    else pulseFetchCount = Math.max(0, pulseFetchCount - 1);
    scheduleUpdate();
  };

  const timer = setTimeout(stop, durationMs);
  return () => {
    clearTimeout(timer);
    stop();
  };
}

export function getLoadingSnapshot(): LoadingSnapshot {
  if (heldSnapshot && (visibleSince || hideTimer)) {
    const live = buildSnapshot();
    return live.active ? live : heldSnapshot;
  }
  return buildSnapshot();
}

export function subscribeLoading(listener: Listener): () => void {
  listeners.add(listener);
  listener(getLoadingSnapshot());
  return () => {
    listeners.delete(listener);
  };
}

export function resetLoadingBus() {
  if (hideTimer) {
    clearTimeout(hideTimer);
    hideTimer = null;
  }
  fetchCount = 0;
  actionCount = 0;
  pulseFetchCount = 0;
  pulseActionCount = 0;
  currentLabel = undefined;
  visibleSince = 0;
  heldSnapshot = null;
  emit(buildSnapshot());
}
