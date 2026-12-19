import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { selectHotspots } from '../src/design/dualsense/hotspots.js';
import {
  GamepadTracker,
  KeyboardTracker,
  MouseTracker,
  classifyGamepad,
  labelsForFamily,
  readGamepadState,
} from '../src/design/dualsense/live-input.js';

const GLB_PATH = 'public/models/dualsense.glb';
const MAPPING_PATH = 'public/models/dualsense.json';
const DEMO_PATH = 'public/models/dualsense-xray.demo.json';

const mapping = JSON.parse(readFileSync(MAPPING_PATH, 'utf8'));
const demo = JSON.parse(readFileSync(DEMO_PATH, 'utf8'));

function parseGlb(path) {
  const buffer = readFileSync(path);
  assert.equal(buffer.toString('ascii', 0, 4), 'glTF');
  assert.equal(buffer.readUInt32LE(4), 2);
  assert.equal(buffer.readUInt32LE(8), buffer.length);
  let offset = 12;
  let json = null;
  let binOffset = 0;
  while (offset < buffer.length) {
    const length = buffer.readUInt32LE(offset);
    const type = buffer.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (type === 0x4e4f534a) json = JSON.parse(buffer.toString('utf8', start, start + length));
    if (type === 0x004e4942) binOffset = start;
    offset = start + length;
  }
  return { buffer, json, binOffset };
}

function axisVector(spec) {
  const vector = new THREE.Vector3();
  vector['xyz'.includes(spec.slice(-1)) ? spec.slice(-1) : 'x'] = spec[0] === '-' ? -1 : 1;
  return vector;
}

function padSpacePrimitives(glb) {
  const { buffer, json, binOffset } = glb;
  const data = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const floats = (byteOffset, count) => {
    const values = new Float32Array(count);
    for (let i = 0; i < count; i += 1) values[i] = data.getFloat32(byteOffset + i * 4, true);
    return values;
  };
  const uint32s = (byteOffset, count) => {
    const values = new Uint32Array(count);
    for (let i = 0; i < count; i += 1) values[i] = data.getUint32(byteOffset + i * 4, true);
    return values;
  };
  const world = new Map();
  const scene = json.scenes[json.scene ?? 0];
  const walk = (index, parent) => {
    const node = json.nodes[index];
    const local = new THREE.Matrix4();
    if (node.matrix) local.fromArray(node.matrix);
    else {
      local.compose(
        new THREE.Vector3(...(node.translation ?? [0, 0, 0])),
        new THREE.Quaternion(...(node.rotation ?? [0, 0, 0, 1])),
        new THREE.Vector3(...(node.scale ?? [1, 1, 1])),
      );
    }
    const matrix = new THREE.Matrix4().multiplyMatrices(parent, local);
    world.set(index, matrix);
    for (const child of node.children ?? []) walk(child, matrix);
  };
  for (const root of scene.nodes) walk(root, new THREE.Matrix4());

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

  const primitives = [];
  json.nodes.forEach((node, index) => {
    if (node.mesh == null) return;
    const mesh = json.meshes[node.mesh];
    for (const primitive of mesh.primitives) {
      const positionAccessor = json.accessors[primitive.attributes.POSITION];
      const indexAccessor = json.accessors[primitive.indices];
      const positionView = json.bufferViews[positionAccessor.bufferView];
      const indexView = json.bufferViews[indexAccessor.bufferView];
      assert.equal(positionView.byteStride, 12);
      assert.equal((indexView.byteOffset ?? 0) % 4, 0);
      const positions = floats(
        binOffset + (positionView.byteOffset ?? 0) + (positionAccessor.byteOffset ?? 0),
        positionAccessor.count * 3,
      );
      const indices = uint32s(
        binOffset + (indexView.byteOffset ?? 0) + (indexAccessor.byteOffset ?? 0),
        indexAccessor.count,
      );
      const matrix = new THREE.Matrix4().multiplyMatrices(basis, world.get(index));
      const pad = new Float32Array(positions.length);
      const point = new THREE.Vector3();
      for (let i = 0; i < positionAccessor.count; i += 1) {
        point.set(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]).applyMatrix4(matrix);
        pad[i * 3] = point.x;
        pad[i * 3 + 1] = point.y;
        pad[i * 3 + 2] = point.z;
      }
      primitives.push({ positions: pad, indices, material: primitive.material });
    }
  });
  return primitives;
}

