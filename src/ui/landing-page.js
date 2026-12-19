import { gsap } from 'gsap';
import { el, reducedMotion } from './broadcast/dom.js';
import { createBuildPill } from './build-pill.js';
import { BUILD_DURATION_MS, runBuildSequence } from './build-sequence.js';
import { GAMING_CAPABILITIES } from '../data/gaming/capabilities.js';

const LANDING_BUILT_KEY = 'petros-landing-v1-built';
const VIDEO_PATH = 'media/landing-sample.mp4';
const GAMING_BUILT_KEY = 'petros-gaming-v1-built';

function icon(name) {
  const paths = {
    play: '<path d="M8 5.5v13l10.5-6.5L8 5.5Z" fill="currentColor"/>',
    pause: '<path d="M7.5 5.5h3v13h-3v-13Zm6 0h3v13h-3v-13Z" fill="currentColor"/>',
    sound: '<path d="M4.5 9.5h3.2L12 6v12l-4.3-3.5H4.5v-5Zm10.2.3c1.2.8 1.9 2.1 1.9 3.7 0 1.5-.7 2.9-1.9 3.7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    mute: '<path d="M4.5 9.5h3.2L12 6v12l-4.3-3.5H4.5v-5Zm10.3 1 5 5m0-5-5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    full: '<path d="M5 9V5h4M15 5h4v4M19 15v4h-4M9 19H5v-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    arrow: '<path d="M5 12h13m-5-5 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    chevron: '<path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  };
  const node = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  node.setAttribute('viewBox', '0 0 24 24');
  node.setAttribute('aria-hidden', 'true');
  node.setAttribute('class', 'lp-icon');
  node.innerHTML = paths[name] ?? '';
  return node;
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  return `${minutes}:${String(total % 60).padStart(2, '0')}`;
}

function videoUrl() {
  const base = import.meta.env.BASE_URL ?? '/';
  return `${base.endsWith('/') ? base : `${base}/`}${VIDEO_PATH}`;
}

