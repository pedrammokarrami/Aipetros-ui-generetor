/**
 * Main App Component
 * 
 * Entry point for the UI. Manages the input form and engine initialization.
 */

import { ProgressiveRenderer } from './ProgressiveRenderer.js';

export async function renderApp(appRoot, engine) {
  // Create main layout
  const app = document.createElement('div');
  app.className = 'app-container';
  app.innerHTML = `
    <header class="app-header">
      <div class="header-content">
        <h1>PETROS UIX Maker</h1>
        <p>Generative Gaming Coach Academy</p>
      </div>
    </header>
    
    <main class="app-main">
      <div class="input-section">
        <form id="request-form" class="request-form">
          <div class="form-group">
            <label for="user-request">What would you like to learn?</label>
            <textarea 
              id="user-request" 
              name="request"
              placeholder="Example: Teach me the best Barcelona attacking tactics in EA Sports FC"
              rows="3"
            ></textarea>
          </div>
          <button type="submit" class="submit-btn">Generate Learning Experience</button>
        </form>
        
        <div class="quick-examples">
          <p>Quick examples:</p>
          <ul>
            <li><button class="example-btn" data-request="How do I complete a story mission in Red Dead Redemption 2?">Red Dead 2 Mission Guide</button></li>
            <li><button class="example-btn" data-request="Teach me Barcelona attacking tactics in EA Sports FC">EA Sports FC Tactics</button></li>
            <li><button class="example-btn" data-request="How do I defend this map in Valorant?">Valorant Defense Strategy</button></li>
          </ul>
        </div>
      </div>
      
      <div id="generation-output" class="generation-output"></div>
    </main>
  `;

  appRoot.appendChild(app);

  // Setup form handling
  const form = app.querySelector('#request-form');
  const requestInput = app.querySelector('#user-request');
  const outputContainer = app.querySelector('#generation-output');
  const exampleButtons = app.querySelectorAll('.example-btn');

  // Example button handlers
  exampleButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const request = btn.getAttribute('data-request');
      requestInput.value = request;
      form.dispatchEvent(new Event('submit'));
    });
  });

  // Form submission handler
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const userRequest = requestInput.value.trim();

    if (!userRequest) {
      alert('Please enter a request');
      return;
    }

    // Clear previous output
    outputContainer.innerHTML = '';

    // Disable form
    form.style.display = 'none';

    try {
      // Initialize renderer
      const renderer = new ProgressiveRenderer(outputContainer, engine);

      // Start generation
      await engine.generate(userRequest);
    } catch (error) {
      outputContainer.innerHTML = `
        <div class="error-panel">
          <h2>Error</h2>
          <p>${error.message}</p>
        </div>
      `;
      form.style.display = 'block';
    }
  });
}
