// API-driven walkthrough workspace.
//
// Games, missions, objectives, steps, locations, controls, mistakes and media
// references arrive from connected providers. With no provider or game target
// the workspace keeps its layout and shows the explicit unavailable state.

import { el } from '../broadcast/dom.js';
import { targetFor } from '../../api/targets.js';
import { UNAVAILABLE_MESSAGE } from '../../api/schemas.js';
import { walkthroughService, walkthroughStore } from '../../services/gaming/walkthrough-service.js';
import { controlBindings, controlService } from '../../services/gaming/control-service.js';
import { inputDeviceStore, visualLabel } from '../../services/gaming/input-device.js';
import { createControlStrip } from '../input-xray/control-strip.js';
import { createMediaGallery } from './media-gallery.js';
import {
  button, demoTags, field, fileInput, formatBytes, icon, keycaps, objectUrl, schematic,
} from './dom.js';

export function createWalkthrough({ onExit }) {
  const target = targetFor('walkthrough');
  let gameId = null;
  let missionId = null;
  let stepIndex = 0;
  let query = '';
  let problem = '';
  let userShot = null;
  let userClip = null;
  const urls = [];

  const root = el('section', 'gi-workspace gi-workspace--walkthrough');
  root.setAttribute('aria-label', 'Game walkthrough workspace');

  const head = el('header', 'gi-workspace-head');
  const headCopy = el('div', '');
  headCopy.append(
    el('span', 'gi-eyebrow', 'MODULE 01 / GAME WALKTHROUGH'),
    el('h2', 'gi-title', 'Stuck? Here is the route.'),
    el('p', 'gi-sub', 'Provider-supplied mission steps with the location, the visual landmark, the exact control and what happens after — plus the mistakes to avoid.'),
  );
  headCopy.append(demoTags(['Mission steps from connected APIs', 'Media linked from providers']));
  const back = button('Overview', 'gi-btn gi-btn--quiet');
  back.prepend(icon('back'));
  back.addEventListener('click', onExit);
  head.append(headCopy, back);

  const body = el('div', 'gi-split');
  const left = el('div', 'gi-col');
  const right = el('div', 'gi-col');

  const form = el('div', 'gi-panel');
  const searchInput = el('input', 'gi-input');
  searchInput.type = 'search';
  searchInput.placeholder = 'Search a game or mission';
  searchInput.setAttribute('aria-label', 'Search a game');
  const gameList = el('div', 'gi-chip-list');
  const missionHead = el('div', 'gi-panel-head');
  const missionTitle = el('h3', '', 'Missions');
  const missionCount = el('span', 'gi-count', '');
  missionHead.append(missionTitle, missionCount);
  const missionList = el('div', 'gi-chip-list');
  const storeNotice = el('p', 'gi-error', '');
  storeNotice.hidden = true;

  const problemInput = el('textarea', 'gi-textarea');
  problemInput.rows = 2;
  problemInput.placeholder = 'Where are you stuck? Describe the step or objective.';
  problemInput.id = 'gi-problem';

  const uploads = el('div', 'gi-upload-row');
  const shotSlot = el('div', 'gi-upload-slot');
  const clipSlot = el('div', 'gi-upload-slot');
  shotSlot.append(fileInput({
    accept: 'image/*', label: 'Upload a screenshot',
    onFile: (file) => {
      if (userShot?.url) URL.revokeObjectURL(userShot.url);
      const url = objectUrl(file);
      urls.push(url);
      userShot = { name: file.name, size: file.size, url };
      renderUploads();
      renderStep();
    },
  }));
  clipSlot.append(fileInput({
    accept: 'video/*', label: 'Upload a short recording',
    onFile: (file) => {
      if (userClip?.url) URL.revokeObjectURL(userClip.url);
      const url = objectUrl(file);
      urls.push(url);
      userClip = { name: file.name, size: file.size, url };
      renderUploads();
      renderStep();
    },
  }));
  uploads.append(shotSlot, clipSlot);
  form.append(
    field('Search the walkthrough library', searchInput),
    storeNotice,
    gameList,
    missionHead,
    missionList,
    field('Describe the problem (kept with your uploads)', problemInput),
    uploads,
  );
  left.append(form);

  const detail = el('div', 'gi-panel gi-panel--detail');
  const detailHead = el('div', 'gi-panel-head');
  const detailTitle = el('h3', '', '');
  const detailStep = el('span', 'gi-step-chip', '');
  detailHead.append(detailTitle, detailStep);
  const missionLine = el('p', 'gi-mission-line', '');
  const visual = el('div', 'gi-visual');
  const briefing = el('div', 'gi-brief');
  const controlsBlock = el('div', 'gi-controls');
  const mistakesBlock = el('div', 'gi-mistakes');
  const stuckBlock = el('p', 'gi-ifstuck', '');
  const alternativesBlock = el('div', 'gi-alternatives');
  const playerWrap = el('div', 'gi-player-wrap');
  const nextLine = el('div', 'gi-next-line', '');
  const nextButton = button('Next step', 'gi-btn gi-btn--primary');
  nextButton.append(icon('arrow'));
  const detailFoot = el('div', 'gi-detail-foot');
  detailFoot.append(nextButton);
  detail.append(detailHead, missionLine, visual, briefing, controlsBlock, mistakesBlock, alternativesBlock, stuckBlock, playerWrap, nextLine, detailFoot);
  right.append(detail);

  const sourcePanel = el('div', 'gi-panel');
  const sourceHead = el('div', 'gi-panel-head');
  sourceHead.append(el('h3', '', 'Sources'), el('span', 'gi-count', 'PROVENANCE'));
  const sourceList = el('ul', 'gi-sources');
  sourcePanel.append(sourceHead, sourceList);
  const media = createMediaGallery(target?.gameId ?? null, { providerId: target?.providerId });
  right.append(detail, sourcePanel, media.root);

  body.append(left, right);
  root.append(head, body);

  function currentGame() {
    return walkthroughStore.game(gameId) ?? walkthroughStore.games()[0] ?? null;
  }
  function currentMission() {
    const game = currentGame();
    if (!game) return null;
    return game.missions.find((mission) => mission.id === missionId) ?? game.missions[0] ?? null;
  }

  function syncSelection() {
    const games = walkthroughStore.games();
    if (!games.length) {
      gameId = null;
      missionId = null;
      stepIndex = 0;
      return;
    }
    if (!games.some((game) => game.id === gameId)) gameId = games[0].id;
    const game = currentGame();
    if (!game) return;
    if (!game.missions.some((mission) => mission.id === missionId)) missionId = game.missions[0]?.id ?? null;
    const mission = currentMission();
    if (mission && stepIndex >= (mission.steps?.length ?? 0)) stepIndex = 0;
  }

  function renderGames() {
    gameList.replaceChildren();
    const status = walkthroughStore.status;
    storeNotice.hidden = status.state !== 'unavailable' && status.state !== 'error';
    if (storeNotice.hidden === false) {
      storeNotice.textContent = status.message || UNAVAILABLE_MESSAGE;
    }
    const matches = walkthroughService.search(query);
    if (!matches.length) {
      gameList.append(el('p', 'gi-muted', walkthroughStore.games().length
        ? 'No game matches that search.'
        : UNAVAILABLE_MESSAGE));
      return;
    }
    for (const game of matches) {
      const chip = button(game.name, `gi-chip${game.id === gameId ? ' is-on' : ''}`);
      chip.setAttribute('aria-pressed', String(game.id === gameId));
      chip.addEventListener('click', () => {
        gameId = game.id;
        missionId = game.missions[0]?.id ?? null;
        stepIndex = 0;
        renderGames();
        renderMissions();
        renderSteps();
        renderStep();
      });
      gameList.append(chip);
    }
  }

  function renderMissions() {
    const game = currentGame();
    missionList.replaceChildren();
    if (!game) {
      missionTitle.textContent = 'Missions';
      missionCount.textContent = '';
      return;
    }
    const progress = walkthroughService.verifiedProgress(game);
    missionTitle.textContent = `${game.name}${game.edition ? ` · ${game.edition}` : ''}`;
    missionCount.textContent = `${progress.verified}/${progress.total} VERIFIED MISSIONS`;
    for (const mission of game.missions) {
      const chip = button(`${mission.chapter ? `${mission.chapter} · ` : ''}${mission.name}`, `gi-chip${mission.id === missionId ? ' is-on' : ''}`);
      chip.setAttribute('aria-pressed', String(mission.id === missionId));
      chip.addEventListener('click', () => {
        missionId = mission.id;
        stepIndex = 0;
        renderMissions();
        renderSteps();
        renderStep();
      });
      missionList.append(chip);
    }
  }

  let stepList = null;
  function stepListPlaceholder() {
    if (!stepList) {
      stepList = el('div', 'gi-steps');
      missionList.after(stepList);
    }
    return stepList;
  }

  function renderSteps() {
    const mission = currentMission();
    const list = stepListPlaceholder();
    list.replaceChildren();
    if (!mission) return;
    list.append(el('span', 'gi-eyebrow', `WALKTHROUGH · ${mission.steps.length} STEPS`));
    mission.steps.forEach((step, index) => {
      const item = button('', `gi-step-btn${index === stepIndex ? ' is-active' : ''}`);
      const copy = el('span', 'gi-step-copy');
      copy.append(el('strong', '', `${String(index + 1).padStart(2, '0')} · ${step.title}`), el('small', '', step.where ?? ''));
      item.append(el('span', 'gi-step-number', String(index + 1).padStart(2, '0')), copy);
      item.addEventListener('click', () => {
        stepIndex = index;
        renderSteps();
        renderStep();
      });
      list.append(item);
    });
  }

  function renderUploads() {
    if (userShot) {
      const note = el('p', 'gi-upload-note');
      note.append(el('strong', '', 'Screenshot attached'), el('span', '', `${userShot.name} · ${formatBytes(userShot.size)} · stored on this device only`));
      shotSlot.replaceChildren(note, fileInput({
        accept: 'image/*', label: 'Replace screenshot',
        onFile: (file) => {
          const url = objectUrl(file);
          urls.push(url);
          userShot = { name: file.name, size: file.size, url };
          renderUploads();
          renderStep();
        },
      }));
    }
    if (userClip) {
      const note = el('p', 'gi-upload-note');
      note.append(el('strong', '', 'Recording attached'), el('span', '', `${userClip.name} · ${formatBytes(userClip.size)} · plays below`));
      clipSlot.replaceChildren(note, fileInput({
        accept: 'video/*', label: 'Replace recording',
        onFile: (file) => {
          const url = objectUrl(file);
          urls.push(url);
          userClip = { name: file.name, size: file.size, url };
          renderUploads();
          renderStep();
        },
      }));
    }
  }

  function sourceRow(source) {
    const item = el('li', 'gi-source');
    const link = el('a', '', source.label);
    link.href = source.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    item.append(
      link,
      el('span', 'gi-muted', `${source.kind} · accessed ${source.accessed}${source.verification?.status ? ` · ${source.verification.status}` : ''}`),
      el('small', 'gi-muted', source.licence),
      el('p', '', source.covers),
    );
    return item;
  }

  function showEmptyDetail() {
    detailTitle.textContent = 'Walkthrough unavailable';
    detailStep.textContent = '';
    missionLine.replaceChildren(el('span', 'gi-muted', walkthroughStore.status.message || UNAVAILABLE_MESSAGE));
    visual.replaceChildren();
    briefing.replaceChildren();
    controlsBlock.replaceChildren();
    mistakesBlock.replaceChildren();
    alternativesBlock.replaceChildren();
    stuckBlock.replaceChildren();
    playerWrap.replaceChildren();
    nextLine.replaceChildren();
    detailFoot.hidden = true;
    sourceList.replaceChildren();
    root.dataset.step = '';
  }

  function renderStep() {
    const game = currentGame();
    const mission = currentMission();
    const step = mission?.steps?.[stepIndex] ?? mission?.steps?.[0] ?? null;
    if (!game || !mission || !step) {
      showEmptyDetail();
      return;
    }
    detailFoot.hidden = false;
    detailTitle.textContent = step.title;
    detailStep.textContent = `STEP ${String(stepIndex + 1).padStart(2, '0')} / ${String(mission.steps.length).padStart(2, '0')}`;
    missionLine.replaceChildren(
      el('strong', '', `${mission.chapter ? `${mission.chapter} · ` : ''}${mission.name}`),
      el('span', '', ` · ${mission.location ?? ''}`),
      el('span', 'gi-muted', ` · ${mission.objective ?? ''}`),
    );

    visual.replaceChildren();
    if (userShot) {
      const img = el('img', 'gi-shot');
      img.src = userShot.url;
      img.alt = `Your uploaded screenshot for ${mission.name}`;
      const holder = el('div', 'gi-visual-holder');
      holder.append(img, el('span', 'gi-visual-tag', 'YOUR SCREENSHOT · not analysed'));
      visual.append(holder);
    } else {
      const holder = el('div', 'gi-visual-holder');
      const mediaRef = step.media ?? null;
      if (mediaRef?.imageUrl && /^https?:\/\//i.test(mediaRef.imageUrl)) {
        const img = el('img', 'gi-shot');
        img.src = mediaRef.imageUrl;
        img.alt = mediaRef.caption ?? step.title;
        img.referrerPolicy = 'no-referrer';
        holder.append(img, el('span', 'gi-visual-tag', mediaRef.caption ?? 'Mission image from provider'));
      } else {
        holder.append(schematic(mediaRef?.variant ?? 'objective'), el('span', 'gi-visual-tag', mediaRef?.caption ?? 'No mission image supplied by the provider'));
      }
      visual.append(holder);
    }

    briefing.replaceChildren();
    const rows = [
      ['WHERE YOU ARE', step.where],
      ['WHAT YOU SHOULD SEE', step.see],
      ['WHERE TO GO', step.go],
      ['DO THIS', step.action],
      ['WHAT HAPPENS NEXT', step.after],
      ['NEXT OBJECTIVE', step.next],
    ];
    for (const [label, text] of rows) {
      const row = el('div', 'gi-brief-row');
      row.append(el('span', 'gi-brief-label', label), el('p', '', text ?? 'Not supplied by the provider.'));
      briefing.append(row);
    }

    const deviceState = inputDeviceStore.getState();
    const device = deviceState.effective;
    const deviceVisual = device.visualId ?? 'keyboard-mouse';
    const bindings = controlBindings.snapshot();
    const guidance = controlService.guidanceForStep(game.id, step, deviceVisual, bindings);
    const config = controlService.configuration(game.id, deviceVisual, bindings);
    controlsBlock.replaceChildren(el('span', 'gi-eyebrow', `CONTROLS · ${visualLabel(deviceVisual).toUpperCase()} · ${config.label.toUpperCase()}`));
    if (!guidance.supported) {
      controlsBlock.append(el('p', 'gi-controls-note', guidance.status === 'unavailable' ? guidance.note : guidance.note || 'Not mapped by the provider.'));
    } else {
      for (const control of guidance.controls) {
        const line = el('div', 'gi-control');
        line.dataset.status = control.status;
        const labelWrap = el('span', 'gi-control-label');
        labelWrap.append(el('span', '', control.label));
        if (!control.verified) labelWrap.append(el('small', 'gi-control-status', control.statusLabel));
        line.append(labelWrap, control.tokens.length ? keycaps(control.tokens) : el('span', 'gi-control-unmapped', 'Not mapped in this guide'));
        controlsBlock.append(line);
      }
    }
    controlsBlock.append(el('p', 'gi-controls-note', `${guidance.label ?? ''}. ${guidance.note ?? ''}`.trim()));

    mistakesBlock.replaceChildren(el('span', 'gi-eyebrow', 'COMMON MISTAKES'));
    const mistakeList = el('ul', 'gi-list gi-list--tight');
    for (const mistake of step.mistakes ?? []) mistakeList.append(el('li', '', mistake));
    if (!(step.mistakes ?? []).length) mistakeList.append(el('li', 'gi-muted', 'Not supplied by the provider.'));
    mistakesBlock.append(mistakeList);

    alternativesBlock.replaceChildren();
    if (step.alternatives?.length) {
      alternativesBlock.append(el('span', 'gi-eyebrow', 'ALTERNATIVE PATHS'));
      const altList = el('ul', 'gi-list gi-list--tight');
      for (const alternative of step.alternatives) altList.append(el('li', '', alternative));
      alternativesBlock.append(altList);
    }

    stuckBlock.replaceChildren(el('strong', '', 'IF YOU ARE STUCK '), el('span', '', step.ifStuck ?? 'Not supplied by the provider.'));

    playerWrap.replaceChildren();
    const providerVideo = step.videoRef ?? step.video ?? null;
    const clip = userClip
      ? { url: userClip.url, caption: userClip.name, remote: false }
      : (providerVideo?.url && /^https?:\/\//i.test(providerVideo.url)
        ? { url: providerVideo.url, caption: providerVideo.label ?? 'Provider video reference', remote: true }
        : null);
    if (clip) {
      const clipHead = el('div', 'gi-player-head');
      clipHead.append(el('span', 'gi-eyebrow', 'VIDEO REFERENCE'), el('small', 'gi-muted', clip.caption));
      const stage = el('div', 'gi-player');
      if (clip.remote) {
        const link = el('a', 'gi-player-link', 'Open the provider video reference');
        link.href = clip.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        stage.append(link, el('small', 'gi-muted', 'External video reference supplied by the provider.'));
      } else {
        const video = el('video', 'gi-player-video');
        video.src = clip.url;
        video.controls = true;
        video.playsInline = true;
        video.preload = 'metadata';
        video.setAttribute('playsinline', '');
        stage.append(video);
      }
      playerWrap.append(clipHead, stage);
    }

    nextLine.replaceChildren(el('span', 'gi-eyebrow', 'AFTER THIS STEP'), el('strong', '', step.next ?? 'Not supplied by the provider.'));
    nextButton.replaceChildren(
      document.createTextNode(stepIndex + 1 >= mission.steps.length ? 'Back to step 01' : 'Next step'),
      icon(stepIndex + 1 >= mission.steps.length ? 'back' : 'arrow'),
    );
    nextButton.dataset.done = String(stepIndex + 1 >= mission.steps.length);
    root.dataset.step = String(stepIndex + 1);

    sourceList.replaceChildren();
    const missionSources = walkthroughService.missionSources(mission);
    for (const source of missionSources) sourceList.append(sourceRow(source));
    for (const source of walkthroughService.sources(game)) {
      if (!missionSources.some((entry) => entry.url === source.url)) sourceList.append(sourceRow(source));
    }
    if (!sourceList.children.length) sourceList.append(el('li', 'gi-muted', 'No source attribution was supplied by the provider.'));
    if (problem.trim()) root.dataset.problem = problem;
  }

  searchInput.addEventListener('input', () => {
    query = searchInput.value;
    renderGames();
  });
  problemInput.addEventListener('input', () => {
    problem = problemInput.value;
  });
  nextButton.addEventListener('click', () => {
    const mission = currentMission();
    if (!mission) return;
    stepIndex = (stepIndex + 1) % mission.steps.length;
    renderSteps();
    renderStep();
  });

  const strip = createControlStrip({ gameId: target?.gameId ?? null, onChange: () => renderStep() });
  head.after(strip.root);

  const unsubscribe = walkthroughStore.subscribe(() => {
    syncSelection();
    renderGames();
    renderMissions();
    renderSteps();
    renderStep();
  });
  walkthroughStore.load();
  syncSelection();
  renderGames();
  renderMissions();
  renderSteps();
  renderUploads();
  renderStep();

  return {
    root,
    destroy() {
      unsubscribe?.();
      strip.destroy();
      media.destroy();
      for (const url of urls) URL.revokeObjectURL(url);
      urls.length = 0;
    },
  };
}
