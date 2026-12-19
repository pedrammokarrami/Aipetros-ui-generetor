// Unified data schemas, normalisation helpers and safe response validation.
//
// Providers never return UI-shaped data directly. They return the entities
// below, and every entity is validated before the UI receives it. A missing
// category is represented explicitly as `available: false` with the canonical
// unavailable message instead of being replaced by invented content.

export const UNAVAILABLE_MESSAGE = 'Data currently unavailable from connected providers.';
export const UNVERIFIED_LABEL = 'Unverified provider data';

export function unavailable({
  category = null, gameId = null, providerId = null, code = 'UNAVAILABLE',
  message = UNAVAILABLE_MESSAGE, providers = [],
} = {}) {
  return {
    available: false,
    code,
    category,
    gameId,
    providerId,
    message,
    providers,
  };
}

export function isHttpUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

export function httpsUrl(value) {
  return isHttpUrl(value) ? value : null;
}

export function nonEmptyString(value, max = 2000) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.length > max ? `${trimmed.slice(0, max - 1)}…` : trimmed;
}

export function arrayOfStrings(value, max = 100) {
  if (!Array.isArray(value)) return [];
  return value.map((entry) => nonEmptyString(entry, 200)).filter(Boolean).slice(0, max);
}

export function sourceRecord({
  id, providerId, label, url, kind = 'API provider', licence = '', accessed = null,
  covers = '', note = '', verification = null,
}) {
  return {
    id: id ?? `${providerId}-source`,
    providerId: providerId ?? null,
    label: label ?? 'API provider',
    url: httpsUrl(url) ?? '',
    kind,
    licence,
    accessed: accessed ?? new Date().toISOString().slice(0, 10),
    covers,
    note,
    verification: verification ?? { status: 'provider', method: 'API response' },
  };
}

export function validateSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object') return ['source must be an object'];
  if (!nonEmptyString(source.label, 200)) errors.push('source label is required');
  if (!isHttpUrl(source.url)) errors.push('source url must be https');
  if (!nonEmptyString(source.kind, 80)) errors.push('source kind is required');
  return errors;
}

export function validateSourceList(list) {
  if (!Array.isArray(list)) return ['sources must be an array'];
  return list.flatMap((source, index) => validateSource(source).map((error) => `sources[${index}]: ${error}`));
}

export function validateVerification(value) {
  const errors = [];
  if (!value || typeof value !== 'object') return ['verification is required'];
  if (!nonEmptyString(value.status, 80)) errors.push('verification status is required');
  if (!nonEmptyString(value.method, 200)) errors.push('verification method is required');
  return errors;
}

export function validateGame(game) {
  const errors = [];
  if (!game || typeof game !== 'object') return ['game must be an object'];
  if (!nonEmptyString(game.providerId, 80)) errors.push('game providerId is required');
  if (!nonEmptyString(game.gameId, 100)) errors.push('game gameId is required');
  if (!nonEmptyString(game.name, 200)) errors.push('game name is required');
  if (!Array.isArray(game.platforms)) errors.push('game platforms must be an array');
  if (!game.controllerSupport || typeof game.controllerSupport !== 'object') errors.push('controllerSupport is required');
  errors.push(...validateSourceList(game.sources ?? []));
  return errors;
}

export function validateMediaItem(item) {
  const errors = [];
  if (!item || typeof item !== 'object') return ['media item must be an object'];
  for (const field of ['id', 'providerId', 'gameId', 'gameName', 'type', 'mediaClass', 'title', 'platform', 'attribution', 'licence']) {
    if (!nonEmptyString(item[field], 400)) errors.push(`${field} is required`);
  }
  if (!['screenshot', 'video', 'artwork', 'channel', 'news'].includes(item.type)) errors.push('type is not supported');
  if (!['gameplay-screenshot', 'gameplay-video', 'store-screenshot', 'official-promo', 'official-feature', 'official-artwork', 'news', 'channel'].includes(item.mediaClass)) {
    errors.push('mediaClass is not supported');
  }
  if (!isHttpUrl(item.pageUrl)) errors.push('pageUrl must be https');
  if (item.thumbnailUrl && !isHttpUrl(item.thumbnailUrl)) errors.push('thumbnailUrl must be https');
  if (item.imageUrl && !isHttpUrl(item.imageUrl)) errors.push('imageUrl must be https');
  if (item.videoUrl && !isHttpUrl(item.videoUrl)) errors.push('videoUrl must be https');
  errors.push(...validateVerification(item.verification));
  return errors;
}

