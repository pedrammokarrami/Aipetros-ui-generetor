// Module targets are configuration, not gaming knowledge.
//
// A target tells a module which provider game id to query; its name, media,
// controls, missions and everything else come from the provider API. Targets are
// supplied through GAME_TARGETS (or VITE_GAME_TARGETS in a browser build) as a
// JSON object, for example:
//
//   GAME_TARGETS={"walkthrough":{"providerId":"steam-store","gameId":"<id>"}}
//
// With no configured target the module shows its API-unavailable state.

function readRawTargets() {
  try {
    const vite = import.meta.env ?? {};
    if (vite.VITE_GAME_TARGETS) return vite.VITE_GAME_TARGETS;
  } catch {
    // not a Vite build
  }
  if (typeof process !== 'undefined' && process?.env?.GAME_TARGETS) return process.env.GAME_TARGETS;
  return '';
}

function parseTargets(raw) {
  if (!raw) return {};
  let parsed;
  try {
    parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    return {};
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
  const result = {};
  for (const [moduleId, value] of Object.entries(parsed)) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
    const gameId = value.gameId ?? value.appId ?? value.id;
    if (gameId == null || String(gameId).trim() === '') continue;
    result[moduleId] = {
      moduleId,
      providerId: typeof value.providerId === 'string' && value.providerId.trim() ? value.providerId.trim() : null,
      gameId: String(gameId).trim(),
    };
  }
  return result;
}

let cached = null;

export function loadTargets() {
  cached = parseTargets(readRawTargets());
  return { ...cached };
}

export function setTargetsForTests(targets) {
  cached = parseTargets(targets);
  return { ...cached };
}

export function clearTargets() {
  cached = {};
}

export function targetFor(moduleId) {
  if (cached == null) loadTargets();
  return cached[moduleId] ?? null;
}

export function allTargets() {
  if (cached == null) loadTargets();
  return Object.values(cached);
}

export function targetsForProvider(providerId) {
  return allTargets().filter((target) => !target.providerId || target.providerId === providerId);
}
