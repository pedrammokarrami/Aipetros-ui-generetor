import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { GAMING_CAPABILITIES, capabilityById } from '../src/data/gaming/capabilities.js';
import { loadConfig } from '../src/api/config.js';
import { TtlCache } from '../src/api/cache.js';
import { RequestManager } from '../src/api/request-manager.js';
import { GamingApi, createGamingApi, UNAVAILABLE_MESSAGE } from '../src/api/gaming-service.js';
import { loadConfig as _loadConfig } from '../src/api/config.js';
import { setTargetsForTests, targetFor, clearTargets } from '../src/api/targets.js';
import { validateTrainingProfile, unavailable } from '../src/api/schemas.js';
import { createSteamStoreProvider } from '../src/api/providers/steam-store.js';
import {
  RateLimitError, ValidationError,
} from '../src/api/errors.js';
import { WalkthroughStore } from '../src/services/gaming/walkthrough-service.js';
import {
  ControlBindings, ControlProfileStore, memoryStorage,
} from '../src/services/gaming/control-service.js';
import { codeToToken, labelGamepadTokens, guidanceForGameProfile } from '../src/services/gaming/input-visuals.js';
import {
  buildDailyPlan, cmPer360, crosshairConfig, inspectUpload, recommendSensitivity,
  sensitivityFor, summariseSessions, TrainingStore, AIM_ANALYSIS_PROMPT,
} from '../src/services/gaming/cs2-coach-service.js';
import {
  resolveBuild, resolveBuildCategory, weaponIntel, suggestForPlaystyle, weaponsStore,
} from '../src/services/gaming/cod-service.js';
import {
  COLORS, applyMove, createBoard, customObjective, findMoves, findRuns, formatBoard,
  parseBoard, matchedKeys, colorLabel,
} from '../src/services/gaming/candy-engine.js';
import {
  classifyTile, readBoardRegion, suggestBoardRect, boardFromCells, hsvFromRgb, confidenceLabel,
} from '../src/services/gaming/candy-capture.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const MOCK_SOURCE = {
  id: 'mock-source',
  providerId: 'mock-a',
  label: 'Mock provider (test only)',
  url: 'https://example.test/api',
  kind: 'test provider',
  licence: 'Mock API response for tests only',
  accessed: '2026-01-01',
  covers: 'Synthetic test fixture, not production data',
  verification: { status: 'provider', method: 'MOCKED API RESPONSE (tests only)', checkedAt: '2026-01-01' },
};

function mockGame(providerId = 'mock-a', gameId = 'mock-game') {
  return {
    providerId,
    gameId,
    name: 'Mock Test Game',
    platforms: ['PC'],
    controllerSupport: { supported: true, partial: false, categories: ['Full controller support'], evidence: [] },
    genres: ['Test'],
    developers: [],
    publishers: [],
    releaseDate: null,
    shortDescription: 'Synthetic fixture for tests only.',
    website: null,
    headerImage: null,
    sources: [{ ...MOCK_SOURCE, id: `${providerId}-source`, providerId }],
    retrievedAt: '2026-01-01T00:00:00.000Z',
  };
}

function mockMedia(providerId = 'mock-a', gameId = 'mock-game') {
  return [{
    id: `${providerId}-media-1`,
    providerId,
    gameId,
    gameName: 'Mock Test Game',
    type: 'screenshot',
    mediaClass: 'gameplay-screenshot',
    title: 'Mock Test Game — gameplay screenshot (test fixture)',
    platform: 'Mock provider',
    sourceId: `${providerId}-source`,
    sourceUrl: 'https://example.test/api',
    pageUrl: 'https://example.test/game',
    thumbnailUrl: 'https://example.test/thumb.jpg',
    imageUrl: 'https://example.test/image.jpg',
    videoUrl: null,
    resolution: null,
    mission: 'Mock Mission',
    timestamp: '00:00',
    gameplay: true,
    officialPromo: false,
    attribution: 'Mock Test Game — test fixture',
    licence: 'Tests only',
    redistribution: 'link-only',
    note: 'MOCKED API RESPONSE for tests only',
    verification: { status: 'provider', method: 'MOCKED API RESPONSE (tests only)', checkedAt: '2026-01-01' },
  }];
}

