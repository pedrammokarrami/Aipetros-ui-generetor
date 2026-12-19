// Touch / tablet X-Ray. The surface is a viewport map drawn in DOM and SVG:
// each live touch point is a dot, and the last gesture is drawn as a swipe
// arrow. At rest it shows a light target reticle and gesture legend so the
// panel never looks empty, and a 3×3 neighbour diagram stays visible for grid
// boards. Nothing is recorded or replayed.

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function setText(node, text) {
  if (node && node.textContent !== text) node.textContent = text;
}

function button(label, className) {
  const node = el('button', className, label);
  node.type = 'button';
  return node;
}

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  return node;
}

const NEIGHBOURS = [
  ['up', 2], ['left', 4], ['right', 6], ['down', 8],
];

const DIRECTIONS = [
  ['up', '↑'], ['right', '→'], ['down', '↓'], ['left', '←'],
];

const CELL_TEXT = new Map([[1, '↑'], [3, '←'], [4, '●'], [5, '→'], [7, '↓']]);
const CELL_LABELS = new Map([
  [1, 'Cell above'], [3, 'Cell to the left'], [4, 'Selected cell'],
  [5, 'Cell to the right'], [7, 'Cell below'],
]);

function gestureDetail(swipe) {
  if (!swipe) return '';
  if (swipe.direction === 'tap') return 'Tap — press and release at one point on the surface.';
  const travel = Number.isFinite(swipe.distance) ? ` · travel ${swipe.distance}%` : '';
  return `Swipe ${swipe.direction} — direction captured from the touch path${travel}.`;
}

