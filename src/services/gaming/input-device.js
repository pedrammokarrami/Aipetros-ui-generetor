// Device detection and universal input state for the X-Ray.
//
// The rule is simple: identify only what the browser actually reports. The
// Gamepad API gives an id string and a mapping flag, the browser reports touch
// points, and keyboard/mouse events are evidence of use — never proof of a
// particular keyboard, tablet or controller model. Nothing here records typed
// characters: keyboard events are only ever tracked by physical
// KeyboardEvent.code values, and state stays in memory for the open overlay.

const MANUAL_KEY = 'petros-input-manual-device-v1';
// Touch coordinates are normalised to 0..1 of the viewport, so this is the
// swipe threshold as a fraction of the viewport (6%).
const TOUCH_SWIPE_DISTANCE = 0.06;

function safeStorage() {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    // Storage can be blocked in private modes; the store still works in memory.
  }
  return null;
}

function visualLabel(visualId) {
  switch (visualId) {
    case 'dualsense': return 'PlayStation DualSense';
    case 'dualshock': return 'PlayStation DualShock';
    case 'xbox': return 'Xbox controller';
    case 'keyboard-mouse': return 'Keyboard + mouse';
    case 'touch': return 'Touch / tablet';
    default: return 'Keyboard + mouse';
  }
}

function capabilityLabels(capabilities) {
  const caps = capabilities ?? {};
  const touchCount = Number(caps.maxTouchPoints ?? 0);
  return {
    gamepadApi: caps.gamepadApi ? 'Gamepad API available' : 'Gamepad API not exposed',
    keyboardEvents: caps.keyboardEvents ? 'Keyboard events available' : 'Keyboard events not exposed',
    pointerEvents: caps.pointerEvents ? 'Pointer events available' : 'Pointer events not exposed',
    touchReported: touchCount > 0
      ? `Touch reported by browser (maxTouchPoints ${touchCount})`
      : 'No touch reported (maxTouchPoints 0)',
  };
}

// Capabilities only: whether the browser exposes an API, not whether hardware
// is attached or being used.
export function browserCapabilities({ nav, win } = {}) {
  const navObj = nav ?? (typeof navigator !== 'undefined' ? navigator : null);
  const winObj = win ?? (typeof window !== 'undefined' ? window : null);
  const gamepadApi = Boolean(navObj && typeof navObj.getGamepads === 'function');
  const pointerEvents = Boolean(
    (winObj && typeof winObj.PointerEvent === 'function') || typeof PointerEvent !== 'undefined',
  );
  const keyboardEvents = Boolean(
    (winObj && typeof winObj.KeyboardEvent === 'function') || typeof KeyboardEvent !== 'undefined',
  );
  const rawTouch = Number(navObj?.maxTouchPoints ?? 0);
  const maxTouchPoints = Number.isFinite(rawTouch) && rawTouch > 0 ? Math.floor(rawTouch) : 0;
  const capabilities = { gamepadApi, pointerEvents, keyboardEvents, maxTouchPoints, touchReported: maxTouchPoints > 0 };
  return { ...capabilities, labels: capabilityLabels(capabilities) };
}

function usbIdsFromId(id) {
  const vendorProduct = /vendor:\s*([0-9a-f]{4})\s+product:\s*([0-9a-f]{4})/i.exec(id);
  if (vendorProduct) return { vendor: vendorProduct[1].toLowerCase(), product: vendorProduct[2].toLowerCase() };
  const dash = /^([0-9a-f]{4})-([0-9a-f]{4})-/i.exec(id);
  if (dash) return { vendor: dash[1].toLowerCase(), product: dash[2].toLowerCase() };
  const compact = /\b([0-9a-f]{4})[:-]([0-9a-f]{4})\b/i.exec(id);
  if (compact) return { vendor: compact[1].toLowerCase(), product: compact[2].toLowerCase() };
  return { vendor: null, product: null };
}

