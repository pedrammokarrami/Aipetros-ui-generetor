// 2D controller visuals for the universal X-Ray.
//
// Xbox and DualShock layers come from e7d/gamepad-viewer (MIT) and are copied
// into public/controllers/ with their notice. This module only toggles layers;
// no 3D scene, GLB or Three.js is created here. The DualSense mode keeps its
// existing 3D viewer and is not replaced by this file.

const STICK_DEADZONE = 0.05;
const STICK_TRAVEL_PX = 25;
const STICK_TILT_DEG = 30;

function assetUrl(folder, file) {
  const base = import.meta.env.BASE_URL ?? '/';
  const clean = base.endsWith('/') ? base : `${base}/`;
  return `${clean}controllers/${folder}/${file}`;
}

function layer(tag, className, key, extra = '') {
  const node = document.createElement(tag);
  node.className = className;
  if (key) node.dataset.layer = key;
  if (extra) node.setAttribute('aria-hidden', 'true');
  return node;
}

function image(node, url) {
  node.style.backgroundImage = `url("${url}")`;
  return node;
}

const XBOX_SELECTORS = [
  ['a', 'A'], ['b', 'B'], ['x', 'X'], ['y', 'Y'],
  ['up', 'UP'], ['down', 'DOWN'], ['left', 'LEFT'], ['right', 'RIGHT'],
];

const DS4_SELECTORS = XBOX_SELECTORS;

function buildXbox() {
  const root = layer('div', 'ix2d ix2d--xbox');
  const base = layer('div', 'ix2d-base');
  image(base, assetUrl('xbox-one', 'base-black.svg'));
  root.append(base);

  const triggers = layer('div', 'ix2d-triggers');
  const triggerSvg = assetUrl('xbox-one', 'trigger.svg');
  const lt = layer('span', 'ix2d-trigger ix2d-trigger--left', 'LT');
  const rt = layer('span', 'ix2d-trigger ix2d-trigger--right', 'RT');
  image(lt, triggerSvg); image(rt, triggerSvg);
  triggers.append(lt, rt);

  const bumpers = layer('div', 'ix2d-bumpers');
  const bumperSvg = assetUrl('xbox-one', 'bumper.svg');
  const lb = layer('span', 'ix2d-bumper ix2d-bumper--left', 'LB');
  const rb = layer('span', 'ix2d-bumper ix2d-bumper--right', 'RB');
  image(lb, bumperSvg); image(rb, bumperSvg);
  bumpers.append(lb, rb);

  const arrows = layer('div', 'ix2d-arrows');
  const arrowSvg = assetUrl('xbox-one', 'start-select.svg');
  const select = layer('span', 'ix2d-select', 'BACK');
  const start = layer('span', 'ix2d-start', 'START');
  image(select, arrowSvg); image(start, arrowSvg);
  arrows.append(select, start);

  const buttons = layer('div', 'ix2d-buttons');
  const buttonSvg = assetUrl('xbox-one', 'buttons.svg');
  const buttonNodes = new Map();
  for (const [name, key] of XBOX_SELECTORS.slice(0, 4)) {
    const button = layer('span', `ix2d-button ix2d-button--${name}`, key);
    image(button, buttonSvg);
    buttons.append(button);
    buttonNodes.set(key, button);
  }

  const sticks = layer('div', 'ix2d-sticks');
  const stickSvg = assetUrl('xbox-one', 'stick.svg');
  const ls = layer('span', 'ix2d-stick ix2d-stick--left', 'LS');
  const rs = layer('span', 'ix2d-stick ix2d-stick--right', 'RS');
  image(ls, stickSvg); image(rs, stickSvg);
  sticks.append(ls, rs);

  const dpad = layer('div', 'ix2d-dpad');
  const dpadSvg = assetUrl('xbox-one', 'dpad.svg');
  const faceNodes = new Map();
  for (const [name, key] of XBOX_SELECTORS.slice(4)) {
    const face = layer('span', `ix2d-face ix2d-face--${name}`, key);
    image(face, dpadSvg);
    dpad.append(face);
    faceNodes.set(key, face);
  }

  root.append(triggers, bumpers, arrows, buttons, sticks, dpad);
  return {
    root, base, variant: 'xbox', width: 750, height: 630,
    connectedBase: assetUrl('xbox-one', 'base-black.svg'),
    triggerNodes: { LT: lt, RT: rt },
    buttonNodes,
    faceNodes,
    bumperNodes: { LB: lb, RB: rb },
    arrowNodes: { BACK: select, START: start },
    stickNodes: { LS: ls, RS: rs },
    touchpad: null,
    meta: null,
  };
}

