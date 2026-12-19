// API-backed weapon and build intelligence.
//
// Title records, attachment slots, weapons, attachments, builds, modes and
// season/version metadata come from a connected provider. The service only
// validates a build against the selected title's own slots and ranks weapons by
// generic play-style names. No title, weapon or build is stored here.

import { gamingApi } from '../../api/gaming-service.js';
import { UNAVAILABLE_MESSAGE } from '../../api/schemas.js';
import { targetFor } from '../../api/targets.js';

export const BUILD_CATEGORIES = [
  { id: 'best-overall', label: 'Best Overall', purpose: 'The most balanced build returned for the weapon.' },
  { id: 'close-range', label: 'Close Range', purpose: 'Short-range handling and hip fire.' },
  { id: 'long-range', label: 'Long Range', purpose: 'Range, velocity and a stable line at distance.' },
  { id: 'recoil-control', label: 'Recoil Control', purpose: 'The steadiest line for sustained fire.' },
  { id: 'mobility', label: 'Mobility', purpose: 'Movement speed and sprint-out over stability.' },
  { id: 'ranked', label: 'Ranked Setup', purpose: 'A safe all-round setup.' },
];

export const PLAYSTYLES = [
  { id: 'aggressive', label: 'Aggressive', note: 'First contact with a fast close-range build.' },
  { id: 'objective', label: 'Objective', note: 'A steady mid-range all-rounder.' },
  { id: 'long-range', label: 'Long range', note: 'Long sight lines with range and control.' },
  { id: 'ranked', label: 'Ranked Play', note: 'The safest all-round pick.' },
];

export const PLAYSTYLE_DEFAULT_BUILD = {
  aggressive: 'close-range',
  objective: 'best-overall',
  'long-range': 'long-range',
  ranked: 'ranked',
};

export const DATA_NOTE = {
  label: 'PROVIDER DATA',
  detail: UNAVAILABLE_MESSAGE,
};

function emptyKnowledge() {
  return {
    providerId: null,
    gameId: null,
    name: '',
    edition: '',
    season: '',
    updated: '',
    modes: [],
    attachmentSlots: [],
    attachments: {},
    weapons: [],
    buildCategories: BUILD_CATEGORIES,
    playstyles: PLAYSTYLES,
    sources: [],
    note: DATA_NOTE,
    available: false,
    retrievedAt: null,
  };
}

