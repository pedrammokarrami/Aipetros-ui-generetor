import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  InputDeviceRegistry, browserCapabilities, classifyGamepad, mouseCode, swipeTargetLabel,
} from '../src/services/gaming/input-device.js';
import {
  BINDINGS_KEY, ControlBindings, ControlProfileStore, memoryStorage,
} from '../src/services/gaming/control-service.js';
import {
  INPUT_VISUALS, codeToToken, configurationLabelForProfile, guidanceForGameProfile,
  labelGamepadTokens, visualById,
} from '../src/services/gaming/input-visuals.js';
import { readGamepadState } from '../src/design/dualsense/live-input.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function makePad({ index = 0, id, mapping = 'standard', pressed = [], axes = [0, 0, 0, 0] } = {}) {
  const buttons = Array.from({ length: 17 }, (_, buttonIndex) => ({
    pressed: pressed.includes(buttonIndex),
    value: pressed.includes(buttonIndex) ? 1 : 0,
  }));
  return { index, id, mapping, connected: true, buttons, axes };
}

function mockProfile(providerId = 'mock-a', gameId = 'mock-game') {
  return {
    id: gameId,
    providerId,
    gameId,
    name: 'Mock Test Game',
    platform: 'Mock provider',
    platformDetail: 'Mocked API response for tests only',
    sourceIds: [`${providerId}-source`],
    sources: [{
      id: `${providerId}-source`,
      providerId,
      label: 'Mock provider (test only)',
      url: 'https://example.test/api',
      kind: 'test provider',
      licence: 'Tests only',
      accessed: '2026-01-01',
      covers: 'Synthetic fixture',
      verification: { status: 'provider', method: 'MOCKED API RESPONSE (tests only)', checkedAt: '2026-01-01' },
    }],
    deviceSupport: {
      'keyboard-mouse': { supported: true, status: 'provider', label: 'Provider binds', note: 'Mocked API response' },
      xbox: { supported: true, status: 'suggested', label: 'Provider layout', note: 'Mocked API response' },
      dualsense: { supported: false, status: 'unmapped', label: 'Not mapped', note: 'Mocked API response' },
      dualshock: { supported: false, status: 'unmapped', label: 'Not mapped', note: 'Mocked API response' },
      touch: { supported: false, status: 'unmapped', label: 'Not mapped', note: 'Mocked API response' },
    },
    actions: [
      {
        id: 'interact',
        label: 'Interact',
        aliases: ['Talk'],
        pc: { tokens: ['E'], codes: ['KeyE'], bindable: true, status: 'provider' },
        gamepad: { xbox: ['X'], playstation: ['X'], status: 'suggested' },
      },
    ],
  };
}

