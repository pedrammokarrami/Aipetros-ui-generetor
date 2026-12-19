// Shared request manager: timeout, retry, rate limiting, caching, validation
// and provider health. Provider adapters call this instead of calling fetch
// directly, so replacing a provider never changes the request policy.

import {
  GamingApiError, NetworkError, ProviderUnavailableError, RateLimitError, TimeoutError, ValidationError,
} from './errors.js';

function parseRetryAfter(value) {
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : null;
}

function sleepSafe(sleep, ms) {
  return typeof sleep === 'function' ? sleep(ms) : new Promise((resolve) => setTimeout(resolve, ms));
}

export class RequestManager {
  constructor({ config, cache, fetchImpl = null, sleep = null, now = null } = {}) {
    this.config = config;
    this.cache = cache;
    this.fetchImpl = fetchImpl ?? config?.fetchImpl ?? (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
    this.sleep = sleep ?? config?.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
    this.now = now ?? config?.now ?? (() => Date.now());
    this.health = new Map();
    this.limits = new Map();
  }

  providerHealth(providerId) {
    if (!this.health.has(providerId)) {
      this.health.set(providerId, {
        providerId,
        status: 'unknown',
        attempts: 0,
        successes: 0,
        failures: 0,
        rateLimited: 0,
        lastError: null,
        lastCheckedAt: null,
        lastSuccessAt: null,
        lastLatencyMs: null,
        misses: 0,
        hits: 0,
      });
    }
    return this.health.get(providerId);
  }

  healthSnapshot() {
    return [...this.health.values()].map((entry) => ({ ...entry }));
  }

  resetHealth() {
    this.health.clear();
    this.limits.clear();
  }

  waitTime(providerId) {
    const limit = this.limits.get(providerId);
    if (!limit?.timestamps) return 0;
    const windowMs = 60000;
    const cutoff = this.now() - windowMs;
    limit.timestamps = limit.timestamps.filter((time) => time > cutoff);
    const max = this.config.maxRequestsPerMinute ?? 60;
    if (limit.timestamps.length < max) return 0;
    return Math.max(0, limit.timestamps[0] + windowMs - this.now());
  }

  noteRequest(providerId) {
    const limit = this.limits.get(providerId) ?? { timestamps: [] };
    limit.timestamps.push(this.now());
    this.limits.set(providerId, limit);
  }

  async requestJson(providerId, url, {
    validator = null, headers = {}, cacheKey = null, ttlMs = null, providerLabel = providerId, signal = null,
  } = {}) {
    if (!url) throw new ProviderUnavailableError('No endpoint is configured for this provider.', { provider: providerId });
    if (typeof this.fetchImpl !== 'function') {
      throw new ProviderUnavailableError('This environment has no fetch implementation.', { provider: providerId });
    }
    const health = this.providerHealth(providerId);
    const key = cacheKey ?? url;
    if (this.cache && ttlMs !== 0) {
      const cached = this.cache.get(key);
      if (cached) {
        health.hits += 1;
        return { data: cached, cached: true, provider: providerId };
      }
    }
    health.misses += 1;

    const wait = this.waitTime(providerId);
    if (wait > 0) {
      health.rateLimited += 1;
      health.lastError = 'Rate limit reached for this provider.';
      throw new RateLimitError(`Rate limit reached for ${providerLabel}.`, { provider: providerId, retryAfterMs: wait });
    }

    const maxRetries = Math.max(0, this.config.maxRetries ?? 2);
    let lastError = null;
    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      if (attempt > 0) {
        const backoff = (this.config.retryBaseMs ?? 300) * (2 ** (attempt - 1));
        const delay = Math.min(5000, Math.max(backoff, lastError?.retryAfterMs ?? 0));
        await sleepSafe(this.sleep, delay);
      }
      health.attempts += 1;
      health.lastCheckedAt = this.now();
      const started = this.now();
      try {
        this.noteRequest(providerId);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.config.timeoutMs ?? 8000);
        const onExternalAbort = () => controller.abort();
        if (signal) {
          if (signal.aborted) controller.abort();
          else signal.addEventListener('abort', onExternalAbort, { once: true });
        }
        let response;
        try {
          response = await this.fetchImpl(url, {
            method: 'GET',
            headers: { Accept: 'application/json', ...headers },
            signal: controller.signal,
          });
        } catch (error) {
          if (error?.name === 'AbortError' || signal?.aborted) throw error;
          throw new NetworkError(`Could not reach ${providerLabel}.`, { provider: providerId, cause: error });
        } finally {
          clearTimeout(timer);
          signal?.removeEventListener?.('abort', onExternalAbort);
        }
        health.lastLatencyMs = Math.max(0, this.now() - started);
        if (response.status === 429) {
          health.rateLimited += 1;
          const retryAfterMs = parseRetryAfter(response.headers?.get?.('retry-after')) ?? 60000;
          throw new RateLimitError(`${providerLabel} asked this client to slow down.`, {
            provider: providerId, status: 429, retryAfterMs,
          });
        }
        if (!response.ok) {
          const retryable = response.status >= 500 || response.status === 408;
          throw new GamingApiError(`${providerLabel} returned HTTP ${response.status}.`, {
            provider: providerId, status: response.status, retryable,
          });
        }
        let data;
        try {
          data = await response.json();
        } catch (error) {
          throw new ValidationError(`${providerLabel} returned a response that was not valid JSON.`, {
            provider: providerId, cause: error,
          });
        }
        if (typeof validator === 'function') {
          const errors = validator(data) ?? [];
          if (errors.length) {
            throw new ValidationError(`${providerLabel} returned an invalid response.`, {
              provider: providerId, details: errors,
            });
          }
        }
        health.successes += 1;
        health.lastSuccessAt = this.now();
        health.status = health.failures > 0 ? 'degraded' : 'ok';
        health.lastError = null;
        if (this.cache && ttlMs !== 0) this.cache.set(key, data);
        return { data, cached: false, provider: providerId };
      } catch (error) {
        lastError = error;
        if (error?.name === 'AbortError') {
          lastError = new TimeoutError(`${providerLabel} did not respond in time.`, { provider: providerId });
        }
        if (!(lastError instanceof GamingApiError)) {
          lastError = new NetworkError(`Could not read from ${providerLabel}.`, { provider: providerId, cause: error });
        }
        health.failures += 1;
        health.lastError = lastError.message;
        health.lastCheckedAt = this.now();
        if (!lastError.retryable || attempt >= maxRetries) break;
      }
    }
    health.status = lastError?.code === 'RATE_LIMITED' ? 'degraded' : 'down';
    throw lastError ?? new ProviderUnavailableError(`No response from ${providerLabel}.`, { provider: providerId });
  }
}

export function createRequestManager(options = {}) {
  return new RequestManager(options);
}
