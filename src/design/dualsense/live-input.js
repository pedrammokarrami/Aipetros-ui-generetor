// Pure input-state adapters for the Phase 2 live input test.
// No DOM, Three.js or browser-only imports, so the adapters can be tested in Node.

export const STANDARD_BUTTON_MAP = {
  0: 'A', 1: 'B', 2: 'X', 3: 'Y', 4: 'LB', 5: 'RB', 6: 'LT', 7: 'RT',
  8: 'BACK', 9: 'START', 10: 'LS', 11: 'RS', 12: 'UP', 13: 'DOWN',
  14: 'LEFT', 15: 'RIGHT', 16: 'GUIDE',
};

export const ALL_INPUT_KEYS = [
  'A', 'B', 'X', 'Y', 'UP', 'DOWN', 'LEFT', 'RIGHT',
  'LS', 'RS', 'START', 'BACK', 'GUIDE', 'LT', 'RT', 'LB', 'RB',
];
export const TRIGGER_KEYS = new Set(['LT', 'RT']);
export const STICK_KEYS = new Set(['LS', 'RS']);
export const TRIGGER_ACTIVE_THRESHOLD = 0.06;
export const REPEAT_WINDOW_MS = 500;

export const FAMILY_NAMES = {
  playstation: 'PlayStation',
  xbox: 'Xbox',
  generic: 'Generic / standard',
  raw: 'Raw / unmapped',
};

const FAMILY_LABELS = {
  playstation: {
    A: 'Cross', B: 'Circle', X: 'Square', Y: 'Triangle',
    LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2',
    BACK: 'Create', START: 'Options', LS: 'L3', RS: 'R3',
    UP: 'D-pad ↑', DOWN: 'D-pad ↓', LEFT: 'D-pad ←', RIGHT: 'D-pad →', GUIDE: 'PS',
  },
  xbox: {
    A: 'A', B: 'B', X: 'X', Y: 'Y',
    LB: 'LB', RB: 'RB', LT: 'LT', RT: 'RT',
    BACK: 'View', START: 'Menu', LS: 'L3', RS: 'R3',
    UP: 'D-pad ↑', DOWN: 'D-pad ↓', LEFT: 'D-pad ←', RIGHT: 'D-pad →', GUIDE: 'Guide',
  },
  generic: {
    A: 'Primary', B: 'Secondary', X: 'West', Y: 'North',
    LB: 'Shoulder L', RB: 'Shoulder R', LT: 'Trigger L', RT: 'Trigger R',
    BACK: 'Select', START: 'Start', LS: 'L3', RS: 'R3',
    UP: 'D-pad ↑', DOWN: 'D-pad ↓', LEFT: 'D-pad ←', RIGHT: 'D-pad →', GUIDE: 'Guide',
  },
  raw: {
    A: 'Button 0', B: 'Button 1', X: 'Button 2', Y: 'Button 3',
    LB: 'Button 4', RB: 'Button 5', LT: 'Button 6', RT: 'Button 7',
    BACK: 'Button 8', START: 'Button 9', LS: 'Button 10', RS: 'Button 11',
    UP: 'Button 12', DOWN: 'Button 13', LEFT: 'Button 14', RIGHT: 'Button 15', GUIDE: 'Button 16',
  },
};

export function labelsForFamily(family) {
  return FAMILY_LABELS[family] ?? FAMILY_LABELS.generic;
}

