import { gsap } from 'gsap';
import { el, head, reducedMotion } from '../ui/broadcast/dom.js';
import { createImage } from './images.js';

function button(label, onClick, className = 'dx-button') {
  const node = el('button', className, label);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

function externalLink(label, href) {
  const link = el('a', '', label);
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function blockHead(title, detail) {
  const header = el('header', 'dx-block-head');
  header.append(el('div', 'eyebrow', 'SELECT / EXPLORE'), el('h3', '', title));
  if (detail) header.append(el('p', 'dx-lede', detail));
  return header;
}

function selectedImage(ctx, className) {
  const frame = el('figure', className);
  frame.append(createImage(ctx.profile.design.imagery.id, ctx.profile));
  return frame;
}

export function renderHero(slot, props, ctx) {
  const hero = el('article', `dx-hero dx-hero--${props.variant}`);
  const copy = el('div', 'dx-hero-copy');
  copy.append(el('div', 'eyebrow', props.eyebrow), el('h1', '', props.title), el('p', 'dx-hero-sub', props.subtitle));

  if (props.actions?.length) {
    const actions = el('div', 'dx-hero-actions');
    for (const action of props.actions) {
      actions.append(button(action.label, () => {
        const target = document.getElementById(ctx.targetId(action.target));
        if (!target) return;
        target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
        target.scrollIntoView({ behavior: reducedMotion() ? 'instant' : 'smooth', block: 'start' });
      }, 'dx-cta'));
    }
    copy.append(actions);
  }

  const art = selectedImage(ctx, 'dx-hero-art');
  const caption = el('figcaption', '');
  caption.append(el('span', '', ctx.profile.design.imagery.label), el('small', '', ctx.profile.design.imagery.credit));
  art.append(caption);

  const facts = el('div', 'dx-hero-facts');
  for (const fact of props.facts ?? []) {
    const item = el('div', 'dx-fact');
    item.append(el('span', 'eyebrow', fact.label), el('strong', '', fact.value));
    facts.append(item);
  }

  hero.append(copy, art);
  if (facts.childElementCount) hero.append(facts);
  slot.append(hero);
}

export function renderCollection(slot, props, ctx) {
  const root = el('div', `dx-collection dx-collection--${props.view}`);
  root.append(blockHead(props.title, props.intro));

  const grid = el('div', 'dx-collection-grid');
  const list = el('div', 'dx-collection-list');
  list.setAttribute('role', 'group');
  list.setAttribute('aria-label', props.title);
  const detail = el('article', 'dx-detail');
  detail.setAttribute('aria-live', 'polite');
  grid.append(list, detail);
  root.append(grid);
  slot.append(root);

  const buttons = [];
  let selected = 0;

  function show(index) {
    selected = index;
    const item = props.items[index];
    buttons.forEach((node, position) => node.setAttribute('aria-pressed', String(position === index)));

    const label = el('div', 'eyebrow', 'SELECTED');
    const heading = el('h4', '', item.title);
    const meta = el('p', 'dx-detail-meta', item.meta);
    detail.replaceChildren(label, heading, meta, el('p', 'dx-detail-copy', item.description));

    if (item.tags?.length) {
      const tags = el('div', 'dx-tags');
      for (const tag of item.tags) tags.append(el('span', 'dx-tag', tag));
      detail.append(tags);
    }
    if (item.facts?.length) {
      const facts = el('dl', 'dx-detail-facts');
      for (const fact of item.facts) {
        const row = el('div', '');
        row.append(el('dt', '', fact.label), el('dd', '', fact.value));
        facts.append(row);
      }
      detail.append(facts);
    }
  }

  props.items.forEach((item, index) => {
    const node = button('', () => show(index), `dx-item dx-item--${props.view}`);
    node.append(
      el('span', 'dx-item-index', String(index + 1).padStart(2, '0')),
      el('span', 'dx-item-title', item.title),
      el('span', 'dx-item-meta', item.meta),
    );
    buttons.push(node);
    list.append(node);
  });

  show(0);
}

export function renderStatBoard(slot, props) {
  const root = el('div', 'dx-stats');
  const header = el('header', 'dx-block-head');
  header.append(el('div', 'eyebrow', 'AT A GLANCE'), el('h3', '', props.title));
  if (props.caption) header.append(el('p', 'dx-lede', props.caption));
  root.append(header);

  const grid = el('div', 'dx-stat-grid');
  for (const item of props.items) {
    const card = el('article', 'dx-stat');
    card.append(el('span', 'eyebrow', item.label), el('strong', '', item.value));
    if (item.note) card.append(el('p', '', item.note));
    grid.append(card);
  }
  root.append(grid);
  slot.append(root);
}

export function renderChart(slot, props, ctx) {
  const root = el('div', 'dx-chart');
  const header = el('header', 'dx-block-head');
  header.append(el('div', 'eyebrow', 'INTERACTIVE CHART'), el('h3', '', props.title));
  if (props.caption) header.append(el('p', 'dx-lede', props.caption));
  root.append(header);

  const views = el('div', 'dx-pills');
  views.setAttribute('role', 'group');
  views.setAttribute('aria-label', 'Chart view');
  const plot = el('div', 'dx-chart-bars');
  const readout = el('p', 'dx-chart-readout', 'Select a bar to read its value.');
  readout.setAttribute('role', 'status');
  root.append(views, plot, readout);
  slot.append(root);

  const viewButtons = [];
  let activeView = 0;
  let activeBar = 0;

  function showBar(point, points) {
    const total = points.reduce((sum, entry) => sum + entry.value, 0);
    const share = total > 0 ? Math.round((point.value / total) * 100) : 0;
    readout.textContent = `${point.label}: ${props.unit}${point.value.toLocaleString('en-GB')} · ${share}% of this view`;
  }

  function draw(index) {
    activeView = index;
    const view = props.views[index];
    viewButtons.forEach((node, position) => node.setAttribute('aria-pressed', String(position === index)));
    const max = Math.max(...view.points.map((point) => point.value), 1);
    const bars = [];
    const barButtons = [];
    activeBar = 0;

    plot.replaceChildren();
    for (const [position, point] of view.points.entries()) {
      const slotNode = el('div', 'dx-bar-slot');
      const bar = button('', () => {
        activeBar = position;
        barButtons.forEach((node, at) => node.setAttribute('aria-pressed', String(at === position)));
        showBar(point, view.points);
      }, 'dx-bar');
      bar.setAttribute('aria-label', `${point.label}: ${props.unit}${point.value}`);
      bar.setAttribute('aria-pressed', String(position === 0));
      const fill = el('span', 'dx-bar-fill');
      fill.style.setProperty('--bar', `${(point.value / max) * 100}%`);
      bar.append(fill);
      barButtons.push(bar);
      bars.push(fill);
      slotNode.append(bar, el('strong', '', `${props.unit}${point.value.toLocaleString('en-GB')}`), el('span', 'dx-bar-label', point.label));
      plot.append(slotNode);
    }

    if (!reducedMotion()) {
      gsap.fromTo(bars, { scaleY: 0 }, {
        scaleY: 1,
        transformOrigin: 'bottom center',
        duration: ctx.profile.design.motion.duration * 0.65,
        stagger: ctx.profile.design.motion.stagger,
        ease: 'power2.out',
        clearProps: 'transform',
      });
    }
    showBar(view.points[0], view.points);
  }

  props.views.forEach((view, index) => {
    const node = button(view.label, () => draw(index), 'dx-pill');
    viewButtons.push(node);
    views.append(node);
  });

  draw(0);
}

export function renderPlanner(slot, props) {
  const root = el('div', 'dx-planner');
  root.append(blockHead(props.title, props.caption));

  const progress = el('div', 'dx-plan-progress');
  const meter = el('progress', '');
  meter.max = props.items.length;
  meter.value = 0;
  meter.setAttribute('aria-label', 'Completed plan items');
  const count = el('span', '', '');
  count.setAttribute('role', 'status');
  progress.append(meter, count);
  root.append(progress);

  const list = el('div', 'dx-plan-list');
  const inputs = [];
  const rows = [];

  function update() {
    const done = inputs.filter((input) => input.checked).length;
    meter.value = done;
    count.textContent = `${done} of ${props.items.length} done`;
    rows.forEach((row, index) => row.classList.toggle('is-done', inputs[index].checked));
  }

  for (const item of props.items) {
    const row = el('label', 'dx-plan-item');
    const input = el('input', '');
    input.type = 'checkbox';
    input.checked = item.done === true;
    input.addEventListener('change', update);
    const copy = el('span', 'dx-plan-copy');
    copy.append(el('strong', '', item.label), el('span', '', item.detail));
    row.append(input, copy);
    if (item.duration) row.append(el('span', 'dx-plan-time', item.duration));
    inputs.push(input);
    rows.push(row);
    list.append(row);
  }

  root.append(list);
  slot.append(root);
  update();
}

export function renderFilm(slot, props) {
  slot.append(head('04 / FILM LIBRARY', 'Video discovery.'));
  const body = el('div', 'video-body');
  const glyph = el('div', 'video-glyph', '▷');
  glyph.setAttribute('aria-hidden', 'true');
  const status = el('p', 'dx-film-status', '');
  status.setAttribute('role', 'status');
  const retry = button('Retry video discovery', () => {
    retry.disabled = true;
    status.textContent = 'Still unavailable. The YouTube search service is not connected to this preview; no video was loaded.';
  }, 'chip');
  body.append(
    glyph,
    el('h3', '', 'Video search unavailable'),
    el('p', '', props.reason),
    el('p', 'search-query', `Search: ${props.query}`),
    retry,
    status,
  );
  slot.append(body);
}

export function renderGallery(slot, props, ctx) {
  slot.append(head('05 / VISUAL REFERENCES', props.title, props.caption));
  const figure = selectedImage(ctx, 'archive');
  const caption = el('figcaption', '');
  caption.append(
    el('strong', '', props.title),
    el('span', '', `${ctx.profile.design.imagery.label} · ${ctx.profile.design.imagery.credit}`),
  );
  if (ctx.profile.design.imagery.page) caption.append(externalLink('Original image page ↗', ctx.profile.design.imagery.page));
  if (ctx.profile.design.imagery.licenseUrl) caption.append(externalLink('Licence ↗', ctx.profile.design.imagery.licenseUrl));
  figure.append(caption);
  slot.append(figure);
}

export function renderReferences(slot, props) {
  slot.append(head('06 / REFERENCES', 'Provider-supplied sources.'));
  const list = el('ul', 'dx-reference-list');
  for (const item of props.items ?? []) {
    const row = el('li', 'dx-reference');
    const link = externalLink(item.title, item.url);
    row.append(link, el('span', 'dx-reference-source', item.source));
    list.append(row);
  }
  slot.append(list);
}

export const COMPONENT_RENDERERS = new Map(Object.entries({
  Hero: renderHero,
  Collection: renderCollection,
  StatBoard: renderStatBoard,
  Chart: renderChart,
  Planner: renderPlanner,
  Film: renderFilm,
  Gallery: renderGallery,
  References: renderReferences,
}));