export function mountLandingPage(root, { onController } = {}) {
  const baseTitle = document.title;
  document.title = 'PETROS UIX — Controller Test Lab';
  const reduce = reducedMotion();
  let pageBuilt = false;
  try {
    pageBuilt = window.sessionStorage.getItem(LANDING_BUILT_KEY) === '1';
  } catch {
    pageBuilt = false;
  }

  let buildRun = null;
  let buildCalls = [];
  let pill = null;
  let controllerViewer = null;
  let controllerLoading = false;
  let gamingHub = null;
  let gamingLoading = false;
  let gamingBuilt = false;
  try {
    gamingBuilt = window.sessionStorage.getItem(GAMING_BUILT_KEY) === '1';
  } catch {
    gamingBuilt = false;
  }
  let engineOverlay = null;
  let engineHost = null;
  let engineDispose = null;
  let engineLoading = false;
  let fullscreenFallback = false;
  let pseudoFullscreen = false;
  let videoBlobUrl = null;
  let videoLoadPromise = null;
  let fallbackMode = false;
  let fallbackPlaying = false;
  let fallbackRaf = 0;
  let fallbackBase = 0;
  let fallbackOffset = 0;
  let fallbackSeekBusy = false;
  let fallbackLastFrameAt = 0;
  let fallbackSeekTimer = 0;

  const page = el('div', 'lp-root');
  page.dataset.build = pageBuilt ? 'ready' : 'building';
  page.dataset.video = 'idle';
  if (pageBuilt) page.classList.add('lp-ready');

  const atmosphere = el('div', 'lp-atmos');
  atmosphere.setAttribute('aria-hidden', 'true');
  atmosphere.append(
    el('span', 'lp-glow lp-glow--a'),
    el('span', 'lp-glow lp-glow--b'),
    el('span', 'lp-ring lp-ring--a'),
    el('span', 'lp-ring lp-ring--b'),
    el('span', 'lp-ring lp-ring--c'),
    el('span', 'lp-grid'),
    el('span', 'lp-sheen'),
  );

  const nav = el('header', 'lp-nav');
  const brand = el('div', 'lp-brand');
  const brandMark = el('span', 'lp-brand-mark');
  brandMark.append(el('i', ''), el('i', ''));
  const brandCopy = el('span', 'lp-brand-copy');
  brandCopy.append(el('strong', '', 'PETROS UIX'), el('small', '', 'GAMING INTELLIGENCE'));
  brand.append(brandMark, brandCopy);
  const navActions = el('div', 'lp-nav-actions');
  const designButton = el('button', 'lp-nav-link');
  designButton.type = 'button';
  designButton.append(el('span', 'lp-long', 'Design previews'), el('span', 'lp-short', 'Previews'));
  const navGamingButton = el('button', 'lp-nav-link lp-nav-link--gaming');
  navGamingButton.type = 'button';
  navGamingButton.append(el('span', 'lp-long', 'Gaming intelligence'), el('span', 'lp-short', 'Gaming'));
  const navTestButton = el('button', 'lp-nav-cta', 'Controller test');
  navTestButton.type = 'button';
  navTestButton.append(icon('chevron'));
  navActions.append(navGamingButton, designButton, navTestButton);
  nav.append(brand, navActions);

  const main = el('main', 'lp-main');
  const hero = el('section', 'lp-hero');
  hero.setAttribute('aria-labelledby', 'lp-title');
  const heroCopy = el('div', 'lp-hero-copy');
  const kicker = el('span', 'lp-kicker');
  kicker.append(el('i', ''), document.createTextNode('AI GAMING INTELLIGENCE / FOUR LIVE MODULES'));
  const title = el('h1', 'lp-title');
  title.id = 'lp-title';
  title.append(document.createTextNode('Every game problem.'), el('span', '', 'One surface.'));
  const lede = el('p', 'lp-lede', 'Walkthroughs, a match-3 solver, an aim and sensitivity coach and weapon build intel — four working modules in the same page, plus the DualSense X-Ray input lab.');
  const heroActions = el('div', 'lp-actions');
  const testButton = el('button', 'lp-cta');
  testButton.type = 'button';
  testButton.append(el('span', '', 'Open gaming intelligence'), icon('arrow'));
  const demoButton = el('button', 'lp-ghost');
  demoButton.type = 'button';
  demoButton.append(el('span', 'lp-play-dot', ''));
  demoButton.append(document.createTextNode('Watch demo'));
  heroActions.append(testButton, demoButton);
  const facts = el('div', 'lp-facts');
  facts.append(
    el('span', '', '4 modules'),
    el('span', '', 'Local solver'),
    el('span', '', '17 X-Ray hotspots'),
  );
  heroCopy.append(kicker, title, lede, heroActions, facts);
  hero.append(heroCopy);

  const videoSection = el('section', 'lp-video-section');
  videoSection.id = 'lp-video';
  videoSection.setAttribute('aria-labelledby', 'lp-video-title');
  const videoHead = el('div', 'lp-video-head');
  const videoHeadCopy = el('div', '');
  const videoEyebrow = el('span', 'lp-eyebrow', 'PROMO / DEMO REEL');
  const videoTitle = el('h2', '', 'See the lab in motion.');
  videoTitle.id = 'lp-video-title';
  videoHeadCopy.append(videoEyebrow, videoTitle);
  const videoTag = el('span', 'lp-video-tag', 'SAMPLE CLIP');
  videoHead.append(videoHeadCopy, videoTag);

  const videoStage = el('div', 'lp-video-stage');
  videoStage.dataset.state = 'idle';
  videoStage.tabIndex = 0;
  videoStage.setAttribute('aria-label', 'Cinematic video playback stage');
  const video = el('video', 'lp-video');
  video.preload = 'metadata';
  video.playsInline = true;
  video.setAttribute('playsinline', '');
  video.setAttribute('webkit-playsinline', '');
  const videoCanvas = el('canvas', 'lp-video-canvas');
  videoCanvas.hidden = true;
  videoCanvas.setAttribute('aria-hidden', 'true');
  const videoShade = el('span', 'lp-video-shade');
  videoShade.setAttribute('aria-hidden', 'true');
  const placeholder = el('div', 'lp-placeholder');
  placeholder.setAttribute('aria-hidden', 'true');
  const placeholderOrb = el('span', 'lp-placeholder-orb');
  placeholderOrb.append(el('i', ''), el('i', ''));
  const placeholderCopy = el('span', 'lp-placeholder-copy');
  placeholderCopy.append(el('strong', '', 'Playback stage'), el('small', '', 'Press play to load the clip'));
  placeholder.append(placeholderOrb, placeholderCopy);

  const bigPlay = el('button', 'lp-big-play');
  bigPlay.type = 'button';
  bigPlay.setAttribute('aria-label', 'Play video');
  bigPlay.append(icon('play'));
  const empty = el('div', 'lp-video-empty');
  empty.hidden = true;
  empty.append(icon('play'), el('strong', '', 'Video source unavailable'), el('small', '', 'Add a clip to enable playback.'));

  const videoBar = el('div', 'lp-video-bar');
  const playToggle = el('button', 'lp-video-btn lp-play-toggle');
  playToggle.type = 'button';
  playToggle.setAttribute('aria-label', 'Play video');
  playToggle.append(icon('play'));
  const seek = el('input', 'lp-video-seek');
  seek.type = 'range';
  seek.min = '0';
  seek.max = '1000';
  seek.value = '0';
  seek.step = '1';
  seek.setAttribute('aria-label', 'Seek video');
  const timeText = el('span', 'lp-video-time', '0:00 / 0:00');
  const muteButton = el('button', 'lp-video-btn lp-mute');
  muteButton.type = 'button';
  muteButton.setAttribute('aria-label', 'Mute video');
  muteButton.setAttribute('aria-pressed', 'false');
  muteButton.append(icon('sound'));
  const fullButton = el('button', 'lp-video-btn lp-fullscreen');
  fullButton.type = 'button';
  fullButton.setAttribute('aria-label', 'Enter full screen');
  fullButton.append(icon('full'));
  videoBar.append(playToggle, seek, timeText, muteButton, fullButton);

  videoStage.append(video, videoCanvas, videoShade, placeholder, bigPlay, empty, videoBar);
  const videoCaption = el('p', 'lp-video-caption');
  videoCaption.append(
    el('span', '', 'Sample clip for playback testing — replace with your promo footage.'),
    el('span', '', 'Source: MDN shared-assets (flower.mp4).'),
  );
  videoSection.append(videoHead, videoStage, videoCaption);

  const capabilities = el('section', 'lp-capabilities');
  capabilities.id = 'lp-capabilities';
  capabilities.setAttribute('aria-labelledby', 'lp-capabilities-title');
  const capHead = el('div', 'lp-cap-head');
  const capTitle = el('h2', '', 'Gaming intelligence');
  capTitle.id = 'lp-capabilities-title';
  capHead.append(el('span', 'lp-eyebrow', 'AI GAMING ASSISTANT'), capTitle);
  const capGrid = el('div', 'lp-cap-grid');
  const capCards = new Map();
  for (const capability of GAMING_CAPABILITIES) {
    const card = el('button', `lp-cap lp-cap--${capability.id}`);
    card.type = 'button';
    card.dataset.capability = capability.id;
    card.setAttribute('aria-label', `Open ${capability.title}`);
    const top = el('span', 'lp-cap-top');
    top.append(el('span', 'lp-cap-index', capability.index), el('span', 'lp-cap-state', capability.status));
    const copy = el('span', 'lp-cap-copy');
    copy.append(el('strong', '', capability.title), el('small', '', capability.summary));
    const foot = el('span', 'lp-cap-foot');
    foot.append(el('span', '', capability.action), el('span', 'lp-cap-arrow', '→'));
    card.append(top, copy, foot);
    card.addEventListener('click', () => openGamingModule(capability.id));
    capGrid.append(card);
    capCards.set(capability.id, card);
  }
  capabilities.append(capHead, capGrid);

  const workspace = el('section', 'lp-workspace');
  workspace.id = 'lp-workspace';
  workspace.hidden = true;

  const footer = el('footer', 'lp-foot');
  footer.append(
    el('span', '', 'Gaming intelligence · API-driven data · local solver · provider control profiles'),
    el('span', '', 'DualSense 3D X-Ray · 17 connected-shell hotspots preserved'),
  );

  main.append(hero, videoSection, capabilities, workspace, footer);
  page.append(atmosphere, nav, main);
  root.replaceChildren(page);
  if (!pageBuilt) main.inert = true;

  function setPageBuildPhase(phase) {
    page.dataset.buildPhase = String(phase);
    page.style.setProperty('--lp-build-progress', String(Math.min(1, Math.max(0, phase / 5))));
  }

  function updateVideoTime() {
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    timeText.textContent = `${formatTime(video.currentTime)} / ${formatTime(duration)}`;
    if (duration > 0) seek.value = String(Math.round((video.currentTime / duration) * 1000));
    page.dataset.videoTime = video.currentTime.toFixed(1);
    page.dataset.videoDuration = duration.toFixed(1);
  }

  function syncPlayUi(state = null) {
    const videoState = state ?? (video.error ? 'error' : video.paused ? (video.currentTime > 0 ? 'paused' : 'idle') : 'playing');
    videoStage.dataset.state = videoState;
    page.dataset.video = videoState;
    const playing = videoState === 'playing';
    const loading = videoState === 'loading';
    playToggle.replaceChildren(icon(playing ? 'pause' : 'play'));
    playToggle.setAttribute('aria-label', playing ? 'Pause video' : 'Play video');
    bigPlay.setAttribute('aria-label', playing ? 'Pause video' : 'Play video');
    bigPlay.hidden = playing;
    bigPlay.disabled = loading || Boolean(video.error);
    playToggle.disabled = loading || Boolean(video.error);
    seek.disabled = loading || !Number.isFinite(video.duration);
    timeText.textContent = `${formatTime(video.currentTime)} / ${formatTime(video.duration)}`;
  }

  function showVideoError() {
    if (fallbackRaf) cancelAnimationFrame(fallbackRaf);
    fallbackRaf = 0;
    fallbackPlaying = false;
    videoCanvas.hidden = true;
    videoStage.dataset.renderer = 'native';
    videoStage.dataset.state = 'error';
    page.dataset.video = 'error';
    empty.hidden = false;
    bigPlay.disabled = true;
    playToggle.disabled = true;
    seek.disabled = true;
    videoCaption.firstChild.textContent = 'Video source unavailable — the stage is ready for a local clip.';
  }

  function ensureVideoLoaded() {
    if (videoBlobUrl) return Promise.resolve();
    if (videoLoadPromise) return videoLoadPromise;
    videoLoadPromise = (async () => {
      const response = await fetch(videoUrl());
      if (!response.ok) throw new Error(`Video request failed (${response.status})`);
      const blob = await response.blob();
      if (!blob.size) throw new Error('Video file is empty');
      videoBlobUrl = URL.createObjectURL(blob);
      video.src = videoBlobUrl;
      await new Promise((resolve, reject) => {
        const cleanup = () => {
          video.removeEventListener('canplay', onReady);
          video.removeEventListener('loadeddata', onReady);
          video.removeEventListener('error', onError);
        };
        const onReady = () => {
          cleanup();
          resolve();
        };
        const onError = () => {
          cleanup();
          reject(video.error ?? new Error('Video could not be decoded'));
        };
        video.addEventListener('canplay', onReady);
        video.addEventListener('loadeddata', onReady);
        video.addEventListener('error', onError);
        video.load();
      });
    })().catch((error) => {
      videoLoadPromise = null;
      throw error;
    });
    return videoLoadPromise;
  }

  function drawVideoFrame() {
    if (!video.videoWidth || !video.videoHeight) return false;
    if (videoCanvas.width !== video.videoWidth || videoCanvas.height !== video.videoHeight) {
      videoCanvas.width = video.videoWidth;
      videoCanvas.height = video.videoHeight;
    }
    const context = videoCanvas.getContext('2d');
    if (!context) return false;
    try {
      context.drawImage(video, 0, 0, videoCanvas.width, videoCanvas.height);
      return true;
    } catch {
      return false;
    }
  }

  function seekVideoFrame(target) {
    return new Promise((resolve) => {
      if (!Number.isFinite(target)) {
        resolve(false);
        return;
      }
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      const clamped = Math.max(0, Math.min(Math.max(0, duration - 0.015), target));
      if (Math.abs(video.currentTime - clamped) < 0.012 && !video.seeking) {
        resolve(true);
        return;
      }
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        video.removeEventListener('seeked', finish);
        window.clearTimeout(fallbackSeekTimer);
        resolve(true);
      };
      video.addEventListener('seeked', finish, { once: true });
      video.currentTime = clamped;
      fallbackSeekTimer = window.setTimeout(finish, 110);
    });
  }

  function finishFallbackPlayback() {
    fallbackPlaying = false;
    if (fallbackRaf) cancelAnimationFrame(fallbackRaf);
    fallbackRaf = 0;
    fallbackOffset = Number.isFinite(video.duration) ? video.duration : fallbackOffset;
    syncPlayUi('ended');
    updateVideoTime();
  }

  function fallbackTick(now) {
    if (!fallbackPlaying) return;
    fallbackRaf = requestAnimationFrame(fallbackTick);
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    if (duration <= 0) return;
    const elapsed = fallbackOffset + (now - fallbackBase) / 1000;
    if (elapsed >= duration) {
      finishFallbackPlayback();
      return;
    }
    if (fallbackSeekBusy || now - fallbackLastFrameAt < 38) return;
    fallbackSeekBusy = true;
    fallbackLastFrameAt = now;
    const target = Math.max(0, Math.min(duration - 0.02, elapsed));
    seekVideoFrame(target).then(() => {
      fallbackSeekBusy = false;
      if (!fallbackPlaying) return;
      drawVideoFrame();
      timeText.textContent = `${formatTime(target)} / ${formatTime(duration)}`;
      seek.value = String(Math.round((target / duration) * 1000));
      page.dataset.videoTime = target.toFixed(1);
      page.dataset.videoDuration = duration.toFixed(1);
    });
  }

  function startFallbackPlayback() {
    fallbackMode = true;
    videoStage.dataset.renderer = 'canvas';
    videoCanvas.hidden = false;
    fallbackOffset = Number.isFinite(video.currentTime) ? video.currentTime : 0;
    fallbackBase = performance.now();
    fallbackPlaying = true;
    fallbackSeekBusy = false;
    fallbackLastFrameAt = 0;
    drawVideoFrame();
    syncPlayUi('playing');
    fallbackRaf = requestAnimationFrame(fallbackTick);
  }

  function pauseFallbackPlayback() {
    if (!fallbackPlaying) return;
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    const elapsed = fallbackOffset + (performance.now() - fallbackBase) / 1000;
    fallbackOffset = Math.max(0, Math.min(duration || elapsed, elapsed));
    fallbackPlaying = false;
    if (fallbackRaf) cancelAnimationFrame(fallbackRaf);
    fallbackRaf = 0;
    syncPlayUi('paused');
    page.dataset.videoTime = fallbackOffset.toFixed(1);
  }

  async function tryNativePlay() {
    const startTime = video.currentTime;
    let started = false;
    const markStarted = () => { started = true; };
    video.addEventListener('play', markStarted, { once: true });
    let playError = null;
    try {
      await video.play();
    } catch (error) {
      playError = error;
    }
    await new Promise((resolve) => window.setTimeout(resolve, 220));
    video.removeEventListener('play', markStarted);
    if (started && !video.paused && video.currentTime > startTime + 0.02) {
      return true;
    }
    if (playError?.name === 'NotAllowedError' && !video.muted) {
      video.muted = true;
      muteButton.setAttribute('aria-pressed', 'true');
      muteButton.setAttribute('aria-label', 'Unmute video');
      muteButton.replaceChildren(icon('mute'));
      try {
        await video.play();
        await new Promise((resolve) => window.setTimeout(resolve, 220));
        if (!video.paused && video.currentTime > startTime + 0.02) return true;
      } catch {
        // Fall through to the frames renderer below.
      }
    }
    try {
      video.pause();
    } catch {
      // Pausing a blocked media element is best effort.
    }
    return false;
  }

  async function togglePlay() {
    if (video.error) {
      showVideoError();
      return;
    }
    if (fallbackPlaying) {
      pauseFallbackPlayback();
      return;
    }
    if (fallbackMode) {
      if (video.currentTime >= (Number.isFinite(video.duration) ? video.duration : 0) - 0.06) {
        await seekVideoFrame(0);
      }
      startFallbackPlayback();
      return;
    }
    if (video.paused) {
      if (!videoBlobUrl) {
        syncPlayUi('loading');
        try {
          await ensureVideoLoaded();
        } catch {
          showVideoError();
          return;
        }
        empty.hidden = true;
        syncPlayUi('idle');
      }
      if (await tryNativePlay()) {
        syncPlayUi('playing');
        return;
      }
      startFallbackPlayback();
    } else {
      video.pause();
      syncPlayUi('paused');
    }
  }

  function toggleMute() {
    video.muted = !video.muted;
    muteButton.setAttribute('aria-pressed', String(video.muted));
    muteButton.setAttribute('aria-label', video.muted ? 'Unmute video' : 'Mute video');
    muteButton.replaceChildren(icon(video.muted ? 'mute' : 'sound'));
  }

  function setPseudoFullscreen(on) {
    pseudoFullscreen = on;
    page.classList.toggle('lp-pseudo-fullscreen', on);
    videoStage.classList.toggle('lp-stage-fullscreen', on);
    document.body.style.overflow = on ? 'hidden' : '';
    syncFullscreenUi();
  }

  async function toggleFullscreen() {
    if (document.fullscreenElement) {
      await document.exitFullscreen?.();
      return;
    }
    if (pseudoFullscreen) {
      setPseudoFullscreen(false);
      return;
    }
    try {
      if (document.fullscreenEnabled && videoStage.requestFullscreen) {
        await videoStage.requestFullscreen();
        fullscreenFallback = false;
        syncFullscreenUi();
        return;
      }
      if (video.webkitEnterFullscreen && !fallbackMode) {
        fullscreenFallback = true;
        video.webkitEnterFullscreen();
        syncFullscreenUi();
        return;
      }
      if (videoStage.requestFullscreen) {
        await videoStage.requestFullscreen();
        syncFullscreenUi();
        return;
      }
    } catch {
      // The full-viewport fallback below still keeps the stage and controls usable.
    }
    setPseudoFullscreen(true);
  }

  function syncFullscreenUi() {
    const active = Boolean(document.fullscreenElement) || Boolean(video.webkitDisplayingFullscreen)
      || fullscreenFallback || pseudoFullscreen;
    fullButton.setAttribute('aria-label', active ? 'Exit full screen' : 'Enter full screen');
    videoStage.dataset.fullscreen = String(active);
  }

  function onFullscreenKey(event) {
    if (event.key === 'Escape' && pseudoFullscreen && !document.fullscreenElement) {
      event.preventDefault();
      setPseudoFullscreen(false);
    }
  }

  function focusVideo() {
    videoSection.scrollIntoView({ behavior: reduce ? 'instant' : 'smooth', block: 'center' });
    if (!main.inert) bigPlay.focus({ preventScroll: true });
  }

  async function openController() {
    if (controllerViewer) {
      controllerViewer.open();
      return;
    }
    if (controllerLoading) return;
    controllerLoading = true;
    testButton.disabled = true;
    navTestButton.disabled = true;
    const previousLabel = testButton.firstChild?.textContent ?? 'Enter Controller Test';
    testButton.firstChild.textContent = 'Opening test…';
    try {
      if (typeof onController === 'function') {
        await onController();
      } else {
        const { mountDualSenseXray } = await import('../design/dualsense/mount.js');
        controllerViewer = mountDualSenseXray();
        controllerViewer.open();
      }
    } catch (error) {
      testButton.firstChild.textContent = 'Test unavailable — retry';
      console.error('Could not open the controller test', error);
    } finally {
      controllerLoading = false;
      testButton.disabled = false;
      navTestButton.disabled = false;
      if (controllerViewer || typeof onController === 'function') testButton.firstChild.textContent = previousLabel;
    }
  }

  async function openDesignEngine() {
    if (engineOverlay || engineLoading) return;
    engineLoading = true;
    const overlay = el('div', 'lp-engine-overlay');
    const host = el('div', 'lp-engine-host');
    const exit = el('button', 'lp-engine-exit', '← Landing');
    exit.type = 'button';
    overlay.append(host, exit);
    exit.addEventListener('click', closeDesignEngine);
    document.body.append(overlay);
    engineOverlay = overlay;
    engineHost = host;
    try {
      const { mountDesignEngine } = await import('./design-app.js');
      if (engineOverlay !== overlay) return;
      engineDispose = mountDesignEngine(host);
    } catch (error) {
      overlay.remove();
      engineOverlay = null;
      engineHost = null;
      console.error('Could not open the design previews', error);
    } finally {
      engineLoading = false;
    }
  }

  function closeDesignEngine() {
    engineDispose?.();
    engineDispose = null;
    engineOverlay?.remove();
    engineOverlay = null;
    engineHost = null;
  }

  video.addEventListener('loadedmetadata', () => {
    videoTag.textContent = `SAMPLE CLIP · ${formatTime(video.duration)}`;
    empty.hidden = true;
    syncPlayUi();
    updateVideoTime();
  });
  video.addEventListener('canplay', () => {
    bigPlay.disabled = false;
    playToggle.disabled = false;
    seek.disabled = false;
    empty.hidden = true;
  });
  video.addEventListener('play', () => syncPlayUi('playing'));
  video.addEventListener('pause', () => {
    if (fallbackMode || fallbackPlaying) return;
    syncPlayUi(video.ended ? 'ended' : video.currentTime > 0 ? 'paused' : 'idle');
  });
  video.addEventListener('ended', () => syncPlayUi('ended'));
  video.addEventListener('timeupdate', updateVideoTime);
  video.addEventListener('durationchange', updateVideoTime);
  video.addEventListener('volumechange', () => {
    muteButton.setAttribute('aria-pressed', String(video.muted));
    muteButton.setAttribute('aria-label', video.muted ? 'Unmute video' : 'Mute video');
    muteButton.replaceChildren(icon(video.muted ? 'mute' : 'sound'));
  });
  video.addEventListener('error', showVideoError);
  seek.addEventListener('input', () => {
    if (!Number.isFinite(video.duration)) return;
    const target = (Number(seek.value) / 1000) * video.duration;
    if (fallbackMode) {
      const wasPlaying = fallbackPlaying;
      if (wasPlaying) {
        if (fallbackRaf) cancelAnimationFrame(fallbackRaf);
        fallbackRaf = 0;
        fallbackPlaying = false;
      }
      fallbackOffset = target;
      fallbackBase = performance.now();
      seekVideoFrame(target).then(() => {
        drawVideoFrame();
        updateVideoTime();
        if (wasPlaying) {
          fallbackPlaying = true;
          fallbackBase = performance.now();
          syncPlayUi('playing');
          fallbackRaf = requestAnimationFrame(fallbackTick);
        } else {
          syncPlayUi(video.currentTime >= video.duration - 0.05 ? 'ended' : 'paused');
        }
      });
      return;
    }
    video.currentTime = target;
    updateVideoTime();
  });
  document.addEventListener('fullscreenchange', syncFullscreenUi);
  document.addEventListener('keydown', onFullscreenKey);
  video.addEventListener('webkitbeginfullscreen', () => {
    fullscreenFallback = true;
    syncFullscreenUi();
  });
  video.addEventListener('webkitendfullscreen', () => {
    fullscreenFallback = false;
    syncFullscreenUi();
  });

  bigPlay.addEventListener('click', togglePlay);
  playToggle.addEventListener('click', togglePlay);
  muteButton.addEventListener('click', toggleMute);
  fullButton.addEventListener('click', toggleFullscreen);
  videoStage.addEventListener('dblclick', toggleFullscreen);
  testButton.addEventListener('click', () => openGamingModule('walkthrough'));
  navGamingButton.addEventListener('click', () => openGamingModule('walkthrough'));
  navTestButton.addEventListener('click', openController);
  demoButton.addEventListener('click', focusVideo);
  designButton.addEventListener('click', openDesignEngine);

  const sections = [hero, videoSection, capabilities, footer];
  if (!pageBuilt) {
    const schedule = (callback, delay) => {
      if (delay <= 0) {
        callback();
        return;
      }
      buildCalls.push(gsap.delayedCall(delay, callback));
    };
    page.classList.add('lp-building');
    for (const section of sections) section.classList.add('lp-build-pending');
    setPageBuildPhase(0);
    pill = createBuildPill(root, { variant: 'lp-page-build-pill' });
    pill.setPhase({ index: 0, label: 'STRUCTURE' });

    buildRun = runBuildSequence({
      duration: BUILD_DURATION_MS,
      reducedMotion: reduce,
      maxFrameDelta: 120,
      steps: {
        structure: () => {
          setPageBuildPhase(1);
          page.classList.add('lp-build-structure');
          if (!reduce) {
            gsap.fromTo(nav, { opacity: 0, y: -10 }, {
              opacity: 1, y: 0, duration: 0.5, ease: 'expo.out', clearProps: 'opacity,transform',
            });
          }
        },
        components: () => {
          setPageBuildPhase(2);
          page.classList.add('lp-build-components');
          sections.forEach((section, index) => {
            const delay = reduce ? 0 : index * 0.15;
            schedule(() => {
              section.classList.remove('lp-build-pending');
              section.classList.add('lp-build-entering');
            }, delay);
            if (reduce) {
              gsap.fromTo(section, { opacity: 0 }, {
                opacity: 1, duration: 0.35, delay, clearProps: 'opacity',
              });
            } else {
              gsap.fromTo(section, { opacity: 0, y: 18, scale: 0.985 }, {
                opacity: 1, y: 0, scale: 1, duration: 0.55, delay,
                ease: 'expo.out', clearProps: 'opacity,transform',
              });
            }
          });
        },
        controls: () => {
          setPageBuildPhase(3);
          page.classList.add('lp-build-controls');
          main.inert = false;
          const controls = [navGamingButton, navTestButton, designButton, testButton, demoButton, bigPlay, playToggle, muteButton, fullButton, ...capCards.values()];
          if (reduce) {
            gsap.fromTo(controls, { opacity: 0.55 }, {
              opacity: 1, duration: 0.3, stagger: 0.02, clearProps: 'opacity',
            });
          } else {
            gsap.fromTo(controls, { opacity: 0.35, scale: 0.94 }, {
              opacity: 1, scale: 1, duration: 0.42, stagger: 0.018,
              ease: 'back.out(1.3)', clearProps: 'opacity,transform',
            });
          }
        },
        effects: () => {
          setPageBuildPhase(4);
          page.classList.add('lp-build-effects');
          const effects = [atmosphere, videoStage];
          if (!reduce) {
            gsap.fromTo(effects, { opacity: 0.45, scale: 0.985 }, {
              opacity: 1, scale: 1, duration: 0.55, stagger: 0.08,
              ease: 'expo.out', clearProps: 'opacity,transform',
            });
          } else {
            gsap.fromTo(effects, { opacity: 0.6 }, {
              opacity: 1, duration: 0.3, clearProps: 'opacity',
            });
          }
        },
        settle: () => {
          page.classList.add('lp-build-settle');
          if (!reduce) {
            gsap.fromTo(heroCopy, { y: 2 }, {
              y: 0, duration: 0.45, ease: 'expo.out', clearProps: 'transform',
            });
          }
        },
      },
      onPhase: (phase) => pill?.setPhase(phase),
      onProgress: (progress, elapsed, phase) => {
        pill?.setProgress(progress);
        page.dataset.buildPhase = String(phase.index);
        page.style.setProperty('--lp-build-progress', progress.toFixed(3));
        page.dataset.buildElapsed = String(Math.round(elapsed));
      },
      onComplete: () => {
        for (const call of buildCalls) call.kill();
        buildCalls = [];
        buildRun = null;
        page.classList.remove(
          'lp-building', 'lp-build-structure', 'lp-build-components',
          'lp-build-controls', 'lp-build-effects', 'lp-build-settle',
        );
        page.classList.add('lp-ready');
        page.dataset.build = 'ready';
        page.dataset.buildPhase = '5';
        page.style.removeProperty('--lp-build-progress');
        for (const section of sections) section.classList.remove('lp-build-pending', 'lp-build-entering');
        main.inert = false;
        pill?.complete();
        pill = null;
        try { window.sessionStorage.setItem(LANDING_BUILT_KEY, '1'); } catch { /* private mode may block sessionStorage */ }
      },
    });
  } else {
    page.classList.add('lp-ready');
    page.dataset.buildPhase = '5';
    main.inert = false;
  }

  async function openGamingModule(moduleId) {
    if (gamingLoading) return;
    gamingLoading = true;
    for (const card of capCards.values()) card.classList.add('is-busy');
    try {
      const { mountGamingIntelligence } = await import('./gaming/hub.js');
      if (!gamingHub) {
        workspace.hidden = false;
        gamingHub = mountGamingIntelligence(workspace, {
          onExit: () => closeGaming(),
          onBuilt: () => {
            try { window.sessionStorage.setItem(GAMING_BUILT_KEY, '1'); } catch { /* private mode */ }
          },
          alreadyBuilt: gamingBuilt,
        });
      }
      gamingHub.open(moduleId);
      runGamingBuild();
      requestAnimationFrame(() => {
        workspace.scrollIntoView({ behavior: reduce ? 'instant' : 'smooth', block: 'start' });
      });
    } catch (error) {
      console.error('Could not open the gaming intelligence workspace', error);
    } finally {
      gamingLoading = false;
      for (const card of capCards.values()) card.classList.remove('is-busy');
    }
  }

  // The five-second construction runs once per session on the gaming surface, so
  // reopening an already built module is immediate.
  function runGamingBuild() {
    if (gamingBuilt || !gamingHub) return;
    gamingBuilt = true;
    gamingHub.runBuild?.();
  }

  function closeGaming() {
    workspace.hidden = true;
    capabilities.scrollIntoView({ behavior: reduce ? 'instant' : 'smooth', block: 'center' });
    for (const card of capCards.values()) card.classList.remove('is-open');
  }

  syncPlayUi();
  updateVideoTime();

  return () => {
    buildRun?.cancel();
    buildRun = null;
    for (const call of buildCalls) call.kill();
    buildCalls = [];
    pill?.destroy();
    pill = null;
    closeDesignEngine();
    gamingHub?.destroy();
    gamingHub = null;
    controllerViewer?.dispose();
    controllerViewer = null;
    if (fallbackRaf) cancelAnimationFrame(fallbackRaf);
    fallbackRaf = 0;
    window.clearTimeout(fallbackSeekTimer);
    video.pause?.();
    if (videoBlobUrl) URL.revokeObjectURL(videoBlobUrl);
    videoBlobUrl = null;
    videoLoadPromise = null;
    video.removeAttribute('src');
    video.load?.();
    document.removeEventListener('fullscreenchange', syncFullscreenUi);
    document.removeEventListener('keydown', onFullscreenKey);
    if (pseudoFullscreen) document.body.style.overflow = '';
    document.title = baseTitle;
    root.replaceChildren();
  };
}
