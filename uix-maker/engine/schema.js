/**
 * Component catalog + validator, shared by the server (before an event is sent)
 * and the browser (before a block is drawn). No Node or DOM imports: this file
 * is served to the browser as /shared/schema.js.
 *
 * The engine never sends HTML or code. It sends { id, component, props } blocks;
 * only components in CATALOG can be drawn, and every prop is type-checked.
 */

export const TEMPLATE_IDS = [
  'cinematic-story',
  'tactical-strategy',
  'fps-shooter',
  'sports-broadcast',
  'racing-telemetry',
  'rpg-codex',
  'survival-manual',
  'simulation-dashboard',
];

export const PAD_BUTTONS = [
  'south', 'east', 'west', 'north', 'l1', 'r1', 'l2', 'r2',
  'select', 'start', 'l3', 'r3', 'up', 'down', 'left', 'right', 'ls', 'rs',
];

export const PLATFORMS = ['ps', 'xbox', 'generic', 'kbm'];

export const SURFACES = ['pitch', 'site', 'terrain', 'hex', 'track', 'grid', 'route', 'arena', 'flow'];

// Hosts the renderer may load images from or link to. Anything else is rejected.
export const ALLOWED_HOSTS = [
  'i.ytimg.com', 'www.youtube.com', 'youtube.com', 'youtu.be',
  'upload.wikimedia.org', 'commons.wikimedia.org', 'en.wikipedia.org', 'creativecommons.org',
  'www.rockstargames.com', 'www.ea.com', 'playvalorant.com', 'www.ageofempires.com',
  'forza.net', 'www.minecraft.net', 'minecraft.wiki', 'www.bandainamcoent.com',
  'civilization.2k.com', 'www.flightsimulator.com', 'www.fifplay.com',
];

const str = (max = 400) => ({ type: 'string', max });
const num = (min = -1e6, max = 1e6) => ({ type: 'number', min, max });
const arr = (of, max = 24) => ({ type: 'array', of, max });
const obj = (shape) => ({ type: 'object', shape });
const oneOf = (...values) => ({ type: 'enum', values });
const opt = (s) => ({ ...s, optional: true });
const url = () => ({ type: 'url' });
const padChord = () => ({ type: 'padchord' });
const keyChord = () => ({ type: 'keychord' });

const pct = () => num(0, 100);
const point = obj({ x: pct(), y: pct() });
const inputs = obj({ pad: opt(arr(padChord(), 8)), kbm: opt(arr(keyChord(), 8)) });
const status = () => oneOf('ok', 'unavailable', 'error');

