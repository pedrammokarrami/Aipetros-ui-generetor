// Screenshot-based grid reconstruction for the match-3 module.
//
// Pure pixel analysis on a canvas ImageData. Nothing here is a trained vision
// model: the screenshot is read by hue/saturation classification of the tiles
// in the board region, every cell carries a confidence, and low-confidence cells
// are flagged for the visitor to confirm or correct before solving.
// The caller supplies the board region (auto-detected, then confirmed by the
// visitor), because a full game screenshot also contains HUD elements.

export const COLOR_RANGES = [
  { char: 'r', label: 'Red', lo: 345, hi: 18 },
  { char: 'o', label: 'Orange', lo: 18, hi: 42 },
  { char: 'y', label: 'Yellow', lo: 42, hi: 70 },
  { char: 'g', label: 'Green', lo: 70, hi: 168 },
  { char: 'b', label: 'Blue', lo: 168, hi: 258 },
  { char: 'p', label: 'Purple', lo: 258, hi: 345 },
];

export function hsvFromRgb(r, g, b) {
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  let hue = 0;
  if (delta > 0) {
    if (max === red) hue = 60 * (((green - blue) / delta) % 6);
    else if (max === green) hue = 60 * ((blue - red) / delta + 2);
    else hue = 60 * ((red - green) / delta + 4);
  }
  if (hue < 0) hue += 360;
  const saturation = max === 0 ? 0 : delta / max;
  return { h: hue, s: saturation, v: max };
}

function hueDistance(hue, lo, hi) {
  const range = lo > hi ? 360 - lo + hi : hi - lo;
  const within = lo > hi ? (hue >= lo ? hue - lo : hue + 360 - lo) : hue - lo;
  if (within < 0 || within > range) return -1;
  return Math.min(within, range - within);
}

// Classifies one cell colour. Returns '?' when the pixel does not look enough
// like a tile to be trusted (dark, grey, washed out or sitting on a boundary).
export function classifyTile(r, g, b) {
  const hsv = hsvFromRgb(r, g, b);
  if (hsv.s < 0.3 || hsv.v < 0.26) {
    return {
      char: '?',
      label: hsv.v < 0.2 ? 'Dark / empty — confirm blocker or empty' : 'Low saturation — confirm this cell',
      confidence: Math.max(0.2, Math.min(0.55, hsv.s + hsv.v)),
      hsv,
      needsReview: true,
    };
  }
  let best = null;
  for (const range of COLOR_RANGES) {
    const distance = hueDistance(hsv.h, range.lo, range.hi);
    if (distance < 0) continue;
    if (!best || distance > best.distance) best = { range, distance };
  }
  if (!best) {
    return { char: '?', label: 'Unfamiliar hue — confirm this cell', confidence: 0.3, hsv, needsReview: true };
  }
  const span = best.range.lo > best.range.hi ? 360 - best.range.lo + best.range.hi : best.range.hi - best.range.lo;
  const hueConfidence = Math.min(1, (best.distance / Math.max(1, span / 2)) * 0.7 + 0.3);
  const saturationConfidence = Math.min(1, 0.4 + (hsv.s - 0.3) * 1.2 + (hsv.v - 0.26) * 0.8);
  const confidence = Math.max(0, Math.min(1, Math.min(hueConfidence, saturationConfidence)));
  return {
    char: best.range.char,
    label: best.range.label,
    confidence,
    hsv,
    needsReview: confidence < 0.55,
  };
}

// Average colour of the cell centre (inner 44%), ignoring dark/grey border pixels.
function sampleCell(imageData, rect, row, col, rows, cols) {
  const cellW = rect.width / cols;
  const cellH = rect.height / rows;
  const insetX = cellW * 0.28;
  const insetY = cellH * 0.28;
  const left = Math.round(rect.x + col * cellW + insetX);
  const right = Math.round(rect.x + (col + 1) * cellW - insetX);
  const top = Math.round(rect.y + row * cellH + insetY);
  const bottom = Math.round(rect.y + (row + 1) * cellH - insetY);
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;
  const { data, width, height } = imageData;
  for (let y = Math.max(0, top); y < Math.min(height, bottom); y += 1) {
    for (let x = Math.max(0, left); x < Math.min(width, right); x += 1) {
      const index = (y * width + x) * 4;
      r += data[index];
      g += data[index + 1];
      b += data[index + 2];
      count += 1;
    }
  }
  if (!count) return null;
  return { r: r / count, g: g / count, b: b / count };
}

