import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { gsap } from 'gsap';
import { el, reducedMotion } from '../../ui/broadcast/dom.js';
import { createBuildPill } from '../../ui/build-pill.js';
import { BUILD_DURATION_MS, runBuildSequence } from '../../ui/build-sequence.js';
import { selectHotspots } from './hotspots.js';
import {
  ALL_INPUT_KEYS,
  GamepadTracker,
  KeyboardTracker,
  MouseTracker,
  STICK_KEYS,
  TRIGGER_KEYS,
  classifyGamepad,
  labelsForFamily,
  readGamepadState,
} from './live-input.js';

const VIEW_WIDTH = 4.2;
// Inspection of the three source meshes: 1011 is the visible outer shell with
// the emissive lightbar map, 1001 carries the mapped controls, and 1002 is the
// full inner shell. X-Ray fades only the outer shell (1011).
const SHELL_MATERIAL = '1011';
const HIGHLIGHT = new THREE.Color('#7fe8ff');
const DEFAULT_VIEW = { theta: 0.58, phi: 0.98, zoom: 1 };
const ZOOM_MIN = 0.38;
const ZOOM_MAX = 2.4;

const jsonCache = new Map();
let assetPromise = null;

function assetUrl(path) {
  const base = import.meta.env.BASE_URL ?? '/';
  const clean = base.endsWith('/') ? base : `${base}/`;
  return `${clean}${String(path).replace(/^\/+/, '')}`;
}

function fetchJSON(url) {
  if (!jsonCache.has(url)) {
    const promise = fetch(url).then((response) => {
      if (!response.ok) throw new Error(`Could not load ${url} (${response.status})`);
      return response.json();
    }).catch((error) => {
      jsonCache.delete(url);
      throw error;
    });
    jsonCache.set(url, promise);
  }
  return jsonCache.get(url);
}

function loadAssets() {
  if (assetPromise) return assetPromise;
  assetPromise = (async () => {
    const demo = await fetchJSON(assetUrl('models/dualsense-xray.demo.json'));
    const profile = demo.controlProfiles[0];
    const device = demo.devices[profile.device];
    const mapping = await fetchJSON(assetUrl(device.mapping));
    const gltf = await new GLTFLoader().loadAsync(assetUrl(device.model));
    return { demo, profile, device, mapping, gltf };
  })().catch((error) => {
    assetPromise = null;
    throw error;
  });
  return assetPromise;
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function axisVector(spec) {
  const vector = new THREE.Vector3();
  const sign = spec[0] === '-' ? -1 : 1;
  const axis = 'xyz'.includes(spec.slice(-1)) ? spec.slice(-1) : 'x';
  vector[axis] = sign;
  return vector;
}

function flattenScene(gltf, mapping) {
  const axes = { right: 'x', up: 'y', far: '-z', ...(mapping.axes ?? {}) };
  const right = axisVector(axes.right);
  const far = axisVector(axes.far);
  const up = axisVector(axes.up);
  const basis = new THREE.Matrix4().set(
    right.x, right.y, right.z, 0,
    far.x, far.y, far.z, 0,
    up.x, up.y, up.z, 0,
    0, 0, 0, 1,
  );
  gltf.scene.updateMatrixWorld(true);
  const prims = [];
  gltf.scene.traverse((node) => {
    if (!node.isMesh || !node.geometry) return;
    const geometry = node.geometry.clone();
    if (!geometry.index) {
      const indices = new Uint32Array(geometry.attributes.position.count);
      for (let i = 0; i < indices.length; i += 1) indices[i] = i;
      geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    }
    geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(basis, node.matrixWorld));
    const material = Array.isArray(node.material) ? node.material[0] : node.material;
    prims.push({ geometry, material, name: material?.name || 'unnamed' });
  });
  const box = new THREE.Box3();
  for (const prim of prims) {
    prim.geometry.computeBoundingBox();
    box.union(prim.geometry.boundingBox);
  }
  return { prims, box };
}

function subGeometry(geometry, triangles, offset) {
  const output = new THREE.BufferGeometry();
  const indices = geometry.index.array;
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    const itemSize = attribute.itemSize;
    const source = attribute.array;
    const target = new Float32Array(triangles.length * 3 * itemSize);
    let cursor = 0;
    for (const triangle of triangles) {
      for (let corner = 0; corner < 3; corner += 1) {
        const vertex = indices[triangle * 3 + corner] * itemSize;
        for (let part = 0; part < itemSize; part += 1) {
          target[cursor + part] = source[vertex + part];
        }
        cursor += itemSize;
      }
    }
    if (name === 'position') {
      for (let i = 0; i < target.length; i += 3) {
        target[i] -= offset.x;
        target[i + 1] -= offset.y;
        target[i + 2] -= offset.z;
      }
    }
    output.setAttribute(name, new THREE.BufferAttribute(target, itemSize, attribute.normalized));
  }
  if (!geometry.attributes.normal) output.computeVertexNormals();
  output.computeBoundingSphere();
  return output;
}

