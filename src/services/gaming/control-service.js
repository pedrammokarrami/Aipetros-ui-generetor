// API-backed control profiles, local custom bindings and generic guidance.
//
// Control mappings are never stored in this repository. A connected provider
// supplies a profile per game; if none is available the service returns an
// explicit unavailable support record and the X-Ray shows that state.

import { gamingApi } from '../../api/gaming-service.js';
import { UNAVAILABLE_MESSAGE } from '../../api/schemas.js';
import { allTargets } from '../../api/targets.js';
import {
  INPUT_VISUALS, UNAVAILABLE_SUPPORT, codeToToken, codesForTokens,
  configurationLabelForProfile, deviceSupportForProfile, findAction,
  guidanceForGameProfile, guidanceForStepProfile, labelGamepadTokens,
  statusLabelFor, visualById,
} from './input-visuals.js';

export const BINDINGS_KEY = 'petros-input-bindings-v1';
const VISUAL_IDS = INPUT_VISUALS.map((visual) => visual.id);

function safeStorage() {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    // Private mode can block storage; the store keeps bindings in memory.
  }
  return null;
}

export function memoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: (key) => { map.delete(key); },
  };
}

function clone(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

function sanitise(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const games = {};
  for (const [gameId, actions] of Object.entries(raw)) {
    if (!actions || typeof actions !== 'object' || Array.isArray(actions)) continue;
    const kept = {};
    for (const [actionId, binding] of Object.entries(actions)) {
      if (!binding || !Array.isArray(binding.codes)) continue;
      const codes = binding.codes.filter((code) => typeof code === 'string' && code).slice(0, 3);
      if (!codes.length) continue;
      kept[actionId] = { codes, tokens: codes.map(codeToToken) };
    }
    if (Object.keys(kept).length) games[gameId] = kept;
  }
  return games;
}

export class ControlProfileStore {
  constructor({ api = gamingApi } = {}) {
    this.api = api;
    this.profiles = new Map();
    this.listeners = new Set();
    this.status = {
      state: 'idle',
      message: '',
      errors: [],
      providers: [],
      updatedAt: null,
    };
    this.pending = null;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit() {
    for (const listener of [...this.listeners]) listener(this);
  }

  setProfiles(profiles = [], status = null) {
    this.profiles = new Map();
    for (const profile of profiles) {
      if (!profile) continue;
      const id = profile.id ?? profile.gameId;
      if (!id) continue;
      this.profiles.set(String(id), { ...profile, id: String(id) });
    }
    this.status = {
      state: this.profiles.size ? 'ready' : 'unavailable',
      message: this.profiles.size ? '' : UNAVAILABLE_MESSAGE,
      errors: [],
      providers: this.api?.health?.().providers ?? [],
      updatedAt: new Date().toISOString(),
      ...(status ?? {}),
    };
    this.emit();
    return this.games();
  }

  async refresh({ providerId = null, targets = undefined, force = false } = {}) {
    if (this.pending && !force) return this.pending;
    const list = targets === undefined ? allTargets() : (targets ?? []);
    this.status = { ...this.status, state: 'loading', message: 'Loading control profiles from connected providers…', errors: [] };
    this.emit();
    if (!list.length) {
      this.setProfiles([], { state: 'unavailable', message: UNAVAILABLE_MESSAGE });
      return [];
    }
    this.pending = (async () => {
      const profiles = [];
      const errors = [];
      const seen = new Set();
      await Promise.all(list.map(async (target) => {
        if (!target?.gameId || seen.has(String(target.gameId))) return;
        seen.add(String(target.gameId));
        try {
          const result = await this.api.controls(target.gameId, {
            providerId: target.providerId ?? providerId ?? undefined,
            force,
          });
          if (result?.available && result.data) profiles.push(result.data);
          else errors.push({ gameId: target.gameId, code: result?.code ?? 'UNAVAILABLE', message: result?.message ?? UNAVAILABLE_MESSAGE });
        } catch (error) {
          errors.push({ gameId: target.gameId, code: error?.code ?? 'API_ERROR', message: error?.message ?? UNAVAILABLE_MESSAGE });
        }
      }));
      this.pending = null;
      this.setProfiles(profiles, {
        state: profiles.length ? 'ready' : 'unavailable',
        message: profiles.length ? '' : UNAVAILABLE_MESSAGE,
        errors,
      });
      return this.games();
    })();
    return this.pending;
  }

  games() {
    return [...this.profiles.values()];
  }

  game(gameId) {
    return this.profiles.get(String(gameId)) ?? null;
  }

  has(gameId) {
    return this.profiles.has(String(gameId));
  }
}

// Keyboard/mouse bindings changed by the visitor in the X-Ray. They are kept
// in this browser only and never leave the device.
export class ControlBindings {
  constructor({ storage = safeStorage(), key = BINDINGS_KEY, profiles = controlProfiles } = {}) {
    this.storage = storage;
    this.key = key;
    this.profiles = profiles;
    this.data = this.read();
    this.listeners = new Set();
  }

  read() {
    try {
      const text = this.storage?.getItem?.(this.key);
      if (!text) return {};
      return sanitise(JSON.parse(text));
    } catch {
      return {};
    }
  }

  write() {
    try {
      this.storage?.setItem?.(this.key, JSON.stringify(this.data));
    } catch {
      // Ignore quota/private-mode errors; the in-memory copy remains valid.
    }
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit() {
    for (const listener of [...this.listeners]) listener(this);
  }

  snapshot() {
    return clone(this.data);
  }

  forGame(gameId) {
    return clone(this.data[gameId] ?? {});
  }

  customCount(gameId) {
    return Object.keys(this.data[gameId] ?? {}).length;
  }

  bind(gameId, actionId, codes) {
    if (!this.profiles.has(gameId)) return null;
    const list = (Array.isArray(codes) ? codes : [codes])
      .filter((code) => typeof code === 'string' && code)
      .slice(0, 3);
    if (!list.length) return null;
    const record = { codes: list, tokens: list.map(codeToToken) };
    this.data = {
      ...this.data,
      [gameId]: { ...(this.data[gameId] ?? {}), [actionId]: record },
    };
    this.write();
    this.emit();
    return clone(record);
  }

  reset(gameId, actionId) {
    if (!this.data[gameId]) return false;
    if (actionId == null) {
      const next = { ...this.data };
      delete next[gameId];
      this.data = next;
    } else {
      if (!this.data[gameId][actionId]) return false;
      const nextGame = { ...this.data[gameId] };
      delete nextGame[actionId];
      const next = { ...this.data };
      if (Object.keys(nextGame).length) next[gameId] = nextGame;
      else delete next[gameId];
      this.data = next;
    }
    this.write();
    this.emit();
    return true;
  }

  resetAll() {
    this.data = {};
    this.write();
    this.emit();
  }
}

export const controlProfiles = new ControlProfileStore();
export const controlBindings = new ControlBindings({ profiles: controlProfiles });

export const controlService = {
  visuals: INPUT_VISUALS,
  visual(visualId) {
    return visualById(visualId);
  },
  isVisualId(value) {
    return VISUAL_IDS.includes(value);
  },
  store: controlProfiles,
  setProfiles: (profiles, status) => controlProfiles.setProfiles(profiles, status),
  load: (options) => controlProfiles.refresh(options),
  status: () => ({ ...controlProfiles.status }),
  subscribe: (listener) => controlProfiles.subscribe(listener),
  games() {
    return controlProfiles.games();
  },
  game(gameId) {
    return controlProfiles.game(gameId);
  },
  support(gameId, visualId) {
    return deviceSupportForProfile(controlProfiles.game(gameId), visualId);
  },
  action(gameId, labelOrId) {
    return findAction(controlProfiles.game(gameId), labelOrId);
  },
  guidanceForStep(gameId, step, visualId, bindings = controlBindings.snapshot()) {
    return guidanceForStepProfile(controlProfiles.game(gameId), step, visualId, bindings);
  },
  guidanceForGame(gameId, visualId, bindings = controlBindings.snapshot()) {
    return guidanceForGameProfile(controlProfiles.game(gameId), visualId, bindings);
  },
  configuration(gameId, visualId, bindings = controlBindings.snapshot()) {
    return configurationLabelForProfile(controlProfiles.game(gameId), visualId, bindings);
  },
  labelGamepadTokens,
  statusLabel(status) {
    return statusLabelFor(status);
  },
  bindings: controlBindings,
};

export { INPUT_VISUALS, UNAVAILABLE_MESSAGE, UNAVAILABLE_SUPPORT, statusLabelFor };
