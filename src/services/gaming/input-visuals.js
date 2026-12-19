// Generic device visuals and control-guidance maths.
//
// This module knows how to label PlayStation/Xbox tokens, translate physical
// keyboard codes and compare an API-supplied action table with the selected
// device. It contains no game, button mapping, platform list or action table.

import { UNAVAILABLE_MESSAGE } from '../../api/schemas.js';

export const INPUT_VISUALS = [
  {
    id: 'dualsense',
    label: 'PlayStation DualSense',
    short: 'DualSense',
    family: 'playstation',
    kind: 'gamepad',
    asset: 'dualsense',
    note: 'Existing 3D X-Ray (GLB + mapping JSON + 17 connected-shell hotspots) is opened unchanged.',
  },
  {
    id: 'dualshock',
    label: 'PlayStation DualShock',
    short: 'DualShock',
    family: 'playstation',
    kind: 'gamepad',
    asset: 'ds4',
    note: '2D SVG layers from e7d/gamepad-viewer (MIT).',
  },
  {
    id: 'xbox',
    label: 'Xbox controller',
    short: 'Xbox',
    family: 'xbox',
    kind: 'gamepad',
    asset: 'xbox-one',
    note: '2D SVG layers from e7d/gamepad-viewer (MIT).',
  },
  {
    id: 'keyboard-mouse',
    label: 'Keyboard + mouse',
    short: 'Keyboard + mouse',
    family: 'desktop',
    kind: 'desktop',
  },
  {
    id: 'touch',
    label: 'Touch / tablet',
    short: 'Touch',
    family: 'touch',
    kind: 'touch',
  },
];

export function visualById(id) {
  return INPUT_VISUALS.find((visual) => visual.id === id) ?? null;
}

const PLAYSTATION_LABELS = {
  A: 'Cross', B: 'Circle', X: 'Square', Y: 'Triangle',
  LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', LS: 'L3', RS: 'R3',
  'L-STICK': 'Left stick', 'R-STICK': 'Right stick',
  BACK: 'Create / Share', START: 'Options', GUIDE: 'PS',
  UP: 'D-pad ↑', DOWN: 'D-pad ↓', LEFT: 'D-pad ←', RIGHT: 'D-pad →',
};

const XBOX_LABELS = {
  A: 'A', B: 'B', X: 'X', Y: 'Y',
  LB: 'LB', RB: 'RB', LT: 'LT', RT: 'RT', LS: 'LS', RS: 'RS',
  'L-STICK': 'Left stick', 'R-STICK': 'Right stick',
  BACK: 'View', START: 'Menu', GUIDE: 'Guide',
  UP: 'D-pad ↑', DOWN: 'D-pad ↓', LEFT: 'D-pad ←', RIGHT: 'D-pad →',
};

export function labelGamepadTokens(tokens, visualId) {
  const map = visualId === 'dualsense' || visualId === 'dualshock' ? PLAYSTATION_LABELS : XBOX_LABELS;
  return (tokens ?? []).map((token) => map[token] ?? token);
}

const PC_CODE_MAP = {
  Mouse: ['Mouse'],
  LMB: ['Mouse0'],
  MMB: ['Mouse1'],
  RMB: ['Mouse2'],
  'Mouse 4': ['Mouse3'],
  'Mouse 5': ['Mouse4'],
  Space: ['Space'],
  Shift: ['ShiftLeft', 'ShiftRight'],
  Ctrl: ['ControlLeft', 'ControlRight'],
  Alt: ['AltLeft', 'AltRight'],
  Enter: ['Enter'],
  Tab: ['Tab'],
  Escape: ['Escape'],
};

export function tokenToCodes(token) {
  if (PC_CODE_MAP[token]) return [...PC_CODE_MAP[token]];
  if (typeof token !== 'string') return [];
  const upper = token.toUpperCase();
  if (upper.length === 1 && /[A-Z]/.test(upper)) return [`Key${upper}`];
  if (upper.length === 1 && /[0-9]/.test(upper)) return [`Digit${upper}`];
  return [token];
}

export function codesForTokens(tokens) {
  return (tokens ?? []).flatMap((token) => tokenToCodes(token));
}

export function codeToToken(code) {
  if (!code) return '';
  if (code === 'Space') return 'Space';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift';
  if (code === 'ControlLeft' || code === 'ControlRight') return 'Ctrl';
  if (code === 'AltLeft' || code === 'AltRight') return 'Alt';
  if (code === 'Mouse0') return 'LMB';
  if (code === 'Mouse1') return 'MMB';
  if (code === 'Mouse2') return 'RMB';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Mouse')) return `Mouse ${Number(code.slice(5)) + 1}`;
  return code;
}

export function statusLabelFor(status) {
  switch (status) {
    case 'verified': return 'Verified from provider';
    case 'custom': return 'Custom binding (this browser)';
    case 'default': return 'Provider default';
    case 'suggested': return 'Suggested layout · unverified';
    case 'unmapped': return 'Not mapped by provider';
    case 'unavailable': return 'Data unavailable from connected providers';
    default: return 'Unverified provider data';
  }
}