export function mountDualSenseXray() {
  let fixture = null;
  let profile = null;
  let device = null;
  let mapping = null;
  let prims = [];
  let selection = null;
  let size = new THREE.Vector3();
  let scene = null;
  let camera = null;
  let renderer = null;
  let pad = null;
  let holder = null;
  let raycaster = null;
  const ndc = new THREE.Vector2();
  const parts = new Map();
  let partMeshes = [];
  const actionButtons = new Map();
  const shellMaterials = [];
  const ownedMaterials = [];
  let built = false;
  let loading = false;
  let loadStartedAt = 0;
  let opened = false;
  let disposed = false;
  let raf = 0;
  let frameCount = 0;
  let fpsStart = 0;
  let baseRadius = 9;
  let xrayOn = false;
  let selectedActionId = '';
  let selectedKeys = [];
  let hoveredKey = '';
  let lastFocus = null;
  let previousOverflow = '';
  let resizeObserver = null;

  const gamepadTracker = new GamepadTracker();
  const keyboardTracker = new KeyboardTracker();
  const mouseTracker = new MouseTracker();
  const liveHighlights = new Map();
  const liveTouched = new Set();
  let liveActive = [];
  let liveActiveSignature = '';
  let liveCombo = null;
  let viewerBuild = null;
  let viewerPill = null;
  let viewerBuildCalls = [];
  let viewerGenerating = false;
  let viewerGenerationComplete = false;
  let viewerBuildStartedAt = 0;
  let liveSource = 'none';
  let livePads = [];
  let liveActivePadIndex = null;
  let livePadSeen = [];
  let liveSnapshot = null;
  let liveLastDomAt = 0;
  let liveLastSignature = '';
  let liveResponseMs = 0;
  let livePollCount = 0;
  let livePollStart = 0;
  let livePollHz = 0;
  let liveEvents = [];
  let demoRun = null;
  let liveStatusKey = '';
  let liveDeviceState = {};
  let keyboardLastLabel = '';
  let mouseLastLabel = '';
  let keyboardMetaAt = 0;
  let mouseMetaAt = 0;
  let eventLogDirty = true;
  let liveDomDirty = true;

  const camState = { ...DEFAULT_VIEW, target: { x: 0, y: 0, z: 0 } };

  const root = el('div', 'dsx-root');
  root.hidden = true;
  root.dataset.state = 'loading';
  root.dataset.xray = 'off';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'dsx-title');

  const bar = el('header', 'dsx-bar');
  const titleBlock = el('div', 'dsx-title');
  const title = el('strong', '', 'DualSense 3D X-Ray');
  title.id = 'dsx-title';
  titleBlock.append(
    el('span', 'eyebrow', 'PHASE 2 / LIVE CONTROLLER INPUT TEST'),
    title,
    el('small', '', 'Actual licensed GLB · Gamepad API · keyboard & mouse diagnostics'),
  );
  const barActions = el('div', 'dsx-bar-actions');
  const deviceTag = el('span', 'dsx-device-tag', 'TESTER · LIVE INPUT');
  const closeButton = el('button', 'dsx-close', 'Close ✕');
  closeButton.type = 'button';
  closeButton.setAttribute('aria-label', 'Close DualSense X-Ray');
  barActions.append(deviceTag, closeButton);
  bar.append(titleBlock, barActions);

  const body = el('div', 'dsx-body');
  const stage = el('div', 'dsx-stage');
  const canvas = el('canvas', 'dsx-canvas');
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'application');
  canvas.setAttribute('aria-label', '3D DualSense controller. Drag to orbit, pinch or use the wheel to zoom, and tap a button hotspot. Arrow keys orbit, plus and minus zoom, X toggles the X-Ray shell, R resets the view, Enter replays the selected press, and Escape closes the viewer.');
  canvas.setAttribute('aria-describedby', 'dsx-help');
  const help = el('p', 'sr-only', 'Drag to orbit the controller. Pinch or use the wheel to zoom. Tap or click a highlighted button region to select it. The Live input test panel shows real Gamepad API, keyboard and mouse input, hold durations, simultaneous inputs and polling information. The action list repeats every demonstration action as a keyboard and screen-reader accessible button. Escape closes the viewer.');
  help.id = 'dsx-help';

  const loadingPanel = el('div', 'dsx-loading');
  const loadingTitle = el('strong', '', 'Loading the licensed DualSense GLB');
  const loadingNote = el('small', '', '5.8 MB · 111,676 triangles · lazy-loaded on first open');
  loadingPanel.append(el('span', 'eyebrow', 'INSPECTING SOURCE GEOMETRY'), loadingTitle, loadingNote);

  const tools = el('div', 'dsx-tools');
  const xrayButton = el('button', 'dsx-tool dsx-tool--xray', 'X-Ray shell · off');
  xrayButton.type = 'button';
  xrayButton.disabled = true;
  xrayButton.setAttribute('aria-pressed', 'false');
  const overviewButton = el('button', 'dsx-tool', 'Overview');
  overviewButton.type = 'button';
  overviewButton.disabled = true;
  const pressButton = el('button', 'dsx-tool', 'Press selected');
  pressButton.type = 'button';
  pressButton.disabled = true;
  const hint = el('span', 'dsx-gesture-hint', 'Drag orbit · pinch / wheel zoom · tap a button');
  tools.append(xrayButton, overviewButton, pressButton, hint);

  const selectedPanel = el('div', 'dsx-selected');
  selectedPanel.setAttribute('aria-live', 'polite');
  const selTitle = el('strong', '', 'Pick a demo action or tap a hotspot');
  const selInputRow = el('div', 'dsx-selected-row');
  const selInput = el('span', 'dsx-selected-input', 'DEMO DATA ONLY');
  const selMapping = el('span', 'dsx-selected-map', '');
  selInputRow.append(selInput, selMapping);
  const selDescription = el('p', '', 'The local JSON fixture labels every action as demonstration data — not game-specific bindings.');
  selectedPanel.append(el('span', 'eyebrow', 'SELECTED / DEMO ACTION'), selTitle, selInputRow, selDescription);

  stage.append(canvas, loadingPanel, tools, selectedPanel);

  const panel = el('aside', 'dsx-panel');
  const gameBlock = el('section', 'dsx-block dsx-game');
  const gameNotice = el('p', 'dsx-demo-notice', 'Demonstration fixture only. Not game-specific bindings.');
  gameBlock.append(
    el('span', 'eyebrow', 'GAME DATA / DEMONSTRATION'),
    el('h2', '', 'Demo Navigation'),
    el('span', 'dsx-status-tag', 'demonstration-only'),
    gameNotice,
  );

  const liveBlock = el('section', 'dsx-block dsx-live');
  const liveHead = el('header', 'dsx-block-head');
  const liveSourceTag = el('small', 'dsx-live-source', 'Gamepad API · checking');
  liveHead.append(el('h3', '', 'Live input test'), liveSourceTag);
  const liveStatusRow = el('div', 'dsx-live-status');
  const liveDot = el('span', 'dsx-live-dot');
  const liveStatus = el('strong', 'dsx-live-status-text', 'WAITING FOR GAMEPAD');
  const livePadId = el('small', 'dsx-live-pad-id', '');
  liveStatusRow.append(liveDot, liveStatus, livePadId);
  const liveLines = el('div', 'dsx-live-lines');
  const liveComboLine = el('div', 'dsx-live-combo', 'No simultaneous input');
  const liveAnalog = el('div', 'dsx-live-analog');
  const triggerMeters = ['L2', 'R2'].map((label) => {
    const row = el('div', 'dsx-meter-row');
    const meter = el('span', 'dsx-meter');
    const fill = el('span', 'dsx-meter-fill');
    meter.append(fill);
    const value = el('strong', 'dsx-meter-value', '0%');
    row.append(el('span', 'dsx-meter-name', label), meter, value);
    liveAnalog.append(row);
    return { label, fill, value };
  });
  const stickVisuals = ['LS', 'RS'].map((key) => {
    const wrap = el('div', 'dsx-stick');
    const padNode = el('span', 'dsx-stick-pad');
    const dot = el('span', 'dsx-stick-dot');
    padNode.append(dot);
    const text = el('small', 'dsx-stick-text', key === 'LS' ? 'L X +0.00 / Y +0.00' : 'R X +0.00 / Y +0.00');
    wrap.append(el('span', 'eyebrow', key === 'LS' ? 'LEFT STICK' : 'RIGHT STICK'), padNode, text);
    liveAnalog.append(wrap);
    return { key, dot, text };
  });
  const liveMetrics = el('div', 'dsx-live-metrics', 'POLL 0 Hz · POLL→DOM 0 ms · HW LATENCY N/A');
  const liveButtonsRow = el('div', 'dsx-live-buttons');
  const demoTestButton = el('button', 'dsx-tool dsx-demo-button', 'Run simulated demo');
  demoTestButton.type = 'button';
  demoTestButton.disabled = true;
  demoTestButton.setAttribute('aria-pressed', 'false');
  const bluetoothApi = typeof navigator !== 'undefined' && Boolean(navigator.bluetooth);
  const usbApi = typeof navigator !== 'undefined' && Boolean(navigator.usb);
  const liveNote = el('p', 'dsx-live-note', `Web Bluetooth: ${bluetoothApi ? 'API available — GATT only; generic controller HID cannot be read' : 'unavailable in this browser'}. WebUSB: ${usbApi ? 'API available — HID gamepads are blocked' : 'unavailable'}. Gamepad API sees OS-connected USB/Bluetooth pads; transport is not exposed. Non-standard pads show raw values only.`);
  liveButtonsRow.append(demoTestButton);
  const eventLogNode = el('div', 'dsx-event-log', 'Event log · waiting for input');
  const deviceGrid = el('div', 'dsx-device-grid');
  const deviceCells = [
    ['ps', 'PlayStation', 'not detected'],
    ['xbox', 'Xbox', 'not detected'],
    ['generic', 'Generic / USB pad', 'not detected'],
    ['bluetooth', 'Bluetooth pad', 'Gamepad API · transport unknown'],
    ['keyboard', 'Keyboard', 'waiting for key'],
    ['mouse', 'Mouse', 'waiting for mouse'],
  ].map(([id, label, state]) => {
    const cell = el('div', 'dsx-device-cell');
    const name = el('span', 'dsx-device-name', label);
    const value = el('strong', 'dsx-device-state', state);
    cell.append(name, value);
    cell.dataset.device = id;
    deviceGrid.append(cell);
    liveDeviceState[id] = value;
    return { id, cell, name, value };
  });
  const kbVisual = el('div', 'dsx-kb');
  const kbGrid = el('div', 'dsx-key-grid');
  const KEY_ROWS = [
    ['Q', 'W', 'E', 'R', 'T', '1'],
    ['A', 'S', 'D', 'F', 'G', '2'],
    ['SHIFT', 'Z', 'X', 'C', 'V', '3'],
    ['CTRL', 'TAB', '←', '↑', '↓', '→'],
  ];
  const keyCells = new Map();
  for (const row of KEY_ROWS) {
    for (const key of row) {
      const cell = el('span', 'dsx-key', key);
      cell.dataset.key = key;
      kbGrid.append(cell);
      keyCells.set(key, cell);
    }
  }
  const kbExtra = el('span', 'dsx-key-extra', '');
  const kbMeta = el('div', 'dsx-kb-meta', 'No key yet');
  kbVisual.append(el('span', 'eyebrow', 'KEYBOARD · ACTUAL KEY EVENTS'), kbGrid, kbExtra, kbMeta);

  const mouseVisual = el('div', 'dsx-mouse');
  const mousePad = el('div', 'dsx-mousepad');
  mousePad.setAttribute('aria-label', 'Mouse movement test pad. Move and click here to show actual pointer movement and buttons.');
  mousePad.tabIndex = 0;
  const mouseDot = el('span', 'dsx-mouse-dot');
  mousePad.append(mouseDot);
  const mouseClicks = el('div', 'dsx-mouse-clicks');
  const mouseButtonNodes = ['L', 'M', 'R'].map((label, index) => {
    const node = el('span', 'dsx-mouse-button', label);
    node.dataset.mouseButton = String(index);
    mouseClicks.append(node);
    return { index, node };
  });
  const mouseMeta = el('div', 'dsx-mouse-meta', 'Move / click in the pad · ΔX +0 · ΔY +0 · X +0.00 / Y +0.00');
  const mouseWrap = el('div', 'dsx-mouse-wrap');
  mouseWrap.append(mousePad, mouseClicks);
  mouseVisual.append(el('span', 'eyebrow', 'MOUSE · ACTUAL POINTER EVENTS'), mouseWrap, mouseMeta);

  liveBlock.append(
    liveHead, liveStatusRow, liveLines, liveComboLine, liveAnalog, liveMetrics,
    liveButtonsRow, eventLogNode, deviceGrid, kbVisual, mouseVisual, liveNote,
  );

  const actionsBlock = el('section', 'dsx-block dsx-actions');
  const actionsHead = el('header', 'dsx-block-head');
  actionsHead.append(el('h3', '', 'Demo actions'), el('small', '', 'Illustrative JSON fixture'));
  const actionList = el('div', 'dsx-action-list');
  actionsBlock.append(actionsHead, actionList);

  const modelBlock = el('section', 'dsx-block dsx-model-info');
  const modelHead = el('header', 'dsx-block-head');
  modelHead.append(el('h3', '', 'Model & mapping'), el('small', '', 'Inspected from the GLB'));
  const facts = el('dl', 'dsx-facts');
  const factDevice = addFact('Device', 'Inspecting…');
  const factProfile = addFact('Control profile', 'Inspecting…');
  const factLayers = addFact('Mesh layers', 'Inspecting…');
  const factHotspots = addFact('Button hotspots', 'Inspecting…');
  const factMapping = addFact('Mapping mode', 'Inspecting…');
  const factXray = addFact('X-Ray feasibility', 'Inspecting…');
  modelBlock.append(modelHead, facts);

  const credit = el('footer', 'dsx-credit');
  const creditTitle = el('strong', '', 'Model & source attribution');
  const creditCopy = el('p', '', '“Playstation 5 Dualsense” by AHarmlessPotato — CC BY 4.0. Source: SombreroAP/InputOverlayBridge (MIT, Copyright (c) 2026 Sombrero (The Kennel)). The GLB and mapping JSON are unchanged; connected-shell selection is adapted from the MIT-licensed pad3d logic. X-Ray fades the source outer shell (1011) to reveal the 1001 controls and 1002 inner shell — not missing electronics.');
  const creditLinks = el('p', 'dsx-credit-links');
  const sketchfabLink = el('a', '', 'Sketchfab model');
  sketchfabLink.href = 'https://sketchfab.com/3d-models/playstation-5-dualsense-878c1f882808477ab81c2fe86d5a3936';
  sketchfabLink.target = '_blank';
  sketchfabLink.rel = 'noopener noreferrer';
  const licenseLink = el('a', '', 'CC BY 4.0');
  licenseLink.href = 'https://creativecommons.org/licenses/by/4.0/';
  licenseLink.target = '_blank';
  licenseLink.rel = 'noopener noreferrer';
  const sourceLink = el('a', '', 'InputOverlayBridge (MIT)');
  sourceLink.href = 'https://github.com/SombreroAP/InputOverlayBridge';
  sourceLink.target = '_blank';
  sourceLink.rel = 'noopener noreferrer';
  creditLinks.append(sketchfabLink, licenseLink, sourceLink);
  credit.append(creditTitle, creditCopy, creditLinks);

  panel.append(liveBlock, gameBlock, actionsBlock, modelBlock, credit);
  body.append(stage, panel);
  root.append(bar, help, body);
  document.body.append(root);

  function addFact(label, value) {
    const row = el('div', 'dsx-fact');
    const dt = el('dt', '', label);
    const dd = el('dd', '', value);
    row.append(dt, dd);
    facts.append(row);
    return dd;
  }

  function renderDemo() {
    gameBlock.querySelector('h2').textContent = fixture.game.label;
    gameNotice.textContent = `${fixture.notice} ${profile.label} → ${device.label}.`;
    deviceTag.textContent = 'TESTER · LIVE INPUT';
    factDevice.textContent = device.label;
    factProfile.textContent = profile.label;
    for (const action of profile.actions) {
      const button = el('button', 'dsx-action');
      button.type = 'button';
      button.setAttribute('aria-pressed', 'false');
      const glyphs = action.inputs.map((inputId) => device.inputs[inputId]?.glyph ?? inputId).join(' + ');
      const names = actionInputNames(action.inputs);
      const copy = el('span', 'dsx-action-copy');
      copy.append(el('strong', '', action.label), el('small', '', names));
      button.append(el('span', 'dsx-action-glyph', glyphs), copy);
      button.setAttribute('aria-label', `${action.label}: ${names}. ${action.description}`);
      button.addEventListener('click', () => selectAction(action.id));
      actionList.append(button);
      actionButtons.set(action.id, button);
    }
  }

  function cloneMaterial(prim) {
    const material = prim.material.clone();
    const rest = {
      emissive: material.emissive ? material.emissive.clone() : null,
      emissiveMap: material.emissiveMap ?? null,
      emissiveIntensity: material.emissiveIntensity ?? 1,
      opacity: material.opacity,
      transparent: material.transparent,
      depthWrite: material.depthWrite,
    };
    material.userData.dsxRest = rest;
    ownedMaterials.push(material);
    if (material.name === SHELL_MATERIAL) shellMaterials.push(material);
    return material;
  }

  function applyGlow(part, strength) {
    for (const mesh of part.meshes) {
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        const rest = material.userData.dsxRest;
        if (!rest) continue;
        if (strength > 0) {
          material.emissive.copy(HIGHLIGHT).multiplyScalar(strength);
          if (material.emissiveMap !== null) {
            material.emissiveMap = null;
            material.needsUpdate = true;
          }
          material.emissiveIntensity = 1;
        } else {
          if (rest.emissive) material.emissive.copy(rest.emissive);
          else material.emissive.setHex(0);
          const mapChanged = material.emissiveMap !== rest.emissiveMap;
          material.emissiveMap = rest.emissiveMap;
          material.emissiveIntensity = rest.emissiveIntensity;
          if (mapChanged) material.needsUpdate = true;
        }
      }
    }
  }

  function refreshGlow() {
    for (const [key, part] of parts) {
      const selected = selectedKeys.includes(key);
      const hover = key === hoveredKey;
      const live = liveHighlights.has(key) ? 0.44 + liveHighlights.get(key) * 0.32 : 0;
      const strength = Math.max(selected ? 0.82 : 0, hover ? 0.24 : 0, live);
      applyGlow(part, strength);
    }
  }

  function setXray(on) {
    if (!built) return;
    xrayOn = on;
    root.dataset.xray = on ? 'on' : 'off';
    xrayButton.setAttribute('aria-pressed', String(on));
    xrayButton.textContent = on ? 'X-Ray shell · on' : 'X-Ray shell · off';
    const duration = reducedMotion() ? 0 : 0.42;
    for (const material of shellMaterials) {
      const rest = material.userData.dsxRest;
      if (!rest) continue;
      gsap.killTweensOf(material);
      if (on) {
        material.transparent = true;
        material.depthWrite = false;
        material.needsUpdate = true;
        if (duration) gsap.to(material, { opacity: 0.16, duration, ease: 'power2.out' });
        else material.opacity = 0.16;
      } else if (duration) {
        material.transparent = true;
        material.depthWrite = false;
        material.needsUpdate = true;
        gsap.to(material, {
          opacity: rest.opacity,
          duration,
          ease: 'power2.out',
          onComplete: () => {
            material.transparent = rest.transparent;
            material.depthWrite = rest.depthWrite;
            material.needsUpdate = true;
          },
        });
      } else {
        material.opacity = rest.opacity;
        material.transparent = rest.transparent;
        material.depthWrite = rest.depthWrite;
        material.needsUpdate = true;
      }
    }
  }

  function partWorldCenter(part) {
    scene.updateMatrixWorld(true);
    return holder.localToWorld(part.center.clone());
  }

  function focusKeys(keys) {
    const points = keys
      .map((key) => parts.get(key))
      .filter(Boolean)
      .map(partWorldCenter);
    if (!points.length) return;
    const target = points
      .reduce((sum, point) => sum.add(point), new THREE.Vector3())
      .multiplyScalar(1 / points.length);
    const zoom = keys.length > 1 ? 0.74 : 0.6;
    gsap.killTweensOf(camState.target);
    gsap.killTweensOf(camState);
    if (reducedMotion()) {
      camState.target.x = target.x;
      camState.target.y = target.y;
      camState.target.z = target.z;
      camState.zoom = zoom;
      syncCameraDataset();
      return;
    }
    gsap.to(camState.target, {
      x: target.x, y: target.y, z: target.z,
      duration: 0.55, ease: 'power3.out',
    });
    gsap.to(camState, { zoom, duration: 0.55, ease: 'power3.out', onUpdate: syncCameraDataset });
  }

  function resetView() {
    gsap.killTweensOf(camState);
    gsap.killTweensOf(camState.target);
    if (reducedMotion()) {
      Object.assign(camState, DEFAULT_VIEW);
      camState.target.x = 0;
      camState.target.y = 0;
      camState.target.z = 0;
      syncCameraDataset();
      return;
    }
    gsap.to(camState, {
      ...DEFAULT_VIEW, duration: 0.6, ease: 'power3.out', onUpdate: syncCameraDataset,
    });
    gsap.to(camState.target, {
      x: 0, y: 0, z: 0, duration: 0.6, ease: 'power3.out',
    });
  }

  function triggerPress(key) {
    const part = parts.get(key);
    if (!part) return;
    const amount = (mapping.press ?? 0.015) * size.z;
    const position = part.group.position;
    gsap.killTweensOf(position);
    position.z = part.pivot.z;
    if (reducedMotion()) {
      position.z = part.pivot.z - amount;
      gsap.delayedCall(0.16, () => {
        if (!disposed) position.z = part.pivot.z;
      });
      return;
    }
    const timeline = gsap.timeline();
    timeline
      .to(position, { z: part.pivot.z - amount, duration: 0.09, ease: 'power2.out' })
      .to(position, { z: part.pivot.z, duration: 0.34, ease: 'elastic.out(1, 0.42)' });
  }

  function formatCount(value) {
    return Number(value).toLocaleString('en-US');
  }

  function inputName(input) {
    if (!input) return '';
    const glyph = String(input.glyph ?? '').toLowerCase();
    const label = input.label ?? '';
    return glyph && label.toLowerCase().includes(glyph)
      ? label
      : `${input.glyph ?? ''} ${label}`.trim();
  }

  function actionInputNames(ids) {
    return ids
      .map((inputId) => device.inputs[inputId])
      .map((input) => {
        if (!input) return '';
        const glyph = String(input.glyph ?? '').toLowerCase();
        const label = input.label ?? '';
        return glyph && label.toLowerCase() === glyph ? (input.group ?? label) : label;
      })
      .filter(Boolean)
      .join(' + ');
  }

  function mappingSummary(keys) {
    const rows = [];
    for (const inputId of keys) {
      const input = device.inputs[inputId];
      if (!input) continue;
      const part = parts.get(input.hotspot);
      if (part) rows.push(`${inputName(input)} → ${input.hotspot} · ${formatCount(part.triangles)} tris`);
      else rows.push(`${inputName(input)} → ${input.hotspot} · no shells found`);
    }
    return rows.join(' + ');
  }

  function paintSelection() {
    root.dataset.selected = selectedKeys.join(',');
    root.dataset.selectedAction = selectedActionId;
    pressButton.disabled = selectedKeys.length === 0;
    for (const [id, button] of actionButtons) {
      button.setAttribute('aria-pressed', String(id === selectedActionId));
    }
  }

  function selectAction(actionId, { focus = true, press = true } = {}) {
    const action = profile?.actions.find((item) => item.id === actionId);
    if (!action) return;
    selectedActionId = action.id;
    selectedKeys = [...new Set(action.inputs
      .map((inputId) => device.inputs[inputId]?.hotspot)
      .filter((key) => key && parts.has(key)))];
    const inputNames = actionInputNames(action.inputs);
    selTitle.textContent = action.label;
    selInput.textContent = inputNames;
    selMapping.textContent = selectedKeys.length
      ? mappingSummary(action.inputs)
      : 'Demo mapping points to no connected-shell hotspot in this GLB';
    selDescription.textContent = action.description;
    root.dataset.updateMs = '0';
    const updateStart = performance.now();
    paintSelection();
    refreshGlow();
    if (focus) focusKeys(selectedKeys);
    if (press) selectedKeys.forEach(triggerPress);
    root.dataset.updateMs = (performance.now() - updateStart).toFixed(2);
  }

  function selectPartKey(key) {
    if (!parts.has(key)) return;
    const action = profile?.actions.find((item) => item.inputs
      .some((inputId) => device.inputs[inputId]?.hotspot === key));
    if (action) {
      selectAction(action.id);
      return;
    }
    const entry = Object.values(device.inputs).find((input) => input.hotspot === key);
    selectedActionId = '';
    selectedKeys = [key];
    selTitle.textContent = entry ? entry.label : `Hotspot ${key}`;
    selInput.textContent = entry ? `${entry.glyph} ${entry.group}` : 'Model hotspot';
    selMapping.textContent = `hotspot ${key} · ${formatCount(parts.get(key).triangles)} tris`;
    selDescription.textContent = 'This hotspot exists in the source geometry but has no demonstration action assigned in the local JSON fixture.';
    paintSelection();
    refreshGlow();
    focusKeys([key]);
    triggerPress(key);
  }

  function replayPress() {
    if (!selectedKeys.length) return;
    selectedKeys.forEach(triggerPress);
  }

  const DEMO_DURATION_MS = 10200;
  const gamepadApiAvailable = typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function';
  const keyboardGridKeys = new Set(keyCells.keys());
  let liveLastFamily = 'playstation';
  let mousePointerId = null;
  let mouseLastClientX = null;
  let mouseLastClientY = null;

  function formatHold(ms) {
    return `${(Math.max(0, ms ?? 0) / 1000).toFixed(1)}s`;
  }

  function formatSigned(value) {
    const number = Number(value) || 0;
    return `${number >= 0 ? '+' : ''}${number.toFixed(2)}`;
  }

  function formatDelta(value) {
    const number = Number(value) || 0;
    return `${number >= 0 ? '+' : ''}${Math.round(number)}`;
  }

  function pushLiveEvent(text) {
    liveEvents = [text, ...liveEvents].slice(0, 4);
    eventLogDirty = true;
    liveLastDomAt = 0;
    liveDomDirty = true;
  }

  function refreshEventLog() {
    if (!eventLogDirty) return;
    eventLogNode.textContent = liveEvents.length ? liveEvents.join('\n') : 'Event log · waiting for input';
    eventLogDirty = false;
  }

  function releaseLivePart(key) {
    const part = parts.get(key);
    if (!part) return;
    gsap.killTweensOf(part.group.position);
    part.group.position.z = part.pivot.z;
    if (STICK_KEYS.has(key)) {
      gsap.killTweensOf(part.group.rotation);
      part.group.rotation.x = 0;
      part.group.rotation.y = 0;
    }
    liveTouched.delete(key);
  }

  function releaseAllLiveParts() {
    for (const key of ALL_INPUT_KEYS) {
      if (parts.has(key)) releaseLivePart(key);
    }
    liveTouched.clear();
    liveHighlights.clear();
    refreshGlow();
  }

  function applyLivePose() {
    if (!built) return;
    const pressAmount = (mapping.press ?? 0.015) * size.z;
    const stickTilt = mapping.stickTilt ?? 0.3;
    for (const item of liveActive) {
      const part = parts.get(item.key);
      if (!part) continue;
      const position = part.group.position;
      const depth = TRIGGER_KEYS.has(item.key)
        ? pressAmount * clamp(item.value ?? 0, 0, 1)
        : pressAmount;
      liveTouched.add(item.key);
      gsap.killTweensOf(position);
      position.z = part.pivot.z - depth;
    }
    if (liveSnapshot?.supported && liveSnapshot.sticks) {
      for (const key of ['LS', 'RS']) {
        const part = parts.get(key);
        if (!part) continue;
        const stick = liveSnapshot.sticks[key];
        const rotationX = stick ? clamp(stick.y, -1, 1) * stickTilt : 0;
        const rotationY = stick ? clamp(stick.x, -1, 1) * stickTilt : 0;
        if (Math.abs(part.group.rotation.x - rotationX) > 0.0005
          || Math.abs(part.group.rotation.y - rotationY) > 0.0005) {
          gsap.killTweensOf(part.group.rotation);
          part.group.rotation.x = rotationX;
          part.group.rotation.y = rotationY;
        }
      }
    } else {
      for (const key of ['LS', 'RS']) {
        const part = parts.get(key);
        if (!part) continue;
        if (part.group.rotation.x !== 0 || part.group.rotation.y !== 0) {
          gsap.killTweensOf(part.group.rotation);
          part.group.rotation.x = 0;
          part.group.rotation.y = 0;
        }
      }
    }
  }

  function handleLiveEvent(event, family) {
    const eventFamily = family ?? liveLastFamily;
    const label = labelsForFamily(eventFamily)[event.key] ?? event.key;
    const prefix = liveSource === 'demo' ? 'SIMULATED' : 'GAMEPAD';
    if (event.type === 'press') {
      const repeat = event.repeatCount > 0 ? ` · repeat ${event.repeatCount + 1}×` : '';
      pushLiveEvent(`${prefix} · ${label} pressed${repeat}`);
    } else if (event.type === 'release') {
      const reason = event.reason === 'disconnect' ? ' · DISCONNECTED'
        : event.reason === 'unmapped' ? ' · RAW' : '';
      pushLiveEvent(`${prefix} · ${label} released · held ${formatHold(event.heldMs)}${reason}`);
      releaseLivePart(event.key);
    }
  }

  function demoPadAt(elapsed) {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    const axes = [0, 0, 0, 0];
    const press = (index, value) => {
      const next = clamp(value, 0, 1);
      buttons[index].value = next;
      buttons[index].pressed = next >= 0.5;
      buttons[index].touched = next > 0;
    };
    const ramp = (t, start, end, from, to) => clamp(
      from + (to - from) * ((t - start) / (end - start)), 0, 1,
    );
    if (elapsed >= 300 && elapsed <= 4250) {
      if (elapsed < 900) press(7, ramp(elapsed, 300, 900, 0, 1));
      else if (elapsed <= 4100) press(7, 1);
      else press(7, 1 - (elapsed - 4100) / 150);
    }
    if (elapsed >= 4500 && elapsed <= 6100) {
      if (elapsed < 5000) press(6, ramp(elapsed, 4500, 5000, 0, 0.8));
      else if (elapsed <= 5900) press(6, 0.8);
      else press(6, 0.8 * (1 - (elapsed - 5900) / 200));
    }
    if (elapsed >= 6300 && elapsed <= 7100) {
      press(4, 1);
      press(5, 1);
    }
    if (elapsed >= 7300 && elapsed <= 8110) {
      const phase = (elapsed - 7300) % 270;
      if (phase < 120) press(0, 1);
    }
    if (elapsed >= 8300 && elapsed < 9000) {
      const angle = ((elapsed - 8300) / 700) * Math.PI * 2;
      axes[0] = Math.sin(angle) * 0.8;
      axes[1] = -Math.cos(angle) * 0.8;
    } else if (elapsed >= 9000 && elapsed <= 9400) {
      axes[0] = 0.42;
      axes[1] = -0.71;
    }
    if (elapsed >= 8500 && elapsed <= 9400) {
      axes[2] = -0.35;
      axes[3] = 0.55;
    }
    if (elapsed >= 9550 && elapsed <= 10050) {
      if (elapsed < 9650) {
        press(6, ramp(elapsed, 9550, 9650, 0, 0.65));
        press(7, ramp(elapsed, 9550, 9650, 0, 0.9));
      } else if (elapsed <= 9910) {
        press(6, 0.65);
        press(7, 0.9);
      } else {
        const rest = Math.max(0, 1 - (elapsed - 9910) / 140);
        press(6, 0.65 * rest);
        press(7, 0.9 * rest);
      }
    }
    return {
      id: 'Simulated DualSense (SIMULATED DEMO — NOT HARDWARE)',
      index: 0,
      connected: true,
      mapping: 'standard',
      buttons,
      axes,
    };
  }

  function stopDemoTest(message) {
    if (!demoRun) return;
    demoRun = null;
    demoTestButton.textContent = 'Run simulated demo';
    demoTestButton.setAttribute('aria-pressed', 'false');
    root.dataset.liveDemo = 'off';
    gamepadTracker.reset();
    releaseAllLiveParts();
    liveActive = [];
    liveCombo = null;
    liveSnapshot = null;
    liveSource = 'none';
    liveLastFamily = 'playstation';
    if (message) pushLiveEvent(message);
    liveLastDomAt = 0;
    liveDomDirty = true;
  }

  function toggleDemoTest() {
    if (!built) return;
    if (demoRun) {
      stopDemoTest('SIMULATED DEMO stopped — not hardware');
      return;
    }
    demoRun = { startedAt: performance.now() };
    demoTestButton.textContent = 'Stop simulated demo';
    demoTestButton.setAttribute('aria-pressed', 'true');
    root.dataset.liveDemo = 'running';
    pushLiveEvent('SIMULATED DEMO started — not hardware');
    liveLastDomAt = 0;
    liveDomDirty = true;
  }

  function pollLive(now) {
    if (!built) return;
    livePollCount += 1;
    let pads = [];
    if (gamepadApiAvailable) {
      try {
        pads = [...navigator.getGamepads()].filter(Boolean);
      } catch {
        pads = [];
      }
    }
    livePads = pads;
    const ids = pads.map((pad) => `${pad.index}:${pad.id}`);
    if (ids.join('|') !== livePadSeen.join('|')) {
      for (const id of ids) {
        if (!livePadSeen.includes(id)) {
          pushLiveEvent(`GAMEPAD · connected · ${id.slice(id.indexOf(':') + 1)}`);
        }
      }
      for (const id of livePadSeen) {
        if (!ids.includes(id)) {
          pushLiveEvent(`GAMEPAD · disconnected · ${id.slice(id.indexOf(':') + 1)}`);
        }
      }
      livePadSeen = ids;
    }

    let sourcePad = null;
    let source = 'none';
    if (demoRun) {
      const elapsed = now - demoRun.startedAt;
      if (elapsed >= DEMO_DURATION_MS) stopDemoTest('SIMULATED DEMO complete — not hardware');
      else {
        sourcePad = demoPadAt(elapsed);
        source = 'demo';
      }
    }
    if (!sourcePad && pads.length) {
      const previousPad = liveActivePadIndex;
      const activePad = pads.find((pad) => pad.index === previousPad) ?? pads[0];
      if (previousPad !== null && previousPad !== activePad.index && liveSource === 'gamepad') {
        gamepadTracker.reset();
        releaseAllLiveParts();
        liveActive = [];
        liveCombo = null;
        liveSnapshot = null;
        liveHighlights.clear();
      }
      liveActivePadIndex = activePad.index;
      sourcePad = activePad;
      source = 'gamepad';
    }

    if (source !== liveSource) {
      if (liveSource === 'gamepad' && source === 'none') {
        releaseAllLiveParts();
      } else {
        gamepadTracker.reset();
        releaseAllLiveParts();
        liveActive = [];
        liveCombo = null;
        liveSnapshot = null;
        liveHighlights.clear();
      }
      liveSource = source;
    }

    const snapshot = sourcePad ? readGamepadState(sourcePad) : null;
    const previousFamily = liveLastFamily;
    const result = gamepadTracker.update(snapshot, now);
    liveSnapshot = snapshot ?? null;
    if (snapshot?.supported) liveLastFamily = snapshot.family;
    const eventFamily = snapshot?.supported ? snapshot.family : previousFamily;
    for (const event of result.events) handleLiveEvent(event, eventFamily);
    liveActive = result.active;
    liveCombo = result.combo;
    liveHighlights.clear();
    for (const item of liveActive) liveHighlights.set(item.key, item.value);
    applyLivePose();
    const rawSignature = snapshot && !snapshot.supported
      ? `${snapshot.raw.buttons.map((item) => `${item.index}:${Math.round(item.value * 100)}`).join(',')}/${snapshot.raw.axes.map((value) => value.toFixed(2)).join(',')}`
      : '';
    const nextSignature = [
      source,
      result.activeKeys.join(','),
      result.active.map((item) => `${item.key}:${Math.round((item.value ?? 0) * 100)}:${item.repeatCount}`).join(','),
      result.combo?.join('+') ?? '',
      snapshot?.id ?? '',
      snapshot?.supported ?? '',
      snapshot?.mapping ?? '',
      rawSignature,
      livePadSeen.join('~'),
      livePads.length,
    ].join('|');
    if (nextSignature !== liveActiveSignature) {
      liveActiveSignature = nextSignature;
      liveLastDomAt = 0;
      liveDomDirty = true;
      refreshGlow();
    }
  }

  function renderLiveDom(now, force = false) {
    if (!built) return false;
    if (!force && !liveDomDirty && now - liveLastDomAt < 66) return false;
    liveLastDomAt = now;
    liveDomDirty = false;
    refreshEventLog();

    const snapshot = liveSnapshot;
    const supported = Boolean(snapshot?.supported);
    const family = supported ? snapshot.family : (snapshot?.family === 'raw' ? 'raw' : liveLastFamily);
    const labels = labelsForFamily(family);

    let statusKey = 'waiting';
    let statusText = 'WAITING FOR GAMEPAD';
    let detail = '';
    let sourceText = `Gamepad API · ${livePollHz} Hz`;
    if (!gamepadApiAvailable) {
      statusKey = 'unavailable';
      statusText = 'GAMEPAD API UNAVAILABLE';
      sourceText = 'Gamepad API · unavailable';
    } else if (liveSource === 'demo') {
      statusKey = 'demo';
      statusText = 'SIMULATED DEMO — NOT HARDWARE';
      detail = 'Scripted standard pad · R2 / L2 / combos / sticks / repeats';
      sourceText = 'Simulated demo · not hardware';
    } else if (liveSource === 'gamepad' && snapshot?.supported) {
      statusKey = 'connected';
      statusText = `${snapshot.familyName.toUpperCase()} CONNECTED`;
      detail = snapshot.id;
      sourceText = `Gamepad API · standard mapping · ${snapshot.buttonsCount} buttons / ${snapshot.axesCount} axes`;
    } else if (liveSource === 'gamepad' && snapshot) {
      statusKey = 'raw';
      statusText = 'UNMAPPED GAMEPAD · RAW';
      detail = snapshot.id;
      sourceText = `Gamepad API · mapping “${snapshot.mapping}” · raw B${snapshot.buttonsCount} / A${snapshot.axesCount}`;
    } else if (!livePads.length) {
      statusKey = 'waiting';
      statusText = 'WAITING FOR GAMEPAD';
      detail = 'Connect or pair a controller via the OS — polling auto-detects it.';
      sourceText = `Gamepad API · ${livePollHz} Hz · no pads`;
    } else {
      sourceText = `Gamepad API · ${livePads.length} pad(s) · ${livePollHz} Hz`;
    }
    liveStatusKey = statusKey;
    liveStatus.textContent = statusText;
    livePadId.textContent = detail;
    liveStatusRow.dataset.status = statusKey;
    liveSourceTag.textContent = sourceText;
    deviceTag.textContent = liveSource === 'demo'
      ? 'TESTER · SIMULATED DEMO'
      : liveSource === 'gamepad' && snapshot?.supported
        ? `TESTER · ${snapshot.familyName.toUpperCase()} LIVE`
        : 'TESTER · LIVE INPUT';

    liveLines.replaceChildren();
    if (snapshot && !snapshot.supported) {
      liveLines.append(el('p', 'dsx-live-line dsx-live-line--raw', `RAW MAPPING — no DualSense hotspot mapping. Buttons ${snapshot.buttonsCount}, axes ${snapshot.axesCount}.`));
      if (snapshot.raw.buttons.length) {
        liveLines.append(el('p', 'dsx-live-line', `RAW ACTIVE · ${snapshot.raw.buttons.map((item) => `Button ${item.index} ${Math.round(item.value * 100)}%`).join(' · ')}`));
      }
      if (snapshot.raw.axes.length) {
        liveLines.append(el('p', 'dsx-live-line dsx-live-line--raw', `RAW AXES · ${snapshot.raw.axes.map((value, index) => `A${index} ${formatSigned(value)}`).join(' · ')}`));
      }
    } else if (liveActive.length) {
      for (const item of liveActive) {
        const line = el('div', 'dsx-live-line');
        const name = el('span', 'dsx-live-name', labels[item.key] ?? item.key);
        const isTrigger = TRIGGER_KEYS.has(item.key);
        const value = clamp(item.value ?? 0, 0, 1);
        const repeat = item.repeatCount > 0 ? ` · REPEAT ${item.repeatCount + 1}×` : '';
        const text = isTrigger
          ? `${Math.round(value * 100)}% — HELD ${formatHold(item.holdMs)}${repeat}`
          : `PRESSED — HELD ${formatHold(item.holdMs)}${repeat}`;
        line.append(name, el('strong', '', text));
        liveLines.append(line);
      }
    } else if (liveSource === 'none') {
      liveLines.append(el('p', 'dsx-live-line dsx-live-line--waiting', gamepadApiAvailable
        ? 'No live input · connect a Gamepad API controller or run the simulated demo.'
        : 'Gamepad API not available in this browser. Keyboard and mouse testing still works below.'));
    } else {
      liveLines.append(el('p', 'dsx-live-line dsx-live-line--waiting', 'Input idle · waiting for a press'));
    }

    if (liveCombo && liveCombo.length > 1) {
      const items = liveCombo.map((key) => {
        const active = liveActive.find((item) => item.key === key);
        const name = labels[key] ?? key;
        return active && TRIGGER_KEYS.has(key)
          ? `${name} ${Math.round(clamp(active.value, 0, 1) * 100)}%`
          : name;
      });
      liveComboLine.textContent = `${items.join(' + ')}: SIMULTANEOUS`;
      liveComboLine.dataset.combo = 'true';
    } else {
      liveComboLine.textContent = 'No simultaneous input';
      liveComboLine.dataset.combo = 'false';
    }

    for (const meter of triggerMeters) {
      const trigger = supported ? snapshot.triggers[meter.label] : null;
      const percent = trigger ? trigger.percent : 0;
      meter.fill.style.width = `${percent}%`;
      meter.value.textContent = `${percent}%`;
    }

    for (const stick of stickVisuals) {
      let x = 0;
      let y = 0;
      let text;
      if (supported) {
        const raw = snapshot.sticks[stick.key];
        x = raw.x;
        y = raw.y;
        text = `${stick.key === 'LS' ? 'L' : 'R'} X ${formatSigned(x)} / Y ${formatSigned(y)}`;
      } else if (snapshot?.raw?.axes?.length) {
        const a0 = snapshot.raw.axes[0] ?? 0;
        const a1 = snapshot.raw.axes[1] ?? 0;
        const a2 = snapshot.raw.axes[2] ?? 0;
        const a3 = snapshot.raw.axes[3] ?? 0;
        if (stick.key === 'LS') { x = a0; y = a1; } else { x = a2; y = a3; }
        text = `RAW A${stick.key === 'LS' ? '0/1' : '2/3'} ${formatSigned(x)} / ${formatSigned(y)}`;
      } else {
        text = `${stick.key === 'LS' ? 'L' : 'R'} X +0.00 / Y +0.00`;
      }
      stick.text.textContent = text;
      stick.dot.style.left = `${50 + clamp(x, -1, 1) * 44}%`;
      stick.dot.style.top = `${50 + clamp(y, -1, 1) * 44}%`;
    }

    liveMetrics.textContent = `POLL ${livePollHz} Hz · POLL→DOM ${liveResponseMs.toFixed(1)} ms · HW LATENCY N/A`;

    const describePad = (pad) => {
      if (!pad) return 'not detected';
      return classifyGamepad(pad).supported ? 'CONNECTED · standard' : 'CONNECTED · raw only';
    };
    const psPad = livePads.find((pad) => classifyGamepad(pad).family === 'playstation');
    const xboxPad = livePads.find((pad) => classifyGamepad(pad).family === 'xbox');
    const genericPad = livePads.find((pad) => classifyGamepad(pad).family === 'generic');
    liveDeviceState.ps.textContent = gamepadApiAvailable ? describePad(psPad) : 'Gamepad API unavailable';
    liveDeviceState.xbox.textContent = gamepadApiAvailable ? describePad(xboxPad) : 'Gamepad API unavailable';
    liveDeviceState.generic.textContent = gamepadApiAvailable ? describePad(genericPad) : 'Gamepad API unavailable';
    liveDeviceState.bluetooth.textContent = livePads.length
      ? 'Gamepad API · transport unknown'
      : typeof navigator !== 'undefined' && navigator.bluetooth
        ? 'not detected · Web BT GATT only'
        : 'not detected · Web BT unavailable';

    const keyboardActive = keyboardTracker.active(now);
    const mouseActive = mouseTracker.active(now);
    liveDeviceState.keyboard.textContent = keyboardTracker.detected
      ? `DETECTED · ${keyboardActive.length ? `${keyboardActive.length} active` : 'idle'}`
      : 'waiting for key';
    liveDeviceState.mouse.textContent = mouseTracker.detected
      ? `DETECTED · ${mouseActive.length ? `${mouseActive.length} button(s)` : mouseTracker.moved ? 'movement' : 'idle'}`
      : 'waiting for mouse';

    const activeKeySet = new Set();
    let extraKey = '';
    for (const item of keyboardActive) {
      activeKeySet.add(item.key);
      if (!keyboardGridKeys.has(item.key)) extraKey = item.key;
    }
    for (const [key, cell] of keyCells) cell.classList.toggle('is-down', activeKeySet.has(key));
    kbExtra.textContent = extraKey ? `+ ${extraKey}` : '';
    if (keyboardActive.length) {
      const item = keyboardActive[0];
      kbMeta.textContent = `${keyboardActive.map((entry) => entry.key).join(' + ')} · held ${formatHold(item.holdMs)}${item.repeatCount > 0 ? ` · repeat ${item.repeatCount + 1}×` : ''}${item.osRepeats ? ` · auto ×${item.osRepeats}` : ''}`;
    } else {
      kbMeta.textContent = keyboardTracker.detected ? 'DETECTED · idle · waiting for next key' : 'No key yet';
    }

    for (const button of mouseButtonNodes) {
      const active = mouseActive.some((item) => item.button === button.index);
      button.node.classList.toggle('is-down', active);
    }
    mouseDot.style.left = `${50 + clamp(mouseTracker.x, -1, 1) * 44}%`;
    mouseDot.style.top = `${50 + clamp(mouseTracker.y, -1, 1) * 44}%`;
    if (mouseActive.length) {
      const item = mouseActive[0];
      const names = mouseActive
        .map((entry) => ['LEFT', 'MIDDLE', 'RIGHT'][entry.button] ?? `B${entry.button}`)
        .join(' + ');
      mouseMeta.textContent = `${names} · held ${formatHold(item.holdMs)}${item.repeatCount > 0 ? ` · repeat ${item.repeatCount + 1}×` : ''} · ΔX ${formatDelta(mouseTracker.dx)} · ΔY ${formatDelta(mouseTracker.dy)} · X ${formatSigned(mouseTracker.x)} / Y ${formatSigned(mouseTracker.y)}`;
    } else if (mouseTracker.detected) {
      mouseMeta.textContent = `DETECTED · move X ${formatSigned(mouseTracker.x)} / Y ${formatSigned(mouseTracker.y)} · ΔX ${formatDelta(mouseTracker.dx)} · ΔY ${formatDelta(mouseTracker.dy)}`;
    } else {
      mouseMeta.textContent = 'Move / click in the pad · ΔX +0 · ΔY +0 · X +0.00 / Y +0.00';
    }

    demoTestButton.textContent = demoRun ? 'Stop simulated demo' : 'Run simulated demo';
    demoTestButton.setAttribute('aria-pressed', demoRun ? 'true' : 'false');

    root.dataset.liveStatus = statusKey;
    root.dataset.liveSource = liveSource;
    root.dataset.liveActive = liveActive.map((item) => item.key).join(',');
    root.dataset.liveCombo = liveCombo?.join('+') ?? '';
    root.dataset.livePollHz = String(livePollHz);
    root.dataset.liveResponseMs = liveResponseMs.toFixed(1);
    root.dataset.liveFamily = snapshot?.family ?? liveLastFamily;
    root.dataset.liveMapping = snapshot?.mapping ?? '';
    root.dataset.livePads = String(livePads.length);
    root.dataset.liveButtons = String(snapshot?.buttonsCount ?? 0);
    root.dataset.liveAxes = String(snapshot?.axesCount ?? 0);
    root.dataset.liveDemo = demoRun ? 'running' : 'off';
    root.dataset.keyboardActive = keyboardActive.map((item) => item.key).join('+');
    root.dataset.mouseX = mouseTracker.x.toFixed(2);
    root.dataset.mouseY = mouseTracker.y.toFixed(2);
    root.dataset.mouseButtons = mouseActive.map((item) => item.button).join(',');
    root.dataset.liveEventLog = liveEvents.join(' | ');
    return true;
  }

  function normalizeKeyLabel(raw) {
    if (raw === ' ') return 'SPACE';
    if (raw === 'Shift') return 'SHIFT';
    if (raw === 'Control') return 'CTRL';
    if (raw === 'ArrowUp') return '↑';
    if (raw === 'ArrowDown') return '↓';
    if (raw === 'ArrowLeft') return '←';
    if (raw === 'ArrowRight') return '→';
    if (raw === 'Escape') return 'ESC';
    if (raw === 'Tab') return 'TAB';
    if (raw.length === 1) return raw.toUpperCase();
    return raw;
  }

  function onWindowKeydown(event) {
    if (!opened || event.isComposing) return;
    if (event.key === 'Escape') return;
    const key = normalizeKeyLabel(event.key);
    const now = performance.now();
    const result = keyboardTracker.down(key, Boolean(event.repeat), now);
    if (!result) return;
    keyboardLastLabel = key;
    if (result.type === 'key-down') {
      pushLiveEvent(`KEYBOARD · ${key} pressed${result.repeatCount > 0 ? ` · repeat ${result.repeatCount + 1}×` : ''}`);
    } else if (result.type === 'repeat') {
      pushLiveEvent(`KEYBOARD · ${key} auto-repeat ×${result.repeatCount}`);
    }
    liveLastDomAt = 0;
    liveDomDirty = true;
  }

  function onWindowKeyup(event) {
    if (!opened) return;
    const key = normalizeKeyLabel(event.key);
    const now = performance.now();
    const result = keyboardTracker.up(key, now);
    if (!result) return;
    keyboardLastLabel = key;
    pushLiveEvent(`KEYBOARD · ${key} released · held ${formatHold(result.heldMs)}`);
    liveLastDomAt = 0;
    liveDomDirty = true;
  }

  function mousePosition(event) {
    const rect = mousePad.getBoundingClientRect();
    const x = rect.width ? (event.clientX - rect.left) / rect.width : 0.5;
    const y = rect.height ? (event.clientY - rect.top) / rect.height : 0.5;
    return {
      x: clamp(x * 2 - 1, -1, 1),
      y: clamp(y * 2 - 1, -1, 1),
    };
  }

  function onMousePadPointerDown(event) {
    if (event.pointerType && event.pointerType !== 'mouse') return;
    event.preventDefault();
    mousePad.focus({ preventScroll: true });
    try { mousePad.setPointerCapture?.(event.pointerId); } catch { /* synthetic pointers may not be capturable */ }
    mousePointerId = event.pointerId;
    mouseLastClientX = event.clientX;
    mouseLastClientY = event.clientY;
    if (event.button >= 0 && event.button <= 2) {
      const result = mouseTracker.button(event.button, true, performance.now());
      if (result) {
        mouseLastLabel = ['LEFT', 'MIDDLE', 'RIGHT'][event.button] ?? `B${event.button}`;
        pushLiveEvent(`MOUSE · ${mouseLastLabel} pressed`);
      }
    }
    liveLastDomAt = 0;
    liveDomDirty = true;
  }

  function onMousePadPointerMove(event) {
    if (event.pointerType && event.pointerType !== 'mouse') return;
    const now = performance.now();
    const position = mousePosition(event);
    const dx = mouseLastClientX === null ? 0 : event.clientX - mouseLastClientX;
    const dy = mouseLastClientY === null ? 0 : event.clientY - mouseLastClientY;
    mouseLastClientX = event.clientX;
    mouseLastClientY = event.clientY;
    mouseTracker.move(position.x, position.y, dx, dy, now);
    liveLastDomAt = 0;
    liveDomDirty = true;
  }

  function onMousePadPointerUp(event) {
    if (event.pointerType && event.pointerType !== 'mouse') return;
    try { mousePad.releasePointerCapture?.(event.pointerId); } catch { /* pointer capture is best effort */ }
    if (mousePointerId === event.pointerId) mousePointerId = null;
    if (event.button >= 0 && event.button <= 2) {
      const result = mouseTracker.button(event.button, false, performance.now());
      if (result) {
        mouseLastLabel = ['LEFT', 'MIDDLE', 'RIGHT'][event.button] ?? `B${event.button}`;
        pushLiveEvent(`MOUSE · ${mouseLastLabel} released · held ${formatHold(result.heldMs)}`);
      }
    }
    liveLastDomAt = 0;
    liveDomDirty = true;
  }

  function onMousePadPointerLeave() {
    mouseLastClientX = null;
    mouseLastClientY = null;
  }

  function onWindowBlur() {
    if (!opened || !built) return;
    let releasedKeyboard = 0;
    for (const item of keyboardTracker.active(performance.now())) {
      if (keyboardTracker.up(item.key, performance.now())) releasedKeyboard += 1;
    }
    let releasedMouse = 0;
    for (const item of mouseTracker.active(performance.now())) {
      if (mouseTracker.button(item.button, false, performance.now())) releasedMouse += 1;
    }
    if (releasedKeyboard || releasedMouse) {
      pushLiveEvent(`FOCUS LOST · ${releasedKeyboard} key(s) + ${releasedMouse} mouse button(s) released`);
    }
    mousePointerId = null;
    mouseLastClientX = null;
    mouseLastClientY = null;
    liveLastDomAt = 0;
    liveDomDirty = true;
  }

  function onGamepadEvent() {
    liveLastDomAt = 0;
    liveDomDirty = true;
  }

  function finishViewerGeneration() {
    viewerGenerating = false;
    viewerGenerationComplete = true;
    viewerBuild = null;
    for (const call of viewerBuildCalls) call.kill();
    viewerBuildCalls = [];
    if (viewerPill) {
      viewerPill.complete();
      viewerPill = null;
    }
    const blocks = [liveBlock, gameBlock, actionsBlock, modelBlock, credit];
    root.classList.remove(
      'dsx-building', 'dsx-build-structure', 'dsx-build-components',
      'dsx-build-controls', 'dsx-build-visuals', 'dsx-build-settle',
    );
    root.dataset.state = 'ready';
    root.dataset.build = 'ready';
    root.dataset.buildPhase = '5';
    root.dataset.buildControls = 'ready';
    root.dataset.generationMs = String(Math.round(performance.now() - viewerBuildStartedAt));
    root.style.removeProperty('--dsx-build-progress');
    for (const block of blocks) block.classList.remove('is-build-pending', 'is-build-entering');
    tools.classList.remove('is-build-pending');
    selectedPanel.classList.remove('is-build-pending');
    panel.inert = false;
    canvas.style.removeProperty('opacity');
    canvas.style.removeProperty('transform');
    xrayButton.disabled = shellMaterials.length === 0;
    overviewButton.disabled = false;
    pressButton.disabled = selectedKeys.length === 0;
    demoTestButton.disabled = false;
    if (!disposed) {
      resize();
      syncCameraDataset();
      renderLiveDom(performance.now(), true);
    }
  }

  function cancelViewerGeneration() {
    if (!viewerGenerating) return;
    viewerGenerating = false;
    viewerBuild?.cancel();
    viewerBuild = null;
    for (const call of viewerBuildCalls) call.kill();
    viewerBuildCalls = [];
    viewerPill?.destroy();
    viewerPill = null;
    const blocks = [liveBlock, gameBlock, actionsBlock, modelBlock, credit];
    root.classList.remove(
      'dsx-building', 'dsx-build-structure', 'dsx-build-components',
      'dsx-build-controls', 'dsx-build-visuals', 'dsx-build-settle',
    );
    root.dataset.state = built && viewerGenerationComplete ? 'ready' : 'loading';
    root.dataset.build = viewerGenerationComplete ? 'ready' : 'cancelled';
    root.dataset.buildControls = viewerGenerationComplete ? 'ready' : 'locked';
    root.style.removeProperty('--dsx-build-progress');
    for (const block of blocks) block.classList.remove('is-build-pending', 'is-build-entering');
    tools.classList.remove('is-build-pending');
    selectedPanel.classList.remove('is-build-pending');
    panel.inert = false;
    canvas.style.removeProperty('opacity');
    canvas.style.removeProperty('transform');
  }

  function startViewerGeneration() {
    if (!built || disposed || viewerGenerating || viewerGenerationComplete) return;
    viewerGenerating = true;
    viewerBuildStartedAt = performance.now();
    const reduce = reducedMotion();
    const blocks = [liveBlock, gameBlock, actionsBlock, modelBlock, credit];
    root.classList.add('dsx-building');
    root.classList.add('dsx-build-structure');
    root.dataset.state = 'building';
    root.dataset.build = 'building';
    root.dataset.buildPhase = '0';
    root.dataset.buildControls = 'locked';
    root.dataset.buildMs = String(BUILD_DURATION_MS);
    root.style.setProperty('--dsx-build-progress', '0');
    for (const block of blocks) block.classList.add('is-build-pending');
    tools.classList.add('is-build-pending');
    selectedPanel.classList.add('is-build-pending');
    panel.inert = true;
    canvas.style.opacity = '0';
    canvas.style.transform = 'scale(0.985)';
    xrayButton.disabled = true;
    overviewButton.disabled = true;
    pressButton.disabled = true;
    demoTestButton.disabled = true;
    viewerPill = createBuildPill(root, { variant: 'dsx-build-pill' });
    viewerPill.setPhase({ index: 0, label: 'STRUCTURE' });

    const schedule = (callback, delay) => {
      if (delay <= 0) {
        callback();
        return;
      }
      const call = gsap.delayedCall(delay, callback);
      viewerBuildCalls.push(call);
    };

    viewerBuild = runBuildSequence({
      duration: BUILD_DURATION_MS,
      reducedMotion: reduce,
      maxFrameDelta: 120,
      steps: {
        structure: () => {
          root.dataset.buildPhase = '0';
          root.classList.add('dsx-build-structure');
          if (!reduce) {
            gsap.fromTo(bar, { opacity: 0.45, y: -10 }, {
              opacity: 1, y: 0, duration: 0.5, ease: 'expo.out', clearProps: 'opacity,transform',
            });
          }
        },
        components: () => {
          root.dataset.buildPhase = '1';
          root.classList.add('dsx-build-components');
          gsap.to(canvas, {
            opacity: 1, scale: 1, duration: 0.62, ease: 'expo.out',
          });
          blocks.forEach((block, index) => {
            const delay = reduce ? 0 : index * 0.14;
            schedule(() => {
              block.classList.remove('is-build-pending');
              block.classList.add('is-build-entering');
            }, delay);
            if (reduce) {
              gsap.fromTo(block, { opacity: 0 }, {
                opacity: 1, duration: 0.35, delay, clearProps: 'opacity',
              });
            } else {
              gsap.fromTo(block, { opacity: 0, y: 14, scale: 0.985 }, {
                opacity: 1, y: 0, scale: 1, duration: 0.5, delay,
                ease: 'expo.out', clearProps: 'opacity,transform',
              });
            }
          });
        },
        controls: () => {
          root.dataset.buildPhase = '2';
          root.dataset.buildControls = 'ready';
          root.classList.add('dsx-build-controls');
          panel.inert = false;
          tools.classList.remove('is-build-pending');
          selectedPanel.classList.remove('is-build-pending');
          xrayButton.disabled = shellMaterials.length === 0;
          overviewButton.disabled = false;
          pressButton.disabled = selectedKeys.length === 0;
          demoTestButton.disabled = false;
          const controls = [xrayButton, overviewButton, pressButton, demoTestButton, ...actionButtons.values()];
          if (reduce) {
            gsap.fromTo(controls, { opacity: 0.5 }, {
              opacity: 1, duration: 0.3, stagger: 0.015, clearProps: 'opacity',
            });
          } else {
            gsap.fromTo(controls, { opacity: 0.35, scale: 0.94 }, {
              opacity: 1, scale: 1, duration: 0.4, stagger: 0.018,
              ease: 'back.out(1.3)', clearProps: 'opacity,transform',
            });
          }
        },
        effects: () => {
          root.dataset.buildPhase = '3';
          root.classList.add('dsx-build-visuals');
          renderLiveDom(performance.now(), true);
          const visuals = [
            liveStatusRow,
            ...liveBlock.querySelectorAll('.dsx-meter-row, .dsx-stick, .dsx-key-grid, .dsx-mouse-wrap'),
          ];
          if (reduce) {
            gsap.fromTo(visuals, { opacity: 0.5 }, {
              opacity: 1, duration: 0.35, stagger: 0.025, clearProps: 'opacity',
            });
          } else {
            gsap.fromTo(visuals, { opacity: 0.35, scale: 0.975 }, {
              opacity: 1, scale: 1, duration: 0.5, stagger: 0.03,
              ease: 'expo.out', clearProps: 'opacity,transform',
            });
          }
        },
        settle: () => {
          root.dataset.buildPhase = '4';
          root.classList.add('dsx-build-settle');
          if (!reduce) {
            gsap.fromTo(canvas, { scale: 1.006 }, {
              scale: 1, duration: 0.55, ease: 'expo.out',
            });
          }
        },
      },
      onPhase: (phase) => {
        viewerPill?.setPhase(phase);
      },
      onProgress: (progress) => {
        viewerPill?.setProgress(progress);
        root.style.setProperty('--dsx-build-progress', progress.toFixed(3));
      },
      onComplete: () => {
        finishViewerGeneration();
      },
    });
  }

  function resetLiveSession() {
    if (demoRun) {
      demoRun = null;
      root.dataset.liveDemo = 'off';
    }
    demoTestButton.textContent = 'Run simulated demo';
    demoTestButton.setAttribute('aria-pressed', 'false');
    gamepadTracker.reset();
    keyboardTracker.reset();
    mouseTracker.reset();
    releaseAllLiveParts();
    liveActive = [];
    liveCombo = null;
    liveSnapshot = null;
    liveSource = 'none';
    liveHighlights.clear();
    livePadSeen = [];
    liveLastFamily = 'playstation';
    liveActiveSignature = '';
    liveEvents = [];
    eventLogDirty = true;
    liveLastDomAt = 0;
    liveDomDirty = true;
    mousePointerId = null;
    mouseLastClientX = null;
    mouseLastClientY = null;
    keyboardTracker.everDetected = false;
    mouseTracker.moved = false;
    mouseTracker.x = 0;
    mouseTracker.y = 0;
    mouseTracker.dx = 0;
    mouseTracker.dy = 0;
    keyboardLastLabel = '';
    mouseLastLabel = '';
    for (const cell of keyCells.values()) cell.classList.remove('is-down');
    for (const button of mouseButtonNodes) button.node.classList.remove('is-down');
  }

  function resize() {
    if (!renderer || !camera) return;
    const rect = stage.getBoundingClientRect();
    const width = Math.max(1, rect.width || 800);
    const height = Math.max(1, rect.height || 560);
    const ratio = width < 700
      ? Math.min(window.devicePixelRatio || 1, 1.75)
      : Math.min(window.devicePixelRatio || 1, 2);
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = 32;
    camera.updateProjectionMatrix();
    baseRadius = Math.max(6.4, 2.7 / (Math.tan((camera.fov * Math.PI / 360)) * camera.aspect));
    root.dataset.aspect = camera.aspect.toFixed(2);
  }

  function pickPart(clientX, clientY) {
    if (!built || !camera || !raycaster) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(partMeshes, false);
    return hits.length ? hits[0].object.userData.part ?? null : null;
  }

  function handleTap(clientX, clientY) {
    const key = pickPart(clientX, clientY);
    if (key) selectPartKey(key);
  }

  function updateHover(event) {
    const key = pickPart(event.clientX, event.clientY);
    if (key !== hoveredKey) {
      hoveredKey = key;
      root.dataset.hot = key || '';
      canvas.style.cursor = key ? 'pointer' : 'grab';
      refreshGlow();
    }
  }

  let drag = null;
  let pinch = null;
  const pointers = new Map();

  function syncCameraDataset() {
    root.dataset.camera = `${camState.theta.toFixed(2)}/${camState.phi.toFixed(2)}/${camState.zoom.toFixed(2)}`;
  }

  function onPointerDown(event) {
    if (!built) return;
    event.preventDefault();
    canvas.focus({ preventScroll: true });
    try { canvas.setPointerCapture?.(event.pointerId); } catch { /* synthetic pointers may not be capturable */ }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 1) {
      drag = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        startX: event.clientX,
        startY: event.clientY,
        moved: false,
        time: performance.now(),
        button: event.button,
      };
      if (event.pointerType === 'mouse') canvas.style.cursor = 'grabbing';
    } else if (pointers.size === 2) {
      if (drag) drag.moved = true;
      const [a, b] = [...pointers.values()];
      pinch = { distance: Math.hypot(a.x - b.x, a.y - b.y) };
    }
  }

  function onPointerMove(event) {
    if (!built) return;
    if (pointers.has(event.pointerId)) pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2 && pinch) {
      const [a, b] = [...pointers.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (distance > 0 && pinch.distance > 0) {
        gsap.killTweensOf(camState);
        camState.zoom = clamp(camState.zoom * (pinch.distance / distance), ZOOM_MIN, ZOOM_MAX);
        syncCameraDataset();
      }
      pinch.distance = distance;
      return;
    }
    if (drag && pointers.has(drag.id) && event.pointerId === drag.id) {
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 5) drag.moved = true;
      drag.x = event.clientX;
      drag.y = event.clientY;
      if (drag.moved) {
        camState.theta -= dx * 0.0075;
        camState.phi = clamp(camState.phi - dy * 0.006, 0.16, 1.48);
        syncCameraDataset();
      }
      return;
    }
    if (event.pointerType === 'mouse') updateHover(event);
  }

  function onPointerUp(event) {
    if (!built) return;
    const had = pointers.delete(event.pointerId);
    try { canvas.releasePointerCapture?.(event.pointerId); } catch { /* pointer capture is best effort */ }
    if (pointers.size < 2) pinch = null;
    if (drag && drag.id === event.pointerId) {
      const isTap = !drag.moved && performance.now() - drag.time < 600 && drag.button === 0;
      drag = null;
      if (isTap && had) handleTap(event.clientX, event.clientY);
      if (event.pointerType === 'mouse') canvas.style.cursor = hoveredKey ? 'pointer' : 'grab';
    }
    if (pointers.size === 0) drag = null;
  }

  function onPointerCancel(event) {
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinch = null;
    if (drag?.id === event.pointerId) drag = null;
  }

  function onPointerLeave() {
    if (drag) return;
    if (hoveredKey) {
      hoveredKey = '';
      root.dataset.hot = '';
      canvas.style.cursor = 'grab';
      refreshGlow();
    }
  }

  function onWheel(event) {
    if (!built) return;
    event.preventDefault();
    gsap.killTweensOf(camState);
    camState.zoom = clamp(camState.zoom * Math.exp(event.deltaY * 0.001), ZOOM_MIN, ZOOM_MAX);
    syncCameraDataset();
  }

  function onCanvasKeydown(event) {
    if (!built) return;
    let handled = true;
    if (event.key === 'ArrowLeft') camState.theta += 0.14;
    else if (event.key === 'ArrowRight') camState.theta -= 0.14;
    else if (event.key === 'ArrowUp') camState.phi = clamp(camState.phi - 0.09, 0.16, 1.48);
    else if (event.key === 'ArrowDown') camState.phi = clamp(camState.phi + 0.09, 0.16, 1.48);
    else if (event.key === '+' || event.key === '=') camState.zoom = clamp(camState.zoom * 0.9, ZOOM_MIN, ZOOM_MAX);
    else if (event.key === '-' || event.key === '_') camState.zoom = clamp(camState.zoom * 1.1, ZOOM_MIN, ZOOM_MAX);
    else if (event.key === 'x' || event.key === 'X') setXray(!xrayOn);
    else if (event.key === 'r' || event.key === 'R') resetView();
    else if (event.key === 'Enter' || event.key === ' ') replayPress();
    else handled = false;
    if (handled) {
      event.preventDefault();
      syncCameraDataset();
    }
  }

  function onDocumentKeydown(event) {
    if (event.key === 'Escape' && opened) {
      event.preventDefault();
      close();
    }
  }

  function onWindowResize() {
    if (opened) resize();
  }

  function startLoop() {
    if (!built || !opened || disposed || raf) return;
    fpsStart = performance.now();
    frameCount = 0;
    livePollCount = 0;
    livePollStart = fpsStart;
    livePollHz = 0;
    raf = requestAnimationFrame(frame);
  }

  function stopLoop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  function frame(now) {
    raf = 0;
    if (disposed || !opened || !built) return;
    raf = requestAnimationFrame(frame);
    const pollAt = performance.now();
    const liveNow = pollAt;
    pollLive(liveNow);
    const radius = baseRadius * camState.zoom;
    const sinPhi = Math.sin(camState.phi);
    camera.position.set(
      camState.target.x + radius * sinPhi * Math.sin(camState.theta),
      camState.target.y + radius * Math.cos(camState.phi),
      camState.target.z + radius * sinPhi * Math.cos(camState.theta),
    );
    camera.lookAt(camState.target.x, camState.target.y, camState.target.z);
    renderer.render(scene, camera);
    if (renderLiveDom(liveNow, false)) {
      liveResponseMs = performance.now() - pollAt;
      root.dataset.liveResponseMs = liveResponseMs.toFixed(1);
    }
    frameCount += 1;
    if (now - fpsStart >= 500) {
      root.dataset.fps = String(Math.round((frameCount * 1000) / (now - fpsStart)));
      frameCount = 0;
      fpsStart = now;
    }
    if (liveNow - livePollStart >= 500) {
      livePollHz = Math.round((livePollCount * 1000) / (liveNow - livePollStart));
      livePollCount = 0;
      livePollStart = liveNow;
      root.dataset.livePollHz = String(livePollHz);
    }
  }

  function build(assets) {
    const start = performance.now();
    fixture = assets.demo;
    profile = assets.profile;
    device = assets.device;
    mapping = assets.mapping;
    renderDemo();

    const flat = flattenScene(assets.gltf, mapping);
    prims = flat.prims;
    if (!prims.length) throw new Error('The GLB contains no renderable meshes.');
    const box = flat.box;
    size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const scale = VIEW_WIDTH / Math.max(size.x, 1e-6);

    selection = selectHotspots(prims.map((prim) => ({
      positions: prim.geometry.attributes.position.array,
      indices: prim.geometry.index.array,
    })), mapping, { mode: device.mappingMode || mapping.select || 'shell' });

    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;

    scene = new THREE.Scene();
    scene.background = new THREE.Color('#050b13');
    scene.fog = new THREE.Fog('#050b13', 22, 42);
    camera = new THREE.PerspectiveCamera(32, 1, 0.1, 120);
    raycaster = new THREE.Raycaster();

    const hemi = new THREE.HemisphereLight(0xdcecff, 0x0a1622, 1.15);
    const key = new THREE.DirectionalLight(0xffffff, 2.7);
    key.position.set(-5, 9, 7);
    const rim = new THREE.DirectionalLight(0x78d7ff, 1.9);
    rim.position.set(6, 4, -7);
    const fill = new THREE.PointLight(0x4268ff, 36, 20, 2);
    fill.position.set(0, 4.2, 4.4);
    scene.add(hemi, key, rim, fill);

    pad = new THREE.Group();
    pad.name = 'dualsense-pad';
    scene.add(pad);
    holder = new THREE.Group();
    holder.scale.setScalar(scale);
    holder.position.copy(center).multiplyScalar(-scale);
    pad.add(holder);
    pad.rotation.x = -Math.PI / 2;

    const owners = selection.owners;
    for (let primitiveIndex = 0; primitiveIndex < prims.length; primitiveIndex += 1) {
      const prim = prims[primitiveIndex];
      const owner = owners[primitiveIndex];
      const rest = [];
      for (let t = 0; t < owner.length; t += 1) if (!owner[t]) rest.push(t);
      if (!rest.length) continue;
      const mesh = new THREE.Mesh(
        subGeometry(prim.geometry, rest, new THREE.Vector3()),
        cloneMaterial(prim),
      );
      mesh.name = `body_${prim.name}`;
      holder.add(mesh);
    }

    for (let keyIndex = 0; keyIndex < selection.partKeys.length; keyIndex += 1) {
      const key = selection.partKeys[keyIndex];
      if (!selection.counts[keyIndex]) continue;
      const byPrimitive = [];
      for (let primitiveIndex = 0; primitiveIndex < prims.length; primitiveIndex += 1) {
        const owner = owners[primitiveIndex];
        const triangles = [];
        for (let t = 0; t < owner.length; t += 1) {
          if (owner[t] === keyIndex + 1) triangles.push(t);
        }
        if (triangles.length) {
          byPrimitive.push({ prim: prims[primitiveIndex], triangles });
        }
      }
      if (!byPrimitive.length) continue;
      const partBox = new THREE.Box3();
      for (const { prim, triangles } of byPrimitive) {
        const position = prim.geometry.attributes.position.array;
        const index = prim.geometry.index.array;
        for (const triangle of triangles) {
          for (let corner = 0; corner < 3; corner += 1) {
            const vertex = index[triangle * 3 + corner] * 3;
            partBox.expandByPoint(new THREE.Vector3(
              position[vertex], position[vertex + 1], position[vertex + 2],
            ));
          }
        }
      }
      const pivot = partBox.getCenter(new THREE.Vector3());
      const partCenter = pivot.clone();
      const pivotKind = key === 'LS' || key === 'RS' ? 'bottom'
        : key === 'LT' || key === 'RT' ? 'top' : 'center';
      if (pivotKind === 'bottom') pivot.z = partBox.min.z;
      if (pivotKind === 'top') {
        pivot.z = partBox.max.z;
        pivot.y = partBox.max.y;
      }
      const group = new THREE.Group();
      group.name = `part_${key}`;
      group.position.copy(pivot);
      group.userData.part = key;
      group.userData.pivot = pivot.clone();
      const meshes = [];
      for (const { prim, triangles } of byPrimitive) {
        const mesh = new THREE.Mesh(
          subGeometry(prim.geometry, triangles, pivot),
          cloneMaterial(prim),
        );
        mesh.name = `part_${key}_${prim.name}`;
        mesh.userData.part = key;
        group.add(mesh);
        meshes.push(mesh);
        partMeshes.push(mesh);
      }
      holder.add(group);
      parts.set(key, {
        key,
        group,
        pivot,
        center: partCenter,
        triangles: selection.counts[keyIndex],
        meshes,
      });
    }

    const rsIndex = selection.partKeys.indexOf('RS');
    const lsIndex = selection.partKeys.indexOf('LS');
    const rsCount = rsIndex >= 0 ? selection.counts[rsIndex] : 0;
    const lsCount = lsIndex >= 0 ? selection.counts[lsIndex] : 0;
    const mappedTriangles = [...parts.values()].reduce((sum, part) => sum + part.triangles, 0);
    const layerNames = prims.map((prim) => prim.name).join(' · ');

    factLayers.textContent = `${prims.length} material meshes · ${formatCount(selection.totalTriangles)} triangles (${layerNames})`;
    factHotspots.textContent = `${parts.size} of ${selection.partKeys.length} supplied boxes select connected shells · ${formatCount(mappedTriangles)} assigned triangles · LS ${formatCount(lsCount)} · RS ${formatCount(rsCount)}`;
    factMapping.textContent = `Source mode “${mapping.select ?? 'shell'}” preserved · ${parts.size} connected-shell hotspots`;
    factXray.textContent = shellMaterials.length
      ? `Source outer-shell layer ${SHELL_MATERIAL} fades to reveal the 1001 control layer and the 1002 inner shell. No separate PCB, battery or internal component meshes exist in this GLB.`
      : `No material named ${SHELL_MATERIAL} was found; transparent-shell presentation is not available.`;

    root.dataset.hotspotMode = selection.mode;
    root.dataset.shellProbe = mapping.select ?? 'shell';
    root.dataset.layers = prims.map((prim) => prim.name).join(',');
    root.dataset.layerCount = String(prims.length);
    root.dataset.triangles = String(selection.totalTriangles);
    root.dataset.shellMaterials = String(shellMaterials.length);
    root.dataset.parts = String(parts.size);
    root.dataset.partKeys = [...parts.keys()].join(',');
    root.dataset.lsCount = String(lsCount);
    root.dataset.rsCount = String(rsCount);
    root.dataset.meshLabels = Array.from(parts.keys()).map((key) => `${key}:${parts.get(key).triangles}`).join(',');
    root.dataset.modelMs = String(Math.round(performance.now() - start));
    root.dataset.loadMs = String(Math.round(performance.now() - loadStartedAt));

    built = true;
    loading = false;
    loadingPanel.hidden = true;
    resize();
    syncCameraDataset();
    renderLiveDom(performance.now(), true);
    if (opened) startViewerGeneration();
    else {
      root.dataset.state = 'loading';
      root.dataset.build = 'pending';
    }
  }

  function load() {
    if (loading || built) return;
    loading = true;
    loadStartedAt = performance.now();
    root.dataset.state = 'loading';
    loadAssets().then((assets) => {
      if (disposed) return;
      try {
        build(assets);
        if (opened) startLoop();
      } catch (error) {
        showError(error);
      }
    }).catch((error) => {
      if (!disposed) showError(error);
    });
  }

  function showError(error) {
    loading = false;
    root.dataset.state = 'error';
    loadingPanel.hidden = false;
    loadingPanel.replaceChildren(
      el('span', 'eyebrow', 'MODEL LOAD FAILED'),
      el('strong', '', 'The licensed DualSense GLB did not load'),
      el('small', '', error?.message ?? String(error)),
    );
    console.error('DualSense X-Ray failed to load', error);
  }

  function open() {
    if (disposed) return;
    if (!opened) {
      lastFocus = document.activeElement;
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      opened = true;
      root.hidden = false;
    }
    load();
    requestAnimationFrame(() => {
      if (disposed || !opened) return;
      resize();
      canvas.focus({ preventScroll: true });
      if (built) {
        if (!viewerGenerationComplete && !viewerGenerating) startViewerGeneration();
        renderLiveDom(performance.now(), true);
        startLoop();
      }
    });
  }

  function close({ restoreFocus = true } = {}) {
    if (!opened) return;
    opened = false;
    cancelViewerGeneration();
    stopLoop();
    resetLiveSession();
    root.hidden = true;
    document.body.style.overflow = previousOverflow;
    drag = null;
    pinch = null;
    pointers.clear();
    if (restoreFocus && lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    close({ restoreFocus: false });
    viewerBuild?.cancel();
    viewerBuild = null;
    for (const call of viewerBuildCalls) call.kill();
    viewerBuildCalls = [];
    viewerPill?.destroy();
    viewerPill = null;
    stopLoop();
    resizeObserver?.disconnect();
    resizeObserver = null;
    window.removeEventListener('resize', onWindowResize);
    window.removeEventListener('keydown', onWindowKeydown);
    window.removeEventListener('keyup', onWindowKeyup);
    window.removeEventListener('blur', onWindowBlur);
    window.removeEventListener('gamepadconnected', onGamepadEvent);
    window.removeEventListener('gamepaddisconnected', onGamepadEvent);
    document.removeEventListener('keydown', onDocumentKeydown);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('pointercancel', onPointerCancel);
    canvas.removeEventListener('pointerleave', onPointerLeave);
    canvas.removeEventListener('wheel', onWheel);
    canvas.removeEventListener('keydown', onCanvasKeydown);
    mousePad.removeEventListener('pointerdown', onMousePadPointerDown);
    mousePad.removeEventListener('pointermove', onMousePadPointerMove);
    mousePad.removeEventListener('pointerup', onMousePadPointerUp);
    mousePad.removeEventListener('pointercancel', onMousePadPointerUp);
    mousePad.removeEventListener('pointerleave', onMousePadPointerLeave);
    closeButton.removeEventListener('click', close);
    xrayButton.removeEventListener('click', onXrayClick);
    overviewButton.removeEventListener('click', resetView);
    pressButton.removeEventListener('click', replayPress);
    demoTestButton.removeEventListener('click', toggleDemoTest);
    for (const part of parts.values()) gsap.killTweensOf(part.group.position);
    for (const material of ownedMaterials) {
      gsap.killTweensOf(material);
      material.dispose();
    }
    for (const prim of prims) prim.geometry.dispose();
    renderer?.dispose();
    renderer?.forceContextLoss?.();
    scene?.remove?.(pad);
    parts.clear();
    actionButtons.clear();
    root.remove();
  }

  function onXrayClick() {
    setXray(!xrayOn);
  }

  closeButton.addEventListener('click', close);
  xrayButton.addEventListener('click', onXrayClick);
  overviewButton.addEventListener('click', resetView);
  pressButton.addEventListener('click', replayPress);
  demoTestButton.addEventListener('click', toggleDemoTest);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerCancel);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('keydown', onCanvasKeydown);
  document.addEventListener('keydown', onDocumentKeydown);
  window.addEventListener('keydown', onWindowKeydown);
  window.addEventListener('keyup', onWindowKeyup);
  window.addEventListener('blur', onWindowBlur);
  window.addEventListener('gamepadconnected', onGamepadEvent);
  window.addEventListener('gamepaddisconnected', onGamepadEvent);
  window.addEventListener('resize', onWindowResize);
  mousePad.addEventListener('pointerdown', onMousePadPointerDown);
  mousePad.addEventListener('pointermove', onMousePadPointerMove);
  mousePad.addEventListener('pointerup', onMousePadPointerUp);
  mousePad.addEventListener('pointercancel', onMousePadPointerUp);
  mousePad.addEventListener('pointerleave', onMousePadPointerLeave);
  resizeObserver = new ResizeObserver(() => {
    if (opened) resize();
  });
  resizeObserver.observe(stage);

  return { root, open, close, dispose };
}
