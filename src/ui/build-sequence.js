export const BUILD_DURATION_MS = 5000;
export const BUILD_PHASE_MS = 1000;
export const BUILD_PHASES = [
  { id: 'structure', index: 0, start: 0, end: 1000, label: 'Structure', detail: 'Initial layout and visual structure' },
  { id: 'components', index: 1, start: 1000, end: 2000, label: 'Components', detail: 'Main panels assemble' },
  { id: 'controls', index: 2, start: 2000, end: 3000, label: 'Controls', detail: 'Interactive elements initialize' },
  { id: 'effects', index: 3, start: 3000, end: 4000, label: 'Visual effects', detail: 'Highlights and animation initialize' },
  { id: 'settle', index: 4, start: 4000, end: 5000, label: 'Operational', detail: 'Final layout settles' },
];

export function phaseIndexAt(elapsed, duration = BUILD_DURATION_MS) {
  if (!Number.isFinite(elapsed) || elapsed <= 0) return 0;
  if (elapsed >= duration) return BUILD_PHASES.length - 1;
  return Math.min(BUILD_PHASES.length - 1, Math.floor((elapsed / duration) * BUILD_PHASES.length));
}

export function phaseAt(elapsed, duration = BUILD_DURATION_MS) {
  return BUILD_PHASES[phaseIndexAt(elapsed, duration)] ?? BUILD_PHASES[0];
}

// Runs the real five-phase UI build clock. Callers pass callbacks that mount,
// initialize and settle actual DOM components; this module only schedules them.
export function runBuildSequence({
  duration = BUILD_DURATION_MS,
  steps = {},
  onPhase,
  onProgress,
  onComplete,
  onCancel,
  reducedMotion = false,
  maxFrameDelta = Infinity,
  now = () => performance.now(),
  requestFrame = (callback) => requestAnimationFrame(callback),
  cancelFrame = (id) => cancelAnimationFrame(id),
}) {
  const start = now();
  let lastNow = start;
  let elapsed = 0;
  let lastIndex = 0;
  let frameId = 0;
  let cancelled = false;
  let completed = false;

  const invoke = (index, elapsed) => {
    const phase = BUILD_PHASES[index];
    if (!phase) return;
    const step = steps[phase.id];
    if (typeof step === 'function') {
      step({ phase, elapsed, progress: Math.min(1, elapsed / duration), reducedMotion });
    }
    onPhase?.(phase, elapsed);
  };

  invoke(0, 0);
  onProgress?.(0, 0, BUILD_PHASES[0]);

  const tick = () => {
    if (cancelled || completed) return;
    const current = now();
    const rawDelta = Math.max(0, current - lastNow);
    const delta = Math.min(maxFrameDelta, rawDelta);
    lastNow = current;
    elapsed = Math.min(duration, elapsed + delta);
    const index = phaseIndexAt(elapsed, duration);
    for (let next = lastIndex + 1; next <= index; next += 1) invoke(next, elapsed);
    lastIndex = index;
    const progress = Math.min(1, elapsed / duration);
    onProgress?.(progress, elapsed, BUILD_PHASES[index]);
    if (elapsed >= duration) {
      completed = true;
      onComplete?.({ elapsed, duration });
      return;
    }
    frameId = requestFrame(tick);
  };

  if (duration <= 0) {
    onProgress?.(1, 0, BUILD_PHASES[BUILD_PHASES.length - 1]);
    completed = true;
    onComplete?.({ elapsed: 0, duration: 0 });
  } else {
    frameId = requestFrame(tick);
  }

  return {
    cancel() {
      if (cancelled || completed) return;
      cancelled = true;
      cancelFrame(frameId);
      onCancel?.();
    },
    get cancelled() {
      return cancelled;
    },
    get completed() {
      return completed;
    },
  };
}