export function validateMediaList(items) {
  if (!Array.isArray(items)) return ['media must be an array'];
  return items.flatMap((item, index) => validateMediaItem(item).map((error) => `media[${index}]: ${error}`));
}

export function validateGamepadTokens(tokens) {
  return Array.isArray(tokens) && tokens.every((token) => typeof token === 'string' && token.length > 0 && token.length <= 30);
}

function validateAction(action) {
  const errors = [];
  if (!action || typeof action !== 'object') return ['action must be an object'];
  if (!nonEmptyString(action.id, 80)) errors.push('action id is required');
  if (!nonEmptyString(action.label, 120)) errors.push('action label is required');
  if (action.pc) {
    if (!Array.isArray(action.pc.tokens) || !action.pc.tokens.length) errors.push(`${action.id}: pc tokens are required`);
    if (!Array.isArray(action.pc.codes)) errors.push(`${action.id}: pc codes must be an array`);
  }
  if (action.gamepad) {
    for (const key of ['xbox', 'playstation']) {
      if (!validateGamepadTokens(action.gamepad[key] ?? [])) errors.push(`${action.id}: gamepad ${key} tokens are invalid`);
    }
  }
  if (action.touch && !validateGamepadTokens(action.touch.tokens ?? [])) errors.push(`${action.id}: touch tokens are invalid`);
  return errors;
}

export function validateControlProfile(profile) {
  const errors = [];
  if (!profile || typeof profile !== 'object') return ['control profile must be an object'];
  for (const field of ['id', 'providerId', 'gameId', 'name', 'platform']) {
    if (!nonEmptyString(profile[field], 200)) errors.push(`${field} is required`);
  }
  if (!profile.deviceSupport || typeof profile.deviceSupport !== 'object') errors.push('deviceSupport is required');
  if (!Array.isArray(profile.actions)) errors.push('actions must be an array');
  else profile.actions.forEach((action) => errors.push(...validateAction(action)));
  errors.push(...validateSourceList(profile.sources ?? []));
  return errors;
}

export function validateControlList(list) {
  if (!Array.isArray(list)) return ['controls must be an array'];
  return list.flatMap((profile, index) => validateControlProfile(profile).map((error) => `controls[${index}]: ${error}`));
}

function validateStep(step) {
  const errors = [];
  if (!step || typeof step !== 'object') return ['step must be an object'];
  if (!nonEmptyString(step.id, 200)) errors.push('step id is required');
  if (!nonEmptyString(step.title, 2000)) errors.push(`step ${step.id ?? '?'}: title is required`);
  for (const field of ['objective', 'where', 'see', 'go', 'action', 'after', 'next', 'ifStuck', 'chapter', 'location']) {
    if (step[field] != null && typeof step[field] !== 'string') errors.push(`step ${step.id ?? '?'}: ${field} must be text`);
  }
  if (step.mistakes != null && !Array.isArray(step.mistakes)) errors.push(`step ${step.id ?? '?'}: mistakes must be an array`);
  if (step.alternatives != null && !Array.isArray(step.alternatives)) errors.push(`step ${step.id ?? '?'}: alternatives must be an array`);
  if (step.controls != null && !Array.isArray(step.controls)) errors.push(`step ${step.id ?? '?'}: controls must be an array`);
  return errors;
}

export function validateWalkthrough(walkthrough) {
  const errors = [];
  if (!walkthrough || typeof walkthrough !== 'object') return ['walkthrough must be an object'];
  for (const field of ['id', 'providerId', 'gameId', 'name']) {
    if (!nonEmptyString(walkthrough[field], 200)) errors.push(`${field} is required`);
  }
  if (!Array.isArray(walkthrough.steps)) errors.push('steps must be an array');
  else walkthrough.steps.forEach((step) => errors.push(...validateStep(step)));
  errors.push(...validateSourceList(walkthrough.sources ?? []));
  return errors;
}

export function validateWalkthroughList(list) {
  if (!Array.isArray(list)) return ['walkthroughs must be an array'];
  return list.flatMap((walkthrough, index) => validateWalkthrough(walkthrough).map((error) => `walkthroughs[${index}]: ${error}`));
}

