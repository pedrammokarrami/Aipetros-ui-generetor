// Steam Store API provider adapter (no credentials required).
//
// Endpoints used (documented in docs/gaming-api.md):
//   GET https://store.steampowered.com/api/appdetails?appids=<id>&l=english
//   GET https://store.steampowered.com/api/storesearch/?term=<q>&cc=us&l=en
//
// The API supplies game identity, platforms, controller-support categories,
// screenshots and trailers. It does NOT supply missions, walkthrough steps,
// level boards, button bindings or weapon stats — those categories stay
// unavailable unless another provider supplies them.

import {
  normaliseSteamControllerSupport, normaliseSteamMovies, normaliseSteamPlatforms,
  normaliseSteamScreenshots, sourceRecord, validateSteamAppDetails, validateSteamSearch,
  nonEmptyString, httpsUrl,
} from '../schemas.js';

function trimSlash(value) {
  return String(value ?? '').replace(/\/+$/, '');
}

function endpointBase(config) {
  if (config.apiBaseUrl) return `${trimSlash(config.apiBaseUrl)}/steam/appdetails`;
  return `${trimSlash(config.steamBaseUrl)}/api/appdetails`;
}

function searchBase(config) {
  if (config.apiBaseUrl) return `${trimSlash(config.apiBaseUrl)}/steam/storesearch`;
  return `${trimSlash(config.steamBaseUrl)}/api/storesearch`;
}

export function createSteamStoreProvider({ config = null, fetchImpl = null } = {}) {
  const provider = {
    id: 'steam-store',
    label: 'Steam Store API',
    priority: 1,
    categories: ['game', 'media', 'search'],
    requiresKey: false,
    isConfigured: () => true,
    source: sourceRecord({
      id: 'steam-store',
      providerId: 'steam-store',
      label: 'Steam Store API',
      url: 'https://store.steampowered.com/api/appdetails',
      kind: 'official store API',
      licence: 'Steam store data; media is linked from the provider and not redistributed.',
      covers: 'Game identity, platform list, controller-support categories, screenshots and trailers.',
      verification: { status: 'provider', method: 'Steam appdetails API' },
    }),
    endpointBase,
    searchBase,
  };

  function ctxConfig(ctx) {
    return ctx?.config ?? config;
  }

  async function rawAppDetails(appId, ctx) {
    const cfg = ctxConfig(ctx);
    if (!cfg?.requestManager && !ctx?.requestManager) {
      throw new Error('Steam Store provider needs a request manager.');
    }
    const manager = ctx?.requestManager ?? cfg.requestManager;
    const id = String(appId ?? '').trim();
    if (!/^\d+$/.test(id)) {
      return { unavailable: true, message: 'A numeric Steam app id is required.' };
    }
    const url = `${endpointBase(cfg)}?appids=${encodeURIComponent(id)}&l=english`;
    const response = await manager.requestJson('steam-store', url, {
      validator: (payload) => validateSteamAppDetails(payload, id),
      providerLabel: 'Steam Store API',
      signal: ctx?.signal ?? null,
    });
    return { ...response, appId: id, data: response.data[id].data, url };
  }

  function buildBundle(appId, data, requestUrl) {
    const checkedAt = new Date().toISOString();
    const name = nonEmptyString(data.name, 300) ?? `Steam app ${appId}`;
    const source = sourceRecord({
      id: `steam-store-${appId}`,
      providerId: 'steam-store',
      label: 'Steam Store API',
      url: requestUrl,
      kind: 'official store API',
      licence: 'Steam store data; media is linked from the provider and not redistributed.',
      covers: 'Game identity, platforms, controller-support categories, screenshots and trailers.',
      verification: { status: 'provider', method: 'Steam appdetails API', checkedAt },
    });
    const game = {
      providerId: 'steam-store',
      gameId: String(appId),
      name,
      platforms: normaliseSteamPlatforms(data.platforms),
      controllerSupport: normaliseSteamControllerSupport(data),
      genres: Array.isArray(data.genres)
        ? data.genres.map((genre) => nonEmptyString(genre?.description, 120)).filter(Boolean)
        : [],
      developers: Array.isArray(data.developers) ? data.developers.filter((item) => typeof item === 'string') : [],
      publishers: Array.isArray(data.publishers) ? data.publishers.filter((item) => typeof item === 'string') : [],
      releaseDate: nonEmptyString(data.release_date?.date, 120),
      shortDescription: nonEmptyString(data.short_description, 4000),
      website: httpsUrl(data.website),
      headerImage: httpsUrl(data.header_image),
      sources: [source],
      retrievedAt: checkedAt,
    };
    const media = [
      ...normaliseSteamScreenshots(data, String(appId), name),
      ...normaliseSteamMovies(data, String(appId), name),
    ];
    return { game, media, sources: [source], controlSupport: game.controllerSupport, retrievedAt: checkedAt };
  }

  provider.fetchGame = async (params, ctx) => {
    const request = await rawAppDetails(params.gameId ?? params.appId, ctx);
    if (request.unavailable) return null;
    return buildBundle(request.appId, request.data, request.url);
  };

  provider.fetchMedia = async (params, ctx) => {
    const request = await rawAppDetails(params.gameId ?? params.appId, ctx);
    if (request.unavailable) return null;
    const bundle = buildBundle(request.appId, request.data, request.url);
    return {
      available: true,
      data: bundle.media,
      sources: bundle.sources,
      retrievedAt: bundle.retrievedAt,
    };
  };

  provider.searchGames = async (params, ctx) => {
    const cfg = ctxConfig(ctx);
    const manager = ctx?.requestManager;
    const term = String(params?.query ?? '').trim();
    if (!term) return [];
    const url = `${searchBase(cfg)}?term=${encodeURIComponent(term)}&cc=us&l=en`;
    const response = await manager.requestJson('steam-store', url, {
      validator: validateSteamSearch,
      providerLabel: 'Steam Store API',
      signal: ctx?.signal ?? null,
    });
    const items = Array.isArray(response.data?.items) ? response.data.items : [];
    const checkedAt = new Date().toISOString();
    const source = sourceRecord({
      id: 'steam-store-search',
      providerId: 'steam-store',
      label: 'Steam Store search API',
      url,
      kind: 'official store API',
      licence: 'Steam store data; linked, not redistributed.',
      covers: 'Game names, app ids and store thumbnails.',
      verification: { status: 'provider', method: 'Steam storesearch API', checkedAt },
    });
    return items
      .map((item) => {
        const id = item?.id ?? item?.appid;
        const name = nonEmptyString(item?.name, 300);
        if (id == null || !name) return null;
        return {
          providerId: 'steam-store',
          gameId: String(id),
          name,
          platforms: [],
          controllerSupport: null,
          genres: [],
          developers: [],
          publishers: [],
          releaseDate: null,
          shortDescription: null,
          website: null,
          headerImage: httpsUrl(item?.tiny_image),
          sources: [source],
          retrievedAt: checkedAt,
          searchOnly: true,
        };
      })
      .filter(Boolean)
      .slice(0, Math.max(1, Math.min(50, Number(params?.limit) || 10)));
  };

  return provider;
}