function mockControls(providerId = 'mock-a', gameId = 'mock-game') {
  return {
    id: gameId,
    providerId,
    gameId,
    name: 'Mock Test Game',
    platform: 'Mock provider',
    platformDetail: 'Mocked API response for tests only',
    sourceIds: [`${providerId}-source`],
    sources: [{ ...MOCK_SOURCE, id: `${providerId}-source`, providerId }],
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

function mockWalkthroughMission(providerId = 'mock-a', gameId = 'mock-game') {
  return {
    id: 'mock-mission-1',
    providerId,
    gameId,
    gameName: 'Mock Test Game',
    name: 'Mock Mission',
    chapter: 'Test',
    location: 'Test area',
    objective: 'Complete the mocked step.',
    verified: true,
    sources: [{ ...MOCK_SOURCE, id: `${providerId}-source`, providerId }],
    steps: [{
      id: 'mock-step-1',
      order: 1,
      title: 'Mock step one',
      objective: 'Synthetic test objective.',
      where: 'Synthetic test location.',
      see: 'Synthetic test landmark.',
      go: 'Synthetic test route.',
      action: 'Synthetic test action.',
      after: 'Synthetic test result.',
      next: 'Synthetic test next step.',
      ifStuck: 'Synthetic test hint.',
      mistakes: ['Synthetic test mistake.'],
      alternatives: [],
      controls: [{ label: 'Interact', keys: ['E'] }],
      media: { kind: 'schematic', variant: 'objective', caption: 'Mock fixture' },
      videoRef: null,
    }],
  };
}

function mockTraining(providerId = 'mock-a', gameId = 'mock-game') {
  return {
    providerId,
    gameId,
    name: 'Mock Test Game',
    yawDegreesPerCount: 0.022,
    domains: [
      { id: 'tracking', label: 'Tracking', what: 'Mocked tracking drill domain.', good: 'Smooth correction.', selfCheck: 'Check overshoot.', drillIds: ['track'], weight: 1 },
    ],
    roles: [
      { id: 'entry', label: 'Entry', note: 'Mocked role.', cm360: [24, 32], priority: 'First shot.' },
    ],
    drills: [
      { id: 'warmup', name: 'Warm-up', domain: 'tracking', minutes: 5, objective: 'Wake up.', instructions: ['Mocked instruction.'], measure: 'Mocked measure.', progressMetric: 'hits' },
      { id: 'track', name: 'Track', domain: 'tracking', minutes: 10, objective: 'Track a target.', instructions: ['Mocked instruction.'], measure: 'Mocked measure.', progressMetric: 'seconds' },
    ],
    maps: [{ id: 'mock-map', name: 'Mock map', purpose: 'Mocked practice map.', note: 'Test only.', sources: [{ ...MOCK_SOURCE, id: `${providerId}-source`, providerId }] }],
    videoSettings: [{ label: 'Mock setting', value: 'Mock value', sources: [{ ...MOCK_SOURCE, id: `${providerId}-source`, providerId }] }],
    practiceConfig: ['mock_command 1'],
    crosshairs: { static: { label: 'Mock static', commands: ['cl_crosshairstyle 4', 'cl_crosshairdot 0', 'cl_crosshairalpha 220'] } },
    note: { label: 'MOCKED API RESPONSE', detail: 'Tests only.' },
    sources: [{ ...MOCK_SOURCE, id: `${providerId}-source`, providerId }],
  };
}

function mockWeapons(providerId = 'mock-a', gameId = 'mock-game') {
  return {
    id: gameId,
    providerId,
    gameId,
    name: 'Mock Test Game',
    edition: 'Mock edition',
    season: 'Mock season',
    updated: '2026-01-01',
    modes: ['Test mode'],
    attachmentSlots: [{ id: 'optic', label: 'Optic' }, { id: 'muzzle', label: 'Muzzle' }],
    attachments: {
      'mock-optic': { label: 'Mock Optic', slot: 'optic', purpose: 'Mock purpose.', effect: 'Mock effect.' },
      'mock-muzzle': { label: 'Mock Muzzle', slot: 'muzzle', purpose: 'Mock purpose.', effect: 'Mock effect.' },
    },
    weapons: [{
      id: 'mock-weapon',
      name: 'Mock Weapon',
      category: 'Test rifle',
      image: 'https://example.test/weapon.png',
      metaStatus: { label: 'MOCKED API DATA', evidence: 'test' },
      effectiveRange: 'Mock range',
      recoil: 'Mock recoil',
      playstyle: 'Mock playstyle',
      strengths: ['Mock strength'],
      weaknesses: ['Mock weakness'],
      builds: {
        'best-overall': { picks: { optic: 'mock-optic', muzzle: 'mock-muzzle' }, reasoning: 'Mock reasoning.' },
        'close-range': { picks: { muzzle: 'mock-muzzle' }, reasoning: 'Mock close-range reasoning.' },
        'long-range': { picks: { optic: 'mock-optic' }, reasoning: 'Mock long-range reasoning.' },
        'recoil-control': { picks: { muzzle: 'mock-muzzle' }, reasoning: 'Mock recoil reasoning.' },
        mobility: { picks: { optic: 'mock-optic' }, reasoning: 'Mock mobility reasoning.' },
        ranked: { picks: { optic: 'mock-optic', muzzle: 'mock-muzzle' }, reasoning: 'Mock ranked reasoning.' },
      },
    }],
    sources: [{ ...MOCK_SOURCE, id: `${providerId}-source`, providerId }],
    note: { label: 'MOCKED API RESPONSE', detail: 'Tests only.' },
  };
}

function createMockProvider(id = 'mock-a', { fail = false, gameId = 'mock-game', categories = null } = {}) {
  const calls = [];
  const provider = {
    id,
    label: `Mock provider ${id}`,
    priority: 1,
    categories: categories ?? ['game', 'media', 'controls', 'walkthrough', 'levels', 'training', 'weapons', 'search'],
    requiresKey: false,
    isConfigured: () => true,
    calls,
  };
  const record = (name) => { calls.push(name); if (fail) throw new Error(`${id} failed`); };
  provider.fetchGame = async () => { record('fetchGame'); return { game: mockGame(id, gameId), media: mockMedia(id, gameId), sources: [{ ...MOCK_SOURCE, id: `${id}-source`, providerId: id }] }; };
  provider.fetchMedia = async () => { record('fetchMedia'); return { available: true, data: mockMedia(id, gameId), sources: [{ ...MOCK_SOURCE, id: `${id}-source`, providerId: id }] }; };
  provider.fetchControls = async () => { record('fetchControls'); return mockControls(id, gameId); };
  provider.fetchWalkthrough = async () => { record('fetchWalkthrough'); return [mockWalkthroughMission(id, gameId)]; };
  provider.fetchLevels = async () => { record('fetchLevels'); return [{ id: 'mock-level', providerId: id, gameId, rows: [['r', 'y', 'g'], ['y', 'g', 'r'], ['g', 'r', 'y']], objective: { kind: 'collect', char: 'r', target: 3 }, moves: 10, sources: [] }]; };
  provider.fetchTraining = async () => { record('fetchTraining'); return mockTraining(id, gameId); };
  provider.fetchWeapons = async () => { record('fetchWeapons'); return [mockWeapons(id, gameId)]; };
  provider.searchGames = async () => { record('searchGames'); return [mockGame(id, gameId)]; };
  return provider;
}

function testConfig(overrides = {}) {
  return loadConfig({
    apiBaseUrl: '',
    providerPriority: ['mock-a', 'mock-b'],
    timeoutMs: 300,
    cacheTtlMs: 0,
    maxRetries: 0,
    fetchImpl: null,
    ...overrides,
  });
}

test('the four gaming capabilities are generic UI metadata and contain no game names', () => {
  assert.equal(GAMING_CAPABILITIES.length, 4);
  assert.deepEqual(GAMING_CAPABILITIES.map((entry) => entry.id), ['walkthrough', 'candy', 'cs2', 'cod']);
  for (const entry of GAMING_CAPABILITIES) {
    assert.ok(entry.title);
    assert.ok(entry.summary);
    assert.doesNotMatch(`${entry.title} ${entry.summary} ${entry.action}`, /Dying Light|Candy Crush|Counter-Strike|Call of Duty/i);
    assert.equal(capabilityById(entry.id), entry);
  }
  assert.equal(capabilityById('nope'), null);
});

test('MOCKED API PROVIDER: every gaming category is loaded through provider adapters and sources are attributed', async () => {
  const provider = createMockProvider('mock-a');
  const api = createGamingApi({ config: testConfig(), providers: [provider] });
  const bundle = await api.bundle('mock-game');
  assert.equal(bundle.available, true);
  assert.equal(bundle.game.available, true);
  assert.equal(bundle.game.data.name, 'Mock Test Game');
  assert.equal(bundle.media.available, true);
  assert.equal(bundle.media.data.length, 1);
  assert.equal(bundle.controls.available, true);
  assert.equal(bundle.controls.data.actions[0].id, 'interact');
  assert.equal(bundle.walkthroughs.available, true);
  assert.equal(bundle.walkthroughs.data.length, 1);
  assert.equal(bundle.training.available, true);
  assert.equal(bundle.training.data.yawDegreesPerCount, 0.022);
  assert.equal(bundle.weapons.available, true);
  assert.equal(bundle.weapons.data[0].weapons[0].name, 'Mock Weapon');
  assert.ok(bundle.sources.some((source) => source.url === 'https://example.test/api'));
  assert.ok(provider.calls.includes('fetchGame'));
  assert.ok(provider.calls.includes('fetchControls'));
  assert.ok(provider.calls.includes('fetchTraining'));
  assert.ok(provider.calls.includes('fetchWeapons'));
});

test('provider priority and switching providers leaves the UI contract unchanged', async () => {
  const first = createMockProvider('mock-a');
  const second = createMockProvider('mock-b');
  const preferred = createGamingApi({ config: testConfig({ providerPriority: ['mock-b', 'mock-a'] }), providers: [first, second] });
  const result = await preferred.media('mock-game');
  assert.equal(result.providerId, 'mock-b');
  assert.equal(result.data[0].providerId, 'mock-b');
  const explicit = await preferred.media('mock-game', { providerId: 'mock-a' });
  assert.equal(explicit.providerId, 'mock-a');
  assert.equal(explicit.data[0].providerId, 'mock-a');

  const fallback = createGamingApi({ config: testConfig({ providerPriority: ['mock-a', 'mock-b'] }), providers: [createMockProvider('mock-a', { fail: true }), second] });
  const fallbackResult = await fallback.game('mock-game');
  assert.equal(fallbackResult.available, true);
  assert.equal(fallbackResult.providerId, 'mock-b');
  assert.ok(fallbackResult.errors.some((error) => error.providerId === 'mock-a'));
});

test('missing providers return the explicit unavailable state for every category', async () => {
  const api = createGamingApi({ config: testConfig(), providers: [] });
  for (const [category, result] of [
    ['game', await api.game('none')],
    ['media', await api.media('none')],
    ['controls', await api.controls('none')],
    ['walkthrough', await api.walkthroughs('none')],
    ['levels', await api.levels('none')],
    ['training', await api.training('none')],
    ['weapons', await api.weapons('none')],
  ]) {
    assert.equal(result.available, false, category);
    assert.equal(result.message, UNAVAILABLE_MESSAGE);
    assert.equal(result.category, category);
  }
  const bundle = await api.bundle('none');
  assert.equal(bundle.available, false);
  assert.equal(bundle.game.message, UNAVAILABLE_MESSAGE);
});

test('MOCKED INVALID API RESPONSE: validation rejects malformed payloads without reaching the UI', async () => {
  let calls = 0;
  const fetchImpl = async () => {
    calls += 1;
    return {
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ '1': { success: true, data: { name: '', screenshots: 'nope', movies: [] } } }),
    };
  };
  const config = loadConfig({ apiBaseUrl: '', timeoutMs: 200, cacheTtlMs: 0, maxRetries: 0, fetchImpl });
  const provider = createSteamStoreProvider({ config });
  const api = createGamingApi({ config, providers: [provider] });
  const result = await api.game('1');
  assert.equal(result.available, false);
  assert.equal(result.message, UNAVAILABLE_MESSAGE);
  assert.ok(result.errors.some((error) => error.code === 'INVALID_RESPONSE'));
  assert.equal(calls, 1);
});