export function validateLevel(level) {
  const errors = [];
  if (!level || typeof level !== 'object') return ['level must be an object'];
  for (const field of ['id', 'providerId', 'gameId']) {
    if (!nonEmptyString(level[field], 200)) errors.push(`${field} is required`);
  }
  if (!Array.isArray(level.rows) && !Array.isArray(level.board)) errors.push('rows or board is required');
  if (level.objective && typeof level.objective !== 'object') errors.push('objective must be an object');
  errors.push(...validateSourceList(level.sources ?? []));
  return errors;
}

export function validateLevelList(list) {
  if (!Array.isArray(list)) return ['levels must be an array'];
  return list.flatMap((level, index) => validateLevel(level).map((error) => `levels[${index}]: ${error}`));
}

export function validateWeaponIntel(intel) {
  const errors = [];
  if (!intel || typeof intel !== 'object') return ['weapon intel must be an object'];
  for (const field of ['providerId', 'gameId', 'name']) {
    if (!nonEmptyString(intel[field], 200)) errors.push(`${field} is required`);
  }
  if (!Array.isArray(intel.weapons)) errors.push('weapons must be an array');
  errors.push(...validateSourceList(intel.sources ?? []));
  return errors;
}

export function validateWeaponIntelList(list) {
  if (!Array.isArray(list)) return ['weapon intel must be an array'];
  return list.flatMap((intel, index) => validateWeaponIntel(intel).map((error) => `weaponIntel[${index}]: ${error}`));
}

export function validateTrainingProfile(profile) {
  const errors = [];
  if (!profile || typeof profile !== 'object') return ['training profile must be an object'];
  for (const field of ['providerId', 'gameId', 'name']) {
    if (!nonEmptyString(profile[field], 200)) errors.push(`${field} is required`);
  }
  if (!Number.isFinite(profile.yawDegreesPerCount) || profile.yawDegreesPerCount <= 0) {
    errors.push('yawDegreesPerCount must be a positive number supplied by the provider');
  }
  if (!Array.isArray(profile.domains)) errors.push('domains must be an array');
  if (!Array.isArray(profile.roles)) errors.push('roles must be an array');
  if (!Array.isArray(profile.drills)) errors.push('drills must be an array');
  if (!Array.isArray(profile.maps)) errors.push('maps must be an array');
  if (!Array.isArray(profile.videoSettings)) errors.push('videoSettings must be an array');
  if (!Array.isArray(profile.practiceConfig)) errors.push('practiceConfig must be an array');
  if (!profile.crosshairs || typeof profile.crosshairs !== 'object') errors.push('crosshairs must be an object');
  errors.push(...validateSourceList(profile.sources ?? []));
  return errors;
}

// ---- Normalisers for the raw Steam appdetails response --------------------

export function normaliseSteamPlatforms(raw) {
  if (!raw || typeof raw !== 'object') return [];
  return Object.entries(raw)
    .filter(([, enabled]) => Boolean(enabled))
    .map(([key]) => key);
}

export function normaliseSteamControllerSupport(data) {
  const categories = Array.isArray(data?.categories) ? data.categories : [];
  const names = categories
    .map((entry) => nonEmptyString(entry?.description, 120))
    .filter(Boolean);
  const controller = names.filter((name) => /controller/i.test(name));
  const support = controller.some((name) => /full/i.test(name));
  const partial = controller.some((name) => /partial/i.test(name));
  return {
    supported: support || partial,
    partial,
    categories: controller,
    evidence: categories.map((entry) => ({ id: entry?.id ?? null, description: entry?.description ?? '' })),
  };
}

