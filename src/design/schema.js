import { isSafeUrl } from '../../uix-maker/engine/schema.js';

export const FONT_IDS = ['condensed', 'editorial', 'literary', 'poster', 'geometric', 'mono', 'humanist'];
export const IMAGERY_IDS = ['coast', 'ledger', 'table', 'sound', 'folio'];
export const NAV_STYLES = ['top', 'rail', 'tabs', 'dock', 'floating', 'side'];
export const LAYOUTS = ['editorial', 'magazine', 'stage', 'showcase', 'split', 'columns'];
export const MOTION_PRESETS = ['rise', 'drift', 'march', 'pop', 'reveal', 'wipe'];
export const WIDTHS = ['full', 'wide', 'half', 'two-thirds', 'third', 'narrow'];
export const HERO_VARIANTS = ['overlay', 'split', 'poster', 'minimal', 'stage', 'editorial'];
export const COLLECTION_VIEWS = ['cards', 'list', 'menu', 'tracks', 'gallery'];
export const COMPONENTS = [
  'Hero', 'Collection', 'StatBoard', 'Chart', 'Planner', 'Film', 'Gallery', 'References',
];

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HEX = /^#[0-9a-f]{6}$/i;
const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/;

const str = (max = 400, min = 1) => ({ t: 'string', max, min });
const num = (min, max) => ({ t: 'number', min, max });
const bool = () => ({ t: 'bool' });
const en = (...values) => ({ t: 'enum', values });
const arr = (of, max = 24, min = 0) => ({ t: 'array', of, max, min });
const obj = (shape) => ({ t: 'object', shape });
const opt = (s) => ({ ...s, optional: true });
const id = () => ({ t: 'id' });
const hex = () => ({ t: 'hex' });
const url = () => ({ t: 'url' });
const APP_META = obj({
  id: id(),
  name: str(80),
  category: id(),
  purpose: str(300),
  audience: str(240),
  features: arr(str(100), 8, 1),
});

export const COMPONENT_PROPS = {
  Hero: obj({
    variant: en(...HERO_VARIANTS),
    eyebrow: str(100),
    title: str(100),
    subtitle: str(400),
    actions: opt(arr(obj({ label: str(40), target: id() }), 3, 1)),
    facts: opt(arr(obj({ label: str(40), value: str(60) }), 4, 1)),
  }),

  Collection: obj({
    title: str(100),
    intro: str(400),
    view: en(...COLLECTION_VIEWS),
    items: arr(obj({
      id: id(),
      title: str(100),
      meta: str(80),
      description: str(500),
      tags: opt(arr(str(24), 4, 1)),
      facts: opt(arr(obj({ label: str(40), value: str(120) }), 4, 1)),
    }), 8, 1),
  }),

  StatBoard: obj({
    title: str(100),
    caption: opt(str(300)),
    items: arr(obj({
      label: str(60),
      value: str(40),
      note: opt(str(160)),
    }), 4, 1),
  }),

  Chart: obj({
    title: str(100),
    caption: opt(str(300)),
    unit: str(12),
    views: arr(obj({
      label: str(40),
      points: arr(obj({ label: str(20), value: num(0, 1000) }), 8, 1),
    }), 3, 1),
  }),

  Planner: obj({
    title: str(100),
    caption: opt(str(300)),
    items: arr(obj({
      id: id(),
      label: str(120),
      detail: str(300),
      duration: opt(str(30)),
      done: opt(bool()),
    }), 8, 1),
  }),

  Film: obj({
    reason: str(300),
    query: str(200),
  }),

  Gallery: obj({
    title: str(160),
    caption: str(400),
  }),

  References: obj({
    items: arr(obj({ title: str(200), source: str(80), url: url() }), 12, 1),
  }),
};

const PROFILE = obj({
  app: APP_META,
  design: obj({
    brand: str(80),
    theme: obj({
      mode: en('light', 'dark'),
      colors: obj({
        bg: hex(),
        surface: hex(),
        ink: hex(),
        muted: hex(),
        accent: hex(),
        accentInk: hex(),
        line: hex(),
      }),
      type: obj({
        display: en(...FONT_IDS),
        body: en(...FONT_IDS),
      }),
    }),
    imagery: obj({
      id: en(...IMAGERY_IDS),
      alt: str(200),
      label: str(100),
      credit: str(160),
      page: opt(url()),
      licenseUrl: opt(url()),
    }),
    navigation: obj({
      style: en(...NAV_STYLES),
      items: arr(obj({ id: id(), label: str(40) }), 6, 1),
    }),
    motion: obj({
      preset: en(...MOTION_PRESETS),
      duration: num(0.2, 1.2),
      stagger: num(0, 0.25),
    }),
    composition: obj({
      layout: en(...LAYOUTS),
      sections: arr(obj({
        id: id(),
        component: en(...COMPONENTS),
        width: en(...WIDTHS),
        props: { t: 'any' },
      }), 10, 1),
    }),
  }),
});

function fail(errors, p, message) {
  errors.push(`${p}: ${message}`);
}