function buildDs4() {
  const root = layer('div', 'ix2d ix2d--ds4');
  const base = layer('div', 'ix2d-base');
  image(base, assetUrl('ds4', 'base-black.svg'));
  root.append(base);

  const triggers = layer('div', 'ix2d-triggers');
  const triggerSvg = assetUrl('ds4', 'triggers.svg');
  const l2 = layer('span', 'ix2d-trigger ix2d-trigger--left', 'LT');
  const r2 = layer('span', 'ix2d-trigger ix2d-trigger--right', 'RT');
  image(l2, triggerSvg); image(r2, triggerSvg);
  triggers.append(l2, r2);

  const bumpers = layer('div', 'ix2d-bumpers');
  const bumperSvg = assetUrl('ds4', 'bumper.svg');
  const l1 = layer('span', 'ix2d-bumper ix2d-bumper--left', 'LB');
  const r1 = layer('span', 'ix2d-bumper ix2d-bumper--right', 'RB');
  image(l1, bumperSvg); image(r1, bumperSvg);
  bumpers.append(l1, r1);

  const touchpad = layer('span', 'ix2d-touchpad', 'TOUCHPAD');
  image(touchpad, assetUrl('ds4', 'touchpad.svg'));

  const meta = layer('span', 'ix2d-meta', 'GUIDE');
  image(meta, assetUrl('ds4', 'meta.svg'));

  const arrows = layer('div', 'ix2d-arrows');
  const arrowSvg = assetUrl('ds4', 'start.svg');
  const share = layer('span', 'ix2d-select', 'BACK');
  const options = layer('span', 'ix2d-start', 'START');
  image(share, arrowSvg); image(options, arrowSvg);
  arrows.append(share, options);

  const buttons = layer('div', 'ix2d-buttons');
  const buttonSvg = assetUrl('ds4', 'buttons.svg');
  const buttonNodes = new Map();
  for (const [name, key] of DS4_SELECTORS.slice(0, 4)) {
    const button = layer('span', `ix2d-button ix2d-button--${name}`, key);
    image(button, buttonSvg);
    buttons.append(button);
    buttonNodes.set(key, button);
  }

  const sticks = layer('div', 'ix2d-sticks');
  const stickSvg = assetUrl('ds4', 'sticks.svg');
  const ls = layer('span', 'ix2d-stick ix2d-stick--left', 'LS');
  const rs = layer('span', 'ix2d-stick ix2d-stick--right', 'RS');
  image(ls, stickSvg); image(rs, stickSvg);
  sticks.append(ls, rs);

  const dpad = layer('div', 'ix2d-dpad');
  const dpadSvg = assetUrl('ds4', 'dpad.svg');
  const faceNodes = new Map();
  for (const [name, key] of DS4_SELECTORS.slice(4)) {
    const face = layer('span', `ix2d-face ix2d-face--${name}`, key);
    image(face, dpadSvg);
    dpad.append(face);
    faceNodes.set(key, face);
  }

  root.append(triggers, bumpers, touchpad, meta, arrows, buttons, sticks, dpad);
  return {
    root, base, variant: 'ds4', width: 806, height: 598,
    connectedBase: assetUrl('ds4', 'base-black.svg'),
    triggerNodes: { LT: l2, RT: r2 },
    buttonNodes,
    faceNodes,
    bumperNodes: { LB: l1, RB: r1 },
    arrowNodes: { BACK: share, START: options },
    stickNodes: { LS: ls, RS: rs },
    touchpad,
    meta,
  };
}

