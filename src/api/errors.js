// Error types shared by every provider adapter and the UI.
//
// `code` is stable for tests and presentation; `message` never includes a key,
// query with a secret or raw response body.

export class GamingApiError extends Error {
  constructor(message, {
    code = 'API_ERROR', provider = null, status = null, retryable = false, retryAfterMs = null, cause = null,
  } = {}) {
    super(message, cause ? { cause } : undefined);
    this.name = 'GamingApiError';
    this.code = code;
    this.provider = provider;
    this.status = status;
    this.retryable = Boolean(retryable);
    this.retryAfterMs = retryAfterMs;
  }
}

export class ProviderUnavailableError extends GamingApiError {
  constructor(message, options = {}) {
    super(message, { code: 'PROVIDER_UNAVAILABLE', ...options });
    this.name = 'ProviderUnavailableError';
  }
}

export class ValidationError extends GamingApiError {
  constructor(message, options = {}) {
    super(message, { code: 'INVALID_RESPONSE', ...options });
    this.name = 'ValidationError';
  }
}

export class RateLimitError extends GamingApiError {
  constructor(message, { retryAfterMs = 60000, ...options } = {}) {
    super(message, { code: 'RATE_LIMITED', retryable: true, retryAfterMs, ...options });
    this.name = 'RateLimitError';
  }
}

export class TimeoutError extends GamingApiError {
  constructor(message, options = {}) {
    super(message, { code: 'TIMEOUT', retryable: true, ...options });
    this.name = 'TimeoutError';
  }
}

export class NetworkError extends GamingApiError {
  constructor(message, options = {}) {
    super(message, { code: 'NETWORK_ERROR', retryable: true, ...options });
    this.name = 'NetworkError';
  }
}

export class MissingCredentialsError extends GamingApiError {
  constructor(message, options = {}) {
    super(message, { code: 'MISSING_CREDENTIALS', retryable: false, ...options });
    this.name = 'MissingCredentialsError';
  }
}
