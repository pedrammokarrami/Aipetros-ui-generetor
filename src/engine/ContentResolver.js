/**
 * Content Resolver
 * 
 * Discovers and resolves educational resources:
 * - Videos (from YouTube)
 * - Maps and tactical diagrams
 * - Game resources and images
 * - Educational sources
 * 
 * This version uses deterministic test fixtures with labeled real-world patterns.
 */

const TEST_VIDEO_RESOURCES = {
  'ea sports fc:barcelona tactics': [
    {
      id: 'vid-eafc-barca-1',
      title: 'Barcelona Attacking Tactics Guide - EA Sports FC',
      creator: 'ProPlayer Training',
      thumbnail: 'https://via.placeholder.com/320x180?text=Barcelona+Tactics',
      youtubeId: 'dQw4w9WgXcQ', // Test placeholder
      duration: '12:34',
      relevance: 0.95,
      source: 'youtube',
    },
    {
      id: 'vid-eafc-barca-2',
      title: 'EA Sports FC Formation Guide: 4-3-3 Attack',
      creator: 'Tactical Gaming',
      thumbnail: 'https://via.placeholder.com/320x180?text=Formation+Guide',
      youtubeId: 'jNQXAC9IVRw', // Test placeholder
      duration: '8:45',
      relevance: 0.88,
      source: 'youtube',
    },
  ],
  'valorant:defensive strategy': [
    {
      id: 'vid-val-defense-1',
      title: 'Valorant Defensive Setups for Every Map',
      creator: 'Valorant Academy',
      thumbnail: 'https://via.placeholder.com/320x180?text=Defense+Guide',
      youtubeId: 'kffacxfA7g4', // Test placeholder
      duration: '15:22',
      relevance: 0.92,
      source: 'youtube',
    },
  ],
  'red dead redemption 2:mission guide': [
    {
      id: 'vid-rdr2-mission-1',
      title: 'Red Dead Redemption 2 - Complete Mission Walkthroughs',
      creator: 'Outlaw Gaming',
      thumbnail: 'https://via.placeholder.com/320x180?text=RDR2+Mission',
      youtubeId: 'oUFJJNQGwhk', // Test placeholder
      duration: '45:12',
      relevance: 0.90,
      source: 'youtube',
    },
  ],
};

const TEST_MAP_RESOURCES = {
  'ea sports fc': [
    {
      id: 'map-eafc-pitch-1',
      title: 'Full Football Pitch (Standard View)',
      type: 'tactical-diagram',
      description: 'Interactive football pitch with player positioning',
      imageUrl: 'https://via.placeholder.com/800x600?text=Football+Pitch',
      interactive: true,
      annotations: ['Formations', 'Passing Lanes', 'Player Positions'],
    },
  ],
  'valorant': [
    {
      id: 'map-val-haven',
      title: 'Valorant Map: Haven',
      type: 'tactical-map',
      description: 'Haven site map with callout positions',
      imageUrl: 'https://via.placeholder.com/800x600?text=Haven+Map',
      interactive: true,
      annotations: ['Site A', 'Site B', 'Defensive Positions'],
    },
  ],
  'red dead redemption 2': [
    {
      id: 'map-rdr2-world',
      title: 'Red Dead Redemption 2 World Map',
      type: 'location-map',
      description: 'Interactive world map with mission markers',
      imageUrl: 'https://via.placeholder.com/800x600?text=RDR2+World',
      interactive: true,
      annotations: ['Mission Location', 'Camp', 'Town'],
    },
  ],
};

export class ContentResolver {
  constructor() {
    this.videoResources = TEST_VIDEO_RESOURCES;
    this.mapResources = TEST_MAP_RESOURCES;
  }

  /**
   * Discover videos for a game and topic
   * Returns deterministic test fixtures
   */
  async discoverVideos(gameName, topic) {
    return new Promise(resolve => {
      setTimeout(() => {
        const lowerGame = gameName.toLowerCase();
        const lowerTopic = topic.toLowerCase();
        const key = `${lowerGame}:${lowerTopic}`;

        // Try exact match first
        if (this.videoResources[key]) {
          return resolve(this.videoResources[key]);
        }

        // Try game-only match
        for (const [resourceKey, videos] of Object.entries(this.videoResources)) {
          if (resourceKey.includes(lowerGame)) {
            return resolve(videos);
          }
        }

        // Return empty array if no match
        resolve([]);
      }, 500); // Simulate network delay
    });
  }

  /**
   * Discover maps and visual resources for a game
   */
  async discoverMaps(gameName, topic) {
    return new Promise(resolve => {
      setTimeout(() => {
        const lowerGame = gameName.toLowerCase();
        const maps = this.mapResources[lowerGame] || [];
        resolve(maps);
      }, 300); // Simulate network delay
    });
  }

  /**
   * Discover educational sources and references
   */
  async discoverSources(gameName, topic) {
    return new Promise(resolve => {
      setTimeout(() => {
        // Return deterministic educational sources
        const sources = [
          {
            id: 'src-wiki-1',
            title: `${gameName} Game Mechanics`,
            source: 'Official Wiki',
            url: '#',
            type: 'reference',
          },
          {
            id: 'src-guide-1',
            title: `Advanced ${gameName} Guide`,
            source: 'Community Guides',
            url: '#',
            type: 'guide',
          },
        ];
        resolve(sources);
      }, 200);
    });
  }
}