// Classifies one Gamepad by the evidence in its id / mapping fields only.
export function classifyGamepad(gamepad) {
  const id = String(gamepad?.id ?? '');
  const mapping = typeof gamepad?.mapping === 'string' ? gamepad.mapping : '';
  const standard = mapping === 'standard' && Array.isArray(gamepad?.buttons);
  const ids = usbIdsFromId(id);
  const evidence = [];
  if (id) evidence.push(`gamepad.id “${id.slice(0, 120)}”`);
  else evidence.push('gamepad.id is empty');
  evidence.push(`mapping = ${mapping || 'none'}`);
  if (ids.vendor) evidence.push(`USB vendor ${ids.vendor}${ids.product ? ` product ${ids.product}` : ''}`);

  if (!standard) {
    let family = 'unknown';
    if (/dualsense|dualshock|playstation|sony|054c/i.test(id) || ids.vendor === '054c') family = 'playstation';
    else if (/xbox|xinput|microsoft|045e/i.test(id) || ids.vendor === '045e') family = 'xbox';
    return {
      deviceId: 'raw-gamepad',
      visualId: null,
      family,
      label: 'Unmapped gamepad — raw input only',
      evidence,
      standard: false,
      supported: false,
      note: 'The browser reports a non-standard mapping, so only raw button and axis numbers are available. No controller visual is claimed for it.',
    };
  }

  if (/dualsense/i.test(id) || (ids.vendor === '054c' && ids.product === '0ce6')) {
    return {
      deviceId: 'dualsense',
      visualId: 'dualsense',
      family: 'playstation',
      label: 'PlayStation DualSense',
      evidence,
      standard: true,
      supported: true,
      note: /dualsense/i.test(id)
        ? 'Identified from the browser gamepad id text.'
        : 'Matched from the USB vendor/product in the browser gamepad id (054c:0ce6).',
    };
  }
  if (/dualshock/i.test(id) || (ids.vendor === '054c' && ['05c4', '09cc'].includes(ids.product))) {
    return {
      deviceId: 'dualshock',
      visualId: 'dualshock',
      family: 'playstation',
      label: 'PlayStation DualShock',
      evidence,
      standard: true,
      supported: true,
      note: /dualshock/i.test(id)
        ? 'Identified from the browser gamepad id text; the exact DualShock revision is not claimed.'
        : 'Matched from the USB vendor/product in the browser gamepad id (054c:05c4 / 09cc).',
    };
  }
  if (/xbox|xinput|microsoft/i.test(id) || ids.vendor === '045e') {
    return {
      deviceId: 'xbox',
      visualId: 'xbox',
      family: 'xbox',
      label: 'Xbox controller',
      evidence,
      standard: true,
      supported: true,
      note: 'Identified from the browser gamepad id text; the exact Xbox model is not claimed.',
    };
  }
  if (/playstation|sony/i.test(id) || ids.vendor === '054c') {
    return {
      deviceId: 'generic-gamepad',
      visualId: 'xbox',
      family: 'playstation',
      label: 'PlayStation-family controller — model not identified',
      evidence,
      standard: true,
      supported: true,
      note: 'The id only supports a PlayStation-family match, so a standard gamepad layout is shown with Xbox-style labels.',
    };
  }
  return {
    deviceId: 'generic-gamepad',
    visualId: 'xbox',
    family: 'generic',
    label: 'Standard gamepad — model not identified',
    evidence,
    standard: true,
    supported: true,
    note: 'A standard mapping is reported, so an Xbox-style layout is shown. No hardware brand is claimed.',
  };
}

export function visualForGamepad(gamepad) {
  return classifyGamepad(gamepad).visualId;
}

export function mouseCode(button) {
  const index = Number(button);
  if (!Number.isFinite(index) || index < 0) return null;
  if (index === 0) return 'Mouse0';
  if (index === 1) return 'Mouse1';
  if (index === 2) return 'Mouse2';
  if (index <= 8) return `Mouse${index}`;
  return null;
}

function normaliseCoords(x, y) {
  return {
    x: Math.min(1, Math.max(0, Number.isFinite(x) ? x : 0)),
    y: Math.min(1, Math.max(0, Number.isFinite(y) ? y : 0)),
  };
}

function swipeFrom(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const distance = Math.hypot(dx, dy);
  const percent = (value) => Math.round(value * 100);
  if (distance < TOUCH_SWIPE_DISTANCE) {
    return { direction: 'tap', dx: percent(dx), dy: percent(dy), distance: percent(distance), from, to };
  }
  let direction;
  if (Math.abs(dx) >= Math.abs(dy)) direction = dx > 0 ? 'right' : 'left';
  else direction = dy > 0 ? 'down' : 'up';
  return { direction, dx: percent(dx), dy: percent(dy), distance: percent(distance), from, to };
}