test('request manager retries safely, caches responses and respects rate limits', async () => {
  let calls = 0;
  const fetchImpl = async () => {
    calls += 1;
    if (calls === 1) return { ok: false, status: 503, headers: new Headers() };
    return { ok: true, status: 200, headers: new Headers(), json: async () => ({ value: 42 }) };
  };
  const config = { timeoutMs: 500, maxRetries: 1, retryBaseMs: 1, maxRequestsPerMinute: 60, retryAfterMs: 1, now: () => 1000 };
  const cache = new TtlCache({ ttlMs: 60000, now: () => 1000 });
  const manager = new RequestManager({ config, cache, fetchImpl, sleep: async () => {}, now: () => 1000 });
  const first = await manager.requestJson('mock', 'https://example.test/a');
  assert.equal(first.data.value, 42);
  assert.equal(first.cached, false);
  assert.equal(calls, 2);
  assert.equal(manager.providerHealth('mock').failures, 1);
  const second = await manager.requestJson('mock', 'https://example.test/a');
  assert.equal(second.cached, true);
  assert.equal(calls, 2);
  assert.equal(manager.providerHealth('mock').hits, 1);

  const limited = new RequestManager({
    config: { timeoutMs: 500, maxRetries: 0, maxRequestsPerMinute: 1, now: () => 1000 },
    cache: new TtlCache({ ttlMs: 0, now: () => 1000 }),
    fetchImpl: async () => ({ ok: true, status: 200, headers: new Headers(), json: async () => ({ ok: true }) }),
    now: () => 1000,
  });
  await limited.requestJson('mock-limit', 'https://example.test/a');
  await assert.rejects(
    () => limited.requestJson('mock-limit', 'https://example.test/b'),
    (error) => error instanceof RateLimitError && error.code === 'RATE_LIMITED' && error.retryAfterMs > 0,
  );
});