test('the bundled DualSense GLB keeps its CC BY 4.0 metadata, materials and triangle count', () => {
  assert.ok(existsSync(GLB_PATH));
  const glb = parseGlb(GLB_PATH);
  const { json } = glb;
  assert.equal(glb.buffer.length, 5864316);
  assert.equal(json.asset.version, '2.0');
  assert.equal(json.asset.extras.title, 'Playstation 5 Dualsense');
  assert.equal(json.asset.extras.author, 'AHarmlessPotato (https://sketchfab.com/AHarmlessPotato)');
  assert.equal(json.asset.extras.license, 'CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)');
  assert.match(json.asset.extras.source, /sketchfab\.com\/3d-models\/playstation-5-dualsense/);
  assert.deepEqual(json.meshes.map((mesh) => mesh.name), ['defaultMaterial', 'defaultMaterial', 'defaultMaterial']);
  assert.deepEqual(json.materials.map((material) => material.name), ['1011', '1001', '1002']);
  assert.deepEqual(json.materials.map((material) => material.alphaMode ?? 'OPAQUE'), ['BLEND', 'BLEND', 'OPAQUE']);
  assert.deepEqual(json.nodes.map((node) => node.name), [
    'Sketchfab_model', 'Collada visual scene group', 'DualSense',
    'defaultMaterial', 'defaultMaterial', 'defaultMaterial',
  ]);
  const triangles = json.meshes.reduce((sum, mesh) => sum + mesh.primitives.reduce(
    (meshSum, primitive) => meshSum + json.accessors[primitive.indices].count / 3, 0,
  ), 0);
  const vertices = json.meshes.reduce((sum, mesh) => sum + mesh.primitives.reduce(
    (meshSum, primitive) => meshSum + json.accessors[primitive.attributes.POSITION].count, 0,
  ), 0);
  assert.equal(triangles, 111676);
  assert.equal(vertices, 61391);
  assert.equal(json.images.length, 10);
  assert.equal(json.materials[0].emissiveTexture.index !== undefined, true);
  assert.equal(json.materials[2].emissiveTexture, undefined);
});

test('the source shell mode selects connected shells for all seventeen mapped parts', () => {
  const glb = parseGlb(GLB_PATH);
  const primitives = padSpacePrimitives(glb);
  assert.equal(primitives.length, 3);

  const shell = selectHotspots(primitives, mapping, { mode: 'shell' });
  assert.equal(shell.mode, 'shell');
  assert.equal(shell.partKeys.length, 17);
  assert.equal(shell.totalTriangles, 111676);
  const byKey = Object.fromEntries(shell.partKeys.map((key, index) => [key, shell.counts[index]]));
  for (const key of shell.partKeys) {
    assert.ok(byKey[key] > 0, `${key} should select connected shells`);
  }
  assert.equal(byKey.A, 1792);
  assert.equal(byKey.GUIDE, 5304);
  assert.equal(byKey.LS, 3392);
  assert.equal(byKey.RS, 3392);
  assert.equal(shell.counts.reduce((sum, count) => sum + count, 0), 42344);
  assert.ok(shell.bounds.size.every((value) => value > 0));
  assert.equal(shell.owners.length, 3);
  for (const owner of shell.owners) assert.ok(owner.length > 0);

  const tri = selectHotspots(primitives, mapping, { mode: 'tri' });
  assert.equal(tri.mode, 'tri');
  const triByKey = Object.fromEntries(tri.partKeys.map((key, index) => [key, tri.counts[index]]));
  for (const key of tri.partKeys) assert.ok(triByKey[key] > 0, `${key} should select triangles`);
  assert.equal(tri.counts.reduce((sum, count) => sum + count, 0), 44348);
});

