// Universal Input X-Ray overlay.
//
// One shared engine for five visuals: the preserved DualSense 3D X-Ray (opened
// unchanged), 2D DualShock and Xbox layers (e7d/gamepad-viewer, MIT), a
// keyboard + mouse schematic with editable bindings, and a touch/tablet surface
// with swipe direction and target-cell readout. No new GLB/GLTF is created and
// no Three.js scene is added here; the only 3D viewer is the existing one,
// imported lazily when its button is pressed.

import { el } from '../broadcast/dom.js';
import {
  browserCapabilities, inputDeviceStore, mouseCode, swipeTargetLabel, visualLabel,
} from '../../services/gaming/input-device.js';
import { controlBindings, controlService } from '../../services/gaming/control-service.js';
import { codeToToken, INPUT_VISUALS, labelGamepadTokens, visualById } from '../../services/gaming/input-visuals.js';
import { technicalSourcesByIds } from '../../api/technical-sources.js';
import { createInputMonitor } from './input-monitor.js';
import { createController2D } from './controller-2d.js';
import { createKeyboardMouse } from './keyboard-mouse.js';
import { createTouchPad } from './touch-pad.js';

const TAB_IDS = ['auto', ...INPUT_VISUALS.map((visual) => visual.id)];
const SIMULATABLE = new Set(['dualshock', 'xbox', 'keyboard-mouse', 'touch']);

function button(label, className = 'ix-btn') {
  const node = el('button', className, label);
  node.type = 'button';
  return node;
}

function setText(node, text) {
  if (node && node.textContent !== text) node.textContent = text;
}

