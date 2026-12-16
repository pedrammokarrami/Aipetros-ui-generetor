/**
 * Stage 3: Visual Generation
 * Shows template selection and motion generation
 */

export async function renderStage3Visual(state) {
  const stage = document.createElement('section');
  stage.className = 'stage stage-3 visual-generation';
  stage.innerHTML = `
    <div class="stage-header">
      <h2>Stage 3: Visual Generation</h2>
      <p>Composing the educational interface...</p>
    </div>
    
    <div class="visual-content">
      <div class="template-info">
        <h3>Visual Design Template</h3>
        <div class="template-name">${state.layout.name}</div>
        <p class="template-description">${state.layout.sections.length} sections composed</p>
      </div>
      
      <div class="color-preview">
        <h3>Design Colors</h3>
        <div class="colors">
          <div class="color-swatch" style="background-color: ${state.layout.colors.primary}">
            <span>Primary</span>
          </div>
          <div class="color-swatch" style="background-color: ${state.layout.colors.accent}">
            <span>Accent</span>
          </div>
          <div class="color-swatch" style="background-color: ${state.layout.colors.background}">
            <span>Background</span>
          </div>
        </div>
      </div>
      
      <div class="sections-preview">
        <h3>Layout Sections</h3>
        <ul>
          ${state.layout.sections.map(s => `<li>${s.id}: ${s.type}</li>`).join('')}
        </ul>
      </div>
      
      <div class="stage-indicator">
        <div class="progress-dot">1</div>
        <div class="progress-line"></div>
        <div class="progress-dot">2</div>
        <div class="progress-line"></div>
        <div class="progress-dot active">3</div>
        <div class="progress-line"></div>
      </div>
    </div>
  `;

  return stage;
}
