// Specific goals outrank generic request phrasing. Ties follow this explicit priority.
const RULES = [
  ['boss-guide', 8, /\b(boss|bosses|boss fight)\b/gi],
  ['mission', 7, /\b(walkthrough|missions?|quests?|campaign)\b/gi],
  ['control-training', 6, /\b(controls?|buttons?|skill moves?|jockey|finesse shot|bindings?)\b/gi],
  ['strategy', 5, /\b(strategy|strategies|tactics?|tactical|formations?|defend|pressing|build[ -]up|possession|transitions?|attacking)\b/gi],
  ['build', 5, /\b(loadouts?|equipment|character build)\b/gi],
  ['resource', 5, /\b(crafting|gathering|farming|resources?)\b/gi],
  ['competitive', 3, /\b(ranked|competitive|opponents?|pvp|versus)\b/gi],
  ['tutorial', 1, /\b(how to|how do i|teach|guide|tutorial|learn|show me)\b/gi],
];

export class IntentClassifier {
  async classify(userRequest, gameAnalysis) {
    const type = RULES.map(([kind, weight, pattern]) => [kind, Math.min(3, [...userRequest.matchAll(pattern)].length) * weight])
      .sort((a, b) => b[1] - a[1]).find(([, score]) => score > 0)?.[0] ?? 'tutorial';
    const topic = userRequest
      .replace(/\b(?:EA Sports FC(?:\s*\d{2})?|FC\s*25)\b/gi, '')
      .split(gameAnalysis.gameName).join('')
      .replace(/^(how (to|do i)|teach me|show me|what about|tell me)\s+/i, '')
      .replace(/\s+(in|on|for)\s*[?.!]*$/i, '').replace(/[?.!]+$/, '').trim().slice(0, 160) || 'General strategy';
    return { type, topic, objective: `${type}: ${topic}`, fullRequest: userRequest, game: gameAnalysis.gameName };
  }
}