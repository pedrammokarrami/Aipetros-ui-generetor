import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BUILD_DURATION_MS,
  BUILD_PHASE_MS,
  BUILD_PHASES,
  phaseAt,
  phaseIndexAt,
  runBuildSequence,
} from '../src/ui/build-sequence.js';

test('the visible generation sequence is five one-second phases over five seconds', () => {
  assert.equal(BUILD_DURATION_MS, 5000);
  assert.equal(BUILD_PHASE_MS, 1000);
  assert.equal(BUILD_PHASES.length, 5);
  assert.deepEqual(BUILD_PHASES.map((phase) => phase.start), [0, 1000, 2000, 3000, 4000]);
  assert.deepEqual(BUILD_PHASES.map((phase) => phase.end), [1000, 2000, 3000, 4000, 5000]);
  assert.equal(phaseIndexAt(0), 0);
  assert.equal(phaseIndexAt(999), 0);
  assert.equal(phaseIndexAt(1000), 1);
  assert.equal(phaseIndexAt(1999), 1);
  assert.equal(phaseIndexAt(2000), 2);
  assert.equal(phaseIndexAt(3000), 3);
  assert.equal(phaseIndexAt(4000), 4);
  assert.equal(phaseIndexAt(5000), 4);
  assert.equal(phaseAt(1500).id, 'components');
  assert.equal(phaseAt(2500).id, 'controls');
  assert.equal(phaseAt(3500).id, 'effects');
  assert.equal(phaseAt(4500).id, 'settle');
});

test('build steps run progressively and complete at five seconds', () => {
  let time = 0;
  let nextFrameId = 1;
  const frames = new Map();
  const requestFrame = (callback) => {
    const id = nextFrameId;
    nextFrameId += 1;
    frames.set(id, callback);
    return id;
  };
  const cancelFrame = (id) => frames.delete(id);
  const calls = [];
  const phases = [];
  const progress = [];
  let completedAt = null;

  const run = runBuildSequence({
    duration: BUILD_DURATION_MS,
    now: () => time,
    requestFrame,
    cancelFrame,
    steps: {
      structure: () => calls.push(['structure', time]),
      components: () => calls.push(['components', time]),
      controls: () => calls.push(['controls', time]),
      effects: () => calls.push(['effects', time]),
      settle: () => calls.push(['settle', time]),
    },
    onPhase: (phase) => phases.push(phase.id),
    onProgress: (value) => progress.push(value),
    onComplete: ({ elapsed }) => { completedAt = elapsed; },
  });

  assert.deepEqual(calls, [['structure', 0]]);
  assert.deepEqual(phases, ['structure']);
  assert.equal(progress[0], 0);

  const stepTo = (target) => {
    time = target;
    const entry = frames.entries().next().value;
    assert.ok(entry, `expected a scheduled frame at ${target}`);
    frames.delete(entry[0]);
    entry[1]();
  };

  stepTo(1000);
  assert.deepEqual(calls.at(-1), ['components', 1000]);
  assert.equal(completedAt, null);
  stepTo(2000);
  assert.deepEqual(calls.at(-1), ['controls', 2000]);
  stepTo(3000);
  assert.deepEqual(calls.at(-1), ['effects', 3000]);
  stepTo(4000);
  assert.deepEqual(calls.at(-1), ['settle', 4000]);
  stepTo(5000);
  assert.equal(completedAt, 5000);
  assert.deepEqual(calls.map(([name]) => name), ['structure', 'components', 'controls', 'effects', 'settle']);
  assert.deepEqual(phases, ['structure', 'components', 'controls', 'effects', 'settle']);
  assert.equal(progress.at(-1), 1);
  assert.equal(run.completed, true);
  assert.equal(frames.size, 0);
});

test('a cancelled build stops before later phases run', () => {
  let time = 0;
  let nextFrameId = 1;
  const frames = new Map();
  const calls = [];
  let cancelled = false;
  const run = runBuildSequence({
    duration: BUILD_DURATION_MS,
    now: () => time,
    requestFrame: (callback) => {
      const id = nextFrameId;
      nextFrameId += 1;
      frames.set(id, callback);
      return id;
    },
    cancelFrame: (id) => frames.delete(id),
    steps: {
      structure: () => calls.push('structure'),
      components: () => calls.push('components'),
      controls: () => calls.push('controls'),
      effects: () => calls.push('effects'),
      settle: () => calls.push('settle'),
    },
    onCancel: () => { cancelled = true; },
  });

  time = 1000;
  let entry = frames.entries().next().value;
  frames.delete(entry[0]);
  entry[1]();
  assert.deepEqual(calls, ['structure', 'components']);
  run.cancel();
  assert.equal(run.cancelled, true);
  assert.equal(cancelled, true);
  while (frames.size) {
    const [id, callback] = frames.entries().next().value;
    frames.delete(id);
    callback();
  }
  assert.deepEqual(calls, ['structure', 'components']);
});