export function classifyGamepad(gamepad) {
  const id = String(gamepad?.id ?? '');
  let family = 'generic';
  if (/dualsense|dualshock|playstation|sony|054c/i.test(id)) family = 'playstation';
  else if (/xbox|xinput|microsoft|045e/i.test(id)) family = 'xbox';
  const standard = gamepad?.mapping === 'standard' && Array.isArray(gamepad?.buttons);
  return {
    family,
    familyName: FAMILY_NAMES[family],
    standard,
    supported: standard,
    mappingLabel: standard ? 'standard' : (gamepad?.mapping ? String(gamepad.mapping) : 'non-standard'),
  };
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const finiteOr = (value, fallback) => (Number.isFinite(value) ? value : fallback);

function buttonValue(button) {
  if (!button) return 0;
  if (Number.isFinite(button.value)) return clamp(button.value, 0, 1);
  return button.pressed ? 1 : 0;
}

function triggerActive(value) {
  return value > TRIGGER_ACTIVE_THRESHOLD;
}

function digitalActive(button, value) {
  return Boolean(button?.pressed) || value >= 0.5;
}

export function readGamepadState(gamepad) {
  if (!gamepad) return null;
  const info = classifyGamepad(gamepad);
  const id = String(gamepad.id ?? '');
  const axes = Array.isArray(gamepad.axes)
    ? gamepad.axes.map((value) => clamp(finiteOr(value, 0), -1, 1))
    : [];
  const buttons = Array.isArray(gamepad.buttons) ? gamepad.buttons : [];

  if (!info.supported) {
    const rawButtons = buttons
      .map((button, index) => ({
        index,
        active: Boolean(button?.pressed) || buttonValue(button) >= 0.5,
        value: buttonValue(button),
      }))
      .filter((item) => item.active);
    return {
      connected: true,
      id,
      family: 'raw',
      detectedFamily: info.family,
      familyName: FAMILY_NAMES.raw,
      mapping: info.mappingLabel,
      supported: false,
      inputs: {},
      activeKeys: [],
      triggers: {
        L2: { value: 0, active: false, percent: 0 },
        R2: { value: 0, active: false, percent: 0 },
      },
      sticks: {
        LS: { x: axes[0] ?? 0, y: axes[1] ?? 0 },
        RS: { x: axes[2] ?? 0, y: axes[3] ?? 0 },
      },
      raw: {
        buttons: rawButtons,
        axes,
        buttonsCount: buttons.length,
        axesCount: axes.length,
      },
      buttonsCount: buttons.length,
      axesCount: axes.length,
    };
  }

  const inputs = {};
  const activeKeys = [];
  for (const [indexString, key] of Object.entries(STANDARD_BUTTON_MAP)) {
    const index = Number(indexString);
    const button = buttons[index];
    const value = buttonValue(button);
    const analog = TRIGGER_KEYS.has(key);
    const active = analog ? triggerActive(value) : digitalActive(button, value);
    inputs[key] = {
      key,
      active,
      value: analog ? value : (active ? 1 : 0),
      analog,
    };
    if (active) activeKeys.push(key);
  }
  const l2 = inputs.LT?.value ?? 0;
  const r2 = inputs.RT?.value ?? 0;
  const ls = { x: axes[0] ?? 0, y: axes[1] ?? 0 };
  const rs = { x: axes[2] ?? 0, y: axes[3] ?? 0 };
  return {
    connected: true,
    id,
    family: info.family,
    detectedFamily: info.family,
    familyName: info.familyName,
    mapping: 'standard',
    supported: true,
    inputs,
    activeKeys,
    triggers: {
      L2: { value: l2, active: l2 > TRIGGER_ACTIVE_THRESHOLD, percent: Math.round(l2 * 100) },
      R2: { value: r2, active: r2 > TRIGGER_ACTIVE_THRESHOLD, percent: Math.round(r2 * 100) },
    },
    sticks: { LS: ls, RS: rs },
    raw: {
      buttons: [],
      axes,
      buttonsCount: buttons.length,
      axesCount: axes.length,
    },
    buttonsCount: buttons.length,
    axesCount: axes.length,
  };
}

function initialLatch(key) {
  return {
    key,
    active: false,
    value: 0,
    since: 0,
    holdMs: 0,
    lastRelease: null,
    presses: 0,
    repeatCount: 0,
    osRepeats: 0,
  };
}

function latchDown(state, now) {
  if (state.active) return null;
  state.active = true;
  state.since = now;
  state.holdMs = 0;
  state.presses += 1;
  state.repeatCount = state.lastRelease != null && now - state.lastRelease <= REPEAT_WINDOW_MS
    ? state.repeatCount + 1
    : 0;
  return {
    type: 'press',
    key: state.key,
    at: now,
    repeatCount: state.repeatCount,
    presses: state.presses,
  };
}

function latchUp(state, now) {
  if (!state.active) return null;
  state.active = false;
  state.holdMs = now - state.since;
  state.lastRelease = now;
  return {
    type: 'release',
    key: state.key,
    at: now,
    heldMs: state.holdMs,
    repeatCount: state.repeatCount,
  };
}

export class GamepadTracker {
  constructor() {
    this.states = new Map();
  }

  reset() {
    this.states.clear();
  }

  update(snapshot, now) {
    const events = [];
    if (!snapshot || !snapshot.connected || !snapshot.supported) {
      for (const state of this.states.values()) {
        if (!state.active) continue;
        events.push({
          type: 'release',
          key: state.key,
          at: now,
          heldMs: now - state.since,
          repeatCount: state.repeatCount,
          reason: snapshot ? 'unmapped' : 'disconnect',
        });
      }
      this.states.clear();
      return { events, activeKeys: [], active: [], combo: null };
    }

    for (const key of ALL_INPUT_KEYS) {
      const input = snapshot.inputs[key];
      if (!input) continue;
      let state = this.states.get(key);
      if (!state) {
        state = initialLatch(key);
        this.states.set(key, state);
      }
      const wasActive = state.active;
      const previousValue = state.value;
      state.value = input.value;
      if (input.active && !wasActive) {
        const event = latchDown(state, now);
        if (event) {
          event.value = input.value;
          events.push(event);
        }
      } else if (!input.active && wasActive) {
        const event = latchUp(state, now);
        if (event) {
          event.value = previousValue;
          events.push(event);
        }
      } else if (input.active) {
        state.holdMs = now - state.since;
        if (Math.abs(input.value - previousValue) >= 0.02) {
          events.push({ type: 'analog', key, at: now, value: input.value });
        }
      }
    }

    const active = snapshot.activeKeys.map((key) => {
      const state = this.states.get(key);
      if (!state) return { key, value: 0, since: now, holdMs: 0, repeatCount: 0 };
      return {
        key,
        value: state.value,
        since: state.since,
        holdMs: now - state.since,
        repeatCount: state.repeatCount,
      };
    });
    const combo = snapshot.activeKeys.length > 1 ? snapshot.activeKeys : null;
    return { events, activeKeys: snapshot.activeKeys, active, combo };
  }
}

export class KeyboardTracker {
  constructor() {
    this.states = new Map();
    this.everDetected = false;
  }

  reset() {
    this.states.clear();
  }

  down(key, repeat, now) {
    this.everDetected = true;
    let state = this.states.get(key);
    if (!state) {
      state = initialLatch(key);
      this.states.set(key, state);
    }
    if (repeat) {
      if (!state.active) return null;
      state.osRepeats += 1;
      return { type: 'repeat', key, at: now, repeatCount: state.osRepeats, presses: state.presses };
    }
    const event = latchDown(state, now);
    return event ? { ...event, type: 'key-down' } : null;
  }

  up(key, now) {
    const state = this.states.get(key);
    if (!state) return null;
    const event = latchUp(state, now);
    return event ? { ...event, type: 'key-up' } : null;
  }

  active(now) {
    return [...this.states.values()]
      .filter((state) => state.active)
      .map((state) => ({
        key: state.key,
        holdMs: now - state.since,
        repeatCount: state.repeatCount,
        presses: state.presses,
        osRepeats: state.osRepeats,
      }));
  }

  get detected() {
    return this.everDetected;
  }
}

export class MouseTracker {
  constructor() {
    this.states = new Map();
    this.x = 0;
    this.y = 0;
    this.dx = 0;
    this.dy = 0;
    this.moved = false;
    this.lastAt = null;
  }

  reset() {
    this.states.clear();
    this.dx = 0;
    this.dy = 0;
  }

  move(x, y, dx, dy, now) {
    this.x = clamp(finiteOr(x, 0), -1, 1);
    this.y = clamp(finiteOr(y, 0), -1, 1);
    this.dx = finiteOr(dx, 0);
    this.dy = finiteOr(dy, 0);
    this.moved = true;
    this.lastAt = now;
  }

  button(index, down, now) {
    let state = this.states.get(index);
    if (!state) {
      state = initialLatch(index);
      this.states.set(index, state);
    }
    if (down) {
      const event = latchDown(state, now);
      return event ? { ...event, type: 'mouse-down', button: index } : null;
    }
    const event = latchUp(state, now);
    return event ? { ...event, type: 'mouse-up', button: index } : null;
  }

  active(now) {
    return [...this.states.values()]
      .filter((state) => state.active)
      .map((state) => ({
        button: state.key,
        holdMs: now - state.since,
        repeatCount: state.repeatCount,
        presses: state.presses,
      }));
  }

  get detected() {
    return this.moved || this.states.size > 0;
  }
}