export function normaliseSteamScreenshots(data, gameId, gameName, providerId = 'steam-store') {
  const list = Array.isArray(data?.screenshots) ? data.screenshots : [];
  const pageUrl = `https://store.steampowered.com/app/${encodeURIComponent(gameId)}/`;
  const sourceUrl = `https://store.steampowered.com/api/appdetails?appids=${encodeURIComponent(gameId)}`;
  const attribution = `${gameName} media served by the Steam store API. Linked from the provider; not redistributed.`;
  const checkedAt = new Date().toISOString();
  return list.map((shot, index) => ({
    id: `${providerId}-${gameId}-screenshot-${index + 1}`,
    providerId,
    gameId: String(gameId),
    gameName,
    type: 'screenshot',
    mediaClass: 'store-screenshot',
    title: `${gameName} — Steam store screenshot ${index + 1}`,
    platform: 'Steam',
    sourceId: `${providerId}-${gameId}`,
    sourceUrl,
    pageUrl,
    thumbnailUrl: httpsUrl(shot?.path_thumbnail),
    imageUrl: httpsUrl(shot?.path_full),
    videoUrl: null,
    resolution: null,
    mission: null,
    timestamp: null,
    gameplay: false,
    officialPromo: false,
    attribution,
    licence: 'All rights reserved. Linked from the provider; not redistributed.',
    redistribution: 'link-only',
    note: 'Store screenshot supplied by the provider. Not a mission screenshot.',
    verification: { status: 'provider', method: 'Steam appdetails API response', checkedAt },
  })).filter((item) => item.thumbnailUrl || item.imageUrl);
}

export function normaliseSteamMovies(data, gameId, gameName, providerId = 'steam-store') {
  const list = Array.isArray(data?.movies) ? data.movies : [];
  const pageUrl = `https://store.steampowered.com/app/${encodeURIComponent(gameId)}/`;
  const sourceUrl = `https://store.steampowered.com/api/appdetails?appids=${encodeURIComponent(gameId)}`;
  const attribution = `${gameName} trailer served by the Steam store API. Linked from the provider; not redistributed.`;
  const checkedAt = new Date().toISOString();
  return list.map((movie, index) => ({
    id: `${providerId}-${gameId}-movie-${movie?.id ?? index + 1}`,
    providerId,
    gameId: String(gameId),
    gameName,
    type: 'video',
    mediaClass: 'official-promo',
    title: nonEmptyString(movie?.name, 200) ?? `${gameName} — provider trailer ${index + 1}`,
    platform: 'Steam',
    sourceId: `${providerId}-${gameId}`,
    sourceUrl,
    pageUrl,
    thumbnailUrl: httpsUrl(movie?.thumbnail),
    imageUrl: null,
    videoUrl: httpsUrl(movie?.mp4?.max ?? movie?.mp4?.['480'] ?? movie?.hls_h264),
    hlsUrl: httpsUrl(movie?.hls_h264),
    resolution: null,
    mission: null,
    timestamp: null,
    gameplay: false,
    officialPromo: true,
    attribution,
    licence: 'All rights reserved. Linked from the provider; not redistributed.',
    redistribution: 'link-only',
    note: 'Provider trailer or promotional clip. Not raw gameplay.',
    verification: { status: 'provider', method: 'Steam appdetails API response', checkedAt },
  })).filter((item) => item.thumbnailUrl || item.videoUrl || item.hlsUrl);
}

export function validateSteamAppDetails(payload, appId) {
  const errors = [];
  if (!payload || typeof payload !== 'object') return ['Steam response must be an object'];
  const entry = payload[String(appId)];
  if (!entry || typeof entry !== 'object') return [`Steam response has no entry for ${appId}`];
  if (entry.success !== true) errors.push(`Steam reported success=${String(entry.success)}`);
  const data = entry.data;
  if (!data || typeof data !== 'object') errors.push('Steam response has no data object');
  else {
    if (!nonEmptyString(data.name, 300)) errors.push('Steam data.name is required');
    if (!Array.isArray(data.screenshots)) errors.push('Steam data.screenshots must be an array');
    if (!Array.isArray(data.movies)) errors.push('Steam data.movies must be an array');
  }
  return errors;
}

export function validateSteamSearch(payload) {
  const errors = [];
  if (!payload || typeof payload !== 'object') return ['Steam search response must be an object'];
  if (!Array.isArray(payload.items)) errors.push('Steam search items must be an array');
  return errors;
}

export function validateRawgGames(payload) {
  const errors = [];
  if (!payload || typeof payload !== 'object') return ['RAWG response must be an object'];
  if (!Array.isArray(payload.results)) errors.push('RAWG results must be an array');
  return errors;
}

export function validateRawgGame(payload) {
  const errors = [];
  if (!payload || typeof payload !== 'object') return ['RAWG game must be an object'];
  if (!nonEmptyString(payload.name, 300)) errors.push('RAWG game.name is required');
  return errors;
}
