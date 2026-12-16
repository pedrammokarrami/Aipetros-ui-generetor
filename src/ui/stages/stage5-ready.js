/**
 * Stage 5: Ready
 * Shows the final, complete interactive gaming coach experience
 */

export async function renderStage5Ready(state) {
  const stage = document.createElement('section');
  stage.className = 'stage stage-5 ready final-academy';
  stage.innerHTML = `
    <div class="stage-header">
      <h2>Your Gaming Coach Academy is Ready</h2>
    </div>
    
    <div class="final-content">
      <div class="academy-hero">
        <h1>${state.gameName} Academy</h1>
        <p class="objective">${state.learningObjective}</p>
      </div>
      
      <div class="academy-sections">
        ${state.educationalContent.sections.map((section, idx) => renderCoachSection(section, idx)).join('')}
      </div>
      
      <div class="stage-complete">
        <div class="checkmark">✓</div>
        <p>Generation complete!</p>
      </div>
    </div>
  `;

  return stage;
}

function renderCoachSection(section, index) {
  if (section.type === 'overview') {
    return `
      <div class="academy-section overview-section">
        <h2>${section.title}</h2>
        <div class="overview-grid">
          <div class="overview-item">
            <strong>Game:</strong> ${section.content.game}
          </div>
          <div class="overview-item">
            <strong>Objective:</strong> ${section.content.objective}
          </div>
          <div class="overview-item">
            <strong>Difficulty:</strong> ${section.content.difficulty}
          </div>
          <div class="overview-item">
            <strong>Estimated Time:</strong> ${section.content.timeEstimate}
          </div>
        </div>
      </div>
    `;
  }

  if (section.type === 'video-collection') {
    return `
      <div class="academy-section video-section">
        <h2>${section.title}</h2>
        <div class="video-status">
          ${section.content.videos.length > 0 
            ? `<p>${section.content.videos.length} video(s) available</p>` 
            : '<p>Video resources currently unavailable - discovery continues</p>'}
        </div>
      </div>
    `;
  }

  if (section.type === 'map-collection') {
    return `
      <div class="academy-section map-section">
        <h2>${section.title}</h2>
        <div class="map-status">
          ${section.content.maps.length > 0 
            ? `<p>${section.content.maps.length} map(s) available</p>` 
            : '<p>Map resources currently unavailable - discovery continues</p>'}
        </div>
      </div>
    `;
  }

  if (section.type === 'analysis') {
    return `
      <div class="academy-section analysis-section">
        <h2>${section.title}</h2>
        <div class="analysis-content">
          <div class="subsection">
            <h3>Strategy</h3>
            <ul>
              <li><strong>Primary:</strong> ${section.content.strategy.primary}</li>
              <li><strong>Secondary:</strong> ${section.content.strategy.secondary}</li>
              <li><strong>Tertiary:</strong> ${section.content.strategy.tertiary}</li>
            </ul>
          </div>
          
          <div class="subsection">
            <h3>Step-by-Step</h3>
            <ol>
              ${section.content.stepByStep.map(step => 
                `<li><strong>Step ${step.step}:</strong> ${step.title} - ${step.description}</li>`
              ).join('')}
            </ol>
          </div>
          
          <div class="subsection">
            <h3>Common Mistakes to Avoid</h3>
            <ul>
              ${section.content.commonMistakes.map(item =>
                `<li><strong>❌ ${item.mistake}</strong> → ✓ ${item.fix}</li>`
              ).join('')}
            </ul>
          </div>
          
          <div class="subsection">
            <h3>Advanced Tips</h3>
            <ul>
              ${section.content.advancedTips.map(tip => `<li>💡 ${tip}</li>`).join('')}
            </ul>
          </div>
        </div>
      </div>
    `;
  }

  if (section.type === 'control-guide') {
    return `
      <div class="academy-section control-section">
        <h2>${section.title}</h2>
        <div class="control-scheme">
          <strong>Control Scheme:</strong> ${section.content.controlScheme}
        </div>
        
        <div class="controls-grid">
          <div class="subsection">
            <h3>Basic Controls</h3>
            <table>
              <tbody>
                ${section.content.basicControls.map(ctrl =>
                  `<tr><td><strong>${ctrl.input}</strong></td><td>${ctrl.action}</td></tr>`
                ).join('')}
              </tbody>
            </table>
          </div>
          
          <div class="subsection">
            <h3>Practice Exercises</h3>
            <ul>
              ${section.content.practiceExercises.map(ex =>
                `<li><strong>${ex.exercise}</strong> (${ex.duration})</li>`
              ).join('')}
            </ul>
          </div>
        </div>
      </div>
    `;
  }

  return '';
}