function setAttr(node, name, value) {
  if (node && node.getAttribute(name) !== value) node.setAttribute(name, value);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hasCode(list, code) {
  return Array.isArray(list) && list.includes(code);
}

function externalLink(label, url) {
  const link = el('a', 'ix-source-link', label);
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function simCta(label, onToggle) {
  const node = button(label, 'ix-btn ix-btn--small ix-btn--sim');
  node.setAttribute('aria-pressed', 'false');
  node.addEventListener('click', onToggle);
  return node;
}

function controllerOfflinePanel(mode, onToggle) {
  const card = el('section', 'ix2d-empty');
  const xbox = mode === 'xbox';
  const name = xbox ? 'Xbox controller' : 'DualShock 4';
  const copy = el('div', 'ix2d-empty-copy');
  copy.append(
    el('span', 'ix-eyebrow', 'OFFLINE · LAYOUT PREVIEW'),
    el('strong', '', `No ${name} connected yet`),
    el('p', '', `Connect by USB or Bluetooth, then press any button so the browser exposes it. The standard 2D ${name} layout stays visible above as a dimmed preview — not live hardware evidence.`),
  );

  const steps = el('ol', 'ix2d-empty-steps');
  for (const [index, text] of [
    'Connect the controller',
    'Press any button',
    'Pick it under Connected gamepads',
  ].entries()) {
    const step = el('li', 'ix2d-empty-step');
    step.append(el('b', '', String(index + 1)), el('span', '', text));
    steps.append(step);
  }

  const foot = el('div', 'ix2d-empty-foot');
  foot.append(
    simCta('Run simulated input (not hardware)', onToggle),
    el('small', 'ix-muted', 'Simulated input is labelled SIMULATED and is never counted as hardware.'),
  );
  card.append(copy, steps, foot);
  return card;
}

// ---- Simulated test feeds (clearly never presented as hardware) -----------

function makeGamepadSimulation(tMs) {
  const t = tMs % 7600;
  const press = (start, end) => t >= start && t <= end;
  const inputs = {};
  const activeKeys = [];
  const add = (key, active, value) => {
    const on = Boolean(active);
    inputs[key] = { key, active: on, value: on ? (value ?? 1) : 0, analog: key === 'LT' || key === 'RT' };
    if (on) activeKeys.push(key);
  };
  add('A', press(400, 900));
  add('B', press(1100, 1500));
  add('X', press(1700, 2100));
  add('Y', press(2300, 2700));
  add('LB', press(2900, 3200));
  add('RB', press(3300, 3600));
  const rt = press(3800, 4500) ? (t < 4300 ? (t - 3800) / 500 : Math.max(0, 1 - (t - 4300) / 200)) : 0;
  const lt = press(4700, 5300) ? (t < 5100 ? (t - 4700) / 400 : Math.max(0, 1 - (t - 5100) / 200)) : 0;
  add('RT', rt > 0.06, rt);
  add('LT', lt > 0.06, lt);
  const lx = Math.sin((t / 1000) * ((Math.PI * 2) / 2.4)) * 0.85;
  const ly = Math.cos((t / 1000) * ((Math.PI * 2) / 2.4)) * 0.5;
  const rx = Math.sin((t / 1000) * ((Math.PI * 2) / 1.7) + 1) * 0.75;
  const ry = Math.sin((t / 1000) * ((Math.PI * 2) / 1.3)) * 0.55;
  add('LS', press(5400, 5520));
  add('RS', press(5580, 5700));
  add('START', press(5820, 5950));
  add('BACK', press(6000, 6150));
  add('UP', press(6220, 6350));
  add('DOWN', press(6400, 6550));
  add('LEFT', press(6600, 6750));
  add('RIGHT', press(6800, 6950));
  return {
    connected: true,
    supported: true,
    inputs,
    activeKeys,
    triggers: {
      L2: { value: lt, active: lt > 0.06, percent: Math.round(lt * 100) },
      R2: { value: rt, active: rt > 0.06, percent: Math.round(rt * 100) },
    },
    sticks: { LS: { x: lx, y: ly }, RS: { x: rx, y: ry } },
    touchpad: press(7200, 7400),
    raw: { buttons: [], axes: [] },
  };
}

function makeKbmSimulation(tMs) {
  const t = tMs % 6400;
  const press = (start, end) => t >= start && t <= end;
  const keysDown = [];
  const add = (code, active) => { if (active) keysDown.push(code); };
  add('ShiftLeft', press(700, 2000));
  add('KeyW', press(300, 1500));
  add('KeyA', press(900, 1300));
  add('KeyS', press(1650, 2250));
  add('KeyD', press(1950, 2450));
  add('KeyE', press(2550, 2850));
  add('Space', press(2950, 3350));
  add('KeyQ', press(3500, 3800));
  add('KeyR', press(3900, 4200));
  add('ControlLeft', press(4300, 4650));
  add('Digit1', press(4750, 5000));
  add('Digit2', press(4950, 5200));
  const mouseButtons = [];
  if (press(1400, 1520)) mouseButtons.push('Mouse0');
  if (press(2120, 2260)) mouseButtons.push('Mouse2');
  return {
    keysDown,
    mouseButtons,
    mouse: {
      x: 0.5 + Math.cos((t / 6400) * Math.PI * 2) * 0.34,
      y: 0.5 + Math.sin((t / 6400) * Math.PI * 2 * 1.3) * 0.26,
      dx: 0,
      dy: 0,
      moved: true,
    },
  };
}

const TOUCH_GESTURES = [
  { direction: 'up', from: { x: 0.5, y: 0.72 }, to: { x: 0.5, y: 0.34 } },
  { direction: 'right', from: { x: 0.28, y: 0.5 }, to: { x: 0.72, y: 0.5 } },
  { direction: 'down', from: { x: 0.5, y: 0.28 }, to: { x: 0.5, y: 0.66 } },
  { direction: 'left', from: { x: 0.72, y: 0.5 }, to: { x: 0.28, y: 0.5 } },
];

function makeTouchSimulation(tMs) {
  const span = 1600;
  const t = tMs % (span * TOUCH_GESTURES.length);
  const index = Math.floor(t / span) % TOUCH_GESTURES.length;
  const phase = (t % span) / span;
  const gesture = TOUCH_GESTURES[index];
  const local = Math.min(1, phase / 0.72);
  if (phase < 0.78) {
    const x = lerp(gesture.from.x, gesture.to.x, local);
    const y = lerp(gesture.from.y, gesture.to.y, local);
    return {
      touches: [{ id: 900 + index, x, y, startX: gesture.from.x, startY: gesture.from.y, moved: local > 0.01 }],
      lastSwipe: {
        direction: gesture.direction,
        dx: Math.round((x - gesture.from.x) * 100),
        dy: Math.round((y - gesture.from.y) * 100),
        distance: Math.round(Math.hypot(x - gesture.from.x, y - gesture.from.y) * 100),
        from: { ...gesture.from },
        to: { x, y },
      },
    };
  }
  return {
    touches: [],
    lastSwipe: {
      direction: gesture.direction,
      dx: Math.round((gesture.to.x - gesture.from.x) * 100),
      dy: Math.round((gesture.to.y - gesture.from.y) * 100),
      distance: Math.round(Math.hypot(gesture.to.x - gesture.from.x, gesture.to.y - gesture.from.y) * 100),
      from: { ...gesture.from },
      to: { ...gesture.to },
    },
  };
}

function simulationSnapshot(visualId, tMs) {
  if (visualId === 'touch') return makeTouchSimulation(tMs);
  if (visualId === 'keyboard-mouse') return makeKbmSimulation(tMs);
  return makeGamepadSimulation(tMs);
}

export function mountInputXray({ initialGameId = null } = {}) {
  let gameId = initialGameId && controlService.game(initialGameId) ? initialGameId : 'general';
  let opened = false;
  let disposed = false;
  let lastFocus = null;
  let previousOverflow = '';
  let raf = 0;
  let loopRunning = false;
  let sim = null;
  let capturing = null;
  let events = [];
  let lastEventAt = null;
  let lastGuidanceKey = '';
  let lastGuidanceGame = 'not-set';
  let lastPadSig = '';
  let lastContextGame = 'not-set';
  let dualSenseViewer = null;
  let dualSenseLoading = false;
  let lastSwitchMode = '';
  let lastRawSig = '';
  let dualSenseButton = null;
  let dualSenseNote = null;
  let resizeDestroys = [];

  const registry = inputDeviceStore;
  const monitor = createInputMonitor({ registry });

  // ---- Overlay shell ------------------------------------------------------

  const root = el('div', 'ix-root');
  root.hidden = true;
  root.tabIndex = -1;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Universal input X-Ray');
  root.dataset.source = 'none';

  const bar = el('header', 'ix-bar');
  const barLeft = el('div', 'ix-bar-left');
  barLeft.append(
    el('span', 'ix-bar-mark', 'IX'),
    el('div', 'ix-bar-title'),
  );
  barLeft.lastChild.append(
    el('strong', '', 'UNIVERSAL INPUT X-RAY'),
    el('small', '', 'Game + platform + input device + control configuration'),
  );
  const tabs = el('div', 'ix-tabs');
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'Input device visual');
  const tabNodes = new Map();
  const tabButtons = [
    { id: 'auto', label: 'Auto' },
    ...INPUT_VISUALS.map((visual) => ({ id: visual.id, label: visual.short })),
  ];
  for (const tab of tabButtons) {
    const node = button(tab.label, 'ix-tab');
    node.setAttribute('role', 'tab');
    node.dataset.device = tab.id;
    node.addEventListener('click', () => {
      stopSimulation();
      stopCapture();
      if (tab.id === 'auto') registry.setManualDevice(null);
      else registry.setManualDevice(tab.id);
      renderTabs(registry.getState());
    });
    tabs.append(node);
    tabNodes.set(tab.id, node);
  }
  const closeButton = button('Close', 'ix-close');
  bar.append(barLeft, tabs, closeButton);
  root.append(bar);

  const body = el('div', 'ix-body');
  const stage = el('section', 'ix-stage');
  const stageHead = el('div', 'ix-stage-head');
  const stageCopy = el('div', 'ix-stage-copy');
  const modeTitle = el('h2', 'ix-mode-title', 'Keyboard + mouse');
  const modeNote = el('p', 'ix-mode-note', '');
  stageCopy.append(el('span', 'ix-eyebrow', 'INPUT X-RAY VISUAL'), modeTitle, modeNote);
  const stageMeta = el('div', 'ix-stage-meta');
  const sourceBadge = el('span', 'ix-badge ix-badge--source', 'NO INPUT EVENT YET');
  const selectionBadge = el('span', 'ix-badge ix-badge--selection', 'AUTO');
  const simButton = button('Run simulated input (not hardware)', 'ix-btn ix-btn--sim');
  simButton.setAttribute('aria-pressed', 'false');
  stageMeta.append(sourceBadge, selectionBadge, simButton);
  stageHead.append(stageCopy, stageMeta);

  const viewport = el('div', 'ix-viewport');
  const views = {};
  const offlineCards = {};
  const liveChipNodes = {};
  const chipNodes = {};

  // DualSense panel: the existing 3D viewer is untouched and opened from here.
  {
    const view = el('div', 'ix-view ix-view--dualsense');
    view.hidden = true;
    view.dataset.view = 'dualsense';
    const hero = el('div', 'ix-ds-hero');
    const title = el('h3', '', 'PlayStation DualSense 3D X-Ray');
    const copy = el('p', '', 'The existing Three.js viewer stays exactly as it is: public/models/dualsense.glb, its mapping JSON, the 17 connected-shell hotspots and its live input test. It opens over this panel.');
    dualSenseButton = button('Open DualSense 3D X-Ray', 'ix-btn ix-btn--primary');
    dualSenseButton.addEventListener('click', openDualSense);
    dualSenseNote = el('p', 'ix-hint', 'Opening this viewer loads the existing GLB on demand. Its own simulated demo is labelled separately from real hardware input.');
    hero.append(el('span', 'ix-eyebrow', 'PRESERVED VIEWER'), title, copy, dualSenseButton, dualSenseNote);
    const facts = el('ul', 'ix-facts');
    for (const text of [
      'Model: public/models/dualsense.glb — 5,864,316 bytes, attribution in public/models/dualsense-notice.txt.',
      'Mapping: public/models/dualsense.json — 17 connected-shell hotspots, mapping “select: shell”.',
      'Live input adapters: readGamepadState and GamepadTracker from src/design/dualsense/live-input.js are reused by this X-Ray.',
      'No second GLB/GLTF or Three.js scene was added for the universal modes.',
    ]) facts.append(el('li', '', text));
    const liveWrap = el('div', 'ix-view-live');
    const liveChips = el('div', 'ix-live-chips');
    liveWrap.append(el('span', 'ix-eyebrow', 'STANDARD MAPPING · LIVE LEGEND'), liveChips);
    view.append(hero, facts, liveWrap);
    views.dualsense = view;
    chipNodes.dualsense = liveChips;
  }

  // DualShock and Xbox 2D layers.
  for (const { mode, label, view: created } of [
    { mode: 'dualshock', label: 'PLAYSTATION DUALSHOCK 4 · 2D LAYERS', view: createController2D({ variant: 'ds4' }) },
    { mode: 'xbox', label: 'XBOX CONTROLLER 2D LAYERS', view: createController2D({ variant: 'xbox' }) },
  ]) {
    const view = el('div', `ix-view ix-view--${mode}`);
    view.hidden = true;
    view.dataset.view = mode;
    const labelLine = el('span', 'ix-view-label', label);
    const offline = controllerOfflinePanel(mode, toggleSimulation);
    const liveChips = el('div', 'ix-live-chips');
    view.append(labelLine, created.root, offline, liveChips);
    views[mode] = view;
    offlineCards[mode] = offline;
    chipNodes[mode] = liveChips;
    views[`${mode}-controller`] = created;
    resizeDestroys.push(created.destroy);
  }

  // Keyboard + mouse panel.
  const keyboardMouse = createKeyboardMouse();
  {
    const view = el('div', 'ix-view ix-view--keyboard-mouse');
    view.hidden = true;
    view.dataset.view = 'keyboard-mouse';
    const awaitBanner = el('p', 'ix-awaiting', 'No real input event yet — this is the neutral default layout. Press a key, move the mouse or touch the page while this X-Ray is open.');
    const liveChips = el('div', 'ix-live-chips');
    const labelLine = el('span', 'ix-view-label', 'KEYBOARD + MOUSE · PHYSICAL KEY POSITIONS');
    view.append(awaitBanner, labelLine, keyboardMouse.root, liveChips);
    views['keyboard-mouse'] = view;
    views['keyboard-mouse-await'] = awaitBanner;
    chipNodes['keyboard-mouse'] = liveChips;
  }

  // Touch / tablet panel.
  const touchPad = createTouchPad({ onSimulate: toggleSimulation });
  {
    const view = el('div', 'ix-view ix-view--touch');
    view.hidden = true;
    view.dataset.view = 'touch';
    const liveChips = el('div', 'ix-live-chips');
    const labelLine = el('span', 'ix-view-label', 'TOUCH / TABLET · VIEWPORT MAP');
    view.append(labelLine, touchPad.root, liveChips);
    views.touch = view;
    chipNodes.touch = liveChips;
  }

  // Raw gamepad panel (non-standard mapping).
  const rawView = el('div', 'ix-view ix-view--raw');
  rawView.hidden = true;
  rawView.dataset.view = 'raw';
  const rawTitle = el('h3', '', 'Unmapped gamepad — raw input only');
  const rawNote = el('p', 'ix-mode-note', '');
  const rawButtons = el('div', 'ix-raw-buttons');
  const rawAxes = el('p', 'ix-raw-axes', 'Axes: none');
  rawView.append(el('span', 'ix-eyebrow', 'BROWSER EVIDENCE'), rawTitle, rawNote, rawButtons, rawAxes);
  views.raw = rawView;

  for (const key of ['dualsense', 'dualshock', 'xbox', 'keyboard-mouse', 'touch', 'raw']) viewport.append(views[key]);
  const privacyLine = el('p', 'ix-privacy', 'Local only: physical key positions (KeyboardEvent.code), pointer position/buttons and gamepad snapshots are read while this X-Ray is open. Typed characters are never read, recorded or transmitted. Closing the X-Ray stops every listener.');
  stage.append(stageHead, viewport, privacyLine);

  // ---- Side panel ---------------------------------------------------------

  const side = el('aside', 'ix-side');

  const statusCard = el('section', 'ix-card ix-card--status');
  const statusHead = el('div', 'ix-card-head');
  statusHead.append(el('h3', '', 'Detection'), el('span', 'ix-card-tag', 'BROWSER EVIDENCE'));
  const capList = el('ul', 'ix-cap-list');
  const capNodes = {};
  for (const [key, label] of [
    ['gamepadApi', 'Gamepad API'],
    ['keyboardEvents', 'Keyboard events'],
    ['pointerEvents', 'Pointer events'],
    ['touchReported', 'Touch reported'],
  ]) {
    const item = el('li', 'ix-cap');
    item.dataset.cap = key;
    const dot = el('span', 'ix-cap-dot');
    const name = el('strong', '', label);
    const value = el('small', '', '…');
    item.append(dot, name, value);
    capList.append(item);
    capNodes[key] = item;
  }
  const selectionLine = el('p', 'ix-selection-line', '');
  const padsHead = el('div', 'ix-card-subhead');
  const padsCount = el('span', 'ix-card-tag', '0 CONNECTED');
  const useAutoButton = button('Use auto detection', 'ix-btn ix-btn--small ix-btn--quiet');
  useAutoButton.addEventListener('click', () => {
    stopSimulation();
    registry.setManualDevice(null);
  });
  padsHead.append(el('h4', '', 'Connected gamepads'), padsCount, useAutoButton);
  const padList = el('div', 'ix-pad-list');
  const padNote = el('p', 'ix-muted', 'Browsers expose a gamepad only after it reports to the page; some browsers wait for a button press. Detection never claims a model beyond the gamepad id text.');
  statusCard.append(statusHead, capList, selectionLine, padsHead, padList, padNote);

  const contextCard = el('section', 'ix-card ix-card--context');
  const contextHead = el('div', 'ix-card-head');
  contextHead.append(el('h3', '', 'Game + platform + device'), el('span', 'ix-card-tag', 'CONTROL CONFIGURATION'));
  const gameField = el('label', 'ix-field');
  gameField.append(el('span', 'ix-field-label', 'Game context'));
  const gameSelect = el('select', 'ix-select');
  let requestedGameId = initialGameId;
  function renderGameOptions() {
    const games = controlService.games();
    const options = [
      { value: 'general', label: games.length ? 'General (no game)' : 'General input lab · no provider game selected' },
      ...games.map((game) => ({ value: game.id, label: `${game.name} · ${game.platform ?? 'provider'}` })),
    ];
    gameSelect.replaceChildren();
    for (const option of options) {
      const node = el('option', '', option.label);
      node.value = option.value;
      gameSelect.append(node);
    }
    if (gameId !== 'general' && !games.some((game) => game.id === gameId)) gameId = 'general';
    gameSelect.value = gameId;
  }
  renderGameOptions();
  gameSelect.addEventListener('change', () => {
    gameId = gameSelect.value;
    renderContext();
  });
  gameField.append(gameSelect);
  const contextGame = el('strong', 'ix-context-game', 'General input lab');
  const contextPlatform = el('small', 'ix-context-platform', 'Choose a game to see its platform, device support and control configuration.');
  const contextDevice = el('p', 'ix-context-device', '');
  const contextNote = el('p', 'ix-context-note ix-muted', '');
  const controlsList = el('div', 'ix-controls-list');
  const captureLine = el('p', 'ix-capture-line', '');
  captureLine.hidden = true;
  const bindingActions = el('div', 'ix-binding-actions');
  const resetGameButton = button('Reset bindings for this game', 'ix-btn ix-btn--small ix-btn--quiet');
  resetGameButton.addEventListener('click', () => {
    if (gameId === 'general') return;
    controlService.bindings.reset(gameId);
  });
  const resetAllButton = button('Reset all custom bindings', 'ix-btn ix-btn--small ix-btn--quiet');
  resetAllButton.addEventListener('click', () => controlService.bindings.resetAll());
  bindingActions.append(resetGameButton, resetAllButton);
  const contextSources = el('div', 'ix-context-sources');
  const contextSourceLabel = el('span', 'ix-eyebrow', 'SOURCES FOR THIS GAME');
  contextCard.append(
    contextHead, gameField, contextGame, contextPlatform, contextDevice, contextNote,
    controlsList, captureLine, bindingActions, contextSourceLabel, contextSources,
  );

  const eventsCard = el('section', 'ix-card ix-card--events');
  const eventsHead = el('div', 'ix-card-head');
  eventsHead.append(el('h3', '', 'Recent local events'), el('span', 'ix-card-tag', '6 MAX · IN MEMORY'));
  const eventList = el('ol', 'ix-event-list');
  const eventsNote = el('p', 'ix-muted', 'Only the last six events are kept in memory while the X-Ray is open; closing it clears them. Simulated events are marked SIMULATED.');
  eventsCard.append(eventsHead, eventList, eventsNote);

  const assetsCard = el('section', 'ix-card ix-card--assets');
  const assetsHead = el('div', 'ix-card-head');
  assetsHead.append(el('h3', '', 'Sources & attribution'), el('span', 'ix-card-tag', 'LINKED, NOT COPIED'));
  const assetsNote = el('p', 'ix-muted', 'Xbox One and DualShock 4 SVG layers come from e7d/gamepad-viewer under the MIT License; the notice is in public/controllers/LICENSE-gamepad-viewer.txt. The DualSense 3D viewer keeps its own notices in public/models/. No generated 3D asset was added.');
  const assetsList = el('div', 'ix-asset-links');
  for (const source of technicalSourcesByIds([
    'e7d-gamepad-viewer', 'mdn-gamepad-api', 'mdn-keyboard-code',
    'mdn-pointer-events', 'sdl-gamecontrollerdb',
  ])) {
    assetsList.append(externalLink(source.label, source.url));
  }
  assetsCard.append(assetsHead, assetsNote, assetsList);

  side.append(statusCard, contextCard, eventsCard, assetsCard);
  body.append(stage, side);
  root.append(body);
  document.body.append(root);

  let lastHoldTimer = 0;
  function readGamepads() {
    return registry.getState();
  }

  // Clear the visual "pressed" hold timers so a single simulated flash ends.
  // (Nothing is stored; the timer only schedules a redraw.)

  // ---- Tab / badge / view helpers ----------------------------------------

  function renderTabs(state) {
    const active = state.manualDevice ?? 'auto';
    for (const [id, node] of tabNodes) {
      const on = id === active;
      node.classList.toggle('is-active', on);
      node.setAttribute('aria-selected', String(on));
    }
  }

  function showView(mode) {
    if (lastSwitchMode === mode) return;
    lastSwitchMode = mode;
    for (const [id, node] of Object.entries(views)) {
      if (id.endsWith('-controller') || id.endsWith('-await')) continue;
      node.hidden = id !== mode;
    }
  }

  function describeMode(state, displayMode) {
    if (state.source === 'simulated') {
      return {
        title: `SIMULATED — ${visualLabel(displayMode)}`,
        note: 'Generated test sequence in this browser to check the visual. It is not hardware and does not touch real gamepads, keyboard or touch input.',
      };
    }
    if (displayMode === 'raw') {
      return {
        title: 'Raw gamepad input',
        note: state.selected?.note ?? 'The browser reports a non-standard mapping. Only raw button and axis numbers are available.',
      };
    }
    if (displayMode === 'dualsense') {
      return {
        title: 'PlayStation DualSense · preserved 3D X-Ray',
        note: 'The existing Three.js viewer opens over this panel unchanged. Standard-mapping events are listed below; the 3D viewer has its own live test and simulated demo.',
      };
    }
    if (state.awaitingInput) {
      return {
        title: `${visualLabel(displayMode)} · awaiting input`,
        note: 'No real input event has been seen yet. The keyboard + mouse layout is shown as the neutral default, not as a claim that a keyboard is attached.',
      };
    }
    if ((displayMode === 'xbox' || displayMode === 'dualshock')
      && state.selected?.source === 'manual'
      && !state.gamepads.some((pad) => pad.visualId === displayMode)) {
      const name = displayMode === 'xbox' ? 'Xbox controller' : 'DualShock 4';
      return {
        title: `${visualLabel(displayMode)} · not connected`,
        note: `No connected ${name} is reported by the browser yet. The standard 2D layout is shown above as a dimmed preview; connect a controller and press a button, or run simulated input to see the layers highlight.`,
      };
    }
    return {
      title: state.selected?.label ?? visualLabel(displayMode),
      note: state.selected?.note ?? visualById(displayMode)?.note ?? '',
    };
  }

  function gamepadSourceMode(state) {
    if (state.source === 'simulated') return 'simulated';
    return state.selected?.source === 'evidence' ? 'hardware' : 'none';
  }

  function liveSourceFor(state, mode) {
    if (state.source === 'simulated') return 'simulated';
    if (mode === 'keyboard-mouse') {
      return state.keysDown.length || state.mouseButtons.length || state.mouse.moved ? 'hardware' : 'none';
    }
    if (mode === 'touch') {
      return state.touches.length || state.lastSwipe ? 'hardware' : 'none';
    }
    if (mode === 'raw') {
      const raw = state.gamepadSnapshot?.raw?.buttons ?? [];
      return raw.length ? 'hardware' : 'none';
    }
    const pads = state.gamepads.filter((pad) => pad.visualId === mode);
    return pads.length ? 'hardware' : 'none';
  }

  function activeGamepadSnapshot(state, mode) {
    if (state.source === 'simulated') {
      return state.simulatedVisualId === mode ? state.simulatedSnapshot : null;
    }
    const pads = state.gamepads.filter((pad) => pad.visualId === mode);
    if (!pads.length) return null;
    const pad = pads.find((item) => item.index === state.gamepadActiveIndex)
      ?? pads.find((item) => item.isActive)
      ?? pads[0];
    if (!pad) return null;
    return pad.snapshot ?? { connected: pad.connected !== false, supported: pad.supported !== false };
  }

  function gamepadModel(state, mode) {
    const snapshot = activeGamepadSnapshot(state, mode);
    const simulated = state.source === 'simulated';
    const source = liveSourceFor(state, mode);
    if (snapshot) return { ...snapshot, connected: snapshot.connected !== false, source };
    if (simulated) return { connected: false, source };
    const pads = state.gamepads.filter((pad) => pad.visualId === mode);
    const pad = pads.find((item) => item.index === state.gamepadActiveIndex)
      ?? pads.find((item) => item.isActive)
      ?? pads[0];
    if (!pad) return { connected: false, source: 'none' };
    return { connected: pad.connected !== false, source };
  }

  // ---- Live chips ----------------------------------------------------------

  function gamepadChips(snapshot, mode) {
    if (!snapshot) return [];
    const chips = [];
    if (snapshot.supported === false) {
      const raw = (snapshot.raw?.buttons ?? []).map((button) => `B${button.index}`);
      if (raw.length) chips.push(`RAW ${raw.join(' + ')}`);
      return chips;
    }
    const keys = snapshot.activeKeys ?? [];
    for (const key of keys) {
      if (key === 'LT' || key === 'RT') continue;
      const label = labelGamepadTokens([key], mode)[0];
      chips.push(`${label}${key === 'LS' || key === 'RS' ? ' pressed' : ''}`);
    }
    for (const analog of ['L2', 'R2']) {
      const trigger = snapshot.triggers?.[analog];
      if (trigger?.active) chips.push(`${labelGamepadTokens([analog === 'L2' ? 'LT' : 'RT'], mode)[0]} ${trigger.percent}%`);
    }
    for (const [key, stick] of Object.entries(snapshot.sticks ?? {})) {
      if (Math.abs(stick.x) > 0.35 || Math.abs(stick.y) > 0.35) {
        chips.push(`${labelGamepadTokens([key], mode)[0]} ${stick.x >= 0 ? '→' : '←'}${Math.abs(stick.x).toFixed(1)} ${stick.y >= 0 ? '↓' : '↑'}${Math.abs(stick.y).toFixed(1)}`);
      }
    }
    if (snapshot.touchpad) chips.push('Touchpad click');
    return chips;
  }

  function keyboardChips(state) {
    const simulated = state.source === 'simulated';
    const snapshot = simulated ? state.simulatedSnapshot ?? {} : null;
    const keys = simulated ? snapshot.keysDown ?? [] : state.keysDown;
    const buttons = simulated ? snapshot.mouseButtons ?? [] : state.mouseButtons;
    const mouse = simulated ? snapshot.mouse ?? { moved: true } : state.mouse;
    const chips = keys.map((code) => codeToToken(code));
    for (const code of buttons) chips.push(codeToToken(code));
    if (mouse?.moved) chips.push(`Mouse ${(mouse.x * 100).toFixed(0)}% / ${(mouse.y * 100).toFixed(0)}%`);
    return chips;
  }

  function touchChips(state) {
    const simulated = state.source === 'simulated';
    const snapshot = simulated ? state.simulatedSnapshot ?? {} : null;
    const touches = simulated ? snapshot.touches ?? [] : state.touches;
    const swipe = simulated ? snapshot.lastSwipe ?? null : state.lastSwipe;
    const chips = touches.map((touch) => `Touch ${(touch.x * 100).toFixed(0)}% / ${(touch.y * 100).toFixed(0)}%`);
    if (swipe) chips.push(swipe.direction === 'tap' ? 'Tap' : `Swipe ${swipe.direction}`);
    return chips;
  }

  function fillChips(container, chips, emptyLabel = 'No active inputs') {
    if (!container) return;
    const signature = `${chips.join('|')}||${emptyLabel}`;
    if (container.dataset.signature === signature) return;
    container.dataset.signature = signature;
    container.replaceChildren();
    if (!chips.length) {
      container.append(el('span', 'ix-chip ix-chip--empty', emptyLabel));
      return;
    }
    for (const chip of chips) container.append(el('span', 'ix-chip', chip));
  }

  // ---- Live visual rendering ---------------------------------------------

  function updateRaw(state, source) {
    const snapshot = state.gamepadSnapshot;
    const signature = JSON.stringify([
      source,
      snapshot?.raw?.buttons?.map((button) => [button.index, button.value]),
      snapshot?.raw?.axes ?? [],
    ]);
    if (signature === lastRawSig) return;
    lastRawSig = signature;
    rawButtons.replaceChildren();
    if (snapshot && snapshot.supported === false) {
      const buttons = snapshot.raw?.buttons ?? [];
      if (!buttons.length) rawButtons.append(el('span', 'ix-chip ix-chip--empty', 'No raw buttons pressed'));
      for (const item of buttons) {
        rawButtons.append(el('span', 'ix-chip ix-chip--raw', `B${item.index}${item.value < 1 ? ` ${Math.round(item.value * 100)}%` : ''}`));
      }
      const axes = snapshot.raw?.axes ?? [];
      rawAxes.textContent = axes.length
        ? axes.map((axis, index) => `Axis ${index}: ${Number(axis).toFixed(2)}`).join(' · ')
        : 'Axes: none reported';
    } else {
      rawButtons.append(el('span', 'ix-chip ix-chip--empty', 'No raw gamepad active'));
      rawAxes.textContent = 'Axes: none';
    }
  }

  function updateLiveVisual(state, timestamp) {
    const displayMode = state.visualId ?? (state.selected ? 'raw' : 'keyboard-mouse');
    showView(displayMode);
    const source = liveSourceFor(state, displayMode);

    if (displayMode === 'xbox' || displayMode === 'dualshock') {
      const model = gamepadModel(state, displayMode);
      const connected = model.connected !== false;
      views[`${displayMode}-controller`]?.update(model);
      const offline = offlineCards[displayMode];
      if (offline) offline.hidden = connected;
      fillChips(
        chipNodes[displayMode],
        gamepadChips(
          state.source === 'simulated' ? state.simulatedSnapshot : activeGamepadSnapshot(state, displayMode),
          displayMode,
        ),
        connected ? 'No active inputs' : 'Layout preview · controller not connected',
      );
    } else if (displayMode === 'keyboard-mouse') {
      const simulated = state.source === 'simulated';
      const snapshot = simulated ? state.simulatedSnapshot ?? {} : null;
      const model = {
        source,
        keysDown: simulated ? snapshot.keysDown ?? [] : state.keysDown,
        mouseButtons: simulated ? snapshot.mouseButtons ?? [] : state.mouseButtons,
        mouse: simulated ? snapshot.mouse ?? {} : state.mouse,
      };
      if (lastKeyboardModelSignature !== JSON.stringify(model)) {
        lastKeyboardModelSignature = JSON.stringify(model);
        keyboardMouse.update(model);
      }
      fillChips(chipNodes['keyboard-mouse'], keyboardChips(state));
      views['keyboard-mouse-await'].hidden = !(state.awaitingInput && !simulated);
    } else if (displayMode === 'touch') {
      const simulated = state.source === 'simulated';
      const snapshot = simulated ? state.simulatedSnapshot ?? {} : null;
      touchPad.update({
        source,
        simulated,
        gameId: gameId === 'general' ? null : gameId,
        touches: simulated ? snapshot.touches ?? [] : state.touches,
        lastSwipe: simulated ? snapshot.lastSwipe ?? null : state.lastSwipe,
      });
      fillChips(chipNodes.touch, touchChips(state));
    } else if (displayMode === 'dualsense') {
      fillChips(chipNodes.dualsense, gamepadChips(
        state.source === 'simulated' ? state.simulatedSnapshot : activeGamepadSnapshot(state, 'dualsense'),
        'dualsense',
      ));
    } else if (displayMode === 'raw') {
      updateRaw(state, source);
    }
  }
  let lastKeyboardModelSignature = '';

  // ---- Right panel rendering ---------------------------------------------

  function renderStatus(state) {
    const caps = state.capabilities ?? browserCapabilities();
    for (const [key, item] of Object.entries(capNodes)) {
      const on = key === 'touchReported' ? caps.touchReported : Boolean(caps[key]);
      item.dataset.on = String(on);
      const value = caps.labels?.[key] ?? (on ? 'Available' : 'Not exposed');
      setText(item.querySelector('small'), key === 'gamepadApi' ? `${value} · ${state.connectedCount} connected` : value);
    }
    let selection = 'Auto · no input event yet — keyboard + mouse shown as neutral default';
    if (state.source === 'manual') selection = `Manual selection · ${state.selected.label}`;
    else if (state.source === 'simulated') selection = `Simulated test · ${state.selected.label} (not hardware)`;
    else if (state.source === 'evidence') {
      selection = state.selected.visualId
        ? `Auto · ${state.selected.label} (from browser evidence${state.selected.gamepadIndex != null ? `, gamepad index ${state.selected.gamepadIndex}` : ''})`
        : `Auto · ${state.selected.label} (raw input only)`;
    }
    setText(selectionLine, selection);
    selectionLine.dataset.source = state.source;
    useAutoButton.disabled = state.manualDevice == null;
    setText(padsCount, `${state.connectedCount} CONNECTED`);
  }

  function renderPads(state) {
    const signature = JSON.stringify([
      state.gamepads.map((pad) => [pad.index, pad.label, pad.connected, pad.isActive, pad.supported, pad.visualId]),
      state.manualDevice,
      state.source,
      state.selected?.label ?? '',
    ]);
    if (signature === lastPadSig) return;
    lastPadSig = signature;
    padList.replaceChildren();
    if (!state.gamepads.length) {
      padList.append(el('p', 'ix-muted', 'No gamepad reported by the browser yet. Connect one, then press a button on it so the browser exposes it.'));
      return;
    }
    for (const pad of state.gamepads) {
      const item = el('div', 'ix-pad');
      item.dataset.active = String(Boolean(pad.isActive) && state.source !== 'manual');
      const copy = el('div', 'ix-pad-copy');
      copy.append(
        el('strong', '', pad.label),
        el('small', '', `Index ${pad.index} · ${pad.connected ? 'connected' : 'disconnected'} · ${pad.supported ? 'standard mapping' : 'raw mapping only'}`),
        el('small', 'ix-pad-evidence', pad.evidence.join(' · ')),
      );
      if (pad.note) copy.append(el('small', 'ix-pad-note', pad.note));
      const use = button('Use this pad', 'ix-btn ix-btn--small ix-btn--quiet');
      use.addEventListener('click', () => {
        stopSimulation();
        stopCapture();
        registry.setManualDevice(null);
        registry.focusGamepad(pad.index);
      });
      item.append(copy, use);
      padList.append(item);
    }
  }

  function renderEvents(state) {
    if (state.lastEvent && state.lastEvent.at !== lastEventAt) {
      lastEventAt = state.lastEvent.at;
      events.unshift({ ...state.lastEvent });
      if (events.length > 6) events.length = 6;
      renderEventList();
    }
  }

  function renderEventList() {
    eventList.replaceChildren();
    if (!events.length) {
      eventList.append(el('li', 'ix-event-empty', 'No local input events yet. Move the mouse, press a key, touch the page or connect a gamepad while this panel is open.'));
      return;
    }
    for (const event of events) {
      const item = el('li', 'ix-event');
      item.dataset.type = event.type;
      item.append(
        el('span', 'ix-event-type', event.type.replace(/-/g, ' ')),
        el('span', 'ix-event-label', event.label),
      );
      eventList.append(item);
    }
  }

  // ---- Control configuration list ----------------------------------------

  function renderContext() {
    const state = registry.getState();
    const game = gameId === 'general' ? null : controlService.game(gameId);
    const visual = state.visualId ?? (state.selected ? 'raw' : 'keyboard-mouse');
    const bindings = controlBindings.snapshot();

    if (gameId !== lastContextGame) {
      lastContextGame = gameId;
      contextSources.replaceChildren();
      for (const source of game?.sources ?? []) {
        contextSources.append(externalLink(source.label, source.url));
      }
      contextSourceLabel.hidden = !game || !(game?.sources ?? []).length;
    }

    function customTotal() {
      return Object.values(controlBindings.snapshot())
        .reduce((sum, actions) => sum + Object.keys(actions ?? {}).length, 0);
    }

    if (!game) {
      const hasProfiles = controlService.games().length > 0;
      contextGame.textContent = hasProfiles ? 'General input lab' : 'API control profiles';
      contextPlatform.textContent = hasProfiles
        ? 'Choose a game context above to see its platform, device support and control configuration.'
        : 'No game target with a control provider is configured yet.';
      contextDevice.textContent = state.selected
        ? `${state.selected.label} · live local events only`
        : 'No input device selected yet';
      contextNote.textContent = hasProfiles
        ? 'General mode shows the input visuals and live events without game-specific instructions.'
        : 'Data currently unavailable from connected providers.';
      controlsList.replaceChildren(el('p', 'ix-muted', hasProfiles
        ? 'Pick a game to load its controls for the current input device.'
        : 'Control mappings are unavailable from connected providers.'));
      resetGameButton.disabled = true;
      resetAllButton.disabled = customTotal() === 0;
      return;
    }

    contextGame.textContent = `${game.name} · ${game.platform}`;
    contextPlatform.textContent = game.platformDetail;

    if (state.selected && state.visualId == null) {
      contextDevice.textContent = 'Raw gamepad · no standard mapping';
      contextDevice.dataset.status = 'unmapped';
      contextNote.textContent = 'Raw gamepad input has no standard button names, so game controls are not shown. Switch to keyboard + mouse or a mapped controller.';
      controlsList.replaceChildren(el('p', 'ix-muted', 'No control rows for a raw pad. Use “Use auto detection” after switching devices, or pick a visual tab.'));
      resetGameButton.disabled = controlBindings.customCount(gameId) === 0;
      resetAllButton.disabled = customTotal() === 0;
      return;
    }

    const guidance = controlService.guidanceForGame(gameId, visual, bindings);
    const config = controlService.configuration(gameId, visual, bindings);
    const awaitingNote = state.awaitingInput ? ' · no input event yet' : '';
    contextDevice.textContent = `${visualLabel(visual)} · ${config.label}${awaitingNote}`;
    contextDevice.dataset.status = config.status;
    contextNote.textContent = guidance.note || (guidance.supported ? '' : 'Not mapped in this guide.');
    controlsList.replaceChildren();

    if (!guidance.supported) {
      controlsList.append(el('p', 'ix-muted', guidance.status === 'unavailable'
        ? guidance.note
        : 'No control mapping is available for this game and input device from the connected provider.'));
      resetGameButton.disabled = true;
      resetAllButton.disabled = customTotal() === 0;
      return;
    }

    if (!guidance.controls.length) {
      controlsList.append(el('p', 'ix-muted', 'The connected provider returned no action rows for this game and device.'));
    }

    for (const control of guidance.controls) {
      const row = el('div', 'ix-ctrl-row');
      row.dataset.action = control.actionId ?? '';
      row.dataset.status = control.status;
      row.dataset.live = 'false';
      const labelWrap = el('div', 'ix-ctrl-label');
      labelWrap.append(
        el('strong', '', control.label),
        el('small', 'ix-ctrl-status', control.statusLabel),
      );
      const tokens = el('span', visual === 'keyboard-mouse' ? 'gi-keys ix-ctrl-tokens' : 'ix-ctrl-tokens');
      for (const token of control.tokens) {
        const node = document.createElement(visual === 'keyboard-mouse' ? 'kbd' : 'span');
        node.textContent = token;
        if (visual !== 'keyboard-mouse') node.className = 'ix-token';
        tokens.append(node);
      }
      const actions = el('div', 'ix-ctrl-actions');
      if (visual === 'keyboard-mouse' && control.bindable && control.actionId) {
        const listening = capturing?.actionId === control.actionId;
        const rebind = button(listening ? 'Press a key or mouse button…' : 'Rebind', 'ix-btn ix-btn--tiny');
        rebind.dataset.rebind = control.actionId;
        if (listening) rebind.classList.add('is-listening');
        rebind.addEventListener('click', () => startCapture(control.actionId, control.label));
        actions.append(rebind);
        if (control.status === 'custom') {
          const reset = button('Reset', 'ix-btn ix-btn--tiny ix-btn--quiet');
          reset.addEventListener('click', () => {
            controlService.bindings.reset(gameId, control.actionId);
            renderContext();
          });
          actions.append(reset);
        }
      }
      row.append(labelWrap, tokens, actions);
      row._control = control;
      controlsList.append(row);
    }

    resetGameButton.disabled = controlBindings.customCount(gameId) === 0;
    resetAllButton.disabled = false;
  }

  function controlIsLive(control, state, visual) {
    if (!control) return false;
    if (visual === 'keyboard-mouse') {
      if (state.source === 'simulated') {
        const snapshot = state.simulatedSnapshot ?? {};
        const keys = snapshot.keysDown ?? [];
        const buttons = snapshot.mouseButtons ?? [];
        return (control.inputTokens ?? []).some((code) => hasCode(keys, code) || hasCode(buttons, code));
      }
      return (control.inputTokens ?? []).some((code) => hasCode(state.keysDown, code) || hasCode(state.mouseButtons, code));
    }
    if (visual === 'touch') {
      const simulated = state.source === 'simulated';
      const swipe = simulated ? state.simulatedSnapshot?.lastSwipe ?? null : state.lastSwipe;
      if (!swipe) return false;
      const label = control.label.toLowerCase();
      if (label.includes('swap') || label.includes('swipe') || label.includes('drag')) return swipe.direction !== 'tap';
      if (label.includes('select') || label.includes('tap')) return swipe.direction === 'tap' || swipe.direction !== 'tap';
      return false;
    }
    if (visual === 'xbox' || visual === 'dualshock' || visual === 'dualsense') {
      const snapshot = state.source === 'simulated'
        ? (state.simulatedVisualId === visual ? state.simulatedSnapshot : null)
        : activeGamepadSnapshot(state, visual);
      if (!snapshot || snapshot.supported === false) return false;
      return (control.inputTokens ?? []).some((token) => {
        if (token === 'LT') return snapshot.triggers?.L2?.active || snapshot.inputs?.LT?.active;
        if (token === 'RT') return snapshot.triggers?.R2?.active || snapshot.inputs?.RT?.active;
        return snapshot.inputs?.[token]?.active || hasCode(snapshot.activeKeys, token);
      });
    }
    return false;
  }

  function syncLiveRows(state, visual) {
    const rows = controlsList.querySelectorAll('.ix-ctrl-row');
    for (const row of rows) {
      const live = controlIsLive(row._control, state, visual);
      if (row.dataset.live !== String(live)) row.dataset.live = String(live);
    }
  }

  // ---- Keyboard/mouse binding capture ------------------------------------

  function stopCapture() {
    if (!capturing) return;
    capturing.cleanup();
    capturing = null;
    captureLine.hidden = true;
    if (opened) renderContext();
  }

  function commitCapture(code) {
    const current = capturing;
    if (!current) return;
    capturing = null;
    if (gameId === 'general' || !code) {
      renderContext();
      return;
    }
    controlService.bindings.bind(gameId, current.actionId, [code]);
    renderContext();
  }

  function startCapture(actionId, label) {
    stopCapture();
    captureLine.textContent = `Listening for a key or mouse button for “${label}”. Press Esc to cancel.`;
    captureLine.hidden = false;
    const keyHandler = (event) => {
      if (event.repeat) return;
      event.preventDefault();
      event.stopPropagation();
      const code = event.code;
      cleanup();
      if (code === 'Escape') {
        renderContext();
        return;
      }
      commitCapture(code);
    };
    const pointerHandler = (event) => {
      event.preventDefault();
      event.stopPropagation();
      const code = mouseCode(event.button);
      if (!code) return;
      cleanup();
      commitCapture(code);
    };
    const cleanup = () => {
      window.removeEventListener('keydown', keyHandler, true);
      window.removeEventListener('pointerdown', pointerHandler, true);
      captureLine.hidden = true;
    };
    window.addEventListener('keydown', keyHandler, true);
    window.addEventListener('pointerdown', pointerHandler, true);
    capturing = { actionId, label, cleanup };
    renderContext();
  }

  // ---- Render loop -------------------------------------------------------

  function renderLive(state, timestamp) {
    const simulated = state.source === 'simulated';
    const displayMode = state.visualId ?? (state.selected ? 'raw' : 'keyboard-mouse');

    renderTabs(state);
    const description = describeMode(state, displayMode);
    setText(modeTitle, description.title);
    setText(modeNote, description.note);

    const dataSource = liveSourceFor(state, displayMode);
    const sourceKind = simulated ? 'simulated' : dataSource === 'hardware' ? 'hardware' : 'none';
    root.dataset.source = sourceKind;
    viewport.dataset.mode = displayMode;
    sourceBadge.dataset.source = sourceKind;
    setText(sourceBadge, simulated
      ? 'SIMULATED — NOT HARDWARE'
      : sourceKind === 'none' ? 'NO INPUT EVENT YET' : 'LIVE LOCAL EVENTS');
    selectionBadge.dataset.source = state.source;
    setText(selectionBadge, simulated
      ? 'SIMULATED'
      : state.source === 'manual'
        ? 'MANUAL SELECTION'
        : state.source === 'evidence' ? 'AUTO · FROM EVIDENCE' : 'AUTO · WAITING FOR INPUT');

    simButton.hidden = displayMode === 'dualsense';
    simButton.disabled = displayMode === 'raw';
    simButton.setAttribute('aria-pressed', String(Boolean(sim)));
    setText(simButton, sim ? 'Stop simulated input' : 'Run simulated input (not hardware)');
    simButton.title = 'Runs a generated test sequence labelled SIMULATED; it never represents real hardware.';

    updateLiveVisual(state, timestamp);
    renderStatus(state);
    renderPads(state);
    renderEvents(state);

    const guidanceKey = [gameId, displayMode, state.manualDevice ?? 'auto', state.source, controlBindings.customCount(gameId)].join('|');
    if (guidanceKey !== lastGuidanceKey) {
      lastGuidanceKey = guidanceKey;
      renderContext();
    }
    if (displayMode !== 'general') {
      const visual = displayMode === 'raw' ? 'xbox' : displayMode;
      syncLiveRows(state, visual);
    }
  }

  function frame(timestamp) {
    if (!opened || disposed) {
      loopRunning = false;
      return;
    }
    if (sim) {
      inputDeviceStore.updateSimulatedSnapshot(simulationSnapshot(sim.visualId, performance.now() - sim.startedAt));
    }
    renderLive(inputDeviceStore.getState(), timestamp);
    raf = requestAnimationFrame(frame);
  }

  function startSimulation() {
    const state = registry.getState();
    const selectedVisual = state.visualId;
    if (selectedVisual === 'dualsense') return;
    const target = selectedVisual && SIMULATABLE.has(selectedVisual)
      ? selectedVisual
      : state.manualDevice && SIMULATABLE.has(state.manualDevice)
        ? state.manualDevice
        : 'keyboard-mouse';
    if (!SIMULATABLE.has(target)) return;
    stopCapture();
    sim = { visualId: target, startedAt: performance.now() };
    registry.setSimulated(target, simulationSnapshot(target, 0));
  }

  function stopSimulation() {
    if (!sim) {
      if (registry.simulated) registry.clearSimulated();
      return;
    }
    sim = null;
    registry.clearSimulated();
  }

  // ---- DualSense viewer (lazy, existing implementation) -------------------

  async function openDualSense() {
    if (dualSenseLoading) return;
    if (!dualSenseViewer) {
      dualSenseLoading = true;
      const previous = dualSenseButton.textContent;
      dualSenseButton.disabled = true;
      dualSenseButton.textContent = 'Loading DualSense 3D X-Ray…';
      try {
        const { mountDualSenseXray } = await import('../../design/dualsense/mount.js');
        dualSenseViewer = mountDualSenseXray();
      } catch (error) {
        console.error('DualSense X-Ray failed to load', error);
        dualSenseButton.disabled = false;
        dualSenseButton.textContent = previous;
        dualSenseNote.textContent = 'The DualSense 3D viewer did not load. Check the connection and try again; the rest of the X-Ray still works.';
        dualSenseLoading = false;
        return;
      }
      dualSenseLoading = false;
      dualSenseButton.disabled = false;
      dualSenseButton.textContent = 'Open DualSense 3D X-Ray';
    }
    dualSenseViewer.open();
  }

  // ---- Open / close / dispose --------------------------------------------

  function onKeydown(event) {
    if (!opened || disposed) return;
    if (capturing) return;
    if (event.code !== 'Escape') return;
    if (document.querySelector('.dsx-root:not([hidden])')) return;
    event.preventDefault();
    close();
  }
  document.addEventListener('keydown', onKeydown);

  const unsubscribeBindings = controlBindings.subscribe(() => {
    if (opened) renderContext();
  });
  const unsubscribeProfiles = controlService.subscribe(() => {
    if (!opened) return;
    if (requestedGameId && gameId === 'general' && controlService.game(requestedGameId)) gameId = requestedGameId;
    renderGameOptions();
    renderContext();
  });

  function open(options = {}) {
    if (disposed) return;
    if (options.gameId) requestedGameId = options.gameId;
    if (options.gameId && options.gameId !== 'general' && controlService.game(options.gameId)) {
      gameId = options.gameId;
      gameSelect.value = gameId;
    } else if (options.gameId === 'general') {
      gameId = 'general';
      gameSelect.value = 'general';
    }
    if (opened) return;
    opened = true;
    lastFocus = document.activeElement;
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    root.hidden = false;
    events = [];
    lastEventAt = null;
    lastGuidanceKey = '';
    lastGuidanceGame = 'not-set';
    lastPadSig = '';
    lastContextGame = 'not-set';
    lastSwitchMode = '';
    lastRawSig = '';
    lastKeyboardModelSignature = '';
    lastHoldTimer = 0;
    renderEventList();
    renderContext();
    monitor.start();
    renderLive(registry.getState(), performance.now());
    if (!controlService.games().length) controlService.load();
    loopRunning = true;
    raf = requestAnimationFrame(frame);
    closeButton.focus({ preventScroll: true });
  }

  function close() {
    if (!opened) return;
    stopCapture();
    stopSimulation();
    monitor.stop();
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    loopRunning = false;
    opened = false;
    root.hidden = true;
    document.body.style.overflow = previousOverflow;
    events = [];
    renderEventList();
    if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
  }

  function dispose() {
    if (disposed) return;
    close();
    disposed = true;
    document.removeEventListener('keydown', onKeydown);
    unsubscribeBindings?.();
    unsubscribeProfiles?.();
    resizeDestroys.forEach((fn) => fn?.());
    resizeDestroys = [];
    dualSenseViewer?.dispose?.();
    dualSenseViewer = null;
    root.remove();
  }

  function toggleSimulation() {
    if (sim) stopSimulation();
    else startSimulation();
    renderLive(registry.getState(), performance.now());
  }

  closeButton.addEventListener('click', close);
  simButton.addEventListener('click', toggleSimulation);

  return {
    root,
    open,
    close,
    dispose,
    get opened() { return opened; },
    get gameId() { return gameId; },
    monitor,
  };
}

let singleton = null;

export function openInputXray(options = {}) {
  if (!singleton) singleton = mountInputXray(options);
  singleton.open(options);
  return singleton;
}

export function getInputXray() {
  return singleton;
}
