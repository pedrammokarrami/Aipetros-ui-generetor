// API-backed walkthrough service.
//
// Missions, objectives, steps, locations, controls, mistakes and media references
// are supplied by connected providers. The service groups missions by game and
// exposes an explicit unavailable state when no provider supplies walkthrough
// data.

import { gamingApi } from '../../api/gaming-service.js';
import { UNAVAILABLE_MESSAGE, validateWalkthrough } from '../../api/schemas.js';
import { targetFor } from '../../api/targets.js';

function emptyStatus() {
  return { state: 'idle', message: '', errors: [], providers: [], updatedAt: null };
}

function dedupeSources(sources = []) {
  const seen = new Set();
  return sources.filter((source) => {
    if (!source?.url || seen.has(source.url)) return false;
    seen.add(source.url);
    return true;
  });
}

export class WalkthroughStore {
  constructor({ api = gamingApi } = {}) {
    this.api = api;
    this.gamesList = [];
    this.listeners = new Set();
    this.status = emptyStatus();
    this.pending = null;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit() {
    for (const listener of [...this.listeners]) listener(this);
  }

  setMissions(missions = [], status = null) {
    const games = new Map();
    for (const mission of missions) {
      if (!mission || validateWalkthrough(mission).length) continue;
      const gameId = String(mission.gameId);
      if (!games.has(gameId)) {
        games.set(gameId, {
          id: gameId,
          name: mission.gameName ?? mission.gameTitle ?? gameId,
          edition: mission.gameEdition ?? 'Provider data',
          genre: mission.genre ?? '',
          platform: mission.platform ?? '',
          verified: Boolean(mission.verified),
          sources: [],
          note: mission.gameNote ?? '',
          missions: [],
        });
      }
      const game = games.get(gameId);
      game.missions.push(mission);
      game.sources = dedupeSources([...game.sources, ...(mission.sources ?? [])]);
      game.verified = game.verified && mission.verified !== false;
    }
    this.gamesList = [...games.values()];
    this.status = {
      state: this.gamesList.length ? 'ready' : 'unavailable',
      message: this.gamesList.length ? '' : UNAVAILABLE_MESSAGE,
      errors: [],
      providers: [],
      updatedAt: new Date().toISOString(),
      ...(status ?? {}),
    };
    this.emit();
    return this.gamesList;
  }

  async load({ providerId = null, target = undefined, force = false } = {}) {
    if (this.pending && !force) return this.pending;
    const selected = target === undefined ? targetFor('walkthrough') : target;
    if (!selected?.gameId) {
      this.setMissions([], { state: 'unavailable', message: UNAVAILABLE_MESSAGE, code: 'NO_TARGET' });
      return this.gamesList;
    }
    this.status = { ...this.status, state: 'loading', message: 'Loading walkthroughs from connected providers…', errors: [] };
    this.emit();
    this.pending = (async () => {
      try {
        const result = await this.api.walkthroughs(selected.gameId, {
          providerId: selected.providerId ?? providerId ?? undefined, force,
        });
        this.pending = null;
        if (result?.available && Array.isArray(result.data)) {
          return this.setMissions(result.data, { providers: result.providers ?? [] });
        }
        return this.setMissions([], {
          state: 'unavailable', message: result?.message ?? UNAVAILABLE_MESSAGE,
          errors: result?.errors ?? [], providers: result?.providers ?? [],
        });
      } catch (error) {
        this.pending = null;
        return this.setMissions([], {
          state: 'unavailable', message: error?.message ?? UNAVAILABLE_MESSAGE,
          errors: [{ code: error?.code ?? 'API_ERROR', message: error?.message ?? UNAVAILABLE_MESSAGE }],
        });
      }
    })();
    return this.pending;
  }

  games() {
    return this.gamesList;
  }

  search(query) {
    const term = String(query ?? '').trim().toLowerCase();
    if (!term) return this.gamesList;
    return this.gamesList.filter((game) => `${game.name} ${game.genre} ${game.edition} ${game.missions.map((mission) => `${mission.name} ${mission.chapter}`).join(' ')}`.toLowerCase().includes(term));
  }

  game(id) {
    return this.gamesList.find((game) => game.id === String(id)) ?? null;
  }

  mission(gameId, missionId) {
    const game = this.game(gameId);
    return game?.missions.find((mission) => mission.id === missionId) ?? null;
  }

  sources(game) {
    return game?.sources ?? [];
  }

  missionSources(mission) {
    return mission?.sources ?? [];
  }

  stepMedia(step) {
    return {
      media: step?.media ?? null,
      videoRef: step?.videoRef ?? null,
    };
  }

  verifiedProgress(game) {
    const total = (game?.missions ?? []).length;
    const verified = (game?.missions ?? []).filter((mission) => mission.verified).length;
    return { total, verified };
  }
}

export const walkthroughStore = new WalkthroughStore();

export const walkthroughService = {
  load: (options) => walkthroughStore.load(options),
  subscribe: (listener) => walkthroughStore.subscribe(listener),
  status: () => ({ ...walkthroughStore.status }),
  games: () => walkthroughStore.games(),
  search: (query) => walkthroughStore.search(query),
  game: (id) => walkthroughStore.game(id),
  mission: (gameId, missionId) => walkthroughStore.mission(gameId, missionId),
  sources: (game) => walkthroughStore.sources(game),
  missionSources: (mission) => walkthroughStore.missionSources(mission),
  stepMedia: (step) => walkthroughStore.stepMedia(step),
  verifiedProgress: (game) => walkthroughStore.verifiedProgress(game),
};
