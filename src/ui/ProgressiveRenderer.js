/**
 * Progressive UI Renderer
 * 
 * Renders the generated educational content progressively as it becomes available.
 * Implements Stage 1-5 UI assembly with animations.
 */

import { renderStage1Understanding } from './stages/stage1-understanding.js';
import { renderStage2Discovery } from './stages/stage2-discovery.js';
import { renderStage3Visual } from './stages/stage3-visual.js';
import { renderStage4Coach } from './stages/stage4-coach.js';
import { renderStage5Ready } from './stages/stage5-ready.js';

export class ProgressiveRenderer {
  constructor(rootElement, engine) {
    this.rootElement = rootElement;
    this.engine = engine;
    this.stageElements = new Map();
    this._setupEventListeners();
  }

  /**
   * Subscribe to engine events for progressive rendering
   */
  _setupEventListeners() {
    this.engine.on('generation:start', (state) => {
      this._initializeUI(state);
    });

    this.engine.on('stage:understanding:complete', (state) => {
      this._renderStage1(state);
    });

    this.engine.on('discovery:videos-found', (data) => {
      this._updateStage2Videos(data);
    });

    this.engine.on('discovery:maps-found', (data) => {
      this._updateStage2Maps(data);
    });

    this.engine.on('stage:discovery:complete', (state) => {
      this._renderStage2(state);
    });

    this.engine.on('visual:template-selected', (data) => {
      this._updateStage3Template(data);
    });

    this.engine.on('stage:visual:complete', (state) => {
      this._renderStage3(state);
    });

    this.engine.on('stage:coach:complete', (state) => {
      this._renderStage4(state);
    });

    this.engine.on('generation:complete', (state) => {
      this._renderStage5(state);
    });

    this.engine.on('generation:error', (state) => {
      this._renderError(state);
    });
  }

  /**
   * Initialize the main UI container
   */
  _initializeUI(state) {
    this.rootElement.innerHTML = '';
    this.rootElement.classList.add('uix-maker-app');

    // Create main container
    const container = document.createElement('div');
    container.className = 'generation-container';
    this.rootElement.appendChild(container);

    // Create stages container
    const stagesContainer = document.createElement('div');
    stagesContainer.className = 'stages-container';
    container.appendChild(stagesContainer);

    this.stagesContainer = stagesContainer;
  }

  /**
   * STAGE 1: Understanding
   */
  async _renderStage1(state) {
    const element = await renderStage1Understanding(state);
    this.stagesContainer.appendChild(element);
    this.stageElements.set('stage-1', element);
    this._animateIn(element);
  }

  /**
   * STAGE 2: Discovery (Progressive)
   */
  async _renderStage2(state) {
    const element = await renderStage2Discovery(state);
    this.stagesContainer.appendChild(element);
    this.stageElements.set('stage-2', element);
    this._animateIn(element);
  }

  _updateStage2Videos(data) {
    const stage2 = this.stageElements.get('stage-2');
    if (stage2) {
      const videoSection = stage2.querySelector('[data-section="videos"]');
      if (videoSection) {
        videoSection.classList.add('resources-found');
      }
    }
  }

  _updateStage2Maps(data) {
    const stage2 = this.stageElements.get('stage-2');
    if (stage2) {
      const mapSection = stage2.querySelector('[data-section="maps"]');
      if (mapSection) {
        mapSection.classList.add('resources-found');
      }
    }
  }

  /**
   * STAGE 3: Visual Generation
   */
  async _renderStage3(state) {
    const element = await renderStage3Visual(state);
    this.stagesContainer.appendChild(element);
    this.stageElements.set('stage-3', element);
    this._animateIn(element);
  }

  _updateStage3Template(data) {
    const stage3 = this.stageElements.get('stage-3');
    if (stage3) {
      stage3.classList.add(`template-${data.template}`);
    }
  }

  /**
   * STAGE 4: Coach Generation
   */
  async _renderStage4(state) {
    const element = await renderStage4Coach(state);
    this.stagesContainer.appendChild(element);
    this.stageElements.set('stage-4', element);
    this._animateIn(element);
  }

  /**
   * STAGE 5: Ready - Full Experience
   */
  async _renderStage5(state) {
    const element = await renderStage5Ready(state);
    this.stagesContainer.appendChild(element);
    this.stageElements.set('stage-5', element);
    this._animateIn(element, 0.5); // Longer entrance for final stage
  }

  /**
   * Render error state
   */
  _renderError(state) {
    const errorElement = document.createElement('div');
    errorElement.className = 'error-panel';
    errorElement.innerHTML = `
      <h2>Generation Error</h2>
      <p>Errors encountered during generation:</p>
      <ul>
        ${state.errors.map(err => `<li>${err}</li>`).join('')}
      </ul>
    `;
    this.stagesContainer.appendChild(errorElement);
  }

  /**
   * Animate element entrance with GSAP
   */
  _animateIn(element, duration = 0.8) {
    // For now, use simple CSS - GSAP will be integrated in full build
    element.style.opacity = '0';
    element.style.transform = 'translateY(20px)';
    
    // Trigger reflow
    element.offsetHeight;

    element.style.transition = `opacity ${duration}s ease-out, transform ${duration}s ease-out`;
    element.style.opacity = '1';
    element.style.transform = 'translateY(0)';
  }
}
