import { gsap } from 'gsap';
import { el, reducedMotion } from './broadcast/dom.js';
import { DesignEngine } from '../design/engine.js';
import { themeTokens } from '../design/theme.js';
import { COMPONENT_RENDERERS } from '../design/render.js';
import { createBuildPill } from './build-pill.js';
import { runBuildSequence, BUILD_DURATION_MS } from './build-sequence.js';

const SECTION_LABELS = {
  Hero: 'Briefing',
  Collection: 'Selection',
  StatBoard: 'At a glance',
  Chart: 'Chart',
  Planner: 'Plan',
  Film: 'Film library',
  Gallery: 'Visual references',
  References: 'Sources',
};

const BUILD_CLASSES = [
  'dx-building', 'dx-build-structure', 'dx-build-components',
  'dx-build-controls', 'dx-build-visuals', 'dx-build-settle',
];

export function mountDesignEngine(root, { engine = new DesignEngine() } = {}) {
  const profiles = engine.list();
  const baseTitle = document.title;
  const previewBar = el('div', 'dx-preview-bar');
  const picker = el('label', '');
  picker.htmlFor = 'dx-profile-picker';
  picker.append(el('strong', '', 'UNIVERSAL DESIGN ENGINE'), el('span', '', 'Preview'));
  const select = el('select', '');
  select.id = 'dx-profile-picker';
  for (const profile of profiles) {
    const option = el('option', '', `${profile.app.name} · ${profile.app.category.replaceAll('-', ' ')}`);
    option.value = profile.app.id;
    select.append(option);
  }
  previewBar.classList.add('dx-preview-bar--xray');
  const xrayButton = el('button', 'dx-xray-open', 'DualSense X-Ray');
  xrayButton.type = 'button';
  xrayButton.setAttribute('aria-label', 'Open the DualSense 3D X-Ray integration prototype');
  previewBar.append(picker, select, xrayButton);
  const stage = el('div', 'dx-stage');
  root.replaceChildren(previewBar, stage);

  let disposers = [];
  let xray = null;
  let xrayLoading = false;
  const builtProfiles = new Set();
  let activeBuild = null;
  let activePill = null;
  let activeCalls = [];
  let activeApp = null;
  let activeSections = null;
  let activeProfileId = null;

  function stopBuild() {
    activeBuild?.cancel();
    activeBuild = null;
    for (const call of activeCalls) call.kill();
    activeCalls = [];
    activePill?.destroy();
    activePill = null;
    if (activeSections) {
      activeSections.inert = false;
      activeSections.querySelectorAll('.is-build-pending, .is-build-entering').forEach((node) => {
        node.classList.remove('is-build-pending', 'is-build-entering');
      });
    }
    if (activeApp) {
      activeApp.classList.remove(...BUILD_CLASSES);
      activeApp.style.removeProperty('--dx-build-progress');
      const nodes = [...activeApp.querySelectorAll('*')];
      nodes.forEach((node) => node.classList.remove('is-build-pending', 'is-build-entering'));
      gsap.killTweensOf(nodes);
    }
    activeSections = null;
    activeApp = null;
  }

  xrayButton.addEventListener('click', async () => {
    if (xray) {
      xray.open();
      return;
    }
    if (xrayLoading) return;
    xrayLoading = true;
    xrayButton.disabled = true;
    const label = xrayButton.textContent;
    xrayButton.textContent = 'Loading X-Ray…';
    try {
      const { mountDualSenseXray } = await import('../design/dualsense/mount.js');
      xray = mountDualSenseXray();
      xray.open();
    } catch (error) {
      xrayButton.textContent = 'X-Ray failed — retry';
      console.error('DualSense X-Ray failed to start', error);
    } finally {
      xrayLoading = false;
      xrayButton.disabled = false;
      if (xray) xrayButton.textContent = label;
    }
  });

  function render(profileId) {
    const profile = engine.byId(profileId);
    const animate = !builtProfiles.has(profileId);
    const buildStart = performance.now();
    document.title = `${profile.app.name} — Universal Design Engine`;
    stopBuild();
    for (const dispose of disposers) dispose?.();
    disposers = [];
    activeProfileId = profileId;

    const app = el('div', 'dx-app');
    for (const [name, value] of Object.entries(themeTokens(profile))) app.style.setProperty(name, value);
    app.style.colorScheme = profile.design.theme.mode;
    app.dataset.profile = profile.app.id;
    app.dataset.display = profile.design.theme.type.display;
    app.dataset.layout = profile.design.composition.layout;
    app.dataset.nav = profile.design.navigation.style;
    app.dataset.build = animate ? 'building' : 'ready';
    app.dataset.buildPhase = animate ? '0' : '5';
    app.dataset.buildControls = animate ? 'locked' : 'ready';
    app.dataset.buildMs = String(BUILD_DURATION_MS);
    if (animate) app.classList.add('dx-building');

    const targetFor = (id) => `dx-${profile.app.id}-${id}`;
    const masthead = el('header', 'dx-masthead');
    const brand = el('button', 'dx-brand');
    brand.type = 'button';
    brand.append(el('span', 'dx-brand-text', profile.design.brand));
    if (profile.app.name.toLowerCase() !== profile.design.brand.toLowerCase()) {
      brand.append(el('small', '', profile.app.name));
    }

    const nav = el('nav', 'dx-nav');
    nav.setAttribute('aria-label', `${profile.app.name} sections`);
    const navButtons = [];
    let goto;

    for (const item of profile.design.navigation.items) {
      const node = el('button', 'dx-nav-item', item.label);
      node.type = 'button';
      node.dataset.target = item.id;
      node.setAttribute('aria-controls', targetFor(item.id));
      node.addEventListener('click', () => goto(item.id));
      navButtons.push(node);
      nav.append(node);
    }
    masthead.append(brand, nav);

    const content = el('main', 'dx-content');
    const inner = el('div', 'dx-inner');
    const sections = el('div', 'dx-sections');
    if (animate) sections.inert = true;
    inner.append(sections);
    content.append(inner);

    const shell = el('div', 'dx-shell');
    shell.append(masthead, content);
    app.append(shell);
    stage.replaceChildren(app);
    activeApp = app;
    activeSections = sections;

    const context = { profile, targetId: targetFor };
    const sectionNodes = [];
    for (const section of profile.design.composition.sections) {
      const renderer = COMPONENT_RENDERERS.get(section.component);
      if (!renderer) throw new Error(`No renderer for ${section.component}`);
      const node = el('section', `dx-section dx-width-${section.width} dx-section--${section.component.toLowerCase()}`);
      node.id = targetFor(section.id);
      node.dataset.section = section.id;
      node.dataset.component = section.component;
      node.setAttribute('aria-label', SECTION_LABELS[section.component] ?? section.component);
      node.tabIndex = -1;
      if (animate) node.classList.add('is-build-pending');
      const dispose = renderer(node, section.props, context);
      if (dispose) disposers.push(dispose);
      sections.append(node);
      sectionNodes.push(node);
    }

    goto = (id) => {
      const node = document.getElementById(targetFor(id));
      if (!node) return;
      navButtons.forEach((button) => {
        if (button.dataset.target === id) button.setAttribute('aria-current', 'location');
        else button.removeAttribute('aria-current');
      });
      if (!sections.inert) node.focus({ preventScroll: true });
      node.scrollIntoView({ behavior: reducedMotion() ? 'instant' : 'smooth', block: 'start' });
    };

    brand.addEventListener('click', () => {
      for (const node of navButtons) node.removeAttribute('aria-current');
      stage.scrollIntoView({ behavior: reducedMotion() ? 'instant' : 'smooth', block: 'start' });
    });

    stage.dataset.build = animate ? 'building' : 'ready';
    stage.dataset.buildProfile = profileId;

    if (!animate) {
      app.classList.add('dx-built');
      return;
    }

    const reduce = reducedMotion();
    stage.dataset.buildStartedAt = String(Math.round(buildStart));
    activePill = createBuildPill(stage, { variant: 'dx-profile-build-pill' });
    activePill.setPhase({ index: 0, label: 'STRUCTURE' });
    const totalSections = Math.max(1, sectionNodes.length);

    const schedule = (callback, delay) => {
      if (delay <= 0) {
        callback();
        return;
      }
      const call = gsap.delayedCall(delay, callback);
      activeCalls.push(call);
    };

    activeBuild = runBuildSequence({
      duration: BUILD_DURATION_MS,
      reducedMotion: reduce,
      maxFrameDelta: 120,
      steps: {
        structure: () => {
          app.dataset.buildPhase = '0';
          app.classList.add('dx-build-structure');
          if (!reduce) {
            gsap.fromTo(masthead, { opacity: 0, y: -12 }, {
              opacity: 1, y: 0, duration: 0.55, ease: 'expo.out', clearProps: 'opacity,transform',
            });
          }
        },
        components: () => {
          app.dataset.buildPhase = '1';
          app.classList.add('dx-build-components');
          sectionNodes.forEach((node, index) => {
            const delay = reduce ? 0 : (index / totalSections) * 0.82;
            schedule(() => {
              node.classList.remove('is-build-pending');
              node.classList.add('is-build-entering');
            }, delay);
            if (reduce) {
              gsap.fromTo(node, { opacity: 0 }, {
                opacity: 1, duration: 0.35, delay, clearProps: 'opacity',
              });
            } else {
              gsap.fromTo(node, { opacity: 0, y: 18, scale: 0.985 }, {
                opacity: 1, y: 0, scale: 1, duration: 0.55, delay,
                ease: 'expo.out', clearProps: 'opacity,transform',
              });
            }
          });
        },
        controls: () => {
          app.dataset.buildPhase = '2';
          app.dataset.buildControls = 'ready';
          app.classList.add('dx-build-controls');
          sections.inert = false;
          const controls = sectionNodes.flatMap((node) => [...node.querySelectorAll('button, select, input, textarea, a[href]')]);
          if (!controls.length) return;
          if (reduce) {
            gsap.fromTo(controls, { opacity: 0.55 }, {
              opacity: 1, duration: 0.3, stagger: 0.01, clearProps: 'opacity',
            });
          } else {
            gsap.fromTo(controls, { opacity: 0.4, scale: 0.94 }, {
              opacity: 1, scale: 1, duration: 0.42, stagger: 0.012,
              ease: 'back.out(1.3)', clearProps: 'opacity,transform',
            });
          }
        },
        effects: () => {
          app.dataset.buildPhase = '3';
          app.classList.add('dx-build-visuals');
          const visuals = sectionNodes.flatMap((node) => [...node.querySelectorAll(
            'img, .dx-hero-art, .dx-chart-bars span, .dx-chart svg, .dx-tactics svg, svg.dx-field, canvas',
          )]);
          if (!visuals.length) return;
          if (reduce) {
            gsap.fromTo(visuals, { opacity: 0.5 }, {
              opacity: 1, duration: 0.35, stagger: 0.02, clearProps: 'opacity',
            });
          } else {
            gsap.fromTo(visuals, { opacity: 0.35, scale: 0.975 }, {
              opacity: 1, scale: 1, duration: 0.55, stagger: 0.025,
              ease: 'expo.out', clearProps: 'opacity,transform',
            });
          }
        },
        settle: () => {
          app.dataset.buildPhase = '4';
          app.classList.add('dx-build-settle');
          if (!reduce) {
            gsap.fromTo(shell, { y: 2 }, {
              y: 0, duration: 0.45, ease: 'expo.out', clearProps: 'transform',
            });
          }
        },
      },
      onPhase: (phase) => {
        activePill?.setPhase(phase);
      },
      onProgress: (progress) => {
        activePill?.setProgress(progress);
        app.style.setProperty('--dx-build-progress', progress.toFixed(3));
      },
      onComplete: () => {
        builtProfiles.add(profileId);
        app.classList.remove(...BUILD_CLASSES);
        app.classList.add('dx-built');
        app.dataset.build = 'ready';
        app.dataset.buildPhase = '5';
        app.dataset.buildControls = 'ready';
        app.dataset.buildCompletedAt = String(Math.round(performance.now()));
        app.style.removeProperty('--dx-build-progress');
        sections.inert = false;
        sectionNodes.forEach((node) => node.classList.remove('is-build-pending', 'is-build-entering'));
        for (const call of activeCalls) call.kill();
        activeCalls = [];
        activePill?.complete();
        activePill = null;
        activeBuild = null;
        if (activeProfileId === profileId) {
          stage.dataset.build = 'ready';
          stage.dataset.buildProfile = profileId;
          activeApp = null;
          activeSections = null;
        }
      },
    });
  }

  select.addEventListener('change', () => render(select.value));
  const initial = profiles.find((profile) => profile.app.id === 'coastline') ?? profiles[0];
  select.value = initial.app.id;
  render(initial.app.id);

  return () => {
    activeBuild?.cancel();
    activeBuild = null;
    for (const call of activeCalls) call.kill();
    activeCalls = [];
    activePill?.destroy();
    activePill = null;
    xray?.dispose();
    xray = null;
    for (const dispose of disposers) dispose?.();
    disposers = [];
    document.title = baseTitle;
    root.replaceChildren();
  };
}
