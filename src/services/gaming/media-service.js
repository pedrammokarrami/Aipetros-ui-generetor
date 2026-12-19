// API-backed media service for the reusable gallery.
//
// No screenshot, trailer, artwork or game name lives in this module. The
// provider adapter returns normalised link-only media and its attribution; if a
// provider does not supply media the service returns an explicit unavailable
// state and never substitutes artwork for gameplay.

import { gamingApi, UNAVAILABLE_MESSAGE, unavailable } from '../../api/gaming-service.js';
import { validateMediaItem } from '../../api/schemas.js';

function hslToHex(h, s, l) {
  const a = s * Math.min(l, 1 - l);
  const f = (n) => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

function identityFor(gameId, items = []) {
  const name = items.find((item) => item.gameName)?.gameName ?? `Game ${gameId}`;
  let hash = 0;
  for (const char of String(name)) hash = (hash * 31 + char.charCodeAt(0)) % 360;
  const hue = Math.abs(hash);
  const mark = String(name).split(/\s+/).filter(Boolean).slice(0, 3).map((part) => part[0]).join('').toUpperCase() || 'GM';
  return {
    gameId: String(gameId),
    name,
    mark,
    tagline: 'Media from connected API providers',
    palette: {
      bg: hslToHex((hue + 220) % 360, 0.35, 0.12),
      accent: hslToHex(hue, 0.7, 0.58),
      ink: hslToHex((hue + 180) % 360, 0.1, 0.95),
    },
  };
}

export function mediaSummary(items = []) {
  return {
    total: items.length,
    screenshots: items.filter((item) => item.type === 'screenshot').length,
    videos: items.filter((item) => item.type === 'video').length,
    artwork: items.filter((item) => item.type === 'artwork').length,
    officialPromo: items.filter((item) => item.mediaClass === 'official-promo' || item.mediaClass === 'official-feature').length,
    gameplay: items.filter((item) => item.mediaClass === 'gameplay-screenshot' || item.mediaClass === 'gameplay-video').length,
    providerVerified: items.filter((item) => item.verification?.status === 'provider').length,
    linkOnly: items.every((item) => item.redistribution === 'link-only'),
  };
}

export function mediaUnavailable(gameId, details = {}) {
  return {
    available: false,
    gameId: gameId == null ? null : String(gameId),
    label: 'Data currently unavailable from connected providers.',
    message: details.message ?? UNAVAILABLE_MESSAGE,
    items: [],
    identity: null,
    summary: mediaSummary([]),
    sources: details.sources ?? [],
    providers: details.providers ?? [],
    errors: details.errors ?? [],
    code: details.code ?? 'UNAVAILABLE',
    retrievedAt: new Date().toISOString(),
  };
}

export const mediaService = {
  async load(gameId, { providerId = null, force = false, signal = null } = {}) {
    if (gameId == null || String(gameId).trim() === '') {
      return mediaUnavailable(null, {
        code: 'NO_TARGET',
        message: 'No game target is configured for this module. Data currently unavailable from connected providers.',
      });
    }
    try {
      const result = await gamingApi.media(gameId, { providerId, force, signal });
      if (!result?.available) {
        return mediaUnavailable(gameId, result ?? {});
      }
      const items = (Array.isArray(result.data) ? result.data : [])
        .filter((item) => validateMediaItem(item).length === 0)
        .sort((a, b) => {
          const priority = { 'gameplay-screenshot': 0, 'gameplay-video': 1, 'official-promo': 2, 'official-feature': 3, 'store-screenshot': 4, 'official-artwork': 5, channel: 6, news: 7 };
          return (priority[a.mediaClass] ?? 9) - (priority[b.mediaClass] ?? 9);
        });
      return {
        available: true,
        gameId: String(gameId),
        providerId: result.providerId ?? providerId ?? null,
        items,
        identity: identityFor(gameId, items),
        summary: mediaSummary(items),
        sources: result.sources ?? [],
        providers: result.providers ?? [],
        errors: result.errors ?? [],
        message: items.length ? '' : 'The connected provider returned no media for this game.',
        retrievedAt: result.retrievedAt ?? new Date().toISOString(),
      };
    } catch (error) {
      return mediaUnavailable(gameId, {
        code: error?.code ?? 'API_ERROR',
        message: error?.message ?? UNAVAILABLE_MESSAGE,
      });
    }
  },

  // Compatibility helpers for callers that only need a summary.
  summary(gameId) {
    return mediaSummary([]);
  },
  unavailable(gameId, details = {}) {
    return mediaUnavailable(gameId, details);
  },
};

export { gamingApi, unavailable };