export function createTouchPad({ onSimulate = null } = {}) {
  const root = el('div', 'ixtouch');
  const surface = el('div', 'ixtouch-surface');
  surface.setAttribute('aria-label', 'Live touch point map');

  const grid = svgEl('svg', { viewBox: '0 0 100 100', class: 'ixtouch-grid-svg', 'aria-hidden': 'true' });
  const defs = svgEl('defs');
  const pattern = svgEl('pattern', { id: 'ixtouch-grid', width: '10', height: '10', patternUnits: 'userSpaceOnUse' });
  pattern.append(svgEl('path', { d: 'M 10 0 L 0 0 0 10', fill: 'none', stroke: 'currentColor', 'stroke-width': '0.25' }));
  defs.append(pattern);
  grid.append(defs, svgEl('rect', { width: '100', height: '100', fill: 'url(#ixtouch-grid)' }));

  const guide = el('div', 'ixtouch-guide');
  guide.setAttribute('aria-hidden', 'true');
  guide.append(el('span', 'ixtouch-reticle'), el('span', 'ixtouch-reticle-dot'));
  for (const corner of ['tl', 'tr', 'bl', 'br']) {
    guide.append(el('span', `ixtouch-corner ixtouch-corner--${corner}`));
  }
  for (const [direction, arrow] of DIRECTIONS) {
    guide.append(el('span', `ixtouch-dir ixtouch-dir--${direction}`, arrow));
  }

  const swipeSvg = svgEl('svg', { viewBox: '0 0 100 100', class: 'ixtouch-swipe', 'aria-hidden': 'true', preserveAspectRatio: 'none' });
  const swipeLine = svgEl('line', { x1: 50, y1: 50, x2: 50, y2: 50, 'stroke-width': '1.4', 'vector-effect': 'non-scaling-stroke', 'stroke-linecap': 'round' });
  const swipeEnd = svgEl('circle', { cx: 50, cy: 50, r: 2.4, class: 'ixtouch-swipe-end' });
  const swipeStart = svgEl('circle', { cx: 50, cy: 50, r: 1.6, class: 'ixtouch-swipe-start' });
  swipeSvg.append(swipeLine, swipeEnd, swipeStart);
  swipeSvg.hidden = true;

  const dotsLayer = el('div', 'ixtouch-dots');
  const emptyHint = el('div', 'ixtouch-empty');
  const emptyEyebrow = el('span', 'ix-eyebrow', 'NO TOUCH YET');
  const emptyTitle = el('strong', '', 'Tap or swipe anywhere');
  const emptyDetail = el('small', '', 'The pointer dot, coordinates and gesture direction appear here.');
  emptyHint.append(emptyEyebrow, emptyTitle, emptyDetail);

  surface.append(grid, guide, swipeSvg, dotsLayer);

  const readout = el('div', 'ixtouch-readout');
  const swipeTitle = el('strong', 'ixtouch-swipe-title', 'AWAITING TOUCH');
  const swipeDetail = el('span', 'ixtouch-swipe-detail', 'Tap, drag or swipe on the surface and the direction appears here.');
  readout.append(el('span', 'ix-eyebrow', 'LAST GESTURE'), swipeTitle, swipeDetail);

  const actions = el('div', 'ixtouch-actions');
  const simButton = button('Run simulated touch (not hardware)', 'ix-btn ix-btn--small ix-btn--sim');
  simButton.setAttribute('aria-pressed', 'false');
  simButton.title = 'Runs a generated tap and swipe sequence labelled SIMULATED; it is not hardware input.';
  if (typeof onSimulate === 'function') simButton.addEventListener('click', onSimulate);
  else simButton.hidden = true;
  actions.append(simButton);

  const legend = el('div', 'ixtouch-legend');
  const legendNodes = {};
  for (const [key, title, detail] of [
    ['tap', 'Tap', 'Press and release'],
    ['swipe', 'Swipe', 'Direction + target'],
    ['drag', 'Drag', 'Live touch path'],
  ]) {
    const item = el('div', 'ixtouch-legend-item');
    item.dataset.gesture = key;
    item.append(el('strong', '', title), el('small', '', detail));
    legend.append(item);
    legendNodes[key] = item;
  }

  const cells = el('div', 'ixtouch-cells');
  const cellNodes = new Map();
  for (let index = 0; index < 9; index += 1) {
    const cell = el('span', 'ixtouch-cell', CELL_TEXT.get(index) ?? '·');
    cell.dataset.cell = String(index);
    cell.setAttribute('aria-label', CELL_LABELS.get(index) ?? 'Corner cell');
    cells.append(cell);
    cellNodes.set(index, cell);
  }
  const cellTitle = el('span', 'ixtouch-cells-title', 'ADJACENT CELL TARGET');
  const cellNote = el('small', 'ixtouch-cells-note', 'A 3×3 neighbour diagram for grid boards: the centre is the selected cell, the lit cell is the neighbour a swipe would target.');
  const cellWrap = el('div', 'ixtouch-cell-wrap');
  cellWrap.append(cellTitle, cells, cellNote);
  cellWrap.hidden = true;

  const note = el('p', 'ixtouch-note', 'Live pointer view — coordinates and last gesture only. Pointer events stay on this device; nothing is recorded or sent.');

  root.append(surface, emptyHint, readout, actions, legend, cellWrap, note);

  const dotNodes = new Map();
  function updateDots(touches) {
    const seen = new Set();
    for (const touch of touches) {
      seen.add(touch.id);
      let dot = dotNodes.get(touch.id);
      if (!dot) {
        dot = el('span', 'ixtouch-dot');
        dot.append(el('span', 'ixtouch-dot-ring'));
        dotsLayer.append(dot);
        dotNodes.set(touch.id, dot);
      }
      dot.style.left = `${(touch.x * 100).toFixed(1)}%`;
      dot.style.top = `${(touch.y * 100).toFixed(1)}%`;
      dot.classList.toggle('is-moved', Boolean(touch.moved));
    }
    for (const [id, dot] of [...dotNodes]) {
      if (!seen.has(id)) {
        dot.remove();
        dotNodes.delete(id);
      }
    }
  }

  function update(model = {}) {
    const touches = model.touches ?? [];
    const swipe = model.lastSwipe ?? null;
    const gameId = model.gameId ?? null;
    const empty = touches.length === 0 && !swipe;

    updateDots(touches);
    root.dataset.source = model.source ?? 'none';
    root.dataset.simulated = String(Boolean(model.simulated));
    root.dataset.game = gameId ?? 'general';
    root.dataset.empty = String(empty);
    guide.hidden = touches.length > 0;
    emptyHint.hidden = !empty;

    setText(emptyEyebrow, 'NO TOUCH YET');
    setText(emptyTitle, 'Tap, drag or swipe anywhere');
    setText(emptyDetail, 'The pointer dot, coordinates and gesture direction appear here. Nothing is recorded or sent.');

    simButton.setAttribute('aria-pressed', String(Boolean(model.simulated)));
    setText(simButton, model.simulated ? 'Stop simulated input' : 'Run simulated touch (not hardware)');

    if (swipe && swipe.direction !== 'tap') {
      swipeSvg.hidden = false;
      const x1 = Math.min(100, Math.max(0, swipe.from.x * 100));
      const y1 = Math.min(100, Math.max(0, swipe.from.y * 100));
      const x2 = Math.min(100, Math.max(0, swipe.to.x * 100));
      const y2 = Math.min(100, Math.max(0, swipe.to.y * 100));
      swipeLine.setAttribute('x1', x1.toFixed(1));
      swipeLine.setAttribute('y1', y1.toFixed(1));
      swipeLine.setAttribute('x2', x2.toFixed(1));
      swipeLine.setAttribute('y2', y2.toFixed(1));
      swipeStart.setAttribute('cx', x1.toFixed(1));
      swipeStart.setAttribute('cy', y1.toFixed(1));
      swipeEnd.setAttribute('cx', x2.toFixed(1));
      swipeEnd.setAttribute('cy', y2.toFixed(1));
      setText(swipeTitle, `SWIPE ${swipe.direction.toUpperCase()}`);
      setText(swipeDetail, gestureDetail(swipe));
    } else if (swipe) {
      swipeSvg.hidden = true;
      setText(swipeTitle, 'TAP');
      setText(swipeDetail, gestureDetail(swipe));
    } else {
      swipeSvg.hidden = true;
      setText(swipeTitle, 'AWAITING TOUCH');
      setText(swipeDetail, 'Tap, drag or swipe on this surface and the direction appears here.');
    }

    legendNodes.tap.classList.toggle('is-active', Boolean(swipe && swipe.direction === 'tap'));
    legendNodes.swipe.classList.toggle('is-active', Boolean(swipe && swipe.direction !== 'tap'));
    legendNodes.drag.classList.toggle('is-active', touches.length > 0);

    cellWrap.hidden = false;
    for (const node of cellNodes.values()) node.classList.remove('is-target');
    if (swipe) {
      if (swipe.direction === 'tap') cellNodes.get(4)?.classList.add('is-target');
      for (const [direction, index] of NEIGHBOURS) {
        if (swipe.direction === direction) cellNodes.get(index)?.classList.add('is-target');
      }
    }
  }

  update({});

  return { root, update, destroy() {} };
}
