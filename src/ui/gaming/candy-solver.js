import { el } from '../broadcast/dom.js';
import { createControlStrip } from '../input-xray/control-strip.js';
import { createMediaGallery } from './media-gallery.js';
import {
  COLORS, applyMove, createBoard, findMoves, formatBoard, customObjective, parseBoard, objectiveLabel,
  countColor, colorLabel,
} from '../../services/gaming/candy-engine.js';
import {
  boardFromCells, confidenceLabel, hsvFromRgb, readBoardRegion, suggestBoardRect,
} from '../../services/gaming/candy-capture.js';
import { targetFor } from '../../api/targets.js';
import {
  badge, button, demoTags, field, fileInput, formatBytes, icon, objectUrl,
} from './dom.js';

const CYCLE = ['?', 'r', 'y', 'g', 'b', 'p', 'o', '#'];
const SWATCH = { r: '#ff6f6f', o: '#ffbe7a', y: '#ffe680', g: '#8ff0a4', b: '#85c2ff', p: '#c9a4ff', '#': '#3a4a52', '?': '#24343c' };

// Screenshot-first match-3 solver: upload a board screenshot, place the board
// rectangle, read the cells with the capture service, confirm low-confidence
// cells and solve the reconstructed board with the generic match-3 engine.
export function createCandySolver({ onExit }) {
  const target = targetFor('candy');
  const seed = 1;
  let objectiveMet = 0;
  let history = [];
  let suggestions = [];
  let activeSuggestion = 0;
  let shot = null;
  let rect = null;
  let drag = null;
  let cells = null;
  let read = null;
  let corrections = {};
  let board = createBoard(seed);
  let suggestionsFromShot = false;
  let boardMessage = '';
  let rows = 9;
  let cols = 9;
  let movesLeft = 20;
  let objectiveCandy = 'r';
  let objectiveTarget = 30;
  const urls = [];

  const root = el('section', 'gi-workspace gi-workspace--candy');
  root.setAttribute('aria-label', 'Match-3 board solver workspace');

  const head = el('header', 'gi-workspace-head');
  const headCopy = el('div', '');
  headCopy.append(
    el('span', 'gi-eyebrow', 'MODULE 02 / MATCH-3 BOARD SOLVER'),
    el('h2', 'gi-title', 'Read the board. Play the best move.'),
    el('p', 'gi-sub', 'Upload a screenshot of the board, frame the grid, and a generic match-3 solver ranks every legal swap against the objective you enter. Low-confidence cells are flagged before solving.'),
  );
  headCopy.append(demoTags(['Board read from your screenshot', 'HUD values entered by you', 'No AI model']));
  const back = button('Overview', 'gi-btn gi-btn--quiet');
  back.prepend(icon('back'));
  back.addEventListener('click', onExit);
  head.append(headCopy, back);

  const body = el('div', 'gi-split gi-split--board');
  const left = el('div', 'gi-col');
  const right = el('div', 'gi-col');

  // ---- Screenshot capture panel -----------------------------------------
  const capture = el('div', 'gi-panel gy-capture');
  const captureHead = el('div', 'gi-panel-head');
  captureHead.append(el('h3', '', 'Board screenshot'), el('span', 'gi-count', 'STEP 1'));
  const shotSlot = el('div', 'gi-upload-slot');
  shotSlot.append(fileInput({
    accept: 'image/*', label: 'Upload board screenshot',
    hint: 'PNG or JPG from your device',
    onFile: loadShot,
  }));
  const shotStage = el('div', 'gy-shot-stage');
  shotStage.hidden = true;
  const shotCanvas = el('canvas', 'gy-shot-canvas');
  shotCanvas.setAttribute('aria-label', 'Your board screenshot. Drag over the grid to frame it.');
  const rectBox = el('div', 'gy-board-rect');
  rectBox.hidden = true;
  const rectLabel = el('span', 'gy-board-rect-label', 'BOARD');
  rectBox.append(rectLabel);
  shotStage.append(shotCanvas, rectBox);
  const shotMeta = el('p', 'gi-muted gi-note', 'Drag over the board to frame it. Only the framed area is read.');
  const gridRow = el('div', 'gi-two');
  const rowsSelect = el('select', 'gi-select');
  for (const value of [7, 8, 9, 10, 11]) {
    const option = el('option', '', `${value} rows`);
    option.value = String(value);
    if (value === rows) option.selected = true;
    rowsSelect.append(option);
  }
  const colsSelect = el('select', 'gi-select');
  for (const value of [7, 8, 9, 10, 11]) {
    const option = el('option', '', `${value} columns`);
    option.value = String(value);
    if (value === cols) option.selected = true;
    colsSelect.append(option);
  }
  gridRow.append(field('Rows', rowsSelect), field('Columns', colsSelect));
  const captureFoot = el('div', 'gi-detail-foot');
  const autoButton = button('Auto-detect board', 'gi-btn gi-btn--quiet');
  const readButton = button('Read board', 'gi-btn gi-btn--primary');
  readButton.append(icon('arrow'));
  readButton.disabled = true;
  const threshold = el('p', 'gi-muted gi-note', 'Reading uses colour classification of each cell centre. It is not a trained vision model, so always check the confidence.');
  const captureMessage = el('p', 'gi-error', '');
  captureMessage.hidden = true;
  captureFoot.append(autoButton, readButton);
  capture.append(captureHead, shotSlot, shotStage, shotMeta, gridRow, captureFoot, threshold, captureMessage);
  left.append(capture);

  // ---- Reconstructed board + confidence ----------------------------------
  const reconPanel = el('div', 'gi-panel');
  const reconHead = el('div', 'gi-panel-head');
  const reconTitle = el('h3', '', 'Reconstructed board');
  const reconCount = el('span', 'gi-count', 'WAITING FOR SCREENSHOT');
  reconHead.append(reconTitle, reconCount);
  const confidenceLine = el('div', 'gy-confidence', '');
  const reconGrid = el('div', 'gy-recon-grid');
  const reconHint = el('p', 'gi-muted gi-note', 'Click a cell to correct its colour. ? cells must be set before the solver runs.');
  reconPanel.append(reconHead, confidenceLine, reconGrid, reconHint);
  left.append(reconPanel);

  // ---- HUD values --------------------------------------------------------
  const hud = el('div', 'gi-panel');
  const hudHead = el('div', 'gi-panel-head');
  hudHead.append(el('h3', '', 'Board HUD'), el('span', 'gi-count', 'ENTER FROM GAME'));
  const movesInput = el('input', 'gi-input');
  movesInput.type = 'number';
  movesInput.min = '1';
  movesInput.value = String(movesLeft);
  movesInput.id = 'gy-moves';
  const targetInput = el('input', 'gi-input');
  targetInput.type = 'number';
  targetInput.min = '1';
  targetInput.value = String(objectiveTarget);
  targetInput.id = 'gy-target';
  const colorSelect = el('select', 'gi-select');
  for (const color of COLORS) {
    const option = el('option', '', color.label);
    option.value = color.char;
    if (color.char === objectiveCandy) option.selected = true;
    colorSelect.append(option);
  }
  hud.append(
    hudHead,
    gridRow.cloneNode(false),
    field('Moves remaining', movesInput),
    field('Objective colour', colorSelect),
    field('Objective count', targetInput),
    el('p', 'gi-muted gi-note', 'The move count and objective are not read from the screenshot — type what the game HUD shows.'),
  );
  left.append(hud);

  // ---- Moves -------------------------------------------------------------
  const movePanel = el('div', 'gi-panel');
  const moveHead = el('div', 'gi-panel-head');
  moveHead.append(el('h3', '', 'Recommended moves'), el('span', 'gi-count', 'RANKED'));
  const moveList = el('div', 'gi-move-list');
  const moveFoot = el('div', 'gi-detail-foot');
  const applyButton = button('Play this move', 'gi-btn gi-btn--primary');
  applyButton.append(icon('arrow'));
  const resetButton = button('Reset board', 'gi-btn gi-btn--quiet');
  moveFoot.append(applyButton, resetButton);
  movePanel.append(moveHead, moveList, moveFoot);
  right.append(movePanel);

  const historyPanel = el('div', 'gi-panel');
  const historyHead = el('div', 'gi-panel-head');
  historyHead.append(el('h3', '', 'Move log'), el('span', 'gi-count', ''));
  const historyList = el('ol', 'gi-history');
  historyPanel.append(historyHead, historyList);
  const media = createMediaGallery(target?.gameId ?? null, { providerId: target?.providerId });
  right.append(historyPanel, media.root);

  body.append(left, right);
  root.append(head, body);

  // The original typed board panel is appended too, kept as a fallback editor.
  const typedPanel = el('div', 'gi-panel gy-typed');
  const typedHead = el('div', 'gi-panel-head');
  typedHead.append(el('h3', '', 'Or type the board'), el('span', 'gi-count', 'FALLBACK'));
  const boardEditor = el('textarea', 'gi-textarea gi-textarea--board');
  boardEditor.rows = 9;
  boardEditor.spellcheck = false;
  boardEditor.setAttribute('aria-label', 'Board rows');
  boardEditor.value = formatBoard(board);
  const typedFoot = el('div', 'gi-detail-foot');
  const applyTyped = button('Use this board', 'gi-btn');
  const boardError = el('p', 'gi-error');
  boardError.hidden = true;
  typedFoot.append(applyTyped);
  typedPanel.append(typedHead, boardEditor, typedFoot, boardError);
  left.append(typedPanel);

  // ---- Screenshot loading ------------------------------------------------
  function loadShot(file) {
    if (shot?.url) URL.revokeObjectURL(shot.url);
    const url = objectUrl(file);
    urls.push(url);
    const img = new Image();
    img.onload = () => {
      shotCanvas.width = img.naturalWidth;
      shotCanvas.height = img.naturalHeight;
      const ctx = shotCanvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      shot = {
        name: file.name, size: file.size, url, img,
        imageData: ctx.getImageData(0, 0, img.naturalWidth, img.naturalHeight),
        width: img.naturalWidth, height: img.naturalHeight,
      };
      rect = null;
      cells = null;
      read = null;
      corrections = {};
      suggestionsFromShot = false;
      rectBox.hidden = true;
      shotStage.hidden = false;
      shotSlot.replaceChildren(fileInput({
        accept: 'image/*', label: 'Replace screenshot', onFile: loadShot,
      }));
      shadowRect();
      readButton.disabled = true;
      reconCount.textContent = 'FRAME THE BOARD';
      confidenceLine.replaceChildren();
      reconGrid.replaceChildren();
      renderMoves();
      renderHistory();
    };
    img.onerror = () => {
      captureMessage.hidden = false;
      captureMessage.textContent = 'That image could not be opened. Try a PNG or JPG screenshot.';
    };
    img.src = url;
  }

  function paintRect() {
    if (!shot || !rect) {
      rectBox.hidden = true;
      return;
    }
    rectBox.hidden = false;
    rectBox.style.left = `${(rect.x / shot.width) * 100}%`;
    rectBox.style.top = `${(rect.y / shot.height) * 100}%`;
    rectBox.style.width = `${(rect.width / shot.width) * 100}%`;
    rectBox.style.height = `${(rect.height / shot.height) * 100}%`;
  }
  function shadowRect() {
    paintRect();
  }

  function pointerToImage(event) {
    const box = shotCanvas.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * shot.width;
    const y = ((event.clientY - box.top) / box.height) * shot.height;
    return {
      x: Math.max(0, Math.min(shot.width, x)),
      y: Math.max(0, Math.min(shot.height, y)),
    };
  }

  shotCanvas.addEventListener('pointerdown', (event) => {
    if (!shot) return;
    event.preventDefault();
    try { shotCanvas.setPointerCapture(event.pointerId); } catch { /* best effort */ }
    const point = pointerToImage(event);
    drag = { pointerId: event.pointerId, x: point.x, y: point.y };
    rect = { x: point.x, y: point.y, width: 0, height: 0 };
    rectBox.hidden = true;
  });
  shotCanvas.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.pointerId || !shot) return;
    const point = pointerToImage(event);
    rect = { x: Math.min(drag.x, point.x), y: Math.min(drag.y, point.y), width: Math.abs(point.x - drag.x), height: Math.abs(point.y - drag.y) };
    paintRect();
  });
  function endDrag(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    try { shotCanvas.releasePointerCapture(event.pointerId); } catch { /* best effort */ }
    drag = null;
    if (!rect || rect.width < 40 || rect.height < 40) {
      rect = null;
      rectBox.hidden = true;
      readButton.disabled = true;
      return;
    }
    shadowRect();
    readButton.disabled = false;
    captureMessage.hidden = true;
    reconCount.textContent = 'READY TO READ';
  }
  shotCanvas.addEventListener('pointerup', endDrag);
  shotCanvas.addEventListener('pointercancel', endDrag);

  autoButton.addEventListener('click', () => {
    if (!shot) return;
    const suggested = suggestBoardRect(shot.imageData, rows, cols);
    if (!suggested) {
      captureMessage.hidden = false;
      captureMessage.textContent = 'Could not detect a board confidently. Drag the rectangle over the board yourself.';
      return;
    }
    rect = { x: suggested.x, y: suggested.y, width: suggested.width, height: suggested.height };
    captureMessage.hidden = false;
    captureMessage.textContent = suggested.note;
    shadowRect();
    readButton.disabled = false;
  });

  rowsSelect.addEventListener('change', () => {
    rows = Number(rowsSelect.value);
    resizeReconstruction();
  });
  colsSelect.addEventListener('change', () => {
    cols = Number(colsSelect.value);
    resizeReconstruction();
  });

  readButton.addEventListener('click', () => {
    if (!shot || !rect) return;
    read = readBoardRegion(shot.imageData, rect, rows, cols);
    if (!read) {
      captureMessage.hidden = false;
      captureMessage.textContent = 'Could not read this region. Frame the board again.';
      return;
    }
    cells = read.cells;
    corrections = {};
    suggestionsFromShot = true;
    captureMessage.hidden = true;
    root.dataset.confidence = read.confidence.toFixed(2);
    renderAll();
    if (read.needsConfirmation) {
      confidenceLine.dataset.tone = 'review';
    }
  });

  function currentBoard() {
    if (suggestionsFromShot && cells) {
      const built = boardFromCells(cells, corrections);
      return built;
    }
    return { board, unknown: [] };
  }

  function resizeReconstruction() {
    if (shot && rect) {
      read = readBoardRegion(shot.imageData, rect, rows, cols);
      if (read) {
        cells = read.cells;
        corrections = {};
        renderAll();
      }
    }
  }

  function cycleCell(row, col) {
    if (!cells) return;
    const current = corrections[`${row}:${col}`] ?? cells[row][col].char;
    const next = CYCLE[(CYCLE.indexOf(current) + 1 + CYCLE.length) % CYCLE.length] ?? '?';
    if (next === cells[row][col].char) delete corrections[`${row}:${col}`];
    else corrections[`${row}:${col}`] = next;
    suggestionsFromShot = true;
    renderAll();
  }

  function renderConfidence() {
    confidenceLine.replaceChildren();
    if (!read) return;
    const flags = read.cells.flat().filter((cell, index) => {
      const row = Math.floor(index / read.cols);
      const col = index % read.cols;
      return cell.needsReview && corrections[`${row}:${col}`] === undefined;
    }).length;
    confidenceLine.dataset.tone = read.confidence >= 0.85 ? 'good' : read.confidence >= 0.6 ? 'review' : 'low';
    confidenceLine.append(
      badge(`${Math.round(read.confidence * 100)}% ${confidenceLabel(read.confidence)}`, read.confidence >= 0.85 ? 'good' : 'accent'),
      el('span', 'gi-muted', `${flags} flagged cell${flags === 1 ? '' : 's'} still need confirmation`),
    );
  }

  function renderRecon() {
    reconGrid.replaceChildren();
    if (!cells) {
      reconCount.textContent = shot ? 'FRAME AND READ THE BOARD' : 'WAITING FOR SCREENSHOT';
      return;
    }
    const built = boardFromCells(cells, corrections);
    reconCount.textContent = `${built.board.length}×${built.board[0].length} · ${built.unknown.length} UNKNOWN`;
    reconGrid.style.gridTemplateColumns = `repeat(${built.board[0].length}, minmax(0, 1fr))`;
    built.board.forEach((line, row) => line.forEach((char, col) => {
      const cell = el('button', 'gy-recon-cell');
      cell.type = 'button';
      cell.dataset.char = char;
      cell.style.setProperty('--gy-cell', SWATCH[char] ?? '#24343c');
      cell.setAttribute('aria-label', `Row ${row + 1}, column ${col + 1}: ${colorLabel(char)}. Click to change.`);
      cell.textContent = char === '?' ? '?' : '';
      if (char === '?' || cells[row][col].needsReview) cell.classList.add('is-flagged');
      cell.addEventListener('click', () => cycleCell(row, col));
      reconGrid.append(cell);
    }));
  }

  function renderMoves() {
    const built = currentBoard();
    moveList.replaceChildren();
    moveHead.lastChild.textContent = '';
    if (suggestionsFromShot && built.unknown.length) {
      suggestions = [];
      applyButton.disabled = true;
      moveList.append(el('p', 'gi-muted', `Confirm the ${built.unknown.length} unknown cell${built.unknown.length === 1 ? '' : 's'} on the reconstructed board first.`));
      return;
    }
    const objective = customObjective({ char: objectiveCandy, target: objectiveTarget });
    suggestions = findMoves(built.board, objective).slice(0, 4);
    activeSuggestion = Math.min(activeSuggestion, Math.max(0, suggestions.length - 1));
    moveHead.lastChild.textContent = `${suggestions.length} RANKED`;
    applyButton.disabled = suggestions.length === 0 || movesLeft <= 0;
    if (!suggestions.length) {
      moveList.append(el('p', 'gi-muted', 'No legal move creates a match on this board. Check the corrected cells or upload the next screenshot.'));
      return;
    }
    suggestions.forEach((move, index) => {
      const item = button('', `gi-move${index === activeSuggestion ? ' is-active' : ''}`);
      const moveHeadRow = el('div', 'gi-move-head');
      moveHeadRow.append(
        el('span', 'gi-move-rank', `#${index + 1}`),
        el('strong', '', `Row ${move.a.row + 1}, col ${move.a.col + 1} → ${moveArrow(move)}`),
        badge(`${move.cleared} cleared`, move.objectiveCleared > 0 ? 'good' : ''),
      );
      const reason = el('p', 'gi-move-reason', move.reason);
      const meta = el('div', 'gi-move-meta');
      if (move.objectiveCleared > 0) meta.append(badge(`+${move.objectiveCleared} objective`, 'good'));
      if (move.special) meta.append(badge(move.special, 'accent'));
      meta.append(el('span', 'gi-muted', `score ${move.score}`));
      item.append(moveHeadRow, reason, meta);
      item.addEventListener('click', () => {
        activeSuggestion = index;
        renderMoves();
      });
      moveList.append(item);
    });
  }

  function renderAfter() {
    const existing = root.querySelector('.gy-after');
    existing?.remove();
    const move = suggestions[activeSuggestion];
    if (!move) return;
    const panel = el('div', 'gi-panel gy-after');
    const panelHead = el('div', 'gi-panel-head');
    panelHead.append(el('h3', '', 'Predicted board after the move'), el('span', 'gi-count', 'AFTER'));
    const grid = el('div', 'gy-pred-grid');
    const colors = {
      r: SWATCH.r, y: SWATCH.y, g: SWATCH.g, b: SWATCH.b, p: SWATCH.p, o: SWATCH.o,
    };
    grid.style.gridTemplateColumns = `repeat(${move.after[0].length}, minmax(0, 1fr))`;
    for (const line of move.after) {
      for (const char of line) {
        const cell = el('span', 'gy-pred-cell');
        cell.style.setProperty('--gy-cell', colors[char] ?? '#24343c');
        cell.setAttribute('title', colorLabel(char));
        grid.append(cell);
      }
    }
    panel.append(
      panelHead,
      grid,
      el('p', 'gi-muted gi-note', `Clears ${move.cleared} cand${move.cleared === 1 ? 'y' : 'ies'} and then resolves the cascades. The result is the board after the swap, before the cascade refill.`),
    );
    right.append(panel);
  }

  function renderHistory() {
    historyList.replaceChildren();
    historyHead.lastChild.textContent = `${history.length} PLAYED`;
    if (!history.length) {
      historyList.append(el('li', 'gi-muted', 'No moves played yet. The log fills as you play suggested moves or correct the board.'));
      return;
    }
    for (const entry of history) {
      const item = el('li', 'gi-history-item');
      item.append(
        el('span', 'gi-move-rank', `#${entry.index}`),
        el('span', '', entry.text),
        el('span', 'gi-muted', `${entry.cleared} cleared${entry.cascades > 1 ? ` · ${entry.cascades} waves` : ''}`),
      );
      historyList.append(item);
    }
  }

  function renderAll() {
    renderConfidence();
    renderRecon();
    renderMoves();
    renderAfter();
    renderHistory();
    root.dataset.objective = String(Math.min(100, Math.round((objectiveMet / objectiveTarget) * 100)));
    root.dataset.movesLeft = String(movesLeft);
    root.dataset.suggestions = String(suggestions.length);
  }

  applyButton.addEventListener('click', () => {
    const move = suggestions[activeSuggestion];
    if (!move || movesLeft <= 0) return;
    const built = currentBoard();
    const result = applyMove(built.board, move, { seed: seed + history.length, objectiveChar: objectiveCandy });
    board = result.board;
    if (suggestionsFromShot && cells) {
      // Move the reconstructed grid forward too, so the next move is on the new board.
      const nextCells = result.board.map((line) => line.map((char) => ({ char, needsReview: false, confidence: 1 })));
      cells = nextCells;
      corrections = {};
      read = { ...read, cells: nextCells, confidence: 1, review: 0, needsConfirmation: false };
      objectiveMet = Math.min(objectiveTarget, objectiveMet + result.objectiveCleared);
    } else {
      objectiveMet = Math.min(objectiveTarget, objectiveMet + result.objectiveCleared);
    }
    movesLeft = Math.max(0, movesLeft - 1);
    history.push({
      index: history.length + 1,
      text: `Row ${move.a.row + 1}, col ${move.a.col + 1} → ${moveArrow(move)}`,
      cleared: result.cleared,
      cascades: result.cascades,
    });
    activeSuggestion = 0;
    root.dataset.cascades = String(result.cascades);
    root.dataset.lastCleared = String(result.cleared);
    renderAll();
  });

  resetButton.addEventListener('click', () => {
    board = createBoard(seed + history.length + 1);
    objectiveMet = 0;
    movesLeft = Number(movesInput.value) || 20;
    history = [];
    activeSuggestion = 0;
    renderAll();
  });

  movesInput.addEventListener('input', () => {
    movesLeft = Math.max(1, Number(movesInput.value) || 1);
  });
  colorSelect.addEventListener('change', () => {
    objectiveCandy = colorSelect.value;
    renderAll();
  });
  targetInput.addEventListener('input', () => {
    objectiveTarget = Math.max(1, Number(targetInput.value) || 1);
    renderAll();
  });

  applyTyped.addEventListener('click', () => {
    try {
      board = parseBoard(boardEditor.value);
      boardError.hidden = true;
      suggestionsFromShot = false;
      cells = null;
      read = null;
      objectiveMet = 0;
      history = [];
      activeSuggestion = 0;
      renderAll();
    } catch (error) {
      boardError.hidden = false;
      boardError.textContent = error.message;
    }
  });

  function moveArrow(move) {
    return { up: '↑', down: '↓', left: '←', right: '→' }[move.direction] ?? '→';
  }

  const strip = createControlStrip({ gameId: target?.gameId ?? null });
  head.after(strip.root);

  renderAll();

  return {
    root,
    destroy() {
      strip.destroy();
      media.destroy();
      for (const url of urls) URL.revokeObjectURL(url);
      urls.length = 0;
    },
  };
}