export class WeaponIntelligenceStore {
  constructor({ api = gamingApi } = {}) {
    this.api = api;
    this.titles = new Map();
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

  setTitles(rawList = [], status = null) {
    this.titles = new Map();
    for (const item of rawList) {
      if (!item) continue;
      const id = item.id ?? item.gameId;
      if (!id) continue;
      const title = {
        ...emptyKnowledge(),
        ...item,
        id: String(id),
        gameId: String(item.gameId ?? id),
        attachmentSlots: Array.isArray(item.attachmentSlots) ? item.attachmentSlots : [],
        attachments: item.attachments && typeof item.attachments === 'object' ? item.attachments : {},
        weapons: Array.isArray(item.weapons) ? item.weapons : [],
        modes: Array.isArray(item.modes) ? item.modes : [],
        note: item.note ?? DATA_NOTE,
        available: true,
      };
      this.titles.set(title.id, title);
    }
    this.status = {
      state: this.titles.size ? 'ready' : 'unavailable',
      message: this.titles.size ? '' : UNAVAILABLE_MESSAGE,
      errors: [],
      providers: [],
      updatedAt: new Date().toISOString(),
      ...(status ?? {}),
    };
    this.emit();
    return this.list();
  }

  async load({ providerId = null, target = undefined, force = false } = {}) {
    if (this.pending && !force) return this.pending;
    const selected = target === undefined ? targetFor('cod') : target;
    if (!selected?.gameId) {
      this.setTitles([], { state: 'unavailable', message: UNAVAILABLE_MESSAGE, code: 'NO_TARGET' });
      return this.list();
    }
    this.status = { ...this.status, state: 'loading', message: 'Loading weapon intelligence from connected providers…', errors: [] };
    this.emit();
    this.pending = (async () => {
      try {
        const result = await this.api.weapons(selected.gameId, { providerId: selected.providerId ?? providerId ?? undefined, force });
        this.pending = null;
        if (result?.available && result.data) {
          const list = Array.isArray(result.data) ? result.data : [result.data];
          return this.setTitles(list, { providers: result.providers ?? [] });
        }
        return this.setTitles([], {
          state: 'unavailable', message: result?.message ?? UNAVAILABLE_MESSAGE,
          errors: result?.errors ?? [], providers: result?.providers ?? [],
        });
      } catch (error) {
        this.pending = null;
        return this.setTitles([], {
          state: 'unavailable', message: error?.message ?? UNAVAILABLE_MESSAGE,
          errors: [{ code: error?.code ?? 'API_ERROR', message: error?.message ?? UNAVAILABLE_MESSAGE }],
        });
      }
    })();
    return this.pending;
  }

  list() {
    return [...this.titles.values()];
  }

  title(id) {
    return this.titles.get(String(id)) ?? null;
  }
}

export const weaponsStore = new WeaponIntelligenceStore();

export function codTitleById(id) {
  return weaponsStore.title(id) ?? weaponsStore.list()[0] ?? null;
}

export function codWeaponsFor(titleId) {
  return codTitleById(titleId)?.weapons ?? [];
}

export function codWeaponById(titleId, weaponId) {
  return codWeaponsFor(titleId).find((weapon) => stringId(weapon.id) === String(weaponId)) ?? null;
}

function stringId(value) {
  return value == null ? '' : String(value);
}

export function codAttachmentFor(titleId, slotId, attachmentId) {
  const title = codTitleById(titleId);
  const attachment = title?.attachments?.[attachmentId] ?? null;
  if (!attachment || attachment.slot !== slotId) return null;
  return { id: attachmentId, ...attachment };
}

export function codOptionsForSlot(titleId, slotId) {
  const title = codTitleById(titleId);
  if (!title) return [];
  return Object.entries(title.attachments ?? {})
    .filter(([, attachment]) => attachment.slot === slotId)
    .map(([id, attachment]) => ({ id, ...attachment }));
}

export function codPlaystyleById(id) {
  return PLAYSTYLES.find((style) => style.id === id) ?? PLAYSTYLES[0];
}

// Validates a stored build against the selected title. A pick is only shown
// when the attachment exists in this title and belongs to that slot.
export function resolveBuild(titleId, weaponId, picks = {}) {
  const title = codTitleById(titleId);
  if (!title) {
    return {
      title: null, weapon: null, rows: [], categories: [], used: 0, open: 0,
      unavailable: true, message: UNAVAILABLE_MESSAGE,
    };
  }
  const rows = (title.attachmentSlots ?? []).map((slot) => {
    const attachmentId = picks?.[slot.id] ?? null;
    if (!attachmentId) return { slot, attachment: null, note: 'Open slot — unused by this build.' };
    const attachment = codAttachmentFor(title.id, slot.id, attachmentId);
    if (!attachment) {
      return { slot, attachment: null, note: 'Stored attachment is not valid for this title — hidden.' };
    }
    return { slot, attachment, note: attachment.purpose };
  });
  const categories = (title.buildCategories ?? BUILD_CATEGORIES).map((category) => ({ ...category, active: false }));
  return {
    title,
    weapon: codWeaponById(title.id, weaponId),
    rows,
    categories,
    used: rows.filter((row) => row.attachment).length,
    open: rows.filter((row) => !row.attachment).length,
    unavailable: false,
  };
}

export function resolveBuildCategory(titleId, weaponId, categoryId) {
  const title = codTitleById(titleId);
  const weapon = codWeaponById(titleId, weaponId);
  const build = weapon?.builds?.[categoryId] ?? null;
  const resolved = resolveBuild(titleId, weaponId, build?.picks ?? {});
  const categories = title?.buildCategories ?? BUILD_CATEGORIES;
  resolved.categories = categories.map((category) => ({ ...category, active: category.id === categoryId }));
  resolved.activeCategory = categories.find((category) => category.id === categoryId) ?? null;
  resolved.reasoning = build?.reasoning ?? (resolved.unavailable ? UNAVAILABLE_MESSAGE : 'No build is supplied by the provider for this category.');
  return resolved;
}

export function weaponIntel(titleId) {
  const title = codTitleById(titleId);
  if (!title) {
    return { title: null, weapons: [], sources: [], note: DATA_NOTE, unavailable: true, message: UNAVAILABLE_MESSAGE };
  }
  return {
    title,
    weapons: title.weapons,
    sources: title.sources ?? [],
    note: title.note ?? DATA_NOTE,
    unavailable: false,
  };
}

export function suggestForPlaystyle(titleId, playstyleId) {
  const style = codPlaystyleById(playstyleId);
  const title = codTitleById(titleId);
  if (!title) {
    return { style, suggestedBuild: null, weapons: [], unavailable: true, message: UNAVAILABLE_MESSAGE };
  }
  const scored = title.weapons.map((weapon) => {
    let score = 0;
    if (style.id === 'aggressive') {
      if (weapon.builds?.['close-range']) score += 2;
      if (/smg|submachine/i.test(weapon.category ?? '')) score += 1;
    } else if (style.id === 'long-range') {
      if (weapon.builds?.['long-range']) score += 2;
      if (/rifle/i.test(weapon.category ?? '')) score += 1;
    } else if (style.id === 'objective' || style.id === 'ranked') {
      if (weapon.builds?.[style.id === 'ranked' ? 'ranked' : 'best-overall']) score += 2;
    }
    return { weapon, score };
  }).sort((a, b) => b.score - a.score);
  return {
    style,
    suggestedBuild: PLAYSTYLE_DEFAULT_BUILD[style.id] ?? 'best-overall',
    weapons: scored.map((item) => item.weapon),
    unavailable: false,
  };
}

export function attachmentOptions(titleId, slotId) {
  return codOptionsForSlot(titleId, slotId);
}

export { DATA_NOTE as COD_DATA_NOTE };
