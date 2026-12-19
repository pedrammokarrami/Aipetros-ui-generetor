// Default provider set. New providers are added here (or passed to
// createGamingApi) without changing the UI.

import { createSteamStoreProvider } from './steam-store.js';
import { createRawgProvider } from './rawg.js';

export function createDefaultProviders({ config = null } = {}) {
  return [
    createSteamStoreProvider({ config }),
    createRawgProvider({ config }),
  ];
}

export { createSteamStoreProvider, createRawgProvider };
