// Generic resource resolver.
//
// Video and map discovery return empty arrays until a dedicated provider
// supplies them; source discovery returns attribution supplied by the game
// search provider. No fixture resources or invented URLs live here.

import { gamingApi, UNAVAILABLE_MESSAGE } from '../api/gaming-service.js';

export class ContentResolver {
  constructor({ api = gamingApi } = {}) {
    this.api = api;
  }

  async discoverVideos() {
    return [];
  }

  async discoverMaps() {
    return [];
  }

  async discoverSources(gameName) {
    const result = await this.api.searchGames(String(gameName ?? '').slice(0, 120));
    if (!result?.available || !Array.isArray(result.data)) return [];
    return result.data.flatMap((game) => game.sources ?? []);
  }
}

export { UNAVAILABLE_MESSAGE };
