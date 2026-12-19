import { GenreDetector } from './GenreDetector.js';
import { IntentClassifier } from './IntentClassifier.js';
import { LayoutComposer } from './LayoutComposer.js';
import { MotionEngine } from './MotionEngine.js';
import { ContentResolver } from './ContentResolver.js';
import { LearningContentEngine } from './LearningContentEngine.js';

/**
 * PETROS UIX Maker Engine
 * 
 * Core generative UI engine that transforms user requests into dynamically 
 * generated, visually rich, interactive gaming educational experiences.
 * 
 * Architecture:
 * 1. Classification: Identify game, genre, intent
 * 2. Discovery: Find relevant resources
 * 3. Generation: Compose visual design and layout
 * 4. Motion: Apply animations and transitions
 * 5. Rendering: Progressive UI assembly
 */
export class UIXEngine {
  constructor() {
    this.genreDetector = new GenreDetector();
    this.intentClassifier = new IntentClassifier();
    this.layoutComposer = new LayoutComposer();
    this.motionEngine = new MotionEngine();
    this.contentResolver = new ContentResolver();
    this.learningContentEngine = new LearningContentEngine();

    this.currentGenerationState = null;
    this.eventListeners = new Map();
  }

  /**
   * Process a user request and generate the educational experience
   * Emits events at each stage for progressive rendering
   */
  async generate(userRequest) {
    const generationState = {
      stage: 'understanding',
      gameName: null,
      genre: null,
      intent: null,
      layout: null,
      content: null,
      errors: [],
    };

    this.currentGenerationState = generationState;
    this.emit('generation:start', generationState);

    try {
      // STAGE 1: UNDERSTANDING
      await this._stageUnderstanding(userRequest, generationState);
      this.emit('stage:understanding:complete', generationState);

      // STAGE 2: DISCOVERY
      await this._stageDiscovery(generationState);
      this.emit('stage:discovery:complete', generationState);

      // STAGE 3: VISUAL GENERATION
      await this._stageVisualGeneration(generationState);
      this.emit('stage:visual:complete', generationState);

      // STAGE 4: COACH GENERATION
      await this._stageCoachGeneration(generationState);
      this.emit('stage:coach:complete', generationState);

      // STAGE 5: READY
      generationState.stage = 'ready';
      this.emit('generation:complete', generationState);

    } catch (error) {
      generationState.errors.push(error.message);
      this.emit('generation:error', generationState);
      throw error;
    }

    return generationState;
  }

  /**
   * STAGE 1: Identify game, genre, and learning intent
   */
  async _stageUnderstanding(userRequest, state) {
    state.stage = 'understanding';
    
    // Detect game and extract information
    const gameAnalysis = await this.genreDetector.analyze(userRequest);
    state.gameName = gameAnalysis.gameName;
    state.genre = gameAnalysis.genre;
    state.gameMetadata = gameAnalysis.metadata;

    // Classify the user's intent
    const intentAnalysis = await this.intentClassifier.classify(userRequest, gameAnalysis);
    state.intent = intentAnalysis;
    state.learningObjective = intentAnalysis.objective;

    this.emit('understanding:game-detected', {
      gameName: state.gameName,
      genre: state.genre,
    });

    this.emit('understanding:intent-detected', {
      objective: state.learningObjective,
      type: state.intent.type,
    });
  }

  /**
   * STAGE 2: Discover relevant resources
   */
  async _stageDiscovery(state) {
    state.stage = 'discovery';

    // Discover videos
    const videoDiscovery = this.contentResolver.discoverVideos(
      state.gameName,
      state.intent.topic
    );

    // Discover maps and images
    const mapDiscovery = this.contentResolver.discoverMaps(
      state.gameName,
      state.intent.topic
    );

    // Discover educational sources
    const sourceDiscovery = this.contentResolver.discoverSources(
      state.gameName,
      state.intent.topic
    );

    // Gather results
    const [videos, maps, sources] = await Promise.allSettled([
      videoDiscovery,
      mapDiscovery,
      sourceDiscovery,
    ]).then(results => results.map(r => r.value || r.reason || []));

    state.discoveredResources = {
      videos: videos || [],
      maps: maps || [],
      sources: sources || [],
    };

    this.emit('discovery:videos-found', { count: videos?.length || 0 });
    this.emit('discovery:maps-found', { count: maps?.length || 0 });
  }

  /**
   * STAGE 3: Compose the visual layout and design
   */
  async _stageVisualGeneration(state) {
    state.stage = 'visual';

    // Select visual design template based on genre
    const layoutSpec = this.layoutComposer.compose(
      state.genre,
      state.intent,
      state.discoveredResources
    );

    state.layout = layoutSpec;

    this.emit('visual:template-selected', {
      template: state.genre,
      sections: layoutSpec.sections.length,
    });

    // Apply motion specifications
    const motionSpec = this.motionEngine.generateMotions(layoutSpec, state.genre);
    state.motionSpec = motionSpec;

    this.emit('visual:motions-generated', {
      count: motionSpec.length,
    });
  }

  /**
   * STAGE 4: Generate educational content
   */
  async _stageCoachGeneration(state) {
    state.stage = 'coach';

    // Generate structured educational analysis
    const educationalContent = await this.learningContentEngine.generate(
      state.gameName,
      state.intent,
      state.discoveredResources,
      state.gameMetadata
    );

    state.educationalContent = educationalContent;

    this.emit('coach:analysis-generated', {
      sections: educationalContent.sections.length,
    });
  }

  /**
   * Register an event listener for generation progress
   */
  on(eventName, callback) {
    if (!this.eventListeners.has(eventName)) {
      this.eventListeners.set(eventName, []);
    }
    this.eventListeners.get(eventName).push(callback);
  }

  /**
   * Emit a generation event
   */
  emit(eventName, data) {
    if (this.eventListeners.has(eventName)) {
      this.eventListeners.get(eventName).forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error(`Error in event listener for ${eventName}:`, error);
        }
      });
    }
  }

  /**
   * Get current generation state
   */
  getState() {
    return this.currentGenerationState;
  }
}