test('MOCKED API PROVIDER: walkthrough and control stores use provider data and show unavailable without a target', async () => {
  const provider = createMockProvider('mock-a');
  const api = createGamingApi({ config: testConfig(), providers: [provider] });

  const walkthrough = new WalkthroughStore({ api });
  const empty = await walkthrough.load({ target: null });
  assert.equal(empty.length, 0);
  assert.equal(walkthrough.status.state, 'unavailable');
  assert.equal(walkthrough.status.message, UNAVAILABLE_MESSAGE);

  const loaded = await walkthrough.load({ target: { gameId: 'mock-game', providerId: 'mock-a' } });
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].name, 'Mock Test Game');
  assert.equal(loaded[0].missions[0].name, 'Mock Mission');
  assert.equal(loaded[0].missions[0].steps[0].title, 'Mock step one');
  assert.equal(walkthrough.search('mock').length, 1);
  assert.equal(walkthrough.search('nothing').length, 0);
  assert.equal(walkthrough.verifiedProgress(loaded[0]).verified, 1);

  const controls = new ControlProfileStore({ api });
  const profiles = await controls.refresh({ targets: [{ gameId: 'mock-game', providerId: 'mock-a' }] });
  assert.equal(profiles.length, 1);
  const profile = controls.game('mock-game');
  assert.equal(profile.name, 'Mock Test Game');
  const guidance = guidanceForGameProfile(profile, 'keyboard-mouse', {});
  assert.equal(guidance.supported, true);
  assert.equal(guidance.controls[0].tokens[0], 'E');
  const gamepad = guidanceForGameProfile(profile, 'xbox', {});
  assert.equal(gamepad.controls[0].tokens[0], 'X');
  const missing = guidanceForGameProfile(null, 'xbox', {});
  assert.equal(missing.supported, false);
  assert.equal(missing.status, 'unavailable');
  assert.equal(missing.note, UNAVAILABLE_MESSAGE);

  const storage = memoryStorage();
  const bindings = new ControlBindings({ storage, profiles: controls });
  assert.equal(bindings.bind('unknown-game', 'interact', ['KeyF']), null);
  const saved = bindings.bind('mock-game', 'interact', ['KeyF']);
  assert.deepEqual(saved.tokens, ['F']);
  assert.equal(bindings.customCount('mock-game'), 1);
  assert.equal(guidanceForGameProfile(profile, 'keyboard-mouse', bindings.snapshot()).controls[0].status, 'custom');
  bindings.reset('mock-game', 'interact');
  assert.equal(bindings.customCount('mock-game'), 0);
});

