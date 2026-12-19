// High-level gaming data API used by services and UI.
//
// Every query goes through the provider registry. If no provider supplies a
// category the result is an explicit `{ available: false, message }` record;
// there is no hardcoded fallback and no fabricated success.

import { loadConfig } from './config.js';
import { TtlCache } from './cache.js';
import { createRequestManager } from './request-manager.js';
import { ProviderRegistry } from './provider-registry.js';
import { createDefaultProviders } from './providers/index.js';
import { UNAVAILABLE_MESSAGE, unavailable } from './schemas.js';

function dedupeSources(sources = []) {
  const seen = new Set();
  const result = [];
  for (const source of sources) {
    if (!source?.url || seen.has(source.url)) continue;
    seen.add(source.url);
    result.push(source);
  }
  return result;
}

export class GamingApi {
  constructor({
    config = loadConfig(),
    cache = null,
    requestManager = null,
    providers = null,
    registry = null,
  } = {}) {
    this.config = config;
    this.cache = cache ?? new TtlCache({ ttlMs: config.cacheTtlMs, storage: config.storage, now: config.now });
    this.requestManager = requestManager ?? createRequestManager({ config, cache: this.cache });
    const list = providers ?? createDefaultProviders({ config });
    this.registry = registry ?? new ProviderRegistry({
      providers: list,
      priority: config.providerPriority,
      requestManager: this.requestManager,
      config,
      now: config.now,
    });
  }

  registerProvider(provider) {
    return this.registry.register(provider);
  }

  unregisterProvider(providerId) {
    return this.registry.unregister(providerId);
  }

  providers() {
    return this.registry.list();
  }

  health() {
    return this.registry.health();
  }

  async searchGames(query, options = {}) {
    return this.registry.searchGames(query, options);
  }

  async game(gameId, options = {}) {
    return this.registry.getGame(gameId, options);
  }

  async media(gameId, options = {}) {
    return this.registry.getMedia(gameId, options);
  }

  async controls(gameId, options = {}) {
    return this.registry.getControls(gameId, options);
  }

  async walkthroughs(gameId, options = {}) {
    return this.registry.getWalkthroughs(gameId, options);
  }

  async levels(gameId, options = {}) {
    return this.registry.getLevels(gameId, options);
  }

  async training(gameId, options = {}) {
    return this.registry.getTraining(gameId, options);
  }

  async weapons(gameId, options = {}) {
    return this.registry.getWeapons(gameId, options);
  }

  async bundle(gameId, options = {}) {
    const [game, media, controls, walkthroughs, levels, training, weapons] = await Promise.all([
      this.game(gameId, options),
      this.media(gameId, options),
      this.controls(gameId, options),
      this.walkthroughs(gameId, options),
      this.levels(gameId, options),
      this.training(gameId, options),
      this.weapons(gameId, options),
    ]);
    const sourceMap = [
      ...(game.sources ?? []),
      ...(game.data?.sources ?? []),
      ...(media.sources ?? []),
      ...(controls.sources ?? []),
      ...(walkthroughs.sources ?? []),
      ...(levels.sources ?? []),
      ...(training.sources ?? []),
      ...(weapons.sources ?? []),
    ];
    return {
      gameId: String(gameId),
      available: Boolean(game.available || media.available || controls.available || walkthroughs.available || levels.available || training.available || weapons.available),
      game,
      media,
      controls,
      walkthroughs,
      levels,
      training,
      weapons,
      sources: dedupeSources(sourceMap),
      providers: this.registry.providerStatuses(),
      retrievedAt: new Date(this.config.now()).toISOString(),
    };
  }
}

export function createGamingApi(options = {}) {
  return new GamingApi(options);
}

export const gamingApi = createGamingApi();

export { UNAVAILABLE_MESSAGE, unavailable };
