// API-driven weapon and build workspace.
//
// Titles, modes, attachment slots, attachments, weapons and builds come from a
// connected provider. The workspace validates stored picks against the selected
// title's own slots and shows the unavailable state when no provider supplies
// this game's weapon data.

import { el } from '../broadcast/dom.js';
import { createControlStrip } from '../input-xray/control-strip.js';
import { createMediaGallery } from './media-gallery.js';
import { targetFor } from '../../api/targets.js';
import { UNAVAILABLE_MESSAGE } from '../../api/schemas.js';
import {
  BUILD_CATEGORIES, PLAYSTYLES, attachmentOptions, resolveBuildCategory,
  suggestForPlaystyle, weaponIntel, weaponsStore,
} from '../../services/gaming/cod-service.js';
import { badge, button, demoTags, field, icon, select } from './dom.js';

function isRemote(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url);
}

export function createWeaponIntel({ onExit }) {
  const target = targetFor('cod');
  let titleId = '';
  let playstyleId = 'ranked';
  let weaponId = null;
  let categoryId = 'best-overall';
  let resolved = null;
  let openBrowser = false;

  const root = el('section', 'gi-workspace gi-workspace--cod');
  root.setAttribute('aria-label', 'Weapon intelligence workspace');

  const head = el('header', 'gi-workspace-head');
  const headCopy = el('div', '');
  headCopy.append(
    el('span', 'gi-eyebrow', 'MODULE 04 / WEAPON INTELLIGENCE'),
    el('h2', 'gi-title', 'One title. One attachment table.'),
    el('p', 'gi-sub', 'Choose the exact title, mode and play style. Every build is validated against that title’s own slots, with the provider’s reasoning behind every pick.'),
  );
  headCopy.append(demoTags(['Weapon data from connected APIs', 'Current values depend on the provider']));
  const back = button('Overview', 'gi-btn gi-btn--quiet');
  back.prepend(icon('back'));
  back.addEventListener('click', onExit);
  head.append(headCopy, back);

  const body = el('div', 'gi-split');
  const left = el('div', 'gi-col');
  const right = el('div', 'gi-col');

  const availability = el('div', 'gi-panel');
  const availabilityHead = el('div', 'gi-panel-head');
  availabilityHead.append(el('h3', '', 'Weapon data'), el('span', 'gi-count', 'API PROVIDERS'));
  const availabilityCopy = el('p', 'gi-muted gi-note', UNAVAILABLE_MESSAGE);
  availability.append(availabilityHead, availabilityCopy);
  left.append(availability);

  const setup = el('div', 'gi-panel');
  const setupHead = el('div', 'gi-panel-head');
  setupHead.append(el('h3', '', 'Title'), el('span', 'gi-count', ''));
  const titleSelect = select([], '', (value) => {
    titleId = value;
    const title = weaponsStore.title(titleId);
    weaponId = title?.weapons?.[0]?.id ?? null;
    categoryId = 'best-overall';
    renderAll();
  });
  const playstyleSelect = select(PLAYSTYLES.map((style) => ({ value: style.id, label: style.label })), playstyleId, (value) => {
    playstyleId = value;
    renderAll();
  });
  const modeSelect = el('select', 'gi-select');
  const metaLine = el('p', 'gi-meta-line');
  setup.append(setupHead, field('Game title', titleSelect), field('Play style', playstyleSelect), field('Mode', modeSelect), metaLine);
  left.append(setup);

  const weaponPanel = el('div', 'gi-panel');
  const weaponHead = el('div', 'gi-panel-head');
  weaponHead.append(el('h3', '', 'Weapons'), el('span', 'gi-count', ''));
  const weaponList = el('div', 'gi-weapon-list');
  weaponPanel.append(weaponHead, weaponList);
  left.append(weaponPanel);

  const sourcePanel = el('div', 'gi-panel');
  const sourceHead = el('div', 'gi-panel-head');
  sourceHead.append(el('h3', '', 'Evidence & sources'), el('span', 'gi-count', 'PROVENANCE'));
  const sourceList = el('ul', 'gi-sources');
  const dataNote = el('p', 'gi-muted gi-note', '');
  sourcePanel.append(sourceHead, sourceList, dataNote);
  left.append(sourcePanel);

  const detail = el('div', 'gi-panel gi-panel--detail');
  const detailHead = el('div', 'gi-panel-head');
  const detailTitle = el('h3', '');
  const detailClass = el('span', 'gi-count');
  detailHead.append(detailTitle, detailClass);
  const weaponVisual = el('div', 'gi-weapon-visual');
  const metaBlock = el('div', 'gi-split-2');
  const buildChips = el('div', 'gi-chip-list');
  const buildReason = el('p', 'gi-move-reason');
  const slotTable = el('div', '');
  const detailFoot = el('div', 'gi-detail-foot');
  detail.append(detailHead, weaponVisual, metaBlock, buildChips, buildReason, slotTable, detailFoot);
  right.append(detail);

  const browser = el('div', 'gi-panel gi-attach-browser');
  browser.hidden = true;
  const media = createMediaGallery(target?.gameId ?? null, { providerId: target?.providerId });
  right.append(browser, media.root);

  body.append(left, right);
  root.append(head, body);

  function renderTitles() {
    const titles = weaponsStore.list();
    titleSelect.replaceChildren();
    for (const title of titles) {
      const option = el('option', '', `${title.name}${title.edition ? ` · ${title.edition}` : ''}`);
      option.value = title.id;
      if (title.id === titleId) option.selected = true;
      titleSelect.append(option);
    }
    titleSelect.disabled = titles.length === 0;
    const title = weaponsStore.title(titleId);
    setupHead.lastChild.textContent = title?.updated ? `UPDATED ${title.updated}` : (titles.length ? 'PROVIDER' : 'UNAVAILABLE');
    return title;
  }

  function renderModeAndMeta(title) {
    modeSelect.replaceChildren();
    for (const mode of title?.modes ?? []) {
      const option = el('option', '', mode);
      option.value = mode;
      modeSelect.append(option);
    }
    modeSelect.disabled = !(title?.modes ?? []).length;
    metaLine.replaceChildren();
    if (!title) return;
    metaLine.append(
      el('span', 'gi-eyebrow', 'VERSION'),
      el('strong', '', `${title.edition ?? title.name}${title.season ? ` · ${title.season}` : ''}`),
      el('span', 'gi-muted', `Updated ${title.updated ?? 'from provider'} · API data`),
      el('span', 'gi-muted', title.note?.detail ?? ''),
    );
    root.dataset.title = titleId;
    root.dataset.dataStatus = 'api';
  }

  function renderWeapons(title) {
    const intel = weaponIntel(titleId);
    const suggested = suggestForPlaystyle(titleId, playstyleId);
    const weapons = suggested.weapons;
    if (!weapons.some((weapon) => weapon.id === weaponId)) weaponId = weapons[0]?.id ?? null;
    weaponList.replaceChildren();
    weaponHead.lastChild.textContent = title ? `${weapons.length} IN ${title.name.toUpperCase()}` : '';
    if (!weapons.length) {
      weaponList.append(el('p', 'gi-muted', title ? 'The provider returned no weapons for this title.' : UNAVAILABLE_MESSAGE));
      root.dataset.suggestedBuild = '';
      return;
    }
    for (const weapon of weapons) {
      const item = button('', `gi-weapon${weapon.id === weaponId ? ' is-active' : ''}`);
      const copy = el('span', 'gi-weapon-copy');
      copy.append(el('strong', '', weapon.name), el('small', '', `${weapon.category ?? 'Weapon'} · ${weapon.metaStatus?.label ?? 'Provider data'}`));
      item.append(copy);
      if (suggested.weapons[0]?.id === weapon.id) item.prepend(badge('SUGGESTED', 'good'));
      item.addEventListener('click', () => {
        weaponId = weapon.id;
        renderAll();
      });
      weaponList.append(item);
    }
    root.dataset.suggestedBuild = suggested.suggestedBuild ?? '';
  }

  function renderDetail(title) {
    const weapon = title?.weapons?.find((entry) => entry.id === weaponId);
    if (!weapon) {
      detailTitle.textContent = title ? 'No weapon selected' : 'Weapon data unavailable';
      detailClass.textContent = '';
      weaponVisual.replaceChildren();
      metaBlock.replaceChildren(el('p', 'gi-muted', title ? 'The provider returned no weapon details.' : UNAVAILABLE_MESSAGE));
      buildChips.replaceChildren();
      buildReason.replaceChildren(el('span', 'gi-muted', title ? '' : UNAVAILABLE_MESSAGE));
      slotTable.replaceChildren();
      detailFoot.replaceChildren();
      resolved = null;
      return;
    }
    detailTitle.textContent = weapon.name;
    detailClass.textContent = `${(weapon.category ?? 'Weapon').toUpperCase()} · ${weapon.metaStatus?.label ?? 'Provider data'}`;
    weaponVisual.replaceChildren();
    if (isRemote(weapon.image)) {
      const img = el('img', 'gi-weapon-img');
      img.src = weapon.image;
      img.alt = `${weapon.name} image supplied by the provider`;
      img.referrerPolicy = 'no-referrer';
      weaponVisual.append(img);
    } else {
      weaponVisual.append(el('span', 'gi-visual-tag', 'No weapon image supplied by the provider'));
    }
    weaponVisual.append(el('span', 'gi-visual-tag', weapon.metaStatus?.label ?? 'Provider data'));

    metaBlock.replaceChildren();
    const strengths = el('div', 'gi-panel gi-panel--flat');
    strengths.append(el('span', 'gi-eyebrow', 'STRENGTHS'));
    const strongList = el('ul', 'gi-list gi-list--tight');
    for (const item of weapon.strengths ?? []) strongList.append(el('li', '', item));
    if (!(weapon.strengths ?? []).length) strongList.append(el('li', 'gi-muted', 'Not supplied'));
    strengths.append(strongList);
    const weak = el('div', 'gi-panel gi-panel--flat');
    weak.append(el('span', 'gi-eyebrow', 'WEAKNESSES'));
    const weakList = el('ul', 'gi-list gi-list--tight');
    for (const item of weapon.weaknesses ?? []) weakList.append(el('li', '', item));
    if (!(weapon.weaknesses ?? []).length) weakList.append(el('li', 'gi-muted', 'Not supplied'));
    weak.append(weakList);
    const facts = el('dl', 'gi-settings-list');
    for (const [label, value] of [
      ['Meta status', weapon.metaStatus?.label ?? 'Not supplied'],
      ['Effective range', weapon.effectiveRange ?? 'Not supplied'],
      ['Recoil', weapon.recoil ?? 'Not supplied'],
      ['Recommended play style', weapon.playstyle ?? 'Not supplied'],
    ]) facts.append(el('dt', '', label), el('dd', '', value));
    metaBlock.append(strengths, weak, facts);

    const categories = title.buildCategories ?? BUILD_CATEGORIES;
    buildChips.replaceChildren();
    for (const category of categories) {
      const chip = button(category.label, `gi-chip${category.id === categoryId ? ' is-on' : ''}`);
      chip.setAttribute('aria-pressed', String(category.id === categoryId));
      chip.title = category.purpose;
      chip.addEventListener('click', () => {
        categoryId = category.id;
        renderAll();
      });
      buildChips.append(chip);
    }

    resolved = resolveBuildCategory(titleId, weaponId, categoryId);
    buildReason.replaceChildren(
      el('strong', '', `${resolved.activeCategory?.label ?? categoryId} · ${resolved.activeCategory?.purpose ?? ''} `),
      document.createTextNode(resolved.reasoning),
    );

    slotTable.replaceChildren();
    const tableHead = el('div', 'gi-panel-head gi-panel-head--sub');
    tableHead.append(el('span', 'gi-eyebrow', 'ATTACHMENTS'), el('span', 'gi-count', `${resolved.used} USED · ${resolved.open} OPEN`));
    const table = el('div', 'gi-slots');
    for (const rowData of resolved.rows) {
      const line = el('div', `gi-slot${rowData.attachment ? '' : ' is-open'}`);
      const label = el('span', 'gi-slot-label', rowData.slot.label);
      const value = el('span', 'gi-slot-value');
      if (rowData.attachment) value.append(el('strong', '', rowData.attachment.label));
      else value.append(el('span', 'gi-muted', 'Open'));
      const purpose = el('span', 'gi-slot-purpose', rowData.note ?? '');
      line.append(label, value, purpose);
      table.append(line);
    }
    slotTable.append(tableHead, table);

    const alternatives = el('div', 'gi-detail-foot');
    for (const category of categories) {
      if (category.id === categoryId) continue;
      const chip = button(category.label, 'gi-btn gi-btn--quiet gi-btn--tiny');
      chip.addEventListener('click', () => {
        categoryId = category.id;
        renderAll();
      });
      alternatives.append(chip);
    }
    detailFoot.replaceChildren(
      badge(`${title.name}${title.season ? ` · ${title.season}` : ''}`, 'accent'),
      button('All attachments', 'gi-btn gi-btn--quiet'),
    );
    detailFoot.lastChild.addEventListener('click', () => {
      openBrowser = !openBrowser;
      renderAll();
    });
    detailFoot.append(el('span', 'gi-muted', 'Alternative builds:'), alternatives);
  }

  function renderBrowser(title) {
    browser.hidden = !openBrowser;
    browser.replaceChildren();
    if (!openBrowser) return;
    const panelHead = el('div', 'gi-panel-head');
    panelHead.append(el('h3', '', 'All attachments for this title'), el('span', 'gi-count', 'BY SLOT'));
    browser.append(panelHead);
    if (!title) {
      browser.append(el('p', 'gi-muted', UNAVAILABLE_MESSAGE));
      return;
    }
    for (const slot of title.attachmentSlots ?? []) {
      const options = attachmentOptions(titleId, slot.id);
      if (!options.length) {
        browser.append(el('span', 'gi-eyebrow', `${slot.label} · no options supplied by provider`));
        continue;
      }
      const group = el('div', 'gi-attach-group');
      group.append(el('span', 'gi-eyebrow', slot.label));
      for (const attachment of options) {
        const line = el('div', 'gi-attach');
        line.append(
          el('strong', '', attachment.label),
          el('span', '', attachment.purpose ?? ''),
          el('small', 'gi-muted', attachment.effect ?? ''),
        );
        group.append(line);
      }
      browser.append(group);
    }
  }

  function renderSources(title) {
    const intel = weaponIntel(titleId);
    sourceList.replaceChildren();
    for (const source of intel.sources ?? []) {
      const item = el('li', 'gi-source');
      const link = el('a', '', source.label);
      link.href = source.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      item.append(
        link,
        el('span', 'gi-muted', `${source.kind} · accessed ${source.accessed} · ${source.verification?.status ?? 'provider'}`),
        el('small', 'gi-muted', source.covers ?? ''),
        el('p', '', source.note ?? ''),
      );
      sourceList.append(item);
    }
    if (!(intel.sources ?? []).length) sourceList.append(el('li', 'gi-muted', UNAVAILABLE_MESSAGE));
    dataNote.textContent = `${intel.note?.label ?? 'PROVIDER DATA'}. ${intel.note?.detail ?? (title ? '' : UNAVAILABLE_MESSAGE)}`;
  }

  function renderAll() {
    const title = renderTitles();
    availability.hidden = Boolean(title);
    availabilityCopy.textContent = weaponsStore.status.message || UNAVAILABLE_MESSAGE;
    if (!title) {
      titleId = '';
      weaponId = null;
      resolved = null;
      renderModeAndMeta(null);
      renderWeapons(null);
      renderDetail(null);
      renderBrowser(null);
      renderSources(null);
      root.dataset.attachmentsUsed = '';
      root.dataset.build = categoryId;
      return;
    }
    renderModeAndMeta(title);
    renderWeapons(title);
    renderDetail(title);
    renderBrowser(title);
    renderSources(title);
    root.dataset.attachmentsUsed = resolved ? String(resolved.used) : '';
    root.dataset.build = categoryId;
  }

  const strip = createControlStrip({ gameId: target?.gameId ?? null });
  head.after(strip.root);

  const unsubscribe = weaponsStore.subscribe(() => {
    const titles = weaponsStore.list();
    if (!titles.some((title) => title.id === titleId)) {
      titleId = titles[0]?.id ?? '';
      weaponId = weaponsStore.title(titleId)?.weapons?.[0]?.id ?? null;
      categoryId = 'best-overall';
    }
    renderAll();
  });
  weaponsStore.load();
  renderAll();

  return {
    root,
    destroy() {
      unsubscribe?.();
      strip.destroy();
      media.destroy();
    },
  };
}
