// Provider-independent registry and request routing.
//
// A provider is a small adapter with an id, a priority and a list of data
// categories it can supply. The UI never imports a provider directly: it asks the
// registry for a category and the registry chooses providers by configured
// priority, falls back on failure and returns an explicit unavailable record when
// no provider supplied the category.

import { GamingApiError, ProviderUnavailableError } from './errors.js';
import { UNAVAILABLE_MESSAGE, unavailable } from './schemas.js';

export const CATEGORIES = ['game', 'media', 'controls', 'walkthrough', 'levels', 'training', 'weapons'];

const METHOD_FOR_CATEGORY = {
  game: 'fetchGame',
  media: 'fetchMedia',
  controls: 'fetchControls',
  walkthrough: 'fetchWalkthrough',
  levels: 'fetchLevels',
  training: 'fetchTraining',
  weapons: 'fetchWeapons',
};

function normaliseProviderResult(category, raw) {
  if (!raw) return null;
  if (raw.available === false) return null;
  if (category === 'game') {
    if (raw.game) return { ...raw, data: raw.game };
    return raw.gameId ? { data: raw } : null;
  }
  if (Array.isArray(raw)) return { data: raw, sources: [] };
  if (raw.available === true && ('data' in raw)) return raw;
  if (raw && typeof raw === 'object') return { data: raw, sources: raw.sources ?? [] };
  return null;
}

export class ProviderRegistry {
  constructor({ providers = [], priority = [], requestManager, config, now = () => Date.now() } = {}) {
    this.providers = new Map();
    this.priority = Array.isArray(priority) ? priority : [];
    this.requestManager = requestManager;
    this.config = config;
    this.now = now;
    this.events = [];
    for (const provider of providers) this.register(provider);
  }

  register(provider) {
    if (!provider || typeof provider.id !== 'string' || !provider.id) {
      throw new Error('A provider needs a string id.');
    }
    this.providers.set(provider.id, provider);
    return provider;
  }

  unregister(providerId) {
    return this.providers.delete(providerId);
  }

  get(providerId) {
    return this.providers.get(providerId) ?? null;
  }

  list() {
    return [...this.providers.values()];
  }

  ordered() {
    const rank = new Map(this.priority.map((id, index) => [id, index]));
    return [...this.providers.values()].sort((a, b) => {
      const left = rank.has(a.id) ? rank.get(a.id) : 1000 + (a.priority ?? 100);
      const right = rank.has(b.id) ? rank.get(b.id) : 1000 + (b.priority ?? 100);
      return left - right;
    });
  }

  providersFor(category) {
    return this.ordered().filter((provider) => (provider.categories ?? []).includes(category));
  }

  providerStatuses(category = null) {
    return this.ordered().map((provider) => ({
      id: provider.id,
      label: provider.label ?? provider.id,
      categories: [...(provider.categories ?? [])],
      supportsCategory: category ? (provider.categories ?? []).includes(category) : null,
      configured: typeof provider.isConfigured === 'function'
        ? Boolean(provider.isConfigured(this.config))
        : provider.requiresKey !== true,
      requiresKey: Boolean(provider.requiresKey),
      health: this.requestManager?.providerHealth(provider.id) ?? null,
    }));
  }

  health() {
    return {
      providers: this.providerStatuses(),
      requestHealth: this.requestManager?.healthSnapshot?.() ?? [],
      checkedAt: this.now(),
    };
  }

