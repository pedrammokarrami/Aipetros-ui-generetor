/**
 * Intent Classifier
 * 
 * Classifies user intent (tutorial, strategy, boss guide, tactics, etc.)
 * and extracts learning objectives.
 */

export class IntentClassifier {
  constructor() {
    this.intentPatterns = {
      'tutorial': /how to|how do i|teach|guide|tutorial|learn|show me/i,
      'strategy': /strategy|tactics|formation|build|setup|meta|best way/i,
      'boss-guide': /boss|defeat|beat|fight|challenge|encounter/i,
      'mission': /mission|quest|level|campaign|story|objective/i,
      'build': /build|character|class|loadout|equipment|setup/i,
      'competitive': /ranked|competitive|against|opponent|pvp|versus/i,
      'resource': /farming|grinding|resources|materials|currency|loot/i,
    };
  }

  /**
   * Classify the user's intent
   */
  async classify(userRequest, gameAnalysis) {
    const lowerRequest = userRequest.toLowerCase();
    
    // Detect primary intent
    let primaryIntent = 'tutorial';
    for (const [intent, pattern] of Object.entries(this.intentPatterns)) {
      if (pattern.test(userRequest)) {
        primaryIntent = intent;
        break;
      }
    }

    // Extract topic (what specifically to learn)
    const topic = this._extractTopic(userRequest, gameAnalysis);

    return {
      type: primaryIntent,
      topic,
      objective: `${primaryIntent}: ${topic}`,
      fullRequest: userRequest,
      game: gameAnalysis.gameName,
    };
  }

  /**
   * Extract the specific topic from the request
   */
  _extractTopic(userRequest, gameAnalysis) {
    // Remove game name and common words
    let topic = userRequest
      .replace(new RegExp(gameAnalysis.gameName, 'i'), '')
      .replace(/how to|how do i|teach me|show me|what about|tell me/gi, '')
      .trim();

    // Extract meaningful content
    const words = topic.split(/\s+/).filter(w => w.length > 2);
    return words.slice(0, 5).join(' ') || 'General Strategy';
  }
}