test('training maths needs a provider yaw and never invents plan data when unavailable', async () => {
  assert.equal(cmPer360(2, 800), null);
  assert.equal(sensitivityFor(30, 800), null);
  const value = cmPer360(2, 800, 0.022);
  assert.ok(Math.abs(value - (360 / (2 * 0.022 * 800)) * 2.54) < 1e-9);
  assert.ok(Math.abs(sensitivityFor(value, 800, 0.022) - 2) < 1e-9);

  const training = new TrainingStore({ api: createGamingApi({ config: testConfig(), providers: [] }) });
  const empty = await training.load({ target: null });
  assert.equal(empty.available, false);
  assert.equal(training.status.state, 'unavailable');
  const unavailablePlan = buildDailyPlan({ ratings: {}, minutes: 30, knowledge: training.knowledge });
  assert.equal(unavailablePlan.unavailable, true);
  assert.equal(unavailablePlan.plan.length, 0);
  const unavailableRec = recommendSensitivity({ roleId: 'entry', dpi: 800, knowledge: training.knowledge });
  assert.equal(unavailableRec.available, false);
  assert.equal(unavailableRec.sensitivity, null);
  assert.equal(crosshairConfig('static', { knowledge: training.knowledge }), null);

  const mock = mockTraining();
  assert.deepEqual(validateTrainingProfile(mock), []);
  const rec = recommendSensitivity({ roleId: 'entry', dpi: 800, resolution: '1920×1080', knowledge: mock });
  assert.equal(rec.available, true);
  assert.ok(rec.sensitivity > 0);
  assert.ok(Math.abs(cmPer360(rec.sensitivity, 800, mock.yawDegreesPerCount) - rec.cm360Target) < 0.05);
  const config = crosshairConfig('static', { knowledge: mock });
  assert.equal(config.dot, false);
  assert.ok(config.commands.some((line) => line.startsWith('cl_crosshairstyle 4')));
  const plan = buildDailyPlan({ ratings: { tracking: 1 }, minutes: 30, knowledge: mock });
  assert.equal(plan.unavailable, false);
  assert.equal(plan.plan[0].domain, 'warm-up');
  assert.ok(plan.totalMinutes <= 30);
  assert.ok(plan.plan.some((block) => block.drills.length > 0));
  const summary = summariseSessions([
    { drillId: 'track', hits: 30, attempts: 50, minutes: 10 },
    { drillId: 'track', hits: 40, attempts: 50, minutes: 10 },
  ], mock);
  assert.equal(summary.attempts, 100);
  assert.equal(summary.hits, 70);
  assert.ok(Math.abs(summary.accuracy - 70) < 1e-9);
  assert.equal(summary.trend[0].label, 'Track');
  const upload = inspectUpload({ name: 'clip.mp4', type: 'video/mp4', size: 2048 }, { duration: 12, width: 1920, height: 1080 });
  assert.equal(upload.kind, 'video');
  assert.match(upload.notExtracted, /No automatic gameplay analysis/);
  assert.equal(AIM_ANALYSIS_PROMPT.scale.length, 5);
});

