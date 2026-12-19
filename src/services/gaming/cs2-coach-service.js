// API-backed aim-coaching service.
//
// Generic maths, session logging and plan building stay here; domains, roles,
// drills, maps, crosshair presets, video settings, practice commands and the
// yaw constant are supplied by a connected provider. If no provider supplies
// them the service exposes an explicit unavailable state and never invents a
// default plan or sensitivity recommendation.

import { gamingApi } from '../../api/gaming-service.js';
import { UNAVAILABLE_MESSAGE } from '../../api/schemas.js';
import { targetFor } from '../../api/targets.js';

export const AIM_ANALYSIS_PROMPT = {
  title: 'Aim self-assessment',
  detail: 'Rate each part of your aim from 1 (weakest) to 5 (strongest). The coach builds your daily plan around the lowest-rated parts. These ratings are your own assessment, not measured statistics.',
  scale: [
    { value: 1, label: '1 · needs work' },
    { value: 2, label: '2 · weak' },
    { value: 3, label: '3 · average' },
    { value: 4, label: '4 · strong' },
    { value: 5, label: '5 · reliable' },
  ],
};

export const CS2_DATA_NOTE = {
  label: 'PROVIDER DATA',
  detail: UNAVAILABLE_MESSAGE,
};

function emptyKnowledge() {
  return {
    providerId: null,
    gameId: null,
    name: '',
    yawDegreesPerCount: null,
    domains: [],
    roles: [],
    drills: [],
    maps: [],
    videoSettings: [],
    practiceConfig: [],
    crosshairs: {},
    note: CS2_DATA_NOTE,
    sources: [],
    available: false,
    retrievedAt: null,
  };
}