  async query(category, params = {}, options = {}) {
    const providerFilter = options.providerId ?? null;
    const candidates = this.providersFor(category).filter((provider) => !providerFilter || provider.id === providerFilter);
    const errors = [];
    const statuses = [];
    if (!candidates.length) {
      return {
        ...unavailable({
          category,
          gameId: params.gameId ?? params.appId ?? null,
          code: 'NO_PROVIDER',
          providers: this.providerStatuses(category),
        }),
        errors,
        statuses,
      };
    }
    for (const provider of candidates) {
      const configured = typeof provider.isConfigured === 'function'
        ? Boolean(provider.isConfigured(this.config))
        : provider.requiresKey !== true;
      if (!configured) {
        statuses.push({ providerId: provider.id, status: 'missing-credentials' });
        errors.push({
          providerId: provider.id,
          code: 'MISSING_CREDENTIALS',
          message: `${provider.label ?? provider.id} requires credentials that are not configured.`,
        });
        continue;
      }
      const method = METHOD_FOR_CATEGORY[category];
      const fn = provider[method];
      if (typeof fn !== 'function') {
        statuses.push({ providerId: provider.id, status: 'unsupported' });
        continue;
      }
      try {
        const raw = await fn.call(provider, params, {
          requestManager: this.requestManager,
          config: this.config,
          signal: options.signal,
          providerId: provider.id,
        });
        const result = normaliseProviderResult(category, raw);
        if (result) {
          const data = result.data ?? result.game ?? null;
          const available = {
            available: true,
            category,
            providerId: provider.id,
            providerLabel: provider.label ?? provider.id,
            data,
            sources: result.sources ?? provider.sources ?? [],
            game: category === 'game' ? data : result.game ?? null,
            media: result.media ?? null,
            controlSupport: result.controlSupport ?? null,
            cached: Boolean(result.cached),
            retrievedAt: result.retrievedAt ?? new Date(this.now()).toISOString(),
          };
          this.events.push({ at: this.now(), category, providerId: provider.id, status: 'ok' });
          if (this.events.length > 50) this.events.shift();
          return { ...available, errors, statuses };
        }
        statuses.push({ providerId: provider.id, status: 'no-data' });
      } catch (error) {
        const apiError = error instanceof GamingApiError
          ? error
          : new GamingApiError(error?.message ?? 'Provider request failed.', { provider: provider.id });
        statuses.push({ providerId: provider.id, status: apiError.code });
        errors.push({
          providerId: provider.id,
          code: apiError.code,
          status: apiError.status ?? null,
          message: apiError.message,
        });
        this.events.push({ at: this.now(), category, providerId: provider.id, status: apiError.code });
        if (this.events.length > 50) this.events.shift();
      }
    }
    return {
      ...unavailable({
        category,
        gameId: params.gameId ?? params.appId ?? null,
        providerId: providerFilter,
        code: 'UNAVAILABLE',
        providers: this.providerStatuses(category),
      }),
      errors,
      statuses,
    };
  }

  async searchGames(query, options = {}) {
    const providers = this.providersFor('search').filter((provider) => !options.providerId || provider.id === options.providerId);
    const errors = [];
    for (const provider of providers) {
      const configured = typeof provider.isConfigured === 'function'
        ? Boolean(provider.isConfigured(this.config))
        : provider.requiresKey !== true;
      if (!configured) {
        errors.push({ providerId: provider.id, code: 'MISSING_CREDENTIALS' });
        continue;
      }
      if (typeof provider.searchGames !== 'function') continue;
      try {
        const results = await provider.searchGames({ query, limit: options.limit ?? 10 }, {
          requestManager: this.requestManager, config: this.config, signal: options.signal,
        });
        if (Array.isArray(results)) {
          return {
            available: true,
            category: 'search',
            providerId: provider.id,
            providerLabel: provider.label ?? provider.id,
            data: results,
            game: null,
            sources: provider.sources ?? [],
            errors,
            statuses: [],
            retrievedAt: new Date(this.now()).toISOString(),
          };
        }
      } catch (error) {
        const apiError = error instanceof GamingApiError
          ? error
          : new GamingApiError(error?.message ?? 'Provider search failed.', { provider: provider.id });
        errors.push({ providerId: provider.id, code: apiError.code, message: apiError.message });
      }
    }
    return { ...unavailable({ category: 'search', code: providers.length ? 'UNAVAILABLE' : 'NO_PROVIDER', providers: this.providerStatuses('search') }), data: [], errors, statuses: [] };
  }

  async getGame(gameId, options = {}) {
    return this.query('game', { ...options, gameId: String(gameId) }, options);
  }

  async getMedia(gameId, options = {}) {
    return this.query('media', { ...options, gameId: String(gameId) }, options);
  }

  async getControls(gameId, options = {}) {
    return this.query('controls', { ...options, gameId: String(gameId) }, options);
  }

  async getWalkthroughs(gameId, options = {}) {
    return this.query('walkthrough', { ...options, gameId: String(gameId) }, options);
  }

  async getLevels(gameId, options = {}) {
    return this.query('levels', { ...options, gameId: String(gameId) }, options);
  }

  async getTraining(gameId, options = {}) {
    return this.query('training', { ...options, gameId: String(gameId) }, options);
  }

  async getWeapons(gameId, options = {}) {
    return this.query('weapons', { ...options, gameId: String(gameId) }, options);
  }
}

export { UNAVAILABLE_MESSAGE };
