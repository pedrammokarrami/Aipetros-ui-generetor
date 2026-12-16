/**
 * Motion Engine
 * 
 * Generates motion specifications for animations and transitions.
 * Defines GSAP timelines and Framer Motion configurations.
 */

export class MotionEngine {
  constructor() {
    this.genreMotionStyles = {
      'cinematic-story': {
        entranceDelay: 0.2,
        entranceDuration: 1.2,
        textRevealDuration: 0.6,
        transitionCurve: 'power2.inOut',
      },
      'sports-broadcast': {
        entranceDelay: 0.1,
        entranceDuration: 0.8,
        textRevealDuration: 0.4,
        transitionCurve: 'power3.out',
      },
      'fps-shooter': {
        entranceDelay: 0.05,
        entranceDuration: 0.5,
        textRevealDuration: 0.2,
        transitionCurve: 'power1.out',
      },
      'tactical-strategy': {
        entranceDelay: 0.15,
        entranceDuration: 0.9,
        textRevealDuration: 0.5,
        transitionCurve: 'power2.inOut',
      },
      'racing-telemetry': {
        entranceDelay: 0.1,
        entranceDuration: 0.7,
        textRevealDuration: 0.3,
        transitionCurve: 'power3.in',
      },
      'rpg-codex': {
        entranceDelay: 0.2,
        entranceDuration: 1.0,
        textRevealDuration: 0.5,
        transitionCurve: 'power2.inOut',
      },
      'survival-manual': {
        entranceDelay: 0.15,
        entranceDuration: 0.8,
        textRevealDuration: 0.4,
        transitionCurve: 'power2.inOut',
      },
      'simulation-dashboard': {
        entranceDelay: 0.1,
        entranceDuration: 0.6,
        textRevealDuration: 0.3,
        transitionCurve: 'power1.out',
      },
    };
  }

  /**
   * Generate motion specifications for a layout
   */
  generateMotions(layoutSpec, genre) {
    const style = this.genreMotionStyles[genre] || this.genreMotionStyles['tactical-strategy'];

    const motions = layoutSpec.sections.map((section, index) => ({
      id: section.id,
      type: section.type,
      entrance: {
        delay: style.entranceDelay + index * 0.1,
        duration: style.entranceDuration,
        curve: style.transitionCurve,
        animations: [
          {
            property: 'opacity',
            from: 0,
            to: 1,
          },
          {
            property: 'y',
            from: 20,
            to: 0,
          },
        ],
      },
      textReveal: {
        duration: style.textRevealDuration,
        curve: style.transitionCurve,
      },
      interactive: this._getInteractiveMotions(section.type),
    }));

    return motions;
  }

  /**
   * Get genre-specific interactive motion definitions
   */
  _getInteractiveMotions(sectionType) {
    const interactiveTypes = {
      'tactical-formation': {
        hover: { scale: 1.05, duration: 0.3 },
        click: { rotation: 360, duration: 0.8 },
      },
      'animated-routes': {
        strokeAnimation: { duration: 2, loop: true },
      },
      'player-cards': {
        hover: { y: -10, duration: 0.3 },
      },
      'controller-guide': {
        highlight: { scale: 1.1, glow: true },
        sequence: { duration: 3, loop: true },
      },
    };

    return interactiveTypes[sectionType] || {};
  }
}
