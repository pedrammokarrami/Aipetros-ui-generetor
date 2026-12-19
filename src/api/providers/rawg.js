// RAWG video-games API provider adapter.
//
// Endpoints (documented in docs/gaming-api.md):
//   GET https://api.rawg.io/api/games?key=<key>&search=<q>&page_size=10
//   GET https://api.rawg.io/api/games/<id>?key=<key>
//
// RAWG supplies game identity, platforms, genres, stores and screenshots.
// It does not supply controller mappings, walkthrough steps or level boards.
// The key is read from the server/runtime environment. In a static browser
// build no key is present, so the provider reports missing credentials and is
// skipped; a proxy configured through API_BASE_URL can hold the key instead.

import {
  httpsUrl, nonEmptyString, sourceRecord, validateRawgGame, validateRawgGames,
} from '../schemas.js';

function trimSlash(value) {
  return String(value ?? '').replace(/\/+$/, '');
}

function apiBase(config) {
  if (config.apiBaseUrl) return `${trimSlash(config.apiBaseUrl)}/rawg`;
  return trimSlash(config.rawgBaseUrl);
}

function apiKey(config) {
  return config.rawgApiKey ?? config.serverApiKey ?? '';
}

function needsKey(config) {
  return !config.apiBaseUrl;
}

function gameFromRawg(raw, requestUrl, config) {
  const checkedAt = new Date().toISOString();
  const id = raw?.id;
  const name = nonEmptyString(raw?.name, 300);
  if (id == null || !name) return null;
  const source = sourceRecord({
    id: `rawg-${id}`,
    providerId: 'rawg',
    label: 'RAWG video-games API',
    url: requestUrl.split('?')[0],
    kind: 'third-party games API',
    licence: 'RAWG terms apply; media is linked from the provider and not redistributed.',
    covers: 'Game identity, platforms, genres, stores and provider screenshots.',
    verification: { status: 'provider', method: 'RAWG games API', checkedAt },
  });
  const game = {
    providerId: 'rawg',
    gameId: String(id),
    name,
    platforms: Array.isArray(raw.platforms)
      ? raw.platforms.map((entry) => nonEmptyString(entry?.platform?.name, 120)).filter(Boolean)
      : [],
    controllerSupport: null,
    genres: Array.isArray(raw.genres) ? raw.genres.map((entry) => nonEmptyString(entry?.name, 120)).filter(Boolean) : [],
    developers: Array.isArray(raw.developers) ? raw.developers.map((entry) => nonEmptyString(entry?.name, 120)).filter(Boolean) : [],
    publishers: Array.isArray(raw.publishers) ? raw.publishers.map((entry) => nonEmptyString(entry?.name, 120)).filter(Boolean) : [],
    releaseDate: nonEmptyString(raw.released, 80),
    shortDescription: nonEmptyString(raw.description_raw ?? raw.description, 4000),
    website: httpsUrl(raw.website),
    headerImage: httpsUrl(raw.background_image),
    sources: [source],
    retrievedAt: checkedAt,
  };
  const screenshots = Array.isArray(raw.short_screenshots) ? raw.short_screenshots : [];
  const media = screenshots
    .map((shot, index) => ({
      id: `rawg-${id}-screenshot-${index + 1}`,
      providerId: 'rawg',
      gameId: String(id),
      gameName: name,
      type: 'screenshot',
      mediaClass: 'store-screenshot',
      title: `${name} — provider screenshot ${index + 1}`,
      platform: 'RAWG',
      sourceId: `rawg-${id}`,
      sourceUrl: requestUrl.split('?')[0],
      pageUrl: httpsUrl(raw?.website) ?? `https://rawg.io/games/${encodeURIComponent(String(raw?.slug ?? id))}`,
      thumbnailUrl: httpsUrl(shot?.image),
      imageUrl: httpsUrl(shot?.image),
      videoUrl: null,
      resolution: null,
      mission: null,
      timestamp: null,
      gameplay: false,
      officialPromo: false,
      attribution: `${name} media supplied by RAWG. Linked from the provider; not redistributed.`,
      licence: 'Provider terms apply. Linked, not redistributed.',
      redistribution: 'link-only',
      note: 'Provider screenshot. RAWG does not classify this image as gameplay or store art.',
      verification: { status: 'provider', method: 'RAWG games API', checkedAt },
    }))
    .filter((item) => item.thumbnailUrl || item.imageUrl);
  return { game, media, sources: [source], controlSupport: null, retrievedAt: checkedAt };
}

export function createRawgProvider({ config = null } = {}) {
  const provider = {
    id: 'rawg',
    label: 'RAWG video-games API',
    priority: 2,
    categories: ['search', 'game', 'media'],
    requiresKey: true,
    isConfigured(cfg) {
      const active = cfg ?? config;
      if (!active) return false;
      return Boolean(apiKey(active) || active.apiBaseUrl);
    },
    source: sourceRecord({
      id: 'rawg',
      providerId: 'rawg',
      label: 'RAWG video-games API',
      url: 'https://api.rawg.io/docs/',
      kind: 'third-party games API',
      licence: 'RAWG terms apply; linked, not redistributed.',
      covers: 'Game identity, platforms, genres, stores and provider screenshots.',
      verification: { status: 'provider', method: 'RAWG games API' },
    }),
  };

  function withKey(config, url) {
    if (!needsKey(config)) return url;
    const key = apiKey(config);
    if (!key) return null;
    return `${url}${url.includes('?') ? '&' : '?'}key=${encodeURIComponent(key)}`;
  }

  provider.fetchGame = async (params, ctx) => {
    const cfg = ctx?.config ?? config;
    const id = String(params?.gameId ?? params?.appId ?? '').trim();
    if (!id) return null;
    const baseUrl = `${apiBase(cfg)}/games/${encodeURIComponent(id)}`;
    const url = withKey(cfg, baseUrl);
    if (!url) return null;
    const response = await ctx.requestManager.requestJson('rawg', url, {
      validator: validateRawgGame,
      providerLabel: 'RAWG video-games API',
      signal: ctx?.signal ?? null,
    });
    const bundle = gameFromRawg(response.data, url, cfg);
    return bundle ? { ...bundle, retrievedAt: new Date().toISOString() } : null;
  };

  provider.fetchMedia = async (params, ctx) => {
    const bundle = await provider.fetchGame(params, ctx);
    if (!bundle) return null;
    return {
      available: true,
      data: bundle.media,
      sources: bundle.sources,
      retrievedAt: bundle.retrievedAt,
    };
  };

  provider.searchGames = async (params, ctx) => {
    const cfg = ctx?.config ?? config;
    const query = String(params?.query ?? '').trim();
    if (!query) return [];
    const limit = Math.max(1, Math.min(40, Number(params?.limit) || 10));
    const baseUrl = `${apiBase(cfg)}/games?search=${encodeURIComponent(query)}&page_size=${limit}`;
    const url = withKey(cfg, baseUrl);
    if (!url) return [];
    const response = await ctx.requestManager.requestJson('rawg', url, {
      validator: validateRawgGames,
      providerLabel: 'RAWG video-games API',
      signal: ctx?.signal ?? null,
    });
    const items = Array.isArray(response.data?.results) ? response.data.results : [];
    return items.map((raw) => {
      const bundle = gameFromRawg(raw, url, cfg);
      return bundle?.game ?? null;
    }).filter(Boolean);
  };

  return provider;
}