export const CATALOG = {
  Hero: obj({
    kicker: str(80),
    title: str(120),
    subtitle: str(400),
    meta: arr(obj({ label: str(40), value: str(60) }), 6),
    notice: opt(str(300)),
  }),

  Diagram: obj({
    surface: oneOf(...SURFACES),
    title: str(160),
    caption: str(400),
    provenance: oneOf('illustrative', 'sourced'),
    legend: opt(arr(obj({ kind: str(20), label: str(60) }), 8)),
    nodes: opt(arr(obj({ id: str(20), label: str(60), x: pct(), y: pct(), kind: str(20), detail: opt(str(300)) }), 24)),
    paths: opt(arr(obj({ kind: str(20), points: arr(point, 16), label: opt(str(60)), order: opt(num(0, 40)) }), 24)),
    areas: opt(arr(obj({ label: str(60), x: pct(), y: pct(), w: pct(), h: pct(), kind: opt(str(20)) }), 12)),
    series: opt(obj({ label: str(60), unit: str(12), values: arr(num(0, 1000), 64) })),
    recipes: opt(arr(obj({ name: str(40), cells: arr(str(24), 9), output: str(40), note: opt(str(200)) }), 8)),
    patterns: opt(arr(obj({
      title: str(60), cue: str(350),
      moves: arr(obj({ id: str(20), x: pct(), y: pct() }), 24),
      passes: arr(obj({ from: str(20), to: str(20) }), 8),
      zone: obj({ x: pct(), y: pct(), w: pct(), h: pct(), label: str(50) }),
    }), 8)),
  }),

  Timeline: obj({
    title: str(120),
    caption: opt(str(300)),
    items: arr(obj({ label: str(40), title: str(100), detail: str(400), inputs: opt(inputs) }), 12),
  }),

  StatBars: obj({
    title: str(120),
    caption: str(300),
    items: arr(obj({ label: str(60), value: num(0, 1000), max: num(1, 1000), note: opt(str(160)) }), 10),
  }),

  VideoPillar: obj({
    status: status(),
    provider: str(60),
    query: str(200),
    reason: opt(str(300)),
    videos: arr(obj({
      id: { type: 'ytid' },
      title: str(200),
      channel: str(120),
      thumbnail: url(),
      publishedAt: opt(str(40)),
      duration: opt(str(16)),
    }), 8),
  }),

  ImagePillar: obj({
    status: status(),
    provider: str(60),
    query: str(200),
    label: str(160),
    reason: opt(str(300)),
    images: arr(obj({
      title: str(200),
      thumb: url(),
      full: url(),
      page: url(),
      author: str(200),
      license: str(60),
      licenseUrl: opt(url()),
    }), 12),
  }),

  Analysis: obj({
    difficulty: oneOf('Beginner', 'Intermediate', 'Advanced'),
    versionNote: str(300),
    overview: str(600),
    explanation: str(1600),
    strategy: str(800),
    pros: arr(str(200), 8),
    cons: arr(str(200), 8),
    steps: arr(obj({ title: str(100), detail: str(500), inputs: opt(inputs) }), 12),
    mistakes: arr(obj({ mistake: str(160), fix: str(300) }), 8),
    tips: arr(str(300), 8),
    evidence: arr(obj({ claim: str(300), basis: oneOf('Game mechanic', 'Widely used approach', 'Coach opinion') }), 10),
    provenance: str(300),
  }),

  Controls: obj({
    primary: oneOf('pad', 'kbm'),
    platforms: arr(oneOf(...PLATFORMS), 4),
    note: str(400),
    bindings: arr(obj({ action: str(100), pad: opt(arr(padChord(), 4)), kbm: opt(arr(keyChord(), 4)) }), 24),
    combos: arr(obj({ name: str(60), note: str(200), pad: opt(arr(padChord(), 6)), kbm: opt(arr(keyChord(), 6)) }), 8),
    exercises: arr(obj({ name: str(60), goal: str(200), pad: opt(arr(padChord(), 8)), kbm: opt(arr(keyChord(), 8)) }), 6),
  }),

  Sources: obj({
    status: status(),
    reason: opt(str(300)),
    items: arr(obj({ title: str(200), url: url(), source: str(80), license: opt(str(60)), extract: opt(str(800)) }), 12),
  }),
};

/** Which pillar each catalog component fulfils. All four must be in every layout. */
export const PILLARS = {
  A: { name: 'Video discovery', components: ['VideoPillar'] },
  B: { name: 'Maps & visual resources', components: ['Diagram', 'ImagePillar'] },
  C: { name: 'Game analysis', components: ['Analysis'] },
  D: { name: 'Control training', components: ['Controls'] },
};

export function isSafeUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return false;
  let u;
  try { u = new URL(value); } catch { return false; }
  return u.protocol === 'https:' && !u.username && !u.password && !u.port && ALLOWED_HOSTS.includes(u.hostname);
}