test('MOCKED API PROVIDER: weapon builds validate against the provider title slots and never leak between titles', () => {
  weaponsStore.setTitles([mockWeapons('mock-a', 'mock-game')]);
  try {
    const intel = weaponIntel('mock-game');
    assert.equal(intel.unavailable, false);
    assert.equal(intel.weapons.length, 1);
    const resolved = resolveBuild('mock-game', 'mock-weapon', { optic: 'mock-optic', muzzle: 'mock-muzzle' });
    assert.equal(resolved.used, 2);
    assert.equal(resolved.open, 0);
    const invalid = resolveBuild('mock-game', 'mock-weapon', { optic: 'mock-muzzle' });
    assert.equal(invalid.used, 0);
    assert.match(invalid.rows[0].note, /not valid for this title/);
    const category = resolveBuildCategory('mock-game', 'mock-weapon', 'best-overall');
    assert.equal(category.activeCategory.id, 'best-overall');
    assert.equal(category.used, 2);
    const suggested = suggestForPlaystyle('mock-game', 'aggressive');
    assert.equal(suggested.weapons[0].id, 'mock-weapon');
    assert.equal(suggested.suggestedBuild, 'close-range');
    weaponsStore.setTitles([]);
    assert.equal(weaponIntel('mock-game').unavailable, true);
    assert.equal(resolveBuild('mock-game', 'mock-weapon', {}).unavailable, true);
  } finally {
    weaponsStore.setTitles([]);
  }
});

