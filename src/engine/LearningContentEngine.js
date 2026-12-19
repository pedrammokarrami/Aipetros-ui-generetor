// Generic learning-content composer.
//
// The engine only knows HOW to arrange an overview, video collection, map
// collection, analysis and control-training section. Game facts, descriptions,
// strategies and steps are supplied by API metadata; when none is available
// every section shows the explicit unavailable state.

import { UNAVAILABLE_MESSAGE } from '../api/gaming-service.js';

export class LearningContentEngine {
  constructor({ api = null } = {}) {
    this.api = api;
  }

  async generate(gameName, intent, resources = {}, gameInfo = null) {
    const info = gameInfo ?? {};
    return {
      gameName,
      intent,
      sections: [
        this._buildOverviewSection(gameName, info, intent),
        this._buildVideoSection(resources.videos ?? []),
        this._buildMapSection(resources.maps ?? []),
        this._buildAnalysisSection(gameName, info, intent),
        this._buildControlTrainingSection(info, intent),
      ],
    };
  }

  _buildOverviewSection(gameName, gameInfo, intent) {
    return {
      id: 'overview',
      title: 'Understanding the Challenge',
      type: 'overview',
      pillar: 'A',
      content: {
        game: gameName,
        objective: intent?.objective ?? '',
        gameType: gameInfo.shortDescription ?? gameInfo.genres?.join(', ') ?? UNAVAILABLE_MESSAGE,
        difficulty: 'Not supplied by provider',
        timeEstimate: null,
        available: Boolean(gameInfo.shortDescription),
      },
    };
  }

  _buildVideoSection(videos) {
    return {
      id: 'videos',
      title: 'Video Tutorials & Demonstrations',
      type: 'video-collection',
      pillar: 'B',
      content: {
        videos: videos.length > 0 ? videos : [
          { id: 'video-unavailable', title: UNAVAILABLE_MESSAGE, status: 'unavailable' },
        ],
        primaryVideo: videos[0] ?? null,
        alternateVideos: videos.slice(1),
      },
    };
  }

  _buildMapSection(maps) {
    return {
      id: 'maps',
      title: 'Maps & Visual Resources',
      type: 'map-collection',
      pillar: 'C',
      content: {
        maps: maps.length > 0 ? maps : [
          { id: 'map-unavailable', title: UNAVAILABLE_MESSAGE, status: 'unavailable' },
        ],
        primaryMap: maps[0] ?? null,
      },
    };
  }

  _buildAnalysisSection(gameName, gameInfo, intent) {
    return {
      id: 'analysis',
      title: 'Professional Analysis & Strategy',
      type: 'analysis',
      pillar: 'D',
      content: {
        overview: intent?.objective ?? '',
        explanation: gameInfo.shortDescription ?? UNAVAILABLE_MESSAGE,
        strategy: {
          primary: intent?.topic ? `Focus on ${intent.topic} fundamentals first.` : UNAVAILABLE_MESSAGE,
          secondary: 'Practice consistently and compare logged results.',
          tertiary: 'Check provider references for verified techniques.',
        },
        stepByStep: [
          { step: 1, title: 'Read the provider briefing', description: gameInfo.shortDescription ?? UNAVAILABLE_MESSAGE },
          { step: 2, title: 'Collect provider references', description: 'Use the source links and media supplied by connected providers.' },
          { step: 3, title: 'Practise and log results', description: 'Record the result of each drill in the workspace.' },
        ],
        commonMistakes: [],
        advancedTips: [],
        available: Boolean(gameInfo.shortDescription),
      },
    };
  }

  _buildControlTrainingSection(gameInfo, intent) {
    return {
      id: 'controls',
      title: 'Control Training & Input Guide',
      type: 'control-guide',
      pillar: 'E',
      content: {
        controlScheme: gameInfo.controllerSupport?.categories?.join(', ') ?? 'Not supplied by provider',
        basicControls: [],
        advancedInputs: [],
        practiceExercises: intent?.topic ? [{ label: intent.topic, status: 'provider-data-required' }] : [],
        available: Boolean(gameInfo.controllerSupport),
      },
    };
  }
}
