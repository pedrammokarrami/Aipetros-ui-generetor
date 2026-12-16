/**
 * Stage 2: Discovery
 * Shows resource discovery progress
 */

export async function renderStage2Discovery(state) {
  const stage = document.createElement('section');
  stage.className = 'stage stage-2 discovery';
  stage.innerHTML = `
    <div class="stage-header">
      <h2>Stage 2: Discovery</h2>
      <p>Finding relevant learning resources...</p>
    </div>
    
    <div class="discovery-content">
      <div class="discovery-item" data-section="videos">
        <h3>📹 Video Resources</h3>
        <div class="resource-status">
          <div class="spinner"></div>
          <span>Discovering videos...</span>
        </div>
        <div class="resource-count">${state.discoveredResources.videos.length} videos found</div>
      </div>
      
      <div class="discovery-item" data-section="maps">
        <h3>🗺️ Maps & Visuals</h3>
        <div class="resource-status">
          <div class="spinner"></div>
          <span>Discovering maps...</span>
        </div>
        <div class="resource-count">${state.discoveredResources.maps.length} maps found</div>
      </div>
      
      <div class="discovery-item">
        <h3>📚 Educational Sources</h3>
        <div class="resource-count">${state.discoveredResources.sources.length} sources available</div>
      </div>
      
      <div class="stage-indicator">
        <div class="progress-dot">1</div>
        <div class="progress-line"></div>
        <div class="progress-dot active">2</div>
        <div class="progress-line"></div>
      </div>
    </div>
  `;

  return stage;
}