test('generic match-3 solver and screenshot classifier contain no stored levels or game answers', () => {
  for (const seed of [1, 7, 42]) {
    const board = createBoard(seed);
    assert.equal(board.length, 9);
    assert.deepEqual(findRuns(board), []);
    assert.ok(findMoves(board, customObjective({ char: 'r', target: 20 })).length > 0);
  }
  const board = createBoard(42);
  const moves = findMoves(board, customObjective({ char: 'b', target: 20 }));
  assert.ok(moves.length > 0);
  for (const move of moves) {
    assert.ok(move.cleared >= 3);
    const keys = matchedKeys(move.runs);
    assert.ok(keys.has(`${move.a.row},${move.a.col}`) || keys.has(`${move.b.row},${move.b.col}`));
  }
  const result = applyMove(board, moves[0], { seed: 99, objectiveChar: 'b' });
  assert.deepEqual(findRuns(result.board), []);
  assert.deepEqual(parseBoard('r y g\nb p r\ny g b'), [['r', 'y', 'g'], ['b', 'p', 'r'], ['y', 'g', 'b']]);
  assert.equal(formatBoard(parseBoard('r y g\nb p r\ny g b')), 'r y g\nb p r\ny g b');
  assert.throws(() => parseBoard('r y\nb p'), /at least three rows/);
  assert.throws(() => parseBoard('r y z\nb p r\ny g b'), /Unknown tile/);
  assert.equal(colorLabel('#'), 'Blocker');

  const palette = {
    r: [220, 60, 60], p: [200, 110, 220], o: [230, 140, 70],
    y: [220, 200, 60], g: [80, 200, 100], b: [80, 130, 230],
  };
  for (const [char, [r, g, b]] of Object.entries(palette)) {
    const read = classifyTile(r, g, b);
    assert.equal(read.char, char);
    assert.ok(read.confidence >= 0.55);
  }
  assert.equal(classifyTile(20, 20, 20).char, '?');
  assert.equal(hsvFromRgb(0, 255, 0).h, 120);
  const synthetic = [['r', 'y', 'g'], ['y', 'g', 'r'], ['g', 'r', 'y']];
  const cell = 20;
  const width = cell * 3;
  const height = cell * 3;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const char = synthetic[Math.floor(y / cell)][Math.floor(x / cell)];
      const [r, g, b] = palette[char];
      const index = (y * width + x) * 4;
      data[index] = r; data[index + 1] = g; data[index + 2] = b; data[index + 3] = 255;
    }
  }
  const read = readBoardRegion({ data, width, height }, { x: 0, y: 0, width, height }, 3, 3);
  assert.equal(read.confidence, 1);
  assert.equal(read.needsConfirmation, false);
  assert.deepEqual(boardFromCells(read.cells).board, synthetic);
  assert.ok(suggestBoardRect({ data, width, height }, 3, 3));
  assert.match(confidenceLabel(0.9), /High/);
  assert.match(confidenceLabel(0.4), /Low/);
});