function normaliseLabel(value) {
  return String(value ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function findAction(game, label) {
  if (!game || !Array.isArray(game.actions)) return null;
  const target = normaliseLabel(label);
  for (const entry of game.actions) {
    if (normaliseLabel(entry.label) === target) return entry;
    if ((entry.aliases ?? []).some((alias) => normaliseLabel(alias) === target)) return entry;
    if (entry.id === target.replace(/\s+/g, '-')) return entry;
  }
  return null;
}

export const UNAVAILABLE_SUPPORT = Object.freeze({
  supported: false,
  status: 'unavailable',
  label: 'Data unavailable from connected providers',
  note: UNAVAILABLE_MESSAGE,
});

export function deviceSupportForProfile(profile, visualId) {
  const support = profile?.deviceSupport?.[visualId];
  if (support) return support;
  return {
    ...UNAVAILABLE_SUPPORT,
    note: profile
      ? `The connected provider did not supply support data for ${visualId}.`
      : UNAVAILABLE_MESSAGE,
  };
}

export function configurationLabelForProfile(profile, visualId, bindings = {}) {
  const support = deviceSupportForProfile(profile, visualId);
  if (!support.supported) return { label: support.label, status: support.status ?? 'unavailable' };
  const gameId = profile?.id ?? profile?.gameId ?? '';
  if (visualId === 'keyboard-mouse') {
    const custom = Object.keys(bindings?.[gameId] ?? {}).length > 0;
    if (custom) return { label: 'Custom bindings (this browser)', status: 'custom' };
  }
  return { label: support.label, status: support.status ?? 'default' };
}

function guidanceForAction(action, visualId, bindings, gameId) {
  if (!action) return null;
  if (visualId === 'keyboard-mouse') {
    const pc = action.pc ?? action.keyboardMouse ?? null;
    if (!pc) return null;
    const binding = bindings?.[gameId]?.[action.id];
    const tokens = binding?.tokens ?? pc.tokens ?? [];
    const codes = binding?.codes ?? pc.codes ?? codesForTokens(tokens);
    const status = binding ? 'custom' : (pc.status ?? 'default');
    return {
      label: action.label,
      tokens: [...tokens],
      inputTokens: [...codes].filter((code) => code !== 'Mouse'),
      codes: [...codes],
      status,
      statusLabel: statusLabelFor(status),
      verified: status === 'verified',
      bindable: pc.bindable !== false,
      note: pc.note ?? '',
    };
  }
  if (visualId === 'touch') {
    const touch = action.touch ?? null;
    if (!touch) return null;
    const status = touch.status ?? 'default';
    return {
      label: action.label,
      tokens: [...touch.tokens],
      inputTokens: [...touch.tokens],
      codes: [],
      status,
      statusLabel: statusLabelFor(status),
      verified: status === 'verified',
      bindable: false,
      note: touch.note ?? '',
    };
  }
  if (visualId === 'dualsense' || visualId === 'dualshock' || visualId === 'xbox') {
    const gamepad = action.gamepad ?? null;
    if (!gamepad) return null;
    const neutral = visualId === 'xbox' ? gamepad.xbox : gamepad.playstation;
    if (!Array.isArray(neutral)) return null;
    const tokens = labelGamepadTokens(neutral, visualId);
    const status = gamepad.status ?? 'suggested';
    return {
      label: action.label,
      tokens,
      inputTokens: [...neutral],
      codes: [],
      status,
      statusLabel: statusLabelFor(status),
      verified: status === 'verified',
      bindable: false,
      note: gamepad.note ?? '',
    };
  }
  return null;
}

export function guidanceForStepProfile(profile, step, visualId, bindings = {}) {
  const support = deviceSupportForProfile(profile, visualId);
  const base = {
    gameId: profile?.id ?? profile?.gameId ?? null,
    gameLabel: profile?.name ?? profile?.id ?? null,
    platform: profile?.platform ?? '',
    platformDetail: profile?.platformDetail ?? '',
    visualId,
    supported: support.supported !== false,
    status: support.status ?? 'unavailable',
    statusLabel: statusLabelFor(support.status ?? 'unavailable'),
    label: support.label,
    note: support.note,
    sourceIds: profile?.sourceIds ?? [],
    sources: profile?.sources ?? [],
    controls: [],
  };
  if (!profile || !base.supported) return base;
  for (const control of step?.controls ?? []) {
    const entry = findAction(profile, control.label);
    const guided = guidanceForAction(entry, visualId, bindings, base.gameId);
    if (guided) base.controls.push(guided);
    else {
      base.controls.push({
        label: control.label,
        tokens: [],
        codes: [],
        status: 'unmapped',
        statusLabel: statusLabelFor('unmapped'),
        verified: false,
        bindable: false,
        note: visualId === 'keyboard-mouse' ? 'No action row matched this step label.' : '',
      });
    }
  }
  return base;
}

export function guidanceForGameProfile(profile, visualId, bindings = {}) {
  const support = deviceSupportForProfile(profile, visualId);
  const base = {
    gameId: profile?.id ?? profile?.gameId ?? null,
    gameLabel: profile?.name ?? profile?.id ?? null,
    platform: profile?.platform ?? '',
    platformDetail: profile?.platformDetail ?? '',
    visualId,
    supported: support.supported !== false,
    status: support.status ?? 'unavailable',
    statusLabel: statusLabelFor(support.status ?? 'unavailable'),
    label: support.label,
    note: support.note,
    sourceIds: profile?.sourceIds ?? [],
    sources: profile?.sources ?? [],
    controls: [],
  };
  if (!profile || !base.supported) return base;
  for (const entry of profile.actions ?? []) {
    const guided = guidanceForAction(entry, visualId, bindings, base.gameId);
    if (guided) base.controls.push({ ...guided, actionId: entry.id });
  }
  return base;
}