export function swipeTargetLabel(swipe) {
  if (!swipe) return '';
  if (swipe.direction === 'tap') return 'Tap — selects the item under the pointer';
  const label = {
    up: 'cell above (row −1)', down: 'cell below (row +1)',
    left: 'cell to the left (column −1)', right: 'cell to the right (column +1)',
  }[swipe.direction];
  return `Swipe ${swipe.direction} → ${label}`;
}

export class InputDeviceRegistry {
  constructor({ classify = classifyGamepad, storage = null, persistManual = false, now = () => Date.now() } = {}) {
    this.classify = classify;
    this.storage = storage;
    this.persistManual = persistManual;
    this.now = now;
    this.capabilities = browserCapabilities();
    this.gamepads = new Map();
    this.manualDevice = null;
    this.simulated = null;
    this.active = null;
    this.keysDown = new Set();
    this.mouseButtons = new Set();
    this.mouse = { x: 0, y: 0, dx: 0, dy: 0, moved: false };
    this.touches = new Map();
    this.lastSwipe = null;
    this.lastEvent = null;
    this.gamepadActiveIndex = null;
    this.listeners = new Set();
    if (persistManual) this.loadManual();
  }

  loadManual() {
    let stored = null;
    try {
      stored = this.storage?.getItem?.(MANUAL_KEY) ?? null;
    } catch {
      stored = null;
    }
    if (stored && visualLabel(stored) && ['dualsense', 'dualshock', 'xbox', 'keyboard-mouse', 'touch'].includes(stored)) {
      this.manualDevice = stored;
    }
  }

