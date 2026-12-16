/**
 * Genre Detector
 * 
 * Identifies game name, genre, and metadata from user requests.
 * Maps games to their genre-specific visual design systems.
 */

const GAME_DATABASE = {
  // Story / Open World
  'red dead redemption 2': {
    id: 'rdr2',
    name: 'Red Dead Redemption 2',
    genre: 'cinematic-story',
    platform: 'multiplatform',
    tags: ['story', 'open-world', 'action', 'western'],
  },
  
  // Sports / Football
  'ea sports fc': {
    id: 'eafc',
    name: 'EA Sports FC',
    genre: 'sports-broadcast',
    platform: 'multiplatform',
    tags: ['sports', 'football', 'soccer', 'competitive'],
  },
  'fc 25': {
    id: 'eafc',
    name: 'EA Sports FC',
    genre: 'sports-broadcast',
    platform: 'multiplatform',
    tags: ['sports', 'football', 'soccer', 'competitive'],
  },
  
  // FPS / Shooter
  'valorant': {
    id: 'valorant',
    name: 'Valorant',
    genre: 'fps-shooter',
    platform: 'pc',
    tags: ['fps', 'shooter', 'tactical', 'competitive'],
  },
  'counter-strike 2': {
    id: 'cs2',
    name: 'Counter-Strike 2',
    genre: 'fps-shooter',
    platform: 'pc',
    tags: ['fps', 'shooter', 'tactical', 'competitive'],
  },
  
  // Real-time Strategy
  'age of empires iv': {
    id: 'aoe4',
    name: 'Age of Empires IV',
    genre: 'tactical-strategy',
    platform: 'pc',
    tags: ['strategy', 'rts', 'historical'],
  },
  
  // Racing
  'forza horizon 5': {
    id: 'fh5',
    name: 'Forza Horizon 5',
    genre: 'racing-telemetry',
    platform: 'multiplatform',
    tags: ['racing', 'driving', 'open-world'],
  },
  
  // Sandbox / Survival
  'minecraft': {
    id: 'minecraft',
    name: 'Minecraft',
    genre: 'survival-manual',
    platform: 'multiplatform',
    tags: ['sandbox', 'survival', 'crafting', 'exploration'],
  },
  
  // Action RPG
  'elden ring': {
    id: 'elden-ring',
    name: 'Elden Ring',
    genre: 'rpg-codex',
    platform: 'multiplatform',
    tags: ['rpg', 'action', 'boss', 'fantasy'],
  },
  
  // Turn-based Strategy
  'civilization vi': {
    id: 'civ6',
    name: 'Civilization VI',
    genre: 'tactical-strategy',
    platform: 'multiplatform',
    tags: ['strategy', 'turn-based', 'historical', '4x'],
  },
};

export class GenreDetector {
  constructor() {
    this.gameDatabase = GAME_DATABASE;
  }

  /**
   * Analyze user request to detect game and genre
   */
  async analyze(userRequest) {
    const lowerRequest = userRequest.toLowerCase();

    // Find matching game
    let matchedGame = null;
    for (const [gameName, metadata] of Object.entries(this.gameDatabase)) {
      if (lowerRequest.includes(gameName)) {
        matchedGame = metadata;
        break;
      }
    }

    if (!matchedGame) {
      throw new Error(`Game not recognized in request: ${userRequest}`);
    }

    return {
      gameName: matchedGame.name,
      genre: matchedGame.genre,
      metadata: matchedGame,
    };
  }
}