export class TrainingStore {
  constructor({ api = gamingApi } = {}) {
    this.api = api;
    this.knowledge = emptyKnowledge();
    this.listeners = new Set();
    this.status = { state: 'idle', message: '', errors: [], providers: [], updatedAt: null };
    this.pending = null;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit() {
    for (const listener of [...this.listeners]) listener(this);
  }

  setKnowledge(raw, status = null) {
    if (!raw || raw.available === false) {
      this.knowledge = emptyKnowledge();
      this.status = { state: 'unavailable', message: UNAVAILABLE_MESSAGE, errors: [], providers: [], updatedAt: new Date().toISOString(), ...(status ?? {}) };
      this.emit();
      return this.knowledge;
    }
    this.knowledge = {
      ...emptyKnowledge(),
      ...raw,
      note: raw.note ?? CS2_DATA_NOTE,
      available: true,
    };
    this.status = { state: 'ready', message: '', errors: [], providers: [], updatedAt: new Date().toISOString(), ...(status ?? {}) };
    this.emit();
    return this.knowledge;
  }

  async load({ providerId = null, target = undefined, force = false } = {}) {
    if (this.pending && !force) return this.pending;
    const selected = target === undefined ? targetFor('cs2') : target;
    if (!selected?.gameId) {
      this.setKnowledge(null, { state: 'unavailable', message: UNAVAILABLE_MESSAGE, code: 'NO_TARGET' });
      return this.knowledge;
    }
    this.status = { ...this.status, state: 'loading', message: 'Loading coaching data from connected providers…', errors: [] };
    this.emit();
    this.pending = (async () => {
      try {
        const result = await this.api.training(selected.gameId, { providerId: selected.providerId ?? providerId ?? undefined, force });
        this.pending = null;
        if (result?.available && result.data) return this.setKnowledge(result.data, { providers: result.providers ?? [] });
        return this.setKnowledge(null, {
          state: 'unavailable',
          message: result?.message ?? UNAVAILABLE_MESSAGE,
          errors: result?.errors ?? [],
          providers: result?.providers ?? [],
        });
      } catch (error) {
        this.pending = null;
        return this.setKnowledge(null, {
          state: 'unavailable',
          message: error?.message ?? UNAVAILABLE_MESSAGE,
          errors: [{ code: error?.code ?? 'API_ERROR', message: error?.message ?? UNAVAILABLE_MESSAGE }],
        });
      }
    })();
    return this.pending;
  }
}

export const trainingStore = new TrainingStore();

export function eDPI(sensitivity, dpi) {
  return Number(sensitivity) * Number(dpi);
}

// cm/360 = (360 / (sensitivity × yaw × DPI)) × 2.54. The yaw value must come
// from the provider (or an explicit caller); it is never hardcoded here.
export function cmPer360(sensitivity, dpi, yaw = null) {
  const sens = Number(sensitivity);
  const d = Number(dpi);
  const y = Number(yaw);
  if (!Number.isFinite(sens) || !Number.isFinite(d) || !Number.isFinite(y) || sens <= 0 || d <= 0 || y <= 0) return null;
  return (360 / (sens * y * d)) * 2.54;
}

export function sensitivityFor(cm360, dpi, yaw = null) {
  const target = Number(cm360);
  const d = Number(dpi);
  const y = Number(yaw);
  if (!Number.isFinite(target) || !Number.isFinite(d) || !Number.isFinite(y) || target <= 0 || d <= 0 || y <= 0) return null;
  return (360 * 2.54) / (target * y * d);
}

function round(value, places) {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

function knowledgeArg(knowledge) {
  return knowledge ?? trainingStore.knowledge;
}

export function roleById(roleId, knowledge = null) {
  const data = knowledgeArg(knowledge);
  return data.roles.find((role) => role.id === roleId) ?? null;
}

export function domainById(domainId, knowledge = null) {
  const data = knowledgeArg(knowledge);
  return data.domains.find((domain) => domain.id === domainId) ?? null;
}

export function drillById(drillId, knowledge = null) {
  const data = knowledgeArg(knowledge);
  return data.drills.find((drill) => drill.id === drillId) ?? null;
}

export function recommendSensitivity({
  roleId, dpi, resolution, refreshRate, pollingRate, knowledge = null,
}) {
  const data = knowledgeArg(knowledge);
  const role = roleById(roleId, data) ?? data.roles[0];
  if (!role || !Array.isArray(role.cm360) || role.cm360.length < 2 || !data.yawDegreesPerCount) {
    return { available: false, message: UNAVAILABLE_MESSAGE, role: null, sensitivity: null, edpi: null, cm360Target: null, cm360Range: [], note: UNAVAILABLE_MESSAGE };
  }
  const target = round((Number(role.cm360[0]) + Number(role.cm360[1])) / 2, 1);
  const raw = sensitivityFor(target, dpi, data.yawDegreesPerCount);
  const sensitivity = raw ? round(raw, 3) : null;
  return {
    available: Boolean(sensitivity),
    role,
    dpi: Number(dpi),
    resolution: resolution || null,
    refreshRate: refreshRate || null,
    pollingRate: pollingRate || null,
    cm360Target: target,
    cm360Range: role.cm360,
    sensitivity,
    edpi: sensitivity ? Math.round(eDPI(sensitivity, dpi)) : null,
    note: `${role.note ?? ''} ${role.priority ?? ''}`.trim(),
    message: sensitivity ? '' : UNAVAILABLE_MESSAGE,
  };
}

export function crosshairConfig(styleId, { color = 4, alpha = 220, knowledge = null } = {}) {
  const data = knowledgeArg(knowledge);
  const presets = data.crosshairs ?? {};
  const preset = presets[styleId] ?? presets.static ?? Object.values(presets)[0];
  if (!preset || !Array.isArray(preset.commands)) return null;
  const commands = [...preset.commands];
  const colorIndex = commands.findIndex((line) => line.startsWith('cl_crosshaircolor '));
  if (colorIndex >= 0) commands[colorIndex] = `cl_crosshaircolor ${Math.max(0, Math.min(5, color))}`;
  const alphaIndex = commands.findIndex((line) => line.startsWith('cl_crosshairalpha '));
  if (alphaIndex >= 0) commands[alphaIndex] = `cl_crosshairalpha ${Math.max(0, Math.min(255, alpha))}`;
  const dotLine = preset.commands.find((line) => line.startsWith('cl_crosshairdot '));
  const dot = dotLine?.endsWith('1') ?? false;
  return {
    style: styleId in presets ? styleId : Object.keys(presets)[0],
    label: preset.label ?? styleId,
    dot,
    commands,
    config: commands.filter((line) => line.startsWith('cl_crosshair')).join('; '),
  };
}

export function buildDailyPlan({
  ratings = {}, minutes = 30, seed = 1, knowledge = null,
}) {
  const data = knowledgeArg(knowledge);
  const total = Math.max(10, Math.min(180, Math.round(Number(minutes) || 30)));
  const warmup = data.drills.find((drill) => drill.warmup) ?? data.drills[0];
  if (!warmup || !data.domains.length) {
    return {
      unavailable: true,
      totalMinutes: 0,
      budget: total,
      plan: [],
      seed,
      message: UNAVAILABLE_MESSAGE,
      note: UNAVAILABLE_MESSAGE,
    };
  }
  const entries = data.domains.map((domain) => ({
    domain,
    rating: Math.max(1, Math.min(5, Number(ratings[domain.id]) || 3)),
  }));
  const remaining = Math.max(0, total - warmup.minutes);
  const weights = entries
    .map((entry) => ({ ...entry, weight: (6 - entry.rating) * (entry.domain.weight ?? 1) }))
    .sort((a, b) => b.weight - a.weight);
  const slots = Math.min(weights.length, Math.floor(remaining / 5));
  const blocks = weights.slice(0, slots).map((entry) => ({ ...entry, minutes: 5 }));
  let left = remaining - blocks.length * 5;
  while (left >= 5 && blocks.length) {
    const next = [...blocks].sort((a, b) => (b.weight / (b.minutes + 5)) - (a.weight / (a.minutes + 5)))[0];
    next.minutes += 5;
    left -= 5;
  }
  const plan = [
    {
      domain: 'warm-up',
      label: warmup.name,
      minutes: warmup.minutes,
      drills: [warmup],
      why: 'Always first — wake up the hand before scoring anything.',
    },
    ...blocks
      .filter((block) => block.minutes > 0)
      .map((block) => ({
        domain: block.domain.id,
        label: block.domain.label,
        minutes: block.minutes,
        drills: (block.domain.drillIds ?? []).map((id) => drillById(id, data)).filter(Boolean),
        why: `Self-rated ${block.rating} / 5. ${block.domain.good ?? ''}`.trim(),
        rating: block.rating,
      })),
  ];
  return {
    unavailable: false,
    totalMinutes: plan.reduce((sum, block) => sum + block.minutes, 0),
    budget: total,
    plan,
    seed,
    note: `Built from your self-assessment ratings. ${data.note?.detail ?? ''}`.trim(),
  };
}

// Session logging: the visitor records what they actually did. The coach only
// averages logged results — it never invents a statistic.
export function summariseSessions(sessions = [], knowledge = null) {
  const data = knowledgeArg(knowledge);
  const attempts = sessions.reduce((sum, session) => sum + (Number(session.attempts) || 0), 0);
  const hits = sessions.reduce((sum, session) => sum + (Number(session.hits) || 0), 0);
  const minutes = sessions.reduce((sum, session) => sum + (Number(session.minutes) || 0), 0);
  const accuracy = attempts > 0 ? (hits / attempts) * 100 : null;
  const byDrill = new Map();
  for (const session of sessions) {
    const entry = byDrill.get(session.drillId) ?? { drillId: session.drillId, attempts: 0, hits: 0, sessions: 0 };
    entry.attempts += Number(session.attempts) || 0;
    entry.hits += Number(session.hits) || 0;
    entry.sessions += 1;
    byDrill.set(session.drillId, entry);
  }
  const trend = [...byDrill.values()].map((entry) => ({
    ...entry,
    label: drillById(entry.drillId, data)?.name ?? entry.drillId,
    accuracy: entry.attempts > 0 ? (entry.hits / entry.attempts) * 100 : null,
  })).sort((a, b) => (b.accuracy ?? 0) - (a.accuracy ?? 0));
  return {
    sessions: sessions.length,
    attempts,
    hits,
    minutes,
    accuracy,
    trend,
    empty: sessions.length === 0,
  };
}

// What can honestly be read from an uploaded clip or screenshot, and what cannot.
export function inspectUpload(file, meta = {}) {
  const kind = file?.type?.startsWith('video') ? 'video' : file?.type?.startsWith('image') ? 'screenshot' : 'file';
  return {
    name: file?.name ?? 'upload',
    kind,
    bytes: file?.size ?? 0,
    duration: kind === 'video' && Number.isFinite(meta.duration) ? meta.duration : null,
    width: Number.isFinite(meta.width) ? meta.width : null,
    height: Number.isFinite(meta.height) ? meta.height : null,
    extracted: kind === 'video' ? 'File metadata only: duration, dimensions and size.' : 'Image dimensions and size.',
    notExtracted: 'No automatic gameplay analysis. Record the drill result manually below — aim error, reaction time and hit counts are not measured from your clip.',
  };
}

export function cs2Knowledge() {
  return trainingStore.knowledge;
}

export function sourcesForCs2() {
  const data = trainingStore.knowledge;
  return {
    sources: data.sources ?? [],
    maps: (data.maps ?? []).flatMap((map) => map.sources ?? []),
    video: (data.videoSettings ?? []).flatMap((setting) => setting.sources ?? []),
  };
}

export { trainingStore as cs2Store };