function makeGamepad({ id = 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', mapping = 'standard', values = {}, axes = [0, 0, 0, 0], buttonsCount = 17 } = {}) {
  const buttons = Array.from({ length: buttonsCount }, (_, index) => {
    const value = values[index] ?? 0;
    return { pressed: value >= 0.5, touched: value > 0, value };
  });
  return { id, index: 0, connected: true, mapping, buttons, axes };
}

test('live input reads standard Gamepad API states, triggers, sticks and labels by controller family', () => {
  assert.equal(readGamepadState(null), null);
  const dualsense = makeGamepad({
    values: { 6: 0.5, 7: 1, 12: 1, 0: 1 },
    axes: [0.42, -0.71, -0.35, 0.55],
  });
  assert.deepEqual(classifyGamepad(dualsense), {
    family: 'playstation',
    familyName: 'PlayStation',
    standard: true,
    supported: true,
    mappingLabel: 'standard',
  });
  const state = readGamepadState(dualsense);
  assert.equal(state.family, 'playstation');
  assert.equal(state.supported, true);
  assert.equal(state.mapping, 'standard');
  assert.equal(state.inputs.RT.active, true);
  assert.equal(state.inputs.RT.value, 1);
  assert.equal(state.inputs.LT.active, true);
  assert.equal(state.inputs.LT.value, 0.5);
  assert.equal(state.triggers.R2.percent, 100);
  assert.equal(state.triggers.L2.percent, 50);
  assert.equal(state.sticks.LS.x, 0.42);
  assert.equal(state.sticks.LS.y, -0.71);
  assert.deepEqual(state.activeKeys, ['A', 'LT', 'RT', 'UP']);
  assert.equal(labelsForFamily('playstation').RT, 'R2');
  assert.equal(labelsForFamily('playstation').A, 'Cross');
  assert.equal(labelsForFamily('xbox').A, 'A');
  assert.equal(labelsForFamily('xbox').RT, 'RT');
  assert.equal(labelsForFamily('generic').A, 'Primary');
  assert.equal(state.buttonsCount, 17);

  const xbox = readGamepadState(makeGamepad({ id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e)', values: { 7: 0.9 } }));
  assert.equal(xbox.family, 'xbox');
  assert.equal(xbox.triggers.R2.percent, 90);
  const generic = readGamepadState(makeGamepad({ id: 'USB Gamepad', values: { 0: 1 } }));
  assert.equal(generic.family, 'generic');
  assert.deepEqual(generic.activeKeys, ['A']);

  const lowTrigger = readGamepadState(makeGamepad({ values: { 7: 0.04 } }));
  assert.equal(lowTrigger.inputs.RT.active, false);
  assert.equal(lowTrigger.triggers.R2.percent, 4);
  const aboveThreshold = readGamepadState(makeGamepad({ values: { 7: 0.07 } }));
  assert.equal(aboveThreshold.inputs.RT.active, true);

  const nonStandard = readGamepadState(makeGamepad({ mapping: '', values: { 1: 1, 4: 1 }, axes: [0.2, 0.3, 0, 0], buttonsCount: 8 }));
  assert.equal(nonStandard.supported, false);
  assert.equal(nonStandard.family, 'raw');
  assert.equal(nonStandard.mapping, 'non-standard');
  assert.deepEqual(nonStandard.activeKeys, []);
  assert.deepEqual(nonStandard.raw.buttons.map((item) => item.index), [1, 4]);
  assert.equal(nonStandard.inputs.RT, undefined);
});

test('live gamepad tracker measures holds, repeated presses, simultaneous inputs and disconnects', () => {
  const tracker = new GamepadTracker();
  const r2 = (value) => readGamepadState(makeGamepad({ values: { 7: value } }));
  const pressA = (pressed) => readGamepadState(makeGamepad({ values: { 0: pressed ? 1 : 0 } }));
  const combo = readGamepadState(makeGamepad({ values: { 4: 1, 5: 1 } }));

  const start = tracker.update(r2(0.5), 1000);
  assert.deepEqual(start.events.map((event) => event.type), ['press']);
  assert.equal(start.active[0].key, 'RT');
  const analog = tracker.update(r2(1), 1160);
  assert.ok(analog.events.some((event) => event.type === 'analog' && event.value === 1));
  const longHold = tracker.update(r2(1), 4200);
  assert.equal(longHold.active[0].holdMs, 3200);
  const release = tracker.update(r2(0), 4300);
  const releaseEvent = release.events.find((event) => event.type === 'release');
  assert.equal(releaseEvent.key, 'RT');
  assert.equal(releaseEvent.heldMs, 3300);
  assert.deepEqual(release.active, []);

  tracker.update(pressA(true), 5000);
  tracker.update(pressA(false), 5100);
  const secondPress = tracker.update(pressA(true), 5200);
  assert.equal(secondPress.events.find((event) => event.type === 'press').repeatCount, 1);
  tracker.update(pressA(false), 5300);
  const thirdPress = tracker.update(pressA(true), 5400);
  assert.equal(thirdPress.events.find((event) => event.type === 'press').repeatCount, 2);
  tracker.update(pressA(false), 5500);

  const simultaneous = tracker.update(combo, 5600);
  assert.deepEqual(simultaneous.activeKeys, ['LB', 'RB']);
  assert.deepEqual(simultaneous.combo, ['LB', 'RB']);
  assert.equal(simultaneous.active.length, 2);
  const disconnected = tracker.update(null, 5700);
  assert.deepEqual(disconnected.active, []);
  assert.deepEqual(disconnected.events.map((event) => event.key), ['LB', 'RB']);
  assert.ok(disconnected.events.every((event) => event.reason === 'disconnect'));

  const raw = readGamepadState(makeGamepad({ mapping: '', values: { 1: 1 }, buttonsCount: 4 }));
  const rawUpdate = tracker.update(raw, 5800);
  assert.deepEqual(rawUpdate.activeKeys, []);
  const reconnect = tracker.update(pressA(true), 5900);
  assert.equal(reconnect.events.find((event) => event.type === 'press').repeatCount, 0);
});

test('keyboard and mouse trackers record real key presses, repeats, holds and movement', () => {
  const keyboard = new KeyboardTracker();
  assert.equal(keyboard.detected, false);
  assert.equal(keyboard.down('W', false, 1000).type, 'key-down');
  assert.equal(keyboard.detected, true);
  const repeat = keyboard.down('W', true, 1100);
  assert.equal(repeat.type, 'repeat');
  assert.equal(repeat.repeatCount, 1);
  keyboard.down('D', false, 1200);
  assert.equal(keyboard.active(1200).length, 2);
  assert.equal(keyboard.up('W', 2500).heldMs, 1500);
  assert.equal(keyboard.active(2500).length, 1);
  keyboard.down('A', false, 3000);
  keyboard.up('A', 3100);
  keyboard.down('A', false, 3200);
  assert.equal(keyboard.up('A', 3300).repeatCount, 1);
  keyboard.reset();
  assert.equal(keyboard.active(3400).length, 0);

  const mouse = new MouseTracker();
  assert.equal(mouse.detected, false);
  mouse.move(0.42, -0.71, 12, -4, 1000);
  assert.equal(mouse.detected, true);
  assert.equal(mouse.x, 0.42);
  assert.equal(mouse.y, -0.71);
  assert.equal(mouse.dx, 12);
  assert.equal(mouse.dy, -4);
  const down = mouse.button(0, true, 1100);
  assert.equal(down.type, 'mouse-down');
  assert.equal(down.button, 0);
  mouse.button(2, true, 1200);
  assert.equal(mouse.active(1300).length, 2);
  const up = mouse.button(0, false, 2100);
  assert.equal(up.type, 'mouse-up');
  assert.equal(up.heldMs, 1000);
  assert.equal(mouse.active(2100).length, 1);
  mouse.reset();
  assert.equal(mouse.active(2200).length, 0);
});

test('the demonstration fixture flows game to profile to device to hotspot mapping', () => {
  assert.equal(demo.status, 'demonstration-only');
  assert.match(demo.notice, /Demonstration data/);
  assert.match(demo.notice, /not game-specific bindings/);
  assert.equal(mapping.select, 'shell');
  const profile = demo.controlProfiles[0];
  assert.equal(profile.game, demo.game.id);
  const device = demo.devices[profile.device];
  assert.ok(device);
  assert.equal(device.mappingMode, 'shell');
  assert.equal(device.model, 'models/dualsense.glb');
  assert.equal(device.mapping, 'models/dualsense.json');
  assert.ok(existsSync(`public/${device.model}`));
  assert.ok(existsSync(`public/${device.mapping}`));
  assert.ok(profile.actions.length >= 14);
  const usedInputs = new Set();
  for (const action of profile.actions) {
    assert.ok(action.label.length > 0);
    assert.ok(action.description.length > 0);
    assert.ok(action.inputs.length > 0);
    for (const inputId of action.inputs) {
      usedInputs.add(inputId);
      const input = device.inputs[inputId];
      assert.ok(input, `${action.id} references missing input ${inputId}`);
      assert.ok(mapping.parts[input.hotspot], `${inputId} references missing hotspot ${input.hotspot}`);
    }
  }
  assert.equal(Object.keys(device.inputs).length, 17);
  for (const inputId of Object.keys(device.inputs)) {
    assert.ok(usedInputs.has(inputId), `device input ${inputId} should be used by a demo action`);
  }
  assert.equal(device.inputs.l3.hotspot, 'LS');
  assert.equal(device.inputs.r3.hotspot, 'RS');
  const combo = profile.actions.find((action) => action.inputs.length > 1);
  assert.ok(combo, 'one demonstration combination should highlight two hotspots');
});
