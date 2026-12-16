import { UIXEngine } from './engine/UIXEngine.js';
import { renderApp } from './ui/app.js';

// Initialize the PETROS UIX Maker engine
const engine = new UIXEngine();

// Mount the application
const appRoot = document.getElementById('app');
renderApp(appRoot, engine);

// Export for testing
export { engine };