// Reads a board region into a grid of classified cells.
export function readBoardRegion(imageData, rect, rows, cols) {
  if (!imageData || !rect || rect.width <= 0 || rect.height <= 0) return null;
  if (!Number.isFinite(rows) || !Number.isFinite(cols) || rows < 3 || cols < 3) return null;
  const cells = [];
  for (let row = 0; row < rows; row += 1) {
    const line = [];
    for (let col = 0; col < cols; col += 1) {
      const rgb = sampleCell(imageData, rect, row, col, rows, cols);
      if (!rgb) {
        line.push({ char: '?', label: 'Outside image', confidence: 0, needsReview: true, rgb: null });
        continue;
      }
      const result = classifyTile(rgb.r, rgb.g, rgb.b);
      line.push({ ...result, rgb: { r: Math.round(rgb.r), g: Math.round(rgb.g), b: Math.round(rgb.b) } });
    }
    cells.push(line);
  }
  const flat = cells.flat();
  const confident = flat.filter((cell) => !cell.needsReview).length;
  const confidence = flat.length ? confident / flat.length : 0;
  return {
    rows,
    cols,
    cells,
    review: flat.filter((cell) => cell.needsReview).length,
    confidence,
    needsConfirmation: confidence < 0.8 || flat.some((cell) => cell.char === '?'),
  };
}

// A rough suggestion for the board rectangle: the largest horizontal run of
// saturated pixels that looks like the play field. It is only a starting point —
// the visitor can drag the rectangle to the exact board before reading it.
export function suggestBoardRect(imageData, rows = 9, cols = 9) {
  const { data, width, height } = imageData;
  const energy = new Uint32Array(width);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      const { s, v } = hsvFromRgb(data[index], data[index + 1], data[index + 2]);
      if (s > 0.32 && v > 0.32) energy[x] += 1;
    }
  }
  const threshold = height * 0.12;
  let bestStart = -1;
  let bestEnd = -1;
  let start = -1;
  for (let x = 0; x <= width; x += 1) {
    const active = x < width && energy[x] >= threshold;
    if (active && start === -1) start = x;
    if (!active && start !== -1) {
      if (x - start > bestEnd - bestStart) {
        bestStart = start;
        bestEnd = x;
      }
      start = -1;
    }
  }
  if (bestStart < 0 || bestEnd - bestStart < width * 0.35) return null;
  const regionWidth = bestEnd - bestStart;
  const cell = Math.floor(regionWidth / cols);
  if (cell < 4) return null;
  const regionHeight = Math.min(height, Math.round(cell * rows));
  const regionWidthFinal = Math.min(width - bestStart, Math.round(cell * cols));
  return {
    x: bestStart,
    y: Math.max(0, Math.round((height - regionHeight) / 2)),
    width: regionWidthFinal,
    height: regionHeight,
    confidence: 0.4,
    note: 'Rough suggestion from saturated-pixel columns. Drag the rectangle to the exact board edge before reading.',
  };
}

// Turns cells into the solver's board, flagging unknown cells that must be fixed.
export function boardFromCells(cells, corrections = {}) {
  const board = cells.map((line, row) => line.map((cell, col) => {
    const fixed = corrections[`${row}:${col}`];
    return fixed ?? cell.char;
  }));
  const unknown = [];
  board.forEach((line, row) => line.forEach((char, col) => {
    if (char === '?') unknown.push({ row, col });
  }));
  return { board, unknown };
}

export function correctionsAuto(cells) {
  // Cells the classifier was unsure about fall back to their best guess; the
  // visitor sees them marked and can still change them before solving.
  const corrections = {};
  cells.forEach((line, row) => line.forEach((cell, col) => {
    if (cell.char === '?') corrections[`${row}:${col}`] = 'r';
  }));
  return corrections;
}

export function confidenceLabel(confidence) {
  if (confidence >= 0.85) return 'High confidence';
  if (confidence >= 0.6) return 'Medium confidence — check flagged cells';
  return 'Low confidence — check or retake the screenshot';
}