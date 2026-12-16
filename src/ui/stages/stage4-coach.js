/**
 * Stage 4: Coach Generation
 * Shows educational content generation
 */

export async function renderStage4Coach(state) {
  const stage = document.createElement('section');
  stage.className = 'stage stage-4 coach-generation';
  stage.innerHTML = `
    <div class="stage-header">
      <h2>Stage 4: Coach Generation</h2>
      <p>Generating your educational content...</p>
    </div>
    
    <div class="coach-content">
      <div class="pillars-overview">
        <h3>Four Educational Pillars</h3>
        
        <div class="pillar">
          <div class="pillar-icon">📺</div>
          <div class="pillar-title">Video Discovery</div>
          <div class="pillar-status">
            ${state.educationalContent.sections[1].content.videos.length > 0 ? '✓ Active' : '○ Unavailable'}
          </div>
        </div>
        
        <div class="pillar">
          <div class="pillar-icon">🗺️</div>
          <div class="pillar-title">Maps & Resources</div>
          <div class="pillar-status">
            ${state.educationalContent.sections[2].content.maps.length > 0 ? '✓ Active' : '○ Unavailable'}
          </div>
        </div>
        
        <div class="pillar">
          <div class="pillar-icon">🎯</div>
          <div class="pillar-title">Game Analysis</div>
          <div class="pillar-status">✓ Active</div>
        </div>
        
        <div class="pillar">
          <div class="pillar-icon">🎮</div>
          <div class="pillar-title">Control Training</div>
          <div class="pillar-status">✓ Active</div>
        </div>
      </div>
      
      <div class="content-preview">
        <h3>Content Structure</h3>
        <ul>
          ${state.educationalContent.sections.map(s => 
            `<li><strong>${s.title}</strong>: ${s.pillar || ''}</li>`
          ).join('')}
        </ul>
      </div>
      
      <div class="stage-indicator">
        <div class="progress-dot">1</div>
        <div class="progress-line"></div>
        <div class="progress-dot">2</div>
        <div class="progress-line"></div>
        <div class="progress-dot">3</div>
        <div class="progress-line"></div>
        <div class="progress-dot active">4</div>
        <div class="progress-line"></div>
      </div>
    </div>
  `;

  return stage;
}
