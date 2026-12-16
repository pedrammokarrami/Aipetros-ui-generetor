/**
 * Layout Composer
 * 
 * Composes visual layouts and design systems based on game genre.
 * Creates distinct visual design languages for each genre.
 */

const LAYOUT_TEMPLATES = {
  'cinematic-story': {
    name: 'Cinematic Story',
    sections: [
      { id: 'hero', type: 'hero-cinematic', height: 'large' },
      { id: 'mission-info', type: 'mission-card', height: 'medium' },
      { id: 'story-progression', type: 'timeline', height: 'medium' },
      { id: 'characters', type: 'character-gallery', height: 'medium' },
      { id: 'video-guide', type: 'video-player', height: 'large' },
      { id: 'step-by-step', type: 'instructions', height: 'large' },
      { id: 'controls', type: 'controller-guide', height: 'medium' },
    ],
    colors: {
      primary: '#1a1a1a',
      accent: '#d4af37',
      background: '#0f0f0f',
    },
    typography: {
      heading: 'serif',
      body: 'sans-serif',
    },
  },

  'sports-broadcast': {
    name: 'Sports Broadcast',
    sections: [
      { id: 'broadcast-intro', type: 'broadcast-header', height: 'large' },
      { id: 'formation', type: 'tactical-formation', height: 'large' },
      { id: 'player-analysis', type: 'player-cards', height: 'medium' },
      { id: 'passing-routes', type: 'animated-routes', height: 'large' },
      { id: 'video-analysis', type: 'video-player', height: 'large' },
      { id: 'statistics', type: 'stat-panel', height: 'medium' },
      { id: 'controller-guide', type: 'controller-guide', height: 'medium' },
    ],
    colors: {
      primary: '#1a3a52',
      accent: '#ff6b35',
      background: '#0a0e27',
    },
    typography: {
      heading: 'sans-serif-bold',
      body: 'sans-serif',
    },
  },

  'fps-shooter': {
    name: 'FPS Tactical HUD',
    sections: [
      { id: 'hud-intro', type: 'tactical-header', height: 'medium' },
      { id: 'map', type: 'tactical-map', height: 'large' },
      { id: 'positions', type: 'position-diagram', height: 'medium' },
      { id: 'weapon-guide', type: 'weapon-training', height: 'medium' },
      { id: 'video-guide', type: 'video-player', height: 'large' },
      { id: 'aim-training', type: 'aim-diagram', height: 'medium' },
      { id: 'controls', type: 'controller-guide', height: 'medium' },
    ],
    colors: {
      primary: '#0d1117',
      accent: '#00ff00',
      background: '#010409',
    },
    typography: {
      heading: 'monospace',
      body: 'monospace',
    },
  },

  'tactical-strategy': {
    name: 'Tactical Strategy',
    sections: [
      { id: 'strategy-intro', type: 'strategy-header', height: 'medium' },
      { id: 'map', type: 'strategy-map', height: 'large' },
      { id: 'build-order', type: 'build-timeline', height: 'medium' },
      { id: 'resource-management', type: 'resource-chart', height: 'medium' },
      { id: 'video-guide', type: 'video-player', height: 'large' },
      { id: 'unit-analysis', type: 'unit-cards', height: 'medium' },
      { id: 'controls', type: 'keyboard-guide', height: 'medium' },
    ],
    colors: {
      primary: '#1a1a2e',
      accent: '#00d4ff',
      background: '#0f0f1e',
    },
    typography: {
      heading: 'sans-serif',
      body: 'sans-serif',
    },
  },

  'racing-telemetry': {
    name: 'Racing Telemetry',
    sections: [
      { id: 'telemetry-header', type: 'telemetry-header', height: 'medium' },
      { id: 'track-map', type: 'track-diagram', height: 'large' },
      { id: 'braking-points', type: 'telemetry-data', height: 'medium' },
      { id: 'racing-line', type: 'racing-line-diagram', height: 'large' },
      { id: 'video-guide', type: 'video-player', height: 'large' },
      { id: 'vehicle-setup', type: 'setup-panel', height: 'medium' },
      { id: 'controls', type: 'controller-guide', height: 'medium' },
    ],
    colors: {
      primary: '#1a1a1a',
      accent: '#ff3333',
      background: '#0a0a0a',
    },
    typography: {
      heading: 'sans-serif-bold',
      body: 'monospace',
    },
  },

  'rpg-codex': {
    name: 'RPG Codex',
    sections: [
      { id: 'codex-intro', type: 'codex-header', height: 'medium' },
      { id: 'character-build', type: 'character-sheet', height: 'large' },
      { id: 'skill-tree', type: 'skill-tree', height: 'large' },
      { id: 'equipment', type: 'equipment-gallery', height: 'medium' },
      { id: 'video-guide', type: 'video-player', height: 'large' },
      { id: 'boss-info', type: 'enemy-analysis', height: 'medium' },
      { id: 'controls', type: 'controller-guide', height: 'medium' },
    ],
    colors: {
      primary: '#2a1a3a',
      accent: '#c94c4c',
      background: '#1a0a1a',
    },
    typography: {
      heading: 'serif',
      body: 'serif',
    },
  },

  'survival-manual': {
    name: 'Survival Manual',
    sections: [
      { id: 'manual-cover', type: 'manual-header', height: 'large' },
      { id: 'survival-guide', type: 'guide-text', height: 'medium' },
      { id: 'crafting', type: 'crafting-diagram', height: 'large' },
      { id: 'resources', type: 'resource-map', height: 'medium' },
      { id: 'video-guide', type: 'video-player', height: 'large' },
      { id: 'environmental-threats', type: 'threat-analysis', height: 'medium' },
      { id: 'controls', type: 'keyboard-guide', height: 'medium' },
    ],
    colors: {
      primary: '#3a2a1a',
      accent: '#8b7355',
      background: '#1a0f05',
    },
    typography: {
      heading: 'serif',
      body: 'serif',
    },
  },

  'simulation-dashboard': {
    name: 'Simulation Dashboard',
    sections: [
      { id: 'dashboard-header', type: 'dashboard-header', height: 'medium' },
      { id: 'system-overview', type: 'system-diagram', height: 'large' },
      { id: 'metrics', type: 'metric-panels', height: 'medium' },
      { id: 'controls-panel', type: 'control-interface', height: 'medium' },
      { id: 'video-guide', type: 'video-player', height: 'large' },
      { id: 'performance', type: 'performance-chart', height: 'medium' },
      { id: 'keyboard-guide', type: 'keyboard-guide', height: 'medium' },
    ],
    colors: {
      primary: '#1a1a2e',
      accent: '#00ff88',
      background: '#0a0a14',
    },
    typography: {
      heading: 'monospace',
      body: 'monospace',
    },
  },
};

export class LayoutComposer {
  constructor() {
    this.templates = LAYOUT_TEMPLATES;
  }

  /**
   * Compose a layout based on genre and discovered resources
   */
  compose(genre, intent, resources) {
    const template = this.templates[genre] || this.templates['tactical-strategy'];

    return {
      template: genre,
      name: template.name,
      sections: template.sections,
      colors: template.colors,
      typography: template.typography,
      resources,
      intent,
    };
  }
}
