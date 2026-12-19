// Browser input wiring for the universal X-Ray. It reuses the existing
// GamepadTracker and readGamepadState adapters from the DualSense live-input
// module so standard mapping logic is shared, not duplicated.
//
// Only the event types below are observed while the overlay is open: physical
// KeyboardEvent.code values, pointer position/button, pointerType and gamepad
// snapshots. Typed characters (KeyboardEvent.key) are never read, recorded or
// transmitted.

import { GamepadTracker, readGamepadState } from '../../design/dualsense/live-input.js';
import { browserCapabilities } from '../../services/gaming/input-device.js';

function isTextEntry(target) {
  return Boolean(target && typeof target.closest === 'function'
    && target.closest('input, textarea, select, [contenteditable="true"]'));
}

export function createInputMonitor({ registry, now = () => performance.now() } = {}) {
  const tracker = new GamepadTracker();
  const cleanups = [];
  let running = false;
  let raf = 0;
  let lastPoll = 0;
  let polls = 0;
  let previousMouse = null;
  const interval = 1000 / 60;

  function on(target, type, handler, options) {
    target.addEventListener(type, handler, options);
    cleanups.push(() => target.removeEventListener(type, handler, options));
  }

  function pollGamepads(time) {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    let pads = [];
    try {
      pads = Array.from(navigator.getGamepads()).filter(Boolean);
    } catch {
      pads = [];
    }
    const seen = new Set();
    for (const pad of pads) {
      seen.add(pad.index);
      if (!registry.gamepads.has(pad.index)) registry.connectGamepad(pad, time);
      const snapshot = readGamepadState(pad);
      if (snapshot) snapshot.touchpad = Boolean(pad.buttons?.[17]?.pressed);
      tracker.update(snapshot, time);
      registry.updateGamepad(pad.index, snapshot, time);
    }
    for (const index of [...registry.gamepads.keys()]) {
      if (!seen.has(index)) registry.disconnectGamepad(index, time);
    }
    polls += 1;
  }

  function frame(timestamp) {
    if (!running) return;
    if (timestamp - lastPoll >= interval) {
      lastPoll = timestamp;
      pollGamepads(now());
    }
    raf = requestAnimationFrame(frame);
  }

  function pointerCoords(event) {
    const width = window.innerWidth || 1;
    const height = window.innerHeight || 1;
    return {
      x: Math.min(1, Math.max(0, event.clientX / width)),
      y: Math.min(1, Math.max(0, event.clientY / height)),
    };
  }

  function onKeyDown(event) {
    if (isTextEntry(event.target)) return;
    if (typeof event.code === 'string' && event.code) registry.pressKeys([event.code], now());
  }

  function onKeyUp(event) {
    if (isTextEntry(event.target)) return;
    if (typeof event.code === 'string' && event.code) registry.releaseKeys([event.code]);
  }

  function onPointerDown(event) {
    if (event.pointerType === 'touch' || event.pointerType === 'pen') {
      const { x, y } = pointerCoords(event);
      registry.startTouch(event.pointerId, x, y, now());
      return;
    }
    const { x, y } = pointerCoords(event);
    previousMouse = { x, y };
    registry.noteMouseButton(event.button, true, now());
  }

  function onPointerMove(event) {
    const { x, y } = pointerCoords(event);
    if (event.pointerType === 'touch' || event.pointerType === 'pen') {
      registry.moveTouch(event.pointerId, x, y);
      return;
    }
    const previous = previousMouse ?? { x, y };
    const dx = event.clientX - previous.x;
    const dy = event.clientY - previous.y;
    previousMouse = { x, y };
    registry.notePointerMove({ x, y, dx, dy, pointerType: 'mouse' }, now());
  }

  function onPointerUp(event) {
    if (event.pointerType === 'touch' || event.pointerType === 'pen') {
      registry.endTouch(event.pointerId);
      return;
    }
    registry.noteMouseButton(event.button, false, now());
  }

  function onPointerCancel(event) {
    if (event.pointerType === 'touch' || event.pointerType === 'pen') {
      registry.endTouch(event.pointerId);
      return;
    }
    registry.noteMouseButton(event.button, false, now());
  }

  function onBlur() {
    tracker.reset();
    registry.releaseAll();
    registry.cancelTouches();
    previousMouse = null;
  }

  function onContextMenu() {
    // Leaving the menu alone keeps normal browser behaviour intact.
  }

  function start() {
    if (running) return;
    running = true;
    registry.setCapabilities(browserCapabilities());
    if (typeof window === 'undefined') return;
    on(window, 'gamepadconnected', (event) => {
      registry.connectGamepad(event.gamepad, now());
    });
    on(window, 'gamepaddisconnected', (event) => {
      registry.disconnectGamepad(event.gamepad?.index ?? 0, now());
    });
    on(window, 'keydown', onKeyDown, { passive: true });
    on(window, 'keyup', onKeyUp, { passive: true });
    on(window, 'pointerdown', onPointerDown, { passive: true });
    on(window, 'pointermove', onPointerMove, { passive: true });
    on(window, 'pointerup', onPointerUp, { passive: true });
    on(window, 'pointercancel', onPointerCancel, { passive: true });
    on(window, 'blur', onBlur);
    on(window, 'contextmenu', onContextMenu);
    pollGamepads(now());
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    for (const cleanup of cleanups.splice(0)) cleanup();
    tracker.reset();
    registry.releaseAll();
    registry.cancelTouches();
    previousMouse = null;
  }

  return {
    start,
    stop,
    pollNow() {
      pollGamepads(now());
    },
    get polling() {
      return { polls, observedHz: 60 };
    },
  };
}
