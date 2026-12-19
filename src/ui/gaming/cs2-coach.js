// API-driven aim coaching workspace.
//
// The workspace keeps its calculators, self-assessment, session logging and
// uploads. Roles, drills, maps, crosshair presets, video settings, practice
// commands and the yaw constant arrive from a connected provider; when none
// supplies them the data panels show the explicit unavailable state.

import { el } from '../broadcast/dom.js';
import { createControlStrip } from '../input-xray/control-strip.js';
import { createMediaGallery } from './media-gallery.js';
import { targetFor } from '../../api/targets.js';
import { UNAVAILABLE_MESSAGE } from '../../api/schemas.js';
import {
  AIM_ANALYSIS_PROMPT, buildDailyPlan, cmPer360, crosshairConfig, cs2Knowledge,
  eDPI, inspectUpload, recommendSensitivity, summariseSessions, trainingStore,
} from '../../services/gaming/cs2-coach-service.js';
import { badge, button, copyButton, demoTags, field, fileInput, formatBytes, icon, meter, row, select } from './dom.js';

export function createAimCoach({ onExit }) {
  const target = targetFor('cs2');
  let knowledge = cs2Knowledge();
  let roleId = '';
  let dpi = 800;
  let sensitivity = 2;
  let resolution = '1920×1080';
  let refreshRate = '144 Hz';
  let pollingRate = '1000 Hz';
  let crosshairId = '';
  let budget = 30;
  let ratings = {};
  let plan = null;
  let sessions = [];
  const uploads = [];

  const root = el('section', 'gi-workspace gi-workspace--cs2');
  root.setAttribute('aria-label', 'Aim coach workspace');

  const head = el('header', 'gi-workspace-head');
  const headCopy = el('div', '');
  headCopy.append(
    el('span', 'gi-eyebrow', 'MODULE 03 / AIM COACH'),
    el('h2', 'gi-title', 'Train the aim you actually use.'),
    el('p', 'gi-sub', 'Your mouse settings produce a sensitivity target, a crosshair config and a daily plan built around the parts of aim you rate lowest. Progress comes only from drills you log.'),
  );
  headCopy.append(demoTags(['Calculated locally', 'Practice data from connected APIs', 'No match statistics']));
  const back = button('Overview', 'gi-btn gi-btn--quiet');
  back.prepend(icon('back'));
  back.addEventListener('click', onExit);
  head.append(headCopy, back);

  const body = el('div', 'gi-split');
  const left = el('div', 'gi-col');
  const right = el('div', 'gi-col');

  const setup = el('div', 'gi-panel');
  const setupHead = el('div', 'gi-panel-head');
  setupHead.append(el('h3', '', 'Your settings'), el('span', 'gi-count', 'INPUTS'));
  const roleSelect = select([], '', (value) => { roleId = value; renderRecommendation(); });
  roleSelect.disabled = true;
  const dpiInput = el('input', 'gi-input');
  dpiInput.type = 'number';
  dpiInput.min = '100';
  dpiInput.step = '50';
  dpiInput.value = String(dpi);
  dpiInput.addEventListener('input', () => { dpi = Math.max(100, Number(dpiInput.value) || dpi); renderRecommendation(); });
  const sensInput = el('input', 'gi-input');
  sensInput.type = 'number';
  sensInput.min = '0.01';
  sensInput.step = '0.01';
  sensInput.value = String(sensitivity);
  sensInput.addEventListener('input', () => { sensitivity = Math.max(0.01, Number(sensInput.value) || sensitivity); renderRecommendation(); });
  const resolutionInput = el('input', 'gi-input');
  resolutionInput.type = 'text';
  resolutionInput.value = resolution;
  resolutionInput.addEventListener('input', () => { resolution = resolutionInput.value; renderRecommendation(); });
  const refreshSelect = select(['60 Hz', '120 Hz', '144 Hz', '165 Hz', '240 Hz', '360 Hz'].map((value) => ({ value, label: value })), refreshRate, (value) => { refreshRate = value; renderRecommendation(); });
  const pollingSelect = select(['125 Hz', '500 Hz', '1000 Hz', '2000 Hz', '4000 Hz', '8000 Hz'].map((value) => ({ value, label: value })), pollingRate, (value) => { pollingRate = value; renderRecommendation(); });
  setup.append(
    setupHead,
    field('Preferred role', roleSelect),
    row('gi-two', [field('Mouse DPI', dpiInput), field('In-game sensitivity', sensInput)]),
    field('Resolution', resolutionInput),
    row('gi-two', [field('Monitor refresh rate', refreshSelect), field('Mouse polling rate', pollingSelect)]),
  );
  left.append(setup);

  const recPanel = el('div', 'gi-panel gi-panel--rec');
  const recHead = el('div', 'gi-panel-head');
  recHead.append(el('h3', '', 'Your configuration'), el('span', 'gi-count', 'CALCULATED'));
  const recGrid = el('div', 'gi-stat-grid');
  const recNote = el('p', 'gi-muted gi-note');
  recPanel.append(recHead, recGrid, recNote);
  left.append(recPanel);

  const crossPanel = el('div', 'gi-panel');
  const crossHead = el('div', 'gi-panel-head');
  crossHead.append(el('h3', '', 'Crosshair'), el('span', 'gi-count', 'PRESETS'));
  const crossSelect = select([], '', (value) => { crosshairId = value; renderCrosshair(); });
  crossSelect.disabled = true;
  const crossPreview = el('div', 'gi-cross-preview');
  const crossH = el('span', 'gi-cross-h');
  const crossV = el('span', 'gi-cross-v');
  const crossDot = el('span', 'gi-cross-dot');
  crossPreview.append(crossH, crossV, crossDot);
  const crossCommands = el('pre', 'gi-code');
  const crossFoot = el('div', 'gi-detail-foot');
  crossPanel.append(crossHead, crossSelect, crossPreview, crossCommands, crossFoot);
  left.append(crossPanel);

  const availabilityPanel = el('div', 'gi-panel');
  const availabilityHead = el('div', 'gi-panel-head');
  availabilityHead.append(el('h3', '', 'Coaching data'), el('span', 'gi-count', 'API PROVIDERS'));
  const availabilityCopy = el('p', 'gi-muted gi-note');
  availabilityPanel.append(availabilityHead, availabilityCopy);
  left.append(availabilityPanel);

  const resources = el('div', 'gi-panel');
  const resourcesHead = el('div', 'gi-panel-head');
  resourcesHead.append(el('h3', '', 'Practice resources'), el('span', 'gi-count', 'PROVIDER DATA'));
  const resourcesBody = el('div', '');
  resources.append(resourcesHead, resourcesBody);
  right.append(resources);

  const planPanel = el('div', 'gi-panel');
  const planHead = el('div', 'gi-panel-head');
  planHead.append(el('h3', '', 'Aim self-assessment'), el('span', 'gi-count', AIM_ANALYSIS_PROMPT.title.toUpperCase()));
  const assessmentNote = el('p', 'gi-muted gi-note', AIM_ANALYSIS_PROMPT.detail);
  const assessmentList = el('div', 'gi-assess-list');
  const budgetSelect = select([15, 30, 45, 60].map((value) => ({ value: String(value), label: `${value} minutes` })), String(budget), (value) => { budget = Number(value); });
  const planFoot = el('div', 'gi-detail-foot');
  const generatePlan = button('Generate daily plan', 'gi-btn gi-btn--primary');
  generatePlan.append(icon('arrow'));
  planFoot.append(field('Session length', budgetSelect), generatePlan);
  planPanel.append(planHead, assessmentNote, assessmentList, planFoot);
  right.append(planPanel);

  const planOutput = el('div', 'gi-panel');
  const planOutputHead = el('div', 'gi-panel-head');
  planOutputHead.append(el('h3', '', 'Daily training plan'), el('span', 'gi-count', 'YOUR RATINGS'));
  const planList = el('div', 'gi-plan-list');
  const planSummary = el('p', 'gi-muted gi-note', 'Generate a plan from your ratings. Nothing is scheduled until you generate it.');
  planOutput.append(planOutputHead, planList, planSummary);
  right.append(planOutput);

  const perfPanel = el('div', 'gi-panel');
  const perfHead = el('div', 'gi-panel-head');
  perfHead.append(el('h3', '', 'Training log'), el('span', 'gi-count', 'LOGGED BY YOU'));
  const perfSummary = el('div', 'gy-perf-summary');
  const perfTrend = el('div', 'gi-drill-list');
  const perfNote = el('p', 'gi-muted gi-note', 'Every number here is an average of drill results you log below. No statistic is read from a clip, and no match performance is claimed.');
  perfPanel.append(perfHead, perfSummary, perfTrend, perfNote);
  right.append(perfPanel);

  const uploadPanel = el('div', 'gi-panel');
  const uploadHead = el('div', 'gi-panel-head');
  uploadHead.append(el('h3', '', 'Upload a clip or screenshot'), el('span', 'gi-count', 'METADATA ONLY'));
  const uploadSlot = el('div', 'gi-upload-slot');
  uploadSlot.append(fileInput({
    accept: 'video/*,image/*', label: 'Upload a recording or screenshot',
    onFile: readUpload,
  }));
  const uploadInfo = el('div', 'gy-upload-info');
  const uploadNote = el('p', 'gi-muted gi-note', 'Only file metadata is extracted. Aim error and hit counts are not measured from your clip — log them below.');
  uploadPanel.append(uploadHead, uploadSlot, uploadInfo, uploadNote);
  right.append(uploadPanel);

  const sourcesPanel = el('div', 'gi-panel');
  const sourcesHead = el('div', 'gi-panel-head');
  sourcesHead.append(el('h3', '', 'Sources'), el('span', 'gi-count', 'PROVIDER ATTRIBUTION'));
  const sourcesList = el('ul', 'gi-sources');
  const sourcesEmpty = el('p', 'gi-muted gi-note', UNAVAILABLE_MESSAGE);
  sourcesPanel.append(sourcesHead, sourcesList, sourcesEmpty);

  const media = createMediaGallery(target?.gameId ?? null, { providerId: target?.providerId });
  right.append(sourcesPanel, media.root);

  body.append(left, right);
  root.append(head, body);

  function renderRecommendation() {
    const knowledgeNow = cs2Knowledge();
    const role = knowledgeNow.roles.find((item) => item.id === roleId) ?? knowledgeNow.roles[0] ?? null;
    const rec = recommendSensitivity({ roleId, dpi, resolution, refreshRate, pollingRate, knowledge: knowledgeNow });
    const current = cmPer360(sensitivity, dpi, knowledgeNow.yawDegreesPerCount);
    recGrid.replaceChildren();
    if (!rec.available || !role) {
      const item = el('div', 'gi-stat');
      item.append(
        el('span', 'gi-stat-label', 'Sensitivity'),
        el('strong', 'gi-stat-value', '—'),
        el('small', 'gi-stat-unit', 'Data currently unavailable from connected providers.'),
      );
      recGrid.append(item);
      recNote.textContent = rec.message ?? UNAVAILABLE_MESSAGE;
    } else {
      const items = [
        { label: 'Target sensitivity', value: rec.sensitivity ? rec.sensitivity.toFixed(3) : '—', unit: `at ${dpi} DPI · ${role.label}` },
        { label: 'eDPI', value: rec.edpi ? String(rec.edpi) : '—', unit: 'sensitivity × DPI' },
        { label: 'Target cm/360', value: rec.cm360Target.toFixed(1), unit: `role range ${rec.cm360Range[0]}–${rec.cm360Range[1]}` },
        { label: 'Your cm/360', value: current ? current.toFixed(1) : '—', unit: current ? (current > rec.cm360Target ? `${(current - rec.cm360Target).toFixed(1)} slower than target` : current < rec.cm360Target ? `${(rec.cm360Target - current).toFixed(1)} faster than target` : 'on target') : 'enter a sensitivity' },
      ];
      for (const item of items) {
        const card = el('div', 'gi-stat');
        card.append(el('span', 'gi-stat-label', item.label), el('strong', 'gi-stat-value', item.value), el('small', 'gi-stat-unit', item.unit));
        recGrid.append(card);
      }
      recNote.textContent = rec.note;
    }
    root.dataset.role = roleId;
    root.dataset.target = rec.sensitivity ? rec.sensitivity.toFixed(3) : '';
    root.dataset.edpi = rec.edpi ? String(rec.edpi) : '';
    root.dataset.cm360 = current ? current.toFixed(2) : '';
  }

  function renderCrosshair() {
    const config = crosshairConfig(crosshairId, { knowledge: cs2Knowledge() });
    if (!config) {
      crossCommands.textContent = UNAVAILABLE_MESSAGE;
      crossDot.hidden = true;
      crossH.hidden = true;
      crossV.hidden = true;
      crossFoot.replaceChildren();
      root.dataset.crosshair = '';
      return;
    }
    crossH.hidden = false;
    crossV.hidden = false;
    crossCommands.textContent = config.commands.join('\n');
    crossDot.hidden = !config.dot;
    root.dataset.crosshair = config.style;
    crossFoot.replaceChildren(copyButton(config.commands.join('; '), 'Copy config'));
  }

  function renderResources() {
    const knowledgeNow = cs2Knowledge();
    resourcesBody.replaceChildren();
    if (!knowledgeNow.available || (!knowledgeNow.maps.length && !knowledgeNow.videoSettings.length && !knowledgeNow.practiceConfig.length)) {
      resourcesBody.append(el('p', 'gi-muted', UNAVAILABLE_MESSAGE));
      return;
    }
    const mapList = el('ul', 'gi-list');
    for (const map of knowledgeNow.maps) {
      const item = el('li', 'gi-list-item');
      item.append(el('strong', '', map.name), el('span', '', ` — ${map.purpose ?? ''}`), el('small', 'gi-muted', map.note ?? ''));
      mapList.append(item);
    }
    if (knowledgeNow.maps.length) resourcesBody.append(mapList);
    if (knowledgeNow.videoSettings.length) {
      const videoHead = el('div', 'gi-panel-head');
      videoHead.append(el('h4', '', 'Video settings starting point'), el('span', 'gi-count', 'TUNE TO YOUR GPU'));
      const videoList = el('dl', 'gi-settings-list');
      for (const setting of knowledgeNow.videoSettings) {
        videoList.append(el('dt', '', setting.label), el('dd', '', setting.value));
      }
      resourcesBody.append(videoHead, videoList);
    }
    if (knowledgeNow.practiceConfig.length) {
      const configHead = el('div', 'gi-panel-head');
      configHead.append(el('h4', '', 'Offline practice config'), el('span', 'gi-count', 'PROVIDER COMMANDS'));
      const configCode = el('pre', 'gi-code', knowledgeNow.practiceConfig.join('\n'));
      const configFoot = el('div', 'gi-detail-foot');
      configFoot.append(copyButton(knowledgeNow.practiceConfig.join('\n'), 'Copy config'));
      resourcesBody.append(configHead, configCode, configFoot);
    }
  }

  function renderAssessment() {
    const knowledgeNow = cs2Knowledge();
    assessmentList.replaceChildren();
    const domains = knowledgeNow.available ? knowledgeNow.domains : [];
    generatePlan.disabled = !domains.length || !knowledgeNow.drills.length;
    if (!domains.length) {
      assessmentList.append(el('p', 'gi-muted', UNAVAILABLE_MESSAGE));
      return;
    }
    for (const domain of domains) {
      const rating = el('select', 'gi-select gi-select--tiny');
      const value = ratings[domain.id] ?? 3;
      ratings[domain.id] = value;
      for (const option of AIM_ANALYSIS_PROMPT.scale) {
        const item = el('option', '', option.label);
        item.value = String(option.value);
        if (option.value === value) item.selected = true;
        rating.append(item);
      }
      rating.setAttribute('aria-label', `Rate ${domain.label}`);
      rating.addEventListener('change', () => { ratings[domain.id] = Number(rating.value); });
      const line = el('div', 'gi-assess');
      const copy = el('div', '');
      copy.append(el('strong', '', domain.label), el('small', 'gi-muted', domain.what ?? ''));
      line.append(copy, rating);
      assessmentList.append(line);
    }
  }

  function logControl(drill) {
    const hits = el('input', 'gi-input gi-input--tiny');
    hits.type = 'number';
    hits.min = '0';
    hits.value = '0';
    hits.setAttribute('aria-label', `${drill.name} hits`);
    const attempts = el('input', 'gi-input gi-input--tiny');
    attempts.type = 'number';
    attempts.min = '1';
    attempts.value = '10';
    attempts.setAttribute('aria-label', `${drill.name} attempts`);
    const notes = el('input', 'gi-input gi-input--tiny');
    notes.type = 'text';
    notes.placeholder = 'Session note (optional)';
    notes.setAttribute('aria-label', `${drill.name} session note`);
    const add = button('Log', 'gi-btn gi-btn--quiet');
    add.addEventListener('click', () => {
      const a = Math.max(1, Number(attempts.value) || 0);
      const h = Math.max(0, Math.min(a, Number(hits.value) || 0));
      sessions.push({ drillId: drill.id, hits: h, attempts: a, minutes: drill.minutes, note: notes.value.trim(), at: new Date().toISOString() });
      renderPerformance();
    });
    const line = el('div', 'gy-log-row');
    line.append(
      el('span', 'gi-muted', `Log ${drill.name} (${drill.progressMetric ?? 'result'})`),
      row('gy-log-fields', [field('Hits', hits), field('Attempts', attempts), field('Note', notes), add]),
    );
    return line;
  }

  function renderPlan() {
    planList.replaceChildren();
    if (!plan) {
      planSummary.textContent = 'Generate a plan from your ratings. Nothing is scheduled until you generate it.';
      return;
    }
    if (plan.unavailable) {
      planSummary.textContent = plan.message ?? UNAVAILABLE_MESSAGE;
      return;
    }
    planSummary.textContent = `${plan.totalMinutes} of ${plan.budget} minutes across ${plan.plan.length} blocks. ${plan.note}`;
    for (const block of plan.plan) {
      const item = el('div', 'gi-drill');
      const top = el('div', 'gi-drill-top');
      top.append(el('strong', '', block.label), badge(`${block.minutes} min`, 'accent'));
      item.append(top, el('p', 'gi-drill-detail', block.why));
      for (const drill of block.drills) {
        const drillBody = el('div', 'gi-plan-drill');
        drillBody.append(el('strong', '', drill.name), el('p', 'gi-drill-detail', drill.objective ?? ''));
        const steps = el('ol', 'gi-list gi-list--tight');
        for (const instruction of drill.instructions ?? []) steps.append(el('li', '', instruction));
        drillBody.append(steps, el('p', 'gi-drill-metric', `Score this: ${drill.measure ?? ''}`));
        drillBody.append(logControl(drill));
        item.append(drillBody);
      }
      planList.append(item);
    }
    root.dataset.planMinutes = String(plan.totalMinutes);
  }

  function renderPerformance() {
    const summary = summariseSessions(sessions, cs2Knowledge());
    perfSummary.replaceChildren();
    const stats = [
      { label: 'Sessions logged', value: String(summary.sessions), unit: 'in this workspace' },
      { label: 'Drill accuracy', value: summary.accuracy == null ? '—' : `${summary.accuracy.toFixed(1)}%`, unit: `${summary.hits} / ${summary.attempts} logged hits` },
      { label: 'Minutes trained', value: String(summary.minutes), unit: 'from logged sessions' },
    ];
    for (const stat of stats) {
      const card = el('div', 'gi-stat');
      card.append(el('span', 'gi-stat-label', stat.label), el('strong', 'gi-stat-value', stat.value), el('small', 'gi-stat-unit', stat.unit));
      perfSummary.append(card);
    }
    perfTrend.replaceChildren();
    if (summary.empty) {
      perfTrend.append(el('p', 'gi-muted', 'No sessions logged yet. Log a drill above to start tracking.'));
    } else {
      for (const entry of summary.trend) {
        perfTrend.append(meter(entry.accuracy ?? 0, 100, `${entry.label} · ${entry.sessions} session${entry.sessions === 1 ? '' : 's'}`, 'good'));
      }
    }
    root.dataset.sessions = String(summary.sessions);
    root.dataset.accuracy = summary.accuracy == null ? '' : summary.accuracy.toFixed(1);
  }

  function renderSources() {
    const knowledgeNow = cs2Knowledge();
    sourcesList.replaceChildren();
    for (const source of knowledgeNow.sources ?? []) {
      const item = el('li', 'gi-source');
      const link = el('a', '', source.label);
      link.href = source.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      item.append(
        link,
        el('span', 'gi-muted', `${source.kind} · accessed ${source.accessed}`),
        el('small', 'gi-muted', source.covers ?? ''),
      );
      sourcesList.append(item);
    }
    sourcesEmpty.hidden = (knowledgeNow.sources ?? []).length > 0;
    if (!sourcesEmpty.hidden) sourcesEmpty.textContent = UNAVAILABLE_MESSAGE;
  }

  function populate() {
    knowledge = cs2Knowledge();
    const roles = knowledge.available ? knowledge.roles : [];
    roleSelect.replaceChildren();
    for (const role of roles) {
      const option = el('option', '', role.label);
      option.value = role.id;
      roleSelect.append(option);
    }
    roleId = roles.some((role) => role.id === roleId) ? roleId : (roles[0]?.id ?? '');
    roleSelect.disabled = roles.length === 0;
    roleSelect.value = roleId;

    const presets = knowledge.available ? Object.entries(knowledge.crosshairs ?? {}) : [];
    crossSelect.replaceChildren();
    for (const [id, preset] of presets) {
      const option = el('option', '', preset.label ?? id);
      option.value = id;
      crossSelect.append(option);
    }
    crosshairId = presets.some(([id]) => id === crosshairId) ? crosshairId : (presets[0]?.[0] ?? '');
    crossSelect.disabled = presets.length === 0;
    crossSelect.value = crosshairId;

    availabilityCopy.textContent = knowledge.available
      ? `Provider data loaded from ${knowledge.providerId ?? 'connected provider'}${knowledge.gameId ? ` for game ${knowledge.gameId}` : ''}.`
      : UNAVAILABLE_MESSAGE;
    availabilityPanel.hidden = knowledge.available;
    renderRecommendation();
    renderCrosshair();
    renderResources();
    renderAssessment();
    renderPlan();
    renderPerformance();
    renderSources();
  }

  function readUpload(file) {
    const isVideo = file.type.startsWith('video');
    const info = { file, meta: {} };
    const finish = () => {
      const result = inspectUpload(file, info.meta);
      uploads.push({ name: result.name, bytes: result.bytes, kind: result.kind, meta: info.meta });
      uploadInfo.replaceChildren(
        el('strong', '', 'Upload attached'),
        el('span', 'gi-muted', `${result.name} · ${formatBytes(result.bytes)} · ${result.kind}`),
        el('p', 'gi-muted gi-note', `${result.extracted} ${result.notExtracted}`),
      );
      root.dataset.uploadKind = result.kind;
    };
    if (isVideo) {
      const probe = document.createElement('video');
      probe.preload = 'metadata';
      probe.onloadedmetadata = () => {
        info.meta.duration = probe.duration;
        info.meta.width = probe.videoWidth;
        info.meta.height = probe.videoHeight;
        URL.revokeObjectURL(probe.src);
        finish();
      };
      probe.onerror = finish;
      probe.src = URL.createObjectURL(file);
    } else {
      const img = new Image();
      img.onload = () => {
        info.meta.width = img.naturalWidth;
        info.meta.height = img.naturalHeight;
        finish();
      };
      img.onerror = finish;
      img.src = URL.createObjectURL(file);
    }
  }

  generatePlan.addEventListener('click', () => {
    plan = buildDailyPlan({ ratings, minutes: budget, seed: sessions.length + 1, knowledge: cs2Knowledge() });
    renderPlan();
  });

  const strip = createControlStrip({ gameId: target?.gameId ?? null });
  head.after(strip.root);

  const unsubscribe = trainingStore.subscribe(() => populate());
  trainingStore.load();
  populate();
  uploadInfo.append(el('span', 'gi-muted', 'No clip uploaded. Uploads are inspected for metadata only.'));
  root.dataset.sessions = '0';
  root.dataset.planMinutes = '';

  return {
    root,
    destroy() {
      unsubscribe?.();
      strip.destroy();
      media.destroy();
      uploads.length = 0;
    },
  };
}
