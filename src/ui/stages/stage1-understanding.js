/**
 * Stage 1: Understanding
 * Shows game detection and learning objective identification
 */

export async function renderStage1Understanding(state) {
  const stage = document.createElement('section');
  stage.className = 'stage stage-1 understanding';
  stage.innerHTML = `
    <div class="stage-header">
      <h2>Stage 1: Understanding</h2>
    </div>
    
    <div class="understanding-content">
      <div class="detected-game">
        <h3>Game Detected</h3>
        <div class="game-name">${state.gameName}</div>
      </div>
      
      <div class="detected-genre">
        <h3>Genre Classification</h3>
        <div class="genre-badge">${state.genre}</div>
      </div>
      
      <div class="learning-objective">
        <h3>Your Learning Objective</h3>
        <div class="objective-text">${state.learningObjective}</div>
      </div>
      
      <div class="stage-indicator">
        <div class="progress-dot active">1</div>
        <div class="progress-line"></div>
      </div>
    </div>
  `;

  return stage;
}