test('input visuals are generic mappings and the X-Ray has no hardcoded game control database', () => {
  assert.equal(codeToToken('Mouse0'), 'LMB');
  assert.equal(codeToToken('Mouse1'), 'MMB');
  assert.equal(codeToToken('Mouse2'), 'RMB');
  assert.equal(codeToToken('KeyW'), 'W');
  assert.deepEqual(labelGamepadTokens(['A', 'X', 'LT'], 'xbox'), ['A', 'X', 'LT']);
  assert.deepEqual(labelGamepadTokens(['A', 'X', 'LT'], 'dualshock'), ['Cross', 'Square', 'L2']);
  assert.equal(COLORS.length, 6);
  assert.doesNotMatch(COLORS.map((color) => color.label).join(' '), /jelly|drop|cluster|lozenge/i);
});

test('targets are configuration and no target means unavailable', async () => {
  clearTargets();
  assert.equal(targetFor('walkthrough'), null);
  setTargetsForTests({ walkthrough: { providerId: 'mock-a', gameId: 'mock-game' } });
  assert.deepEqual(targetFor('walkthrough'), { moduleId: 'walkthrough', providerId: 'mock-a', gameId: 'mock-game' });
  clearTargets();
  assert.equal(targetFor('walkthrough'), null);
});

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

test('no hardcoded gaming knowledge remains in production gaming modules', () => {
  const knowledgeDir = path.join(ROOT, 'src', 'knowledge');
  const knowledgeFiles = walk(knowledgeDir).filter((file) => file.endsWith('.js'));
  assert.deepEqual(knowledgeFiles, [], 'src/knowledge must not contain hardcoded game modules');

  const productionDirs = [
    path.join(ROOT, 'src', 'api'),
    path.join(ROOT, 'src', 'services', 'gaming'),
    path.join(ROOT, 'src', 'ui', 'gaming'),
    path.join(ROOT, 'src', 'ui', 'input-xray'),
    path.join(ROOT, 'src', 'data', 'gaming'),
  ];
  const files = productionDirs.flatMap(walk).filter((file) => file.endsWith('.js'));
  assert.ok(files.length > 10);
  const forbidden = /Dying Light|Candy Crush|Counter-Strike|Call of Duty|Black Ops|Warzone|Modern Warfare|Aim Botz|Recoil Master|Awakening|Sugary Slopes|Liquorice Lockdown|Meringue Meadow|XM4|Jackal PDW|SVA 545|HORUS|MCW|Striker|Natan|Barcelona|EA SPORTS|FC 26/;
  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(source, forbidden, `${path.relative(ROOT, file)} contains hardcoded game knowledge`);
    assert.doesNotMatch(source, /from ['"][^'"]*knowledge\/(controls|media|sources|training|walkthroughs|weapons)/, `${path.relative(ROOT, file)} imports removed hardcoded knowledge`);
  }
});

test('LIVE NETWORK API: Steam appdetails adapter reads a real response', async (t) => {
  const appId = process.env.STEAM_TEST_APP_ID || '730';
  const config = loadConfig({ apiBaseUrl: '', timeoutMs: 8000, cacheTtlMs: 0, maxRetries: 1 });
  const provider = createSteamStoreProvider({ config });
  const api = createGamingApi({ config, providers: [provider] });
  try {
    const result = await api.game(appId);
    if (!result.available) {
      if (/NETWORK|TIMEOUT|Could not reach/i.test(result.errors?.map((error) => error.message).join(' ') ?? result.message)) {
        t.skip(`No live network access to the Steam API: ${result.message}`);
        return;
      }
      assert.fail(`Live Steam response was unavailable without a network reason: ${JSON.stringify(result.errors ?? result.message)}`);
    }
    assert.equal(result.providerId, 'steam-store');
    assert.ok(result.data.name.length > 0);
    assert.ok(Array.isArray(result.data.platforms));
    assert.ok(Array.isArray(result.data.controllerSupport.categories));
    const media = await api.media(appId);
    assert.equal(media.available, true);
    assert.ok(Array.isArray(media.data));
    assert.ok(media.sources.some((source) => source.url.startsWith('https://store.steampowered.com/')));
    console.log(`LIVE Steam API verified ${result.data.name} (${appId}): ${media.data.length} linked media records.`);
  } catch (error) {
    if (error?.code === 'NETWORK_ERROR' || error?.code === 'TIMEOUT') {
      t.skip('No live network access to the Steam API in this test environment.');
      return;
    }
    throw error;
  }
});
