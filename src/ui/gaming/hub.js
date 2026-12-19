import { el, reducedMotion } from '../broadcast/dom.js';
import { gsap } from 'gsap';
import { GAMING_CAPABILITIES } from '../../data/gaming/capabilities.js';
import { targetFor } from '../../api/targets.js';
import { BUILD_DURATION_MS, runBuildSequence } from '../build-sequence.js';
import { createBuildPill } from '../build-pill.js';

// The four workspaces are imported on demand so the overview costs nothing but
// its cards. Each loader is a static specifier so Vite can split it cleanly.
const WORKSPACES = {
  walkthrough: () => import('./walkthrough.js').then((module) => module.createWalkthrough),
  candy: () => import('./candy-solver.js').then((module) => module.createCandySolver),
  cs2: () => import('./cs2-coach.js').then((module) => module.createAimCoach),
  cod: () => import('./weapon-intel.js').then((module) => module.createWeaponIntel),
};

function glyph(kind) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 32 32');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'gi-glyph');
  const paths = {
    route: '<path d="M5 26c4-1 5-7 9-8s6 3 10-2 3-9 3-9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-dasharray="4 3"/><circle cx="5" cy="26" r="2.6" fill="currentColor"/><circle cx="27" cy="7" r="2.6" fill="currentColor"/>',
    grid: '<rect x="5" y="5" width="8" height="8" rx="1.6" fill="none" stroke="currentColor" stroke-width="2"/><rect x="19" y="5" width="8" height="8" rx="1.6" fill="none" stroke="currentColor" stroke-width="2"/><rect x="5" y="19" width="8" height="8" rx="1.6" fill="none" stroke="currentColor" stroke-width="2"/><rect x="19" y="19" width="8" height="8" rx="1.6" fill="currentColor"/>',
    crosshair: '<circle cx="16" cy="16" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 3v7M16 22v7M3 16h7M22 16h7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="16" cy="16" r="2" fill="currentColor"/>',
    weapon: '<path d="M4 18h13l3 2h7l2-1.5L31 20l-2 1.5h-7l-3 2H9l-2-2H4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 18v5h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  };
  svg.innerHTML = paths[kind] ?? paths.route;
  return svg;
}