  persistManualValue() {
    if (!this.persistManual) return;
    try {
      if (this.manualDevice) this.storage?.setItem?.(MANUAL_KEY, this.manualDevice);
      else this.storage?.removeItem?.(MANUAL_KEY);
    } catch {
      // Ignore storage failures; manual selection still works for this session.
    }
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit() {
    for (const listener of [...this.listeners]) {
      try {
        listener(this);
      } catch (error) {
        console.error('Input device listener failed', error);
      }
    }
  }

  setCapabilities(capabilities) {
    this.capabilities = { ...capabilities, labels: capabilityLabels(capabilities) };
    this.emit();
  }

  descriptorForVisual(visualId) {
    return {
      kind: visualId === 'keyboard-mouse' ? 'desktop' : visualId === 'touch' ? 'touch' : 'gamepad',
      visualId,
      label: visualLabel(visualId),
      source: 'manual',
      gamepadIndex: null,
    };
  }

  get manual() {
    return this.manualDevice ? this.descriptorForVisual(this.manualDevice) : null;
  }

  setManualDevice(visualId) {
    if (visualId != null && !['dualsense', 'dualshock', 'xbox', 'keyboard-mouse', 'touch'].includes(visualId)) return false;
    this.manualDevice = visualId ?? null;
    this.persistManualValue();
    this.emit();
    return true;
  }

  get selected() {
    if (this.simulated) {
      return {
        kind: 'simulated',
        visualId: this.simulated.visualId,
        label: `SIMULATED — ${visualLabel(this.simulated.visualId)}`,
        source: 'simulated',
        gamepadIndex: null,
      };
    }
    if (this.manual) return this.manual;
    if (this.active) return this.active;
    return null;
  }

  get visualId() {
    return this.selected?.visualId ?? null;
  }

  get source() {
    return this.selected?.source ?? 'none';
  }

  get effectiveDevice() {
    return this.selected ?? {
      kind: 'desktop',
      visualId: 'keyboard-mouse',
      label: 'No input detected — showing keyboard + mouse',
      source: 'fallback',
      gamepadIndex: null,
    };
  }

  setActive(descriptor, now) {
    const next = { ...descriptor, source: 'evidence', at: now ?? this.now() };
    const changed = !this.active
      || this.active.kind !== next.kind
      || this.active.visualId !== next.visualId
      || this.active.gamepadIndex !== next.gamepadIndex;
    this.active = next;
    return changed;
  }

  setLastEvent(type, label, extra = {}) {
    this.lastEvent = { type, label, at: this.now(), ...extra };
  }

  connectGamepad(gamepad, now = this.now()) {
    const index = Number(gamepad?.index ?? 0);
    const info = this.classify(gamepad);
    const record = {
      ...info,
      index,
      connected: true,
      id: String(gamepad?.id ?? ''),
      mapping: gamepad?.mapping ?? '',
      snapshot: null,
      lastActiveAt: null,
      lastSignature: '',
    };
    this.gamepads.set(index, record);
    this.setLastEvent('gamepad-connected', `${record.label} connected (index ${index})`);
    this.emit();
    return record;
  }

  disconnectGamepad(index, now = this.now()) {
    const record = this.gamepads.get(index);
    if (!record) return null;
    this.gamepads.delete(index);
    if (this.gamepadActiveIndex === index) {
      this.gamepadActiveIndex = null;
      if (this.active?.gamepadIndex === index) this.active = null;
    }
    this.setLastEvent('gamepad-disconnected', `${record.label} disconnected (index ${index})`);
    this.emit();
    return record;
  }

  focusGamepad(index, now = this.now()) {
    const record = this.gamepads.get(index);
    if (!record) return false;
    if (record.visualId) {
      this.gamepadActiveIndex = index;
      this.setActive({
        kind: 'gamepad',
        visualId: record.visualId,
        label: record.label,
        gamepadIndex: index,
        evidence: record.evidence,
        note: record.note,
      }, now);
      this.setLastEvent('gamepad-selected', `${record.label} selected (index ${index})`);
      this.emit();
    }
    return true;
  }

  gamepadSignature(snapshot) {
    if (!snapshot) return '';
    const keys = snapshot.supported ? (snapshot.activeKeys ?? []) : [];
    const raw = snapshot.supported ? [] : (snapshot.raw?.buttons ?? []).map((button) => button.index);
    const triggers = snapshot.triggers
      ? [snapshot.triggers.L2?.active ? 'L2' : '', snapshot.triggers.R2?.active ? 'R2' : ''].filter(Boolean)
      : [];
    const sticks = snapshot.sticks
      ? Object.entries(snapshot.sticks)
        .filter(([, value]) => Math.abs(value.x) > 0.35 || Math.abs(value.y) > 0.35)
        .map(([key]) => key)
      : [];
    return [...keys, ...raw.map((index) => `raw-${index}`), ...triggers, ...sticks].join('|');
  }

  updateGamepad(index, snapshot, now = this.now()) {
    const record = this.gamepads.get(index);
    if (!record) return null;
    record.snapshot = snapshot;
    if (!snapshot) {
      const signature = '';
      if (record.lastSignature !== signature) {
        record.lastSignature = signature;
      }
      return record;
    }
    const signature = this.gamepadSignature(snapshot);
    const anyActive = Boolean(signature);
    if (anyActive) {
      record.lastActiveAt = now;
      if (record.visualId) {
        if (!this.simulated) {
          this.gamepadActiveIndex = index;
          this.setActive({
            kind: 'gamepad',
            visualId: record.visualId,
            label: record.label,
            gamepadIndex: index,
            evidence: record.evidence,
            note: record.note,
          }, now);
        }
        if (record.lastSignature !== signature) {
          record.lastSignature = signature;
          this.setLastEvent('gamepad-input', `${record.label}: ${this.describeSignature(snapshot)}`, { index });
          this.emit();
        }
      } else if (record.lastSignature !== signature) {
        record.lastSignature = signature;
        if (!this.simulated) {
          this.gamepadActiveIndex = index;
          this.active = {
            kind: 'gamepad',
            visualId: null,
            label: record.label,
            gamepadIndex: index,
            source: 'evidence',
            evidence: record.evidence,
            note: record.note,
            at: now,
          };
        }
        this.setLastEvent('gamepad-raw', `${record.label}: ${this.describeSignature(snapshot)}`, { index });
        this.emit();
      }
    } else if (record.lastSignature !== signature) {
      record.lastSignature = signature;
      this.setLastEvent('gamepad-idle', `${record.label}: no buttons pressed`);
      this.emit();
    }
    return record;
  }

  describeSignature(snapshot) {
    if (!snapshot) return '';
    if (!snapshot.supported) {
      const raw = (snapshot.raw?.buttons ?? []).map((button) => `B${button.index}`);
      return raw.length ? `raw buttons ${raw.join(' + ')}` : 'raw input';
    }
    const keys = [...(snapshot.activeKeys ?? [])];
    if (snapshot.triggers?.L2?.active) keys.push('L2');
    if (snapshot.triggers?.R2?.active) keys.push('R2');
    if (snapshot.sticks) {
      for (const [key, value] of Object.entries(snapshot.sticks)) {
        if (Math.abs(value.x) > 0.35 || Math.abs(value.y) > 0.35) keys.push(`${key} ${value.x.toFixed(1)}/${value.y.toFixed(1)}`);
      }
    }
    return keys.length ? keys.join(' + ') : 'input';
  }

  noteKeyboardActivity(codes, now = this.now()) {
    const list = (Array.isArray(codes) ? codes : [codes]).filter((code) => typeof code === 'string' && code);
    if (!list.length) return;
    if (!this.simulated && this.manualDevice == null) {
      this.setActive({
        kind: 'desktop',
        visualId: 'keyboard-mouse',
        label: 'Keyboard + mouse',
        gamepadIndex: null,
        note: 'Detected from physical KeyboardEvent.code values.',
      }, now);
    }
    this.setLastEvent('key-down', `Key ${list.join(' + ')}`);
    this.emit();
  }

  pressKeys(codes, now = this.now()) {
    const list = (Array.isArray(codes) ? codes : [codes]).filter((code) => typeof code === 'string' && code);
    let changed = false;
    for (const code of list) {
      if (!this.keysDown.has(code)) {
        this.keysDown.add(code);
        changed = true;
      }
    }
    if (!changed) return false;
    this.noteKeyboardActivity(list, now);
    return true;
  }

  releaseKeys(codes) {
    const list = Array.isArray(codes) ? codes : [codes];
    let changed = false;
    for (const code of list) {
      if (this.keysDown.delete(code)) changed = true;
    }
    if (!changed) return false;
    this.setLastEvent('key-up', `Released ${list.join(' + ')}`);
    this.emit();
    return true;
  }

  noteMouseButton(button, down, now = this.now()) {
    const code = typeof button === 'string' ? button : mouseCode(button);
    if (!code) return false;
    if (down) {
      if (this.mouseButtons.has(code)) return false;
      this.mouseButtons.add(code);
      if (!this.simulated && this.manualDevice == null) {
        this.setActive({
          kind: 'desktop',
          visualId: 'keyboard-mouse',
          label: 'Keyboard + mouse',
          gamepadIndex: null,
          note: 'Detected from a real pointer event.',
        }, now);
      }
      this.setLastEvent('mouse-down', `Mouse ${code.replace('Mouse', 'button ')}`);
      this.emit();
      return true;
    }
    if (!this.mouseButtons.delete(code)) return false;
    this.setLastEvent('mouse-up', `Released ${code.replace('Mouse', 'button ')}`);
    this.emit();
    return true;
  }

  notePointerMove({ x = 0, y = 0, dx = 0, dy = 0, pointerType = 'mouse' } = {}, now = this.now()) {
    if (pointerType !== 'mouse') return;
    const point = normaliseCoords(x, y);
    this.mouse = { x: point.x, y: point.y, dx, dy, moved: true };
    if (!this.simulated && this.manualDevice == null && this.active == null) {
      this.setActive({
        kind: 'desktop',
        visualId: 'keyboard-mouse',
        label: 'Keyboard + mouse',
        gamepadIndex: null,
        note: 'Detected from a real pointer event.',
      }, now);
    }
  }

  startTouch(pointerId, x, y, now = this.now()) {
    const point = normaliseCoords(x, y);
    this.touches.set(pointerId, {
      id: pointerId,
      x: point.x,
      y: point.y,
      startX: point.x,
      startY: point.y,
      moved: false,
    });
    this.lastSwipe = null;
    if (!this.simulated && this.manualDevice == null) {
      this.setActive({
        kind: 'touch',
        visualId: 'touch',
        label: 'Touch / pointer input',
        gamepadIndex: null,
        note: 'Detected from a pointer event whose pointerType is touch or pen.',
      }, now);
    }
    this.setLastEvent('touch-start', 'Touch started');
    this.emit();
    return true;
  }

  moveTouch(pointerId, x, y) {
    const touch = this.touches.get(pointerId);
    if (!touch) return false;
    const point = normaliseCoords(x, y);
    touch.x = point.x;
    touch.y = point.y;
    touch.moved = touch.moved || Math.hypot(point.x - touch.startX, point.y - touch.startY) > 0.01;
    return true;
  }

  endTouch(pointerId) {
    const touch = this.touches.get(pointerId);
    if (!touch) return null;
    this.touches.delete(pointerId);
    const swipe = swipeFrom({ x: touch.startX, y: touch.startY }, { x: touch.x, y: touch.y });
    this.lastSwipe = swipe;
    this.setLastEvent(
      'touch-end',
      swipe.direction === 'tap' ? 'Tap' : `Swipe ${swipe.direction}`,
      { direction: swipe.direction },
    );
    this.emit();
    return swipe;
  }

  cancelTouches() {
    if (!this.touches.size) return;
    this.touches.clear();
    this.emit();
  }

  releaseAll() {
    const had = this.keysDown.size || this.mouseButtons.size || this.touches.size;
    this.keysDown.clear();
    this.mouseButtons.clear();
    this.touches.clear();
    for (const record of this.gamepads.values()) record.lastSignature = '';
    if (had) {
      this.setLastEvent('blur', 'Input cleared (window lost focus)');
      this.emit();
    }
  }

  setSimulated(visualId, snapshot) {
    if (!visualId) {
      this.clearSimulated();
      return;
    }
    this.simulated = { visualId, snapshot: snapshot ?? null };
    this.setLastEvent('simulated', `SIMULATED input — ${visualLabel(visualId)} (not hardware)`);
    this.emit();
  }

  updateSimulatedSnapshot(snapshot) {
    if (!this.simulated) return;
    this.simulated = { ...this.simulated, snapshot };
  }

  clearSimulated() {
    if (!this.simulated) return;
    this.simulated = null;
    this.setLastEvent('simulated-end', 'Simulated input stopped');
    this.emit();
  }

  getState() {
    const selected = this.selected;
    const gamepads = [...this.gamepads.values()].map((record) => ({
      index: record.index,
      id: record.id,
      label: record.label,
      deviceId: record.deviceId,
      visualId: record.visualId,
      family: record.family,
      standard: record.standard,
      supported: record.supported,
      connected: record.connected,
      evidence: record.evidence,
      note: record.note,
      snapshot: record.snapshot,
      activeKeys: record.snapshot?.supported ? [...(record.snapshot.activeKeys ?? [])] : [],
      rawButtons: record.snapshot?.supported ? [] : [...(record.snapshot?.raw?.buttons ?? [])],
      isActive: this.gamepadActiveIndex === record.index,
    }));
    const snapshotSource = this.simulated?.snapshot ?? null;
    return {
      capabilities: this.capabilities,
      gamepads,
      connectedCount: gamepads.length,
      manualDevice: this.manualDevice,
      manual: this.manual,
      simulated: this.simulated ? { visualId: this.simulated.visualId, label: `SIMULATED — ${visualLabel(this.simulated.visualId)}` } : null,
      selected,
      visualId: selected?.visualId ?? null,
      source: selected?.source ?? 'none',
      awaitingInput: !selected,
      effective: this.effectiveDevice,
      keysDown: [...this.keysDown],
      mouseButtons: [...this.mouseButtons],
      mouse: { ...this.mouse },
      touches: [...this.touches.values()].map((touch) => ({ ...touch })),
      lastSwipe: this.lastSwipe ? { ...this.lastSwipe, from: { ...this.lastSwipe.from }, to: { ...this.lastSwipe.to } } : null,
      lastEvent: this.lastEvent ? { ...this.lastEvent } : null,
      gamepadActiveIndex: this.gamepadActiveIndex,
      gamepadSnapshot: this.gamepadActiveIndex != null
        ? this.gamepads.get(this.gamepadActiveIndex)?.snapshot ?? null
        : null,
      simulatedVisualId: this.simulated?.visualId ?? null,
      simulatedSnapshot: this.simulated?.snapshot ?? null,
      snapshotSource,
    };
  }
}

export const inputDeviceStore = new InputDeviceRegistry({
  storage: safeStorage(),
  persistManual: true,
});

export { visualLabel, capabilityLabels, TOUCH_SWIPE_DISTANCE };