function check(s, v, p, errors) {
  if (v === undefined || v === null) {
    if (!s.optional) errors.push(`${p}: required`);
    return;
  }
  switch (s.type) {
    case 'string':
      if (typeof v !== 'string') errors.push(`${p}: expected string`);
      else if (v.length > s.max) errors.push(`${p}: longer than ${s.max}`);
      return;
    case 'number':
      if (typeof v !== 'number' || !Number.isFinite(v)) errors.push(`${p}: expected number`);
      else if (v < s.min || v > s.max) errors.push(`${p}: out of range`);
      return;
    case 'enum':
      if (!s.values.includes(v)) errors.push(`${p}: not one of ${s.values.join('|')}`);
      return;
    case 'url':
      if (!isSafeUrl(v)) errors.push(`${p}: url not allowed`);
      return;
    case 'ytid':
      if (typeof v !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(v)) errors.push(`${p}: not a YouTube video id`);
      return;
    case 'padchord':
      if (typeof v !== 'string' || v.length > 40 || !v.split('+').every((b) => PAD_BUTTONS.includes(b))) {
        errors.push(`${p}: not a pad chord`);
      }
      return;
    case 'keychord':
      if (typeof v !== 'string' || !/^[A-Za-z0-9.,;'\/ ]{1,10}(\+[A-Za-z0-9.,;'\/ ]{1,10}){0,2}$/.test(v)) {
        errors.push(`${p}: not a key chord`);
      }
      return;
    case 'array':
      if (!Array.isArray(v)) { errors.push(`${p}: expected array`); return; }
      if (v.length > s.max) errors.push(`${p}: more than ${s.max} items`);
      v.forEach((item, i) => check(s.of, item, `${p}[${i}]`, errors));
      return;
    case 'object':
      if (typeof v !== 'object' || Array.isArray(v)) { errors.push(`${p}: expected object`); return; }
      for (const k of Object.keys(v)) if (!Object.hasOwn(s.shape, k)) errors.push(`${p}.${k}: not allowed`);
      for (const [k, sub] of Object.entries(s.shape)) check(sub, Object.hasOwn(v, k) ? v[k] : undefined, `${p}.${k}`, errors);
      return;
    default:
      errors.push(`${p}: unknown schema type`);
  }
}

/** Returns a list of errors; empty means the block may be rendered. */
export function validateBlock(block) {
  const errors = [];
  if (!block || typeof block !== 'object') return ['block: expected object'];
  if (typeof block.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(block.id)) errors.push('id: invalid');
  if (typeof block.component !== 'string' || !Object.hasOwn(CATALOG, block.component)) return [...errors, 'component: not in the catalog'];
  const schema = CATALOG[block.component];
  check(schema, block.props, 'props', errors);
  if (errors.length === 0 && block.component === 'Diagram' && block.props.patterns) {
    const nodes = block.props.nodes ?? [];
    const ids = new Set(nodes.map(({ id }) => id));
    if (ids.size !== nodes.length || !nodes.length || !block.props.patterns.length) errors.push('props: missing or duplicate pitch data');
    for (const phase of block.props.patterns) {
      if (phase.moves.some(({ id }) => !ids.has(id)) || phase.passes.some(({ from, to }) => !ids.has(from) || !ids.has(to) || from === to)) errors.push('props.patterns: invalid player reference');
      if (phase.zone.x + phase.zone.w > 100 || phase.zone.y + phase.zone.h > 100) errors.push('props.patterns: zone exceeds pitch');
    }
  }
  return errors;
}

/** A layout must reserve a slot for every pillar, so none can silently disappear. */
export function validateLayout(layout) {
  const errors = [];
  if (!layout || !TEMPLATE_IDS.includes(layout.template)) errors.push('template: unknown');
  const slots = Array.isArray(layout?.slots) ? layout.slots : [];
  const ids = new Set();
  for (const s of slots) {
    if (!s || typeof s.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(s.id) || ids.has(s.id)) errors.push('slot: invalid or duplicate id');
    else ids.add(s.id);
    if (!s || typeof s.component !== 'string' || !Object.hasOwn(CATALOG, s.component)) errors.push('slot: component not in catalog');
  }
  for (const [letter, pillar] of Object.entries(PILLARS)) {
    if (!slots.some((s) => s?.pillar === letter && pillar.components.includes(s.component))) {
      errors.push(`pillar ${letter} (${pillar.name}) has no slot`);
    }
  }
  return errors;
}