test('classification uses only browser gamepad evidence', () => {
  const dualSense = classifyGamepad(makePad({ id: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)' }));
  assert.equal(dualSense.visualId, 'dualsense');
  assert.equal(dualSense.family, 'playstation');

  const dualShock = classifyGamepad(makePad({ id: 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 05c4)' }));
  assert.equal(dualShock.visualId, 'dualshock');

  const xbox = classifyGamepad(makePad({ id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b12)' }));
  assert.equal(xbox.visualId, 'xbox');

  const sonyOnly = classifyGamepad(makePad({ id: '054c-1234-Wireless Controller' }));
  assert.equal(sonyOnly.visualId, 'xbox');
  assert.equal(sonyOnly.deviceId, 'generic-gamepad');
  assert.match(sonyOnly.label, /model not identified/i);
  assert.doesNotMatch(sonyOnly.label, /DualSense|DualShock/);

  const generic = classifyGamepad(makePad({ id: 'USB Gamepad' }));
  assert.equal(generic.visualId, 'xbox');
  assert.match(generic.label, /model not identified/i);
  assert.doesNotMatch(generic.label, /Xbox/);

  const raw = classifyGamepad(makePad({ id: 'Unknown Pad', mapping: '' }));
  assert.equal(raw.visualId, null);
  assert.equal(raw.supported, false);
  assert.equal(raw.deviceId, 'raw-gamepad');
});

test('hardware support is separate from the active device', () => {
  const registry = new InputDeviceRegistry();
  registry.setCapabilities(browserCapabilities({
    nav: { getGamepads: () => [], maxTouchPoints: 5 },
    win: { PointerEvent: function PointerEvent() {}, KeyboardEvent: function KeyboardEvent() {} },
  }));
  let state = registry.getState();
  assert.equal(state.capabilities.gamepadApi, true);
  assert.equal(state.capabilities.touchReported, true);
  assert.match(state.capabilities.labels.touchReported, /maxTouchPoints 5/);
  assert.equal(state.visualId, null);
  assert.equal(state.awaitingInput, true);
  assert.equal(state.effective.visualId, 'keyboard-mouse');
  assert.equal(state.effective.source, 'fallback');

  registry.pressKeys(['KeyW']);
  state = registry.getState();
  assert.equal(state.visualId, 'keyboard-mouse');
  assert.equal(state.source, 'evidence');
  assert.deepEqual(state.keysDown, ['KeyW']);

  registry.setManualDevice('touch');
  state = registry.getState();
  assert.equal(state.visualId, 'touch');
  assert.equal(state.source, 'manual');

  registry.pressKeys(['KeyE']);
  state = registry.getState();
  assert.equal(state.visualId, 'touch', 'manual selection wins over new evidence');

  registry.setManualDevice(null);
  state = registry.getState();
  assert.equal(state.selected.visualId, 'keyboard-mouse');
  assert.equal(state.source, 'evidence');
  assert.equal(mouseCode(0), 'Mouse0');
  assert.equal(mouseCode(1), 'Mouse1');
  assert.equal(mouseCode(2), 'Mouse2');
});

test('gamepad connect, activity, multiple pads and disconnect', () => {
  const registry = new InputDeviceRegistry();
  const dualSense = makePad({
    index: 0, id: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)',
    pressed: [0], axes: [0.2, 0, 0, 0], mapping: 'standard',
  });
  const xbox = makePad({
    index: 1, id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b12)',
    pressed: [3], mapping: 'standard',
  });
  registry.connectGamepad(dualSense);
  registry.connectGamepad(xbox);
  let state = registry.getState();
  assert.equal(state.connectedCount, 2);
  assert.equal(state.visualId, null, 'connection alone is not input activity');

  const xboxSnapshot = readGamepadState(xbox);
  registry.updateGamepad(1, xboxSnapshot);
  state = registry.getState();
  assert.equal(state.visualId, 'xbox');
  assert.equal(state.selected.gamepadIndex, 1);

  const dsSnapshot = readGamepadState(dualSense);
  registry.updateGamepad(0, dsSnapshot);
  state = registry.getState();
  assert.equal(state.visualId, 'dualsense');
  assert.equal(state.selected.gamepadIndex, 0);

  registry.disconnectGamepad(1);
  state = registry.getState();
  assert.equal(state.connectedCount, 1);
  assert.equal(state.visualId, 'dualsense');

  registry.disconnectGamepad(0);
  state = registry.getState();
  assert.equal(state.connectedCount, 0);
  assert.equal(state.visualId, null);
  assert.equal(state.awaitingInput, true);
});

test('raw gamepads are reported as raw input only', () => {
  const registry = new InputDeviceRegistry();
  const rawPad = makePad({ index: 2, id: 'Generic USB Pad', mapping: '', pressed: [4] });
  registry.connectGamepad(rawPad);
  const snapshot = readGamepadState(rawPad);
  registry.updateGamepad(2, snapshot);
  const state = registry.getState();
  assert.equal(state.visualId, null);
  assert.ok(state.selected, 'a raw pad is still an active selection');
  assert.equal(state.selected.source, 'evidence');
  assert.match(state.selected.label, /raw/i);
  assert.equal(state.selected.visualId, null);
  assert.equal(state.gamepadActiveIndex, 2);
  assert.equal(state.awaitingInput, false);
});

test('touch points produce generic swipe direction and target-age text', () => {
  const registry = new InputDeviceRegistry();
  registry.startTouch(7, 0.5, 0.8, 100);
  registry.moveTouch(7, 0.5, 0.3);
  const up = registry.endTouch(7);
  assert.equal(up.direction, 'up');
  assert.match(swipeTargetLabel(up), /cell above/);
  const upState = registry.getState();
  assert.equal(upState.visualId, 'touch');
  assert.equal(upState.source, 'evidence');
  assert.equal(upState.lastSwipe.direction, 'up');

  registry.startTouch(8, 0.2, 0.5);
  registry.moveTouch(8, 0.6, 0.5);
  const right = registry.endTouch(8);
  assert.equal(right.direction, 'right');
  assert.match(swipeTargetLabel(right), /cell to the right/);

  registry.startTouch(9, 0.5, 0.5);
  const tap = registry.endTouch(9);
  assert.equal(tap.direction, 'tap');
  assert.match(swipeTargetLabel(tap), /selects the item under the pointer/);
  assert.doesNotMatch(swipeTargetLabel(tap), /candy|Candy/);
});

test('keyboard state stores physical codes only and clears on blur', () => {
  const registry = new InputDeviceRegistry();
  registry.pressKeys(['KeyE', 'Space']);
  let state = registry.getState();
  assert.deepEqual(state.keysDown, ['KeyE', 'Space']);
  assert.equal(state.source, 'evidence');
  assert.ok(!('key' in state), 'no typed-character field is kept');

  registry.releaseKeys(['KeyE']);
  state = registry.getState();
  assert.deepEqual(state.keysDown, ['Space']);

  registry.noteMouseButton(0, true);
  state = registry.getState();
  assert.deepEqual(state.mouseButtons, ['Mouse0']);
  registry.noteMouseButton(0, false);

  registry.releaseAll();
  state = registry.getState();
  assert.deepEqual(state.keysDown, []);
  assert.deepEqual(state.mouseButtons, []);
});

test('manual device preference persists through an injected storage', () => {
  const storage = memoryStorage();
  const first = new InputDeviceRegistry({ storage, persistManual: true });
  first.setManualDevice('xbox');
  const second = new InputDeviceRegistry({ storage, persistManual: true });
  assert.equal(second.manualDevice, 'xbox');
  second.setManualDevice(null);
  const third = new InputDeviceRegistry({ storage, persistManual: true });
  assert.equal(third.manualDevice, null);
  assert.equal(storage.getItem('petros-input-manual-device-v1'), null);
});

test('simulated input is labelled and never becomes hardware evidence', () => {
  const registry = new InputDeviceRegistry();
  registry.setSimulated('xbox', { connected: true, supported: true, inputs: {}, activeKeys: [], triggers: {}, sticks: {} });
  let state = registry.getState();
  assert.equal(state.source, 'simulated');
  assert.equal(state.visualId, 'xbox');
  assert.match(state.selected.label, /SIMULATED/);
  assert.equal(state.lastEvent.type, 'simulated');
  assert.match(state.lastEvent.label, /SIMULATED/i);

  registry.clearSimulated();
  state = registry.getState();
  assert.equal(state.visualId, null);
  assert.equal(state.awaitingInput, true);
});

test('input visuals are generic device layers, not game mappings', () => {
  assert.equal(INPUT_VISUALS.length, 5);
  assert.deepEqual(INPUT_VISUALS.map((visual) => visual.id), ['dualsense', 'dualshock', 'xbox', 'keyboard-mouse', 'touch']);
  assert.ok(visualById('xbox'));
  assert.equal(codeToToken('Mouse0'), 'LMB');
  assert.equal(codeToToken('Mouse1'), 'MMB');
  assert.equal(codeToToken('Mouse2'), 'RMB');
  assert.equal(codeToToken('KeyW'), 'W');
  assert.equal(codeToToken('ShiftLeft'), 'Shift');
  assert.deepEqual(labelGamepadTokens(['A', 'X', 'LT'], 'dualsense'), ['Cross', 'Square', 'L2']);
  assert.deepEqual(labelGamepadTokens(['A', 'X', 'LT'], 'xbox'), ['A', 'X', 'LT']);
});

test('MOCKED API PROFILE: custom bindings override only provider profiles and reset cleanly', () => {
  const profiles = new ControlProfileStore();
  profiles.setProfiles([mockProfile('mock-a', 'mock-game')]);
  const storage = memoryStorage();
  const bindings = new ControlBindings({ storage, profiles });
  const profile = profiles.game('mock-game');
  const before = bindings.snapshot();
  const saved = bindings.bind('mock-game', 'interact', ['KeyF']);
  assert.deepEqual(saved.tokens, ['F']);
  assert.deepEqual(saved.codes, ['KeyF']);
  const stored = JSON.parse(storage.getItem(BINDINGS_KEY));
  assert.deepEqual(stored['mock-game'].interact.codes, ['KeyF']);
  const guidance = guidanceForGameProfile(profile, 'keyboard-mouse', bindings.snapshot());
  const control = guidance.controls.find((entry) => entry.actionId === 'interact');
  assert.deepEqual(control.tokens, ['F']);
  assert.equal(control.status, 'custom');
  bindings.reset('mock-game', 'interact');
  const restored = guidanceForGameProfile(profile, 'keyboard-mouse', bindings.snapshot()).controls.find((entry) => entry.actionId === 'interact');
  assert.deepEqual(restored.tokens, ['E']);
  assert.equal(bindings.customCount('mock-game'), 0);
  assert.deepEqual(before, {});
});

test('control service has no mapping until a provider supplies a profile', () => {
  const profiles = new ControlProfileStore();
  const unknown = guidanceForGameProfile(null, 'xbox', {});
  assert.equal(unknown.supported, false);
  assert.equal(unknown.status, 'unavailable');
  assert.equal(unknown.note, 'Data currently unavailable from connected providers.');
  assert.equal(configurationLabelForProfile(null, 'keyboard-mouse', {}).label, 'Data unavailable from connected providers');
  assert.equal(new ControlBindings({ storage: memoryStorage(), profiles }).bind('unknown-game', 'interact', ['KeyE']), null);
});

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

test('only 2D SVG controller layers were added; DualSense assets are preserved', () => {
  const controllers = path.join(ROOT, 'public', 'controllers');
  const files = walk(controllers);
  const relative = files.map((file) => path.relative(controllers, file).replaceAll(path.sep, '/'));
  assert.equal(relative.filter((name) => name.endsWith('.svg')).length, 18);
  assert.ok(relative.includes('LICENSE-gamepad-viewer.txt'));
  for (const name of relative) {
    assert.match(name, /\.(svg|txt)$/, `${name} must be an SVG layer or the licence notice`);
    assert.doesNotMatch(name, /\.(glb|gltf|gltf2|blend|bin)$/i);
  }

  const notice = fs.readFileSync(path.join(controllers, 'LICENSE-gamepad-viewer.txt'), 'utf8');
  assert.match(notice, /MIT License/);
  assert.match(notice, /e7d\/gamepad-viewer/);

  const models = path.join(ROOT, 'public', 'models');
  const glb = fs.statSync(path.join(models, 'dualsense.glb'));
  assert.equal(glb.size, 5864316);
  assert.ok(fs.existsSync(path.join(models, 'dualsense.json')));
  assert.ok(fs.existsSync(path.join(models, 'dualsense-notice.txt')));
});

test('X-Ray code adds no Three.js scene and keeps the DualSense viewer lazy', () => {
  const dir = path.join(ROOT, 'src', 'ui', 'input-xray');
  const files = fs.readdirSync(dir).filter((name) => name.endsWith('.js'));
  assert.ok(files.length >= 6);
  for (const name of files) {
    const source = fs.readFileSync(path.join(dir, name), 'utf8');
    assert.doesNotMatch(source, /from\s+['"]three(\/addons)?['"]/, `${name} must not import Three at the top level`);
    assert.doesNotMatch(source, /GLTFLoader\s*\(/, `${name} must not create a GLTFLoader`);
    assert.doesNotMatch(source, /new\s+THREE\.(Scene|WebGLRenderer)/, `${name} must not create a Three scene`);
  }
  const overlay = fs.readFileSync(path.join(dir, 'overlay.js'), 'utf8');
  assert.match(overlay, /await import\('\.\.\/\.\.\/design\/dualsense\/mount\.js'\)/, 'DualSense viewer is imported on demand');
  assert.doesNotMatch(overlay, /from '\.\.\/\.\.\/design\/dualsense\/mount\.js'/);

  const mount = fs.readFileSync(path.join(ROOT, 'src', 'design', 'dualsense', 'mount.js'), 'utf8');
  assert.match(mount, /export function mountDualSenseXray/);
  assert.match(mount, /17/);
  const landing = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'landing-page.js'), 'utf8');
  assert.match(landing, /Open gaming intelligence/);
  assert.match(landing, /mountDualSenseXray/);
});

test('X-Ray offline and empty states stay designed and API-driven', () => {
  const controller = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'input-xray', 'controller-2d.js'), 'utf8');
  assert.match(controller, /is-disconnected/);
  assert.match(controller, /connectedBase/);
  assert.doesNotMatch(controller, /disconnectedBase|disconnected\.svg/);

  const overlay = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'input-xray', 'overlay.js'), 'utf8');
  assert.match(overlay, /controllerOfflinePanel/);
  assert.match(overlay, /OFFLINE · LAYOUT PREVIEW/);
  assert.match(overlay, /Layout preview · controller not connected/);
  assert.match(overlay, /Data currently unavailable from connected providers/);
  assert.doesNotMatch(overlay, /GAME_IDS/);
  assert.doesNotMatch(overlay, /Dying Light|Candy Crush|Counter-Strike|Call of Duty/);

  const touch = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'input-xray', 'touch-pad.js'), 'utf8');
  assert.match(touch, /ixtouch-guide/);
  assert.match(touch, /ixtouch-legend/);
  assert.match(touch, /ADJACENT CELL TARGET/);
  assert.match(touch, /Run simulated touch \(not hardware\)/);
  assert.doesNotMatch(touch, /Candy|candy/);

  const strip = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'input-xray', 'control-strip.js'), 'utf8');
  assert.match(strip, /Control mappings are unavailable from connected providers/);
  assert.doesNotMatch(strip, /knowledge\/controls/);

  const css = fs.readFileSync(path.join(ROOT, 'src', 'styles', 'input-xray.css'), 'utf8');
  assert.match(css, /\.ix2d-empty/);
  assert.match(css, /\.ix2d\.is-disconnected \.ix2d-base/);
  assert.match(css, /\.ixtouch-legend/);
});