function deadzone(value) {
  return Math.abs(value) < STICK_DEADZONE ? 0 : value;
}

export function createController2D({ variant = 'xbox' } = {}) {
  const view = variant === 'ds4' ? buildDs4() : buildXbox();
  const fit = document.createElement('div');
  fit.className = `ix2d-fit ix2d-fit--${variant}`;
  view.root.style.width = `${view.width}px`;
  view.root.style.height = `${view.height}px`;
  fit.append(view.root);

  let resizeObserver = null;
  let fitRaf = 0;
  let lastFitWidth = 0;
  function fitToWidth() {
    const available = fit.clientWidth;
    if (!available || available === lastFitWidth) return;
    lastFitWidth = available;
    const scale = Math.min(1.25, available / view.width);
    view.root.style.transform = `scale(${scale})`;
    const height = `${Math.round(view.height * scale)}px`;
    if (fit.style.height !== height) fit.style.height = height;
  }
  function scheduleFit() {
    if (fitRaf) return;
    fitRaf = requestAnimationFrame(() => {
      fitRaf = 0;
      fitToWidth();
    });
  }
  if (typeof ResizeObserver === 'function') {
    resizeObserver = new ResizeObserver(scheduleFit);
    resizeObserver.observe(fit);
  }
  fitToWidth();

  function setLayer(node, on) {
    if (node) node.classList.toggle('is-on', Boolean(on));
  }

  function update(model = {}) {
    const connected = model.connected !== false;
    const source = model.source ?? 'none';
    fit.dataset.source = source;
    view.root.classList.toggle('is-disconnected', !connected);
    // Keep the standard 2D controller art visible at all times. The old red
    // banner from gamepad-viewer was a large empty placeholder, so the offline
    // state now keeps the real layout as a dimmed preview and the overlay adds
    // its own connect guidance instead.

    const inputs = model.inputs ?? {};
    for (const [key, node] of Object.entries(view.buttonNodes)) setLayer(node, inputs[key]?.active);
    for (const [key, node] of Object.entries(view.faceNodes)) setLayer(node, inputs[key]?.active);
    for (const [key, node] of Object.entries(view.bumperNodes)) setLayer(node, inputs[key]?.active);
    for (const [key, node] of Object.entries(view.arrowNodes)) setLayer(node, inputs[key]?.active);

    for (const [key, node] of Object.entries(view.triggerNodes)) {
      if (!node) continue;
      const analogKey = key === 'LT' ? 'L2' : 'R2';
      const value = Number(model.triggers?.[analogKey]?.value ?? inputs[key]?.value ?? 0);
      const clamped = Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
      node.style.opacity = clamped > 0 ? '1' : '0';
      node.style.clipPath = `inset(${((1 - clamped) * 100).toFixed(1)}% 0 0 0)`;
    }

    for (const [key, node] of Object.entries(view.stickNodes)) {
      if (!node) continue;
      if (!connected) {
        node.style.transform = '';
        setLayer(node, false);
        continue;
      }
      const stick = model.sticks?.[key] ?? { x: 0, y: 0 };
      const x = deadzone(Number(stick.x) || 0);
      const y = deadzone(Number(stick.y) || 0);
      node.style.transform = `translate(${Math.round(x * STICK_TRAVEL_PX)}px, ${Math.round(y * STICK_TRAVEL_PX)}px) `
        + `rotateX(${(-y * STICK_TILT_DEG).toFixed(1)}deg) rotateY(${(x * STICK_TILT_DEG).toFixed(1)}deg)`;
      setLayer(node, inputs[key]?.active);
    }

    if (view.touchpad) setLayer(view.touchpad, Boolean(model.touchpad));
    if (view.meta) setLayer(view.meta, inputs.GUIDE?.active);
  }

  update({ connected: true, source: 'none', inputs: {}, triggers: {}, sticks: {} });

  return {
    root: fit,
    variant: view.variant,
    update,
    fit: fitToWidth,
    destroy() {
      resizeObserver?.disconnect();
      resizeObserver = null;
      if (fitRaf) cancelAnimationFrame(fitRaf);
      fitRaf = 0;
    },
  };
}
