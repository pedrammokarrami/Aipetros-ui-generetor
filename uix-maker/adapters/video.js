import { validateBlock } from '../engine/schema.js';

export const unavailable = (query, reason = 'The YouTube search service is not connected to this preview.') => ({
  status: 'unavailable', provider: 'YouTube', query, reason, videos: [],
});

// Same-origin gateway only. The host owns credentials, authorization and quota.
// Static preview deliberately supplies no endpoint.
export function createVideoProvider({ endpoint, fetcher = globalThis.fetch } = {}) {
  if (endpoint && !/^\/api\/[a-z0-9/-]+$/i.test(endpoint)) throw new TypeError('Expected a same-origin API path');
  return { async search(query, signal) {
    if (!endpoint) return unavailable(query);
    const timeout = AbortSignal.timeout(8000);
    try {
      const response = await fetcher(`${endpoint}?${new URLSearchParams({ q: query })}`, {
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout, credentials: 'same-origin', redirect: 'error',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) throw new Error('Search unavailable');
      const { videos } = await response.json();
      const props = { status: videos?.length ? 'ok' : 'unavailable', provider: 'YouTube', query, videos };
      if (validateBlock({ id:'video', component:'VideoPillar', props }).length) throw new Error('Invalid video response');
      if (!videos.length) props.reason = 'No embeddable tutorials matched this search.';
      return props;
    } catch (error) {
      if (signal?.aborted) throw error;
      return unavailable(query, 'YouTube search could not be completed. Try again later.');
    }
  } };
}