function check(schema, value, p, errors) {
  if (value === undefined) {
    if (!schema.optional) fail(errors, p, 'required');
    return;
  }
  if (value === null) {
    fail(errors, p, 'must not be null');
    return;
  }

  switch (schema.t) {
    case 'any':
      return;
    case 'string':
      if (typeof value !== 'string') return fail(errors, p, 'expected string');
      if (value.length < schema.min || value.length > schema.max) {
        return fail(errors, p, `length must be ${schema.min}-${schema.max}`);
      }
      if (CONTROL_CHARS.test(value)) return fail(errors, p, 'contains control characters');
      return;
    case 'id':
      if (typeof value !== 'string') return fail(errors, p, 'expected id');
      if (!ID.test(value) || value.length > 40) return fail(errors, p, 'invalid id');
      return;
    case 'hex':
      if (typeof value !== 'string' || !HEX.test(value)) return fail(errors, p, 'expected #rrggbb');
      return;
    case 'number':
      if (typeof value !== 'number' || !Number.isFinite(value)) return fail(errors, p, 'expected finite number');
      else if (value < schema.min || value > schema.max) fail(errors, p, `must be ${schema.min}-${schema.max}`);
      return;
    case 'bool':
      if (typeof value !== 'boolean') fail(errors, p, 'expected boolean');
      return;
    case 'enum':
      if (!schema.values.includes(value)) fail(errors, p, `must be one of ${schema.values.join('|')}`);
      return;
    case 'url':
      if (typeof value !== 'string' || !isSafeUrl(value)) fail(errors, p, 'url is not allowed');
      return;
    case 'array': {
      if (!Array.isArray(value)) return fail(errors, p, 'expected array');
      if (value.length < schema.min || value.length > schema.max) {
        return fail(errors, p, `must contain ${schema.min}-${schema.max} items`);
      }
      for (let i = 0; i < value.length; i += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(value, i);
        if (!descriptor || !('value' in descriptor)) {
          fail(errors, `${p}[${i}]`, 'must be a data property');
          continue;
        }
        check(schema.of, descriptor.value, `${p}[${i}]`, errors);
      }
      return;
    }
    case 'object': {
      if (typeof value !== 'object') return fail(errors, p, 'expected object');
      const proto = Object.getPrototypeOf(value);
      if (proto !== Object.prototype && proto !== null) return fail(errors, p, 'expected plain object');
      const descriptors = Object.getOwnPropertyDescriptors(value);
      for (const key of Object.keys(descriptors)) {
        if (!Object.hasOwn(schema.shape, key)) fail(errors, `${p}.${key}`, 'not allowed');
        else if (!('value' in descriptors[key])) fail(errors, `${p}.${key}`, 'accessors are not allowed');
      }
      for (const [key, sub] of Object.entries(schema.shape)) {
        const descriptor = descriptors[key];
        const next = descriptor && 'value' in descriptor ? descriptor.value : undefined;
        check(sub, next, `${p}.${key}`, errors);
      }
      return;
    }
    default:
      fail(errors, p, 'unknown schema type');
  }
}

export function validateAppMetadata(metadata) {
  const errors = [];
  check(APP_META, metadata, 'app', errors);
  return errors;
}

export function validateProfile(profile) {
  const errors = [];
  check(PROFILE, profile, 'profile', errors);
  if (errors.length) return errors;

  const sections = profile.design.composition.sections;
  const sectionIds = new Set();
  for (const section of sections) {
    if (sectionIds.has(section.id)) fail(errors, 'design.composition.sections', `duplicate section id ${section.id}`);
    sectionIds.add(section.id);
    check(COMPONENT_PROPS[section.component], section.props, `section ${section.id}.props`, errors);
  }
  if (errors.length) return errors;

  const navIds = new Set();
  for (const item of profile.design.navigation.items) {
    if (navIds.has(item.id)) fail(errors, 'design.navigation', `duplicate target ${item.id}`);
    navIds.add(item.id);
    if (!sectionIds.has(item.id)) fail(errors, 'design.navigation', `missing target ${item.id}`);
  }

  for (const section of sections) {
    const { props } = section;
    if (section.component === 'Hero' && props.actions) {
      for (const action of props.actions) {
        if (!sectionIds.has(action.target)) fail(errors, `section ${section.id}`, `missing action target ${action.target}`);
      }
    }
    if (section.component === 'Collection') {
      const itemIds = new Set();
      for (const item of props.items) {
        if (itemIds.has(item.id)) fail(errors, `section ${section.id}`, `duplicate item ${item.id}`);
        itemIds.add(item.id);
      }
    }
    if (section.component === 'Planner') {
      const itemIds = new Set();
      for (const item of props.items) {
        if (itemIds.has(item.id)) fail(errors, `section ${section.id}`, `duplicate item ${item.id}`);
        itemIds.add(item.id);
      }
    }
    if (section.component === 'Chart') {
      for (const view of props.views) {
        if (view.points.length === 0) fail(errors, `section ${section.id}`, 'chart view has no points');
      }
    }
  }

  return errors;
}

export function assertProfile(profile) {
  const errors = validateProfile(profile);
  if (errors.length) throw new Error(errors.join('; '));
  return profile;
}