export function mountGamingIntelligence(host, { onExit, onBuilt, alreadyBuilt = false } = {}) {
  const reduce = reducedMotion();
  let activeId = null;
  let workspace = null;
  let transition = null;

  const root = el('section', 'gi-root');
  root.dataset.view = 'overview';
  root.dataset.build = alreadyBuilt ? 'ready' : 'idle';
  root.setAttribute('aria-label', 'Gaming intelligence');

  const bar = el('div', 'gi-bar');
  const barLeft = el('div', 'gi-bar-left');
  barLeft.append(el('span', 'gi-bar-mark', 'GI'), el('strong', '', 'GAMING INTELLIGENCE'));
  const barTabs = el('div', 'gi-tabs');
  barTabs.setAttribute('role', 'tablist');
  barTabs.setAttribute('aria-label', 'Gaming intelligence modules');
  const overviewTab = el('button', 'gi-tab', 'System overview');
  overviewTab.type = 'button';
  overviewTab.setAttribute('role', 'tab');
  barTabs.append(overviewTab);
  const tabButtons = new Map();
  for (const capability of GAMING_CAPABILITIES) {
    const tab = el('button', 'gi-tab');
    tab.type = 'button';
    tab.setAttribute('role', 'tab');
    tab.dataset.capability = capability.id;
    tab.append(el('span', 'gi-tab-index', capability.index), document.createTextNode(capability.title));
    tab.addEventListener('click', () => open(capability.id));
    barTabs.append(tab);
    tabButtons.set(capability.id, tab);
  }
  const xrayButton = el('button', 'gi-bar-xray', 'Input X-Ray');
  xrayButton.type = 'button';
  xrayButton.setAttribute('aria-label', 'Open the Universal Input X-Ray');
  xrayButton.addEventListener('click', async () => {
    try {
      const { openInputXray } = await import('../input-xray/overlay.js');
      const target = activeId ? targetFor(activeId) : null;
      openInputXray({ gameId: target?.gameId ?? 'general' });
    } catch (error) {
      console.error('Input X-Ray failed to open', error);
      setOverviewStatus('Input X-Ray could not be opened.', 'error');
    }
  });
  const closeButton = el('button', 'gi-bar-exit', 'Close');
  closeButton.type = 'button';
  bar.append(barLeft, barTabs, xrayButton, closeButton);

  const stage = el('div', 'gi-stage');
  const overview = el('div', 'gi-overview');

  const hero = el('div', 'gi-overview-hero');
  const heroTitle = el('h1', 'gi-hero-title');
  heroTitle.append(document.createTextNode('One system for '), el('span', '', 'every game problem.'));
  hero.append(
    el('span', 'gi-eyebrow', 'PETROS GAMING INTELLIGENCE'),
    heroTitle,
    el('p', 'gi-hero-sub', 'Four working assistant modules in one surface. Pick a capability and it opens here — same page, same design language, no reload.'),
  );

  const grid = el('div', 'gi-cards');
  const status = el('p', 'gi-status-line');

  overview.append(hero, grid, status);
  stage.append(overview);
  root.append(bar, stage);
  host.append(root);

  const cardButtons = new Map();
  for (const capability of GAMING_CAPABILITIES) {
    const card = el('button', `gi-card gi-card--${capability.id}`);
    card.type = 'button';
    card.dataset.capability = capability.id;
    const cardTop = el('div', 'gi-card-top');
    cardTop.append(el('span', 'gi-card-index', capability.index), glyph(capability.glyph));
    const cardBody = el('div', 'gi-card-body');
    cardBody.append(
      el('strong', 'gi-card-title', capability.title),
      el('span', 'gi-card-tag', capability.status),
      el('p', 'gi-card-detail', capability.summary),
    );
    const cardFoot = el('span', 'gi-card-foot');
    cardFoot.append(document.createTextNode(capability.action), el('span', 'gi-card-arrow', '→'));
    card.append(cardTop, cardBody, cardFoot);
    card.addEventListener('click', () => open(capability.id));
    grid.append(card);
    cardButtons.set(capability.id, card);
  }

  function setOverviewStatus(text, tone = '') {
    status.textContent = text;
    status.dataset.tone = tone;
  }

  function markTabs() {
    for (const [id, tab] of tabButtons) {
      const active = id === activeId;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
    }
    overviewTab.classList.toggle('is-active', activeId === null);
    overviewTab.setAttribute('aria-selected', String(activeId === null));
    for (const [id, card] of cardButtons) card.classList.toggle('is-open', id === activeId);
  }

  function teardownWorkspace() {
    if (!workspace) return;
    try {
      workspace.destroy?.();
    } catch (error) {
      console.error('Gaming module cleanup failed', error);
    }
    workspace.root.remove();
    workspace = null;
  }

  function closeWorkspace({ animated = true } = {}) {
    pendingId = null;
    if (!workspace) {
      activeId = null;
      root.dataset.view = 'overview';
      markTabs();
      overview.hidden = false;
      stage.querySelector('.gi-loading')?.remove();
      return;
    }
    const node = workspace.root;
    teardownWorkspace();
    activeId = null;
    root.dataset.view = 'overview';
    markTabs();
    overview.hidden = false;
    if (!animated || reduce) {
      overview.style.opacity = '1';
      overview.style.transform = 'none';
      return;
    }
    gsap.fromTo(overview, { opacity: 0, y: 12 }, {
      opacity: 1, y: 0, duration: 0.34, ease: 'expo.out', clearProps: 'opacity,transform',
    });
    gsap.fromTo(node, { opacity: 1, scale: 1 }, {
      opacity: 0, scale: 0.985, duration: 0.18, ease: 'power2.in',
    });
  }

  let pendingId = null;

  async function open(id) {
    const capability = GAMING_CAPABILITIES.find((entry) => entry.id === id);
    if (!capability) return;
    if (activeId === id) {
      closeWorkspace();
      return;
    }

    // Swap workspaces inside the same stage. The old module is torn down fully
    // so its object URLs and listeners do not leak.
    teardownWorkspace();
    pendingId = id;
    activeId = id;
    root.dataset.view = 'workspace';
    root.dataset.capability = id;
    markTabs();

    const loader = WORKSPACES[id];
    if (!loader) {
      activeId = null;
      pendingId = null;
      root.dataset.view = 'overview';
      markTabs();
      setOverviewStatus(`${capability.title} is not available.`, 'error');
      return;
    }

    // Placeholder occupies the stage while the module chunk arrives, so opening a
    // module never shows an empty region.
    const placeholder = el('div', 'gi-loading');
    placeholder.append(
      el('span', 'gi-loading-pulse'),
      el('strong', '', capability.title),
      el('small', '', 'Loading workspace…'),
    );
    stage.append(placeholder);
    overview.hidden = true;
    setOverviewStatus(`Opening ${capability.title}…`);

    let create;
    try {
      create = await loader();
    } catch (error) {
      console.error(`The ${capability.title} workspace failed to load`, error);
      placeholder.remove();
      activeId = null;
      pendingId = null;
      root.dataset.view = 'overview';
      overview.hidden = false;
      markTabs();
      setOverviewStatus(`${capability.title} could not be loaded. ${error.message}`, 'error');
      return;
    }

    // The visitor may have switched or closed while the chunk was loading.
    if (pendingId !== id) {
      placeholder.remove();
      return;
    }

    let created = null;
    try {
      created = create({ onExit: () => closeWorkspace() });
    } catch (error) {
      console.error(`The ${capability.title} workspace failed to open`, error);
      placeholder.remove();
      activeId = null;
      pendingId = null;
      root.dataset.view = 'overview';
      overview.hidden = false;
      markTabs();
      setOverviewStatus(`${capability.title} could not be opened. ${error.message}`, 'error');
      return;
    }

    placeholder.remove();
    workspace = created;
    pendingId = null;
    stage.append(workspace.root);
    setOverviewStatus('');

    if (reduce) return;
    transition?.kill();
    transition = gsap.fromTo(workspace.root, { opacity: 0, y: 14 }, {
      opacity: 1, y: 0, duration: 0.4, ease: 'expo.out', clearProps: 'opacity,transform',
    });
  }

  overviewTab.addEventListener('click', () => closeWorkspace());
  closeButton.addEventListener('click', () => {
    closeWorkspace({ animated: false });
    onExit?.();
  });

  function onKeydown(event) {
    if (event.key === 'Escape' && activeId) {
      event.preventDefault();
      closeWorkspace();
    }
  }
  document.addEventListener('keydown', onKeydown);

  setOverviewStatus('Four workspaces ready. Every module opens in place.');

  // Five-second visible construction of the gaming surface itself. The cards,
  // tab bar and hero are the real components being revealed in order; nothing
  // here is a fake loading screen, and once the session flag is set the caller
  // never runs it again.
  let buildRun = null;
  function runBuild() {
    if (buildRun || reduce) return;
    root.dataset.build = 'building';
    const pill = createBuildPill(root, { variant: 'gi-build-pill' });
    pill.setPhase({ index: 0, label: 'STRUCTURE' });
    const cards = [...grid.children];
    cards.forEach((card) => card.classList.add('is-build-pending'));
    const tabs = [...barTabs.children];
    buildRun = runBuildSequence({
      duration: BUILD_DURATION_MS,
      reducedMotion: reduce,
      maxFrameDelta: 120,
      steps: {
        structure: () => {
          root.dataset.buildPhase = '1';
          root.classList.add('gi-build-structure');
        },
        components: () => {
          root.dataset.buildPhase = '2';
          root.classList.add('gi-build-components');
          cards.forEach((card, index) => {
            gsap.delayedCall(index * 0.12, () => {
              card.classList.remove('is-build-pending');
              gsap.fromTo(card, { opacity: 0, y: 14, scale: 0.97 }, {
                opacity: 1, y: 0, scale: 1, duration: 0.5, ease: 'expo.out', clearProps: 'opacity,transform',
              });
            });
          });
        },
        controls: () => {
          root.dataset.buildPhase = '3';
          root.classList.add('gi-build-controls');
          gsap.fromTo(tabs, { opacity: 0.4 }, {
            opacity: 1, duration: 0.34, stagger: 0.03, ease: 'power2.out', clearProps: 'opacity',
          });
          gsap.fromTo([...bar.querySelectorAll('button')], { opacity: 0.5 }, {
            opacity: 1, duration: 0.3, stagger: 0.02, clearProps: 'opacity',
          });
        },
        effects: () => {
          root.dataset.buildPhase = '4';
          root.classList.add('gi-build-effects');
        },
        settle: () => {
          root.dataset.buildPhase = '5';
          root.classList.add('gi-build-settle');
        },
      },
      onPhase: (phase) => pill.setPhase(phase),
      onProgress: (progress) => pill.setProgress(progress),
      onComplete: () => {
        buildRun = null;
        root.dataset.build = 'ready';
        root.classList.remove('gi-build-structure', 'gi-build-components', 'gi-build-controls', 'gi-build-effects', 'gi-build-settle');
        for (const card of cards) card.classList.remove('is-build-pending');
        pill.complete();
        onBuilt?.();
      },
    });
  }

  

  return {
    root,
    open,
    close: closeWorkspace,
    runBuild,
    get active() {
      return activeId;
    },
    destroy() {
      document.removeEventListener('keydown', onKeydown);
      buildRun?.cancel();
      transition?.kill();
      teardownWorkspace();
      root.remove();
    },
  };
}