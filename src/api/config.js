// API configuration for the gaming intelligence layer.
//
// Nothing in this module describes a game. Provider endpoints, optional proxy
// settings and tuning values come from the environment so production gaming
// knowledge is always fetched from an external source.
//
// Secrets: API_KEY is read only from a server/runtime process environment
// (never from import.meta.env), so a static browser build cannot bundle it.
// Browser deployments should call a same-origin proxy through API_BASE_URL and
// keep any provider secrets on that server.

function readRuntimeEnv(name) {
  if (typeof process !== 'undefined' && process?.env && name in process.env) {
    return process.env[name];
  }
  return undefined;
}

function readPublicEnv(name, fallback = '') {
  try {
    const vite = import.meta.env ?? {};
    if (vite[`VITE_${name}`] != null) return vite[`VITE_${name}`];
    if (vite[name] != null) return vite[name];
  } catch {
    // import.meta.env is not available outside a Vite build.
  }
  const runtime = readRuntimeEnv(name);
  return runtime ?? fallback;
}

function number(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function boolean(value, fallback = false) {
  if (value == null || value === '') return fallback;
  if (typeof value === 'boolean') return value;
  return /^(1|true|yes|on)$/i.test(String(value));
}

function trimSlash(value) {
  return String(value ?? '').trim().replace(/\/+$/, '');
}

function list(value, fallback = []) {
  const items = String(value ?? '').split(',').map((item) => item.trim()).filter(Boolean);
  return items.length ? items : [...fallback];
}

export function loadConfig(overrides = {}) {
  return {
    apiBaseUrl: trimSlash(overrides.apiBaseUrl ?? readPublicEnv('API_BASE_URL', '')),
    timeoutMs: Math.max(500, number(overrides.timeoutMs ?? readPublicEnv('API_TIMEOUT', '8000'), 8000)),
    cacheTtlMs: Math.max(0, number(overrides.cacheTtlMs ?? readPublicEnv('API_CACHE_TTL', '300000'), 300000)),
    providerPriority: list(overrides.providerPriority ?? readPublicEnv('API_PROVIDER_PRIORITY', ''), ['steam-store', 'rawg']),
    maxRetries: Math.max(0, Math.min(5, number(overrides.maxRetries ?? readPublicEnv('API_MAX_RETRIES', '2'), 2))),
    retryBaseMs: Math.max(50, number(overrides.retryBaseMs ?? readPublicEnv('API_RETRY_BASE_MS', '300'), 300)),
    maxRequestsPerMinute: Math.max(1, number(overrides.maxRequestsPerMinute ?? readPublicEnv('API_RATE_LIMIT', '60'), 60)),
    storage: overrides.storage ?? null,
    fetchImpl: overrides.fetchImpl ?? (typeof fetch === 'function' ? fetch.bind(globalThis) : null),
    now: overrides.now ?? (() => Date.now()),
    sleep: overrides.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms))),
    // Server-only secret. In a browser with no process env this is undefined.
    serverApiKey: readRuntimeEnv('API_KEY') ?? null,
    rawgApiKey: readRuntimeEnv('RAWG_API_KEY') ?? null,
    rawgBaseUrl: trimSlash(readRuntimeEnv('RAWG_API_BASE_URL') ?? 'https://api.rawg.io/api'),
    steamBaseUrl: trimSlash(readRuntimeEnv('STEAM_API_BASE_URL') ?? 'https://store.steampowered.com'),
  };
}

export const API_CONFIG = loadConfig();
