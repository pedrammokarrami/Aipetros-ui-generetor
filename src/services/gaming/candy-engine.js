// Generic match-3 board solver.
//
// This is reusable algorithm code: it enumerates legal adjacent swaps, replays a
// swap, finds runs, ranks moves against a caller-supplied objective and applies a
// move. It contains no level names, level numbers, boards, objectives or game
// terminology. Those values must come from the caller or an API provider.

export const COLORS = [
  { id: 'red', char: 'r', label: 'Red' },
  { id: 'yellow', char: 'y', label: 'Yellow' },
  { id: 'green', char: 'g', label: 'Green' },
  { id: 'blue', char: 'b', label: 'Blue' },
  { id: 'purple', char: 'p', label: 'Purple' },
  { id: 'orange', char: 'o', label: 'Orange' },
];

export const BLOCKER = '#';
export const EMPTY = '.';

export const COLOR_CHARS = COLORS.map((color) => color.char);
const COLOR_BY_CHAR = new Map(COLORS.map((color) => [color.char, color]));

export function colorLabel(char) {
  return COLOR_BY_CHAR.get(char)?.label ?? 'Blocker';
}

export function colorId(char) {
  return COLOR_BY_CHAR.get(char)?.id ?? null;
}

export function customObjective({ char = 'r', target = 30 } = {}) {
  return { kind: 'collect', char, target: Math.max(1, Number(target) || 30) };
}

function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const key = (row, col) => `${row},${col}`;

export function boardFromRows(rows) {
  return rows.map((row) => row.slice());
}

export function boardRows(board) {
  return board.map((row) => row.slice());
}

// Deterministic starting board: no run of three already on the board, and at
// least one legal move available.
export function createBoard(seed = 1, size = 9) {
  const random = mulberry32(seed);
  const board = Array.from({ length: size }, () => Array.from({ length: size }, () => COLOR_CHARS[0]));
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const banned = new Set();
      if (col >= 2 && board[row][col - 1] === board[row][col - 2]) banned.add(board[row][col - 1]);
      if (row >= 2 && board[row - 1][col] === board[row - 2][col]) banned.add(board[row - 1][col]);
      const options = COLOR_CHARS.filter((char) => !banned.has(char));
      board[row][col] = options[Math.floor(random() * options.length)] ?? COLOR_CHARS[0];
    }
  }
  if (!findMoves(board).length) {
    // Find one recolour that opens a move without creating a ready-made match.
    outer: for (let row = 0; row < size; row += 1) {
      for (let col = 0; col < size; col += 1) {
        for (const char of COLOR_CHARS) {
          if (char === board[row][col]) continue;
          const original = board[row][col];
          board[row][col] = char;
          if (!findRuns(board).length && findMoves(board).length) break outer;
          board[row][col] = original;
        }
      }
    }
  }
  return board;
}

export function findRuns(board) {
  const runs = [];
  const height = board.length;
  const width = board[0]?.length ?? 0;
  for (let row = 0; row < height; row += 1) {
    let start = 0;
    for (let col = 1; col <= width; col += 1) {
      const char = col < width ? board[row][col] : null;
      const running = board[row][start];
      const same = running != null && char === running && running !== BLOCKER;
      if (!same) {
        if (col - start >= 3 && running != null && running !== BLOCKER) {
          runs.push({
            orientation: 'horizontal',
            char: running,
            length: col - start,
            cells: Array.from({ length: col - start }, (_, index) => [row, start + index]),
          });
        }
        start = col;
      }
    }
  }
  for (let col = 0; col < width; col += 1) {
    let start = 0;
    for (let row = 1; row <= height; row += 1) {
      const char = row < height ? board[row][col] : null;
      const running = board[start]?.[col];
      const same = running != null && char === running && running !== BLOCKER;
      if (!same) {
        if (row - start >= 3 && running != null && running !== BLOCKER) {
          runs.push({
            orientation: 'vertical',
            char: running,
            length: row - start,
            cells: Array.from({ length: row - start }, (_, index) => [start + index, col]),
          });
        }
        start = row;
      }
    }
  }
  return runs;
}

export function matchedKeys(runs) {
  const set = new Set();
  for (const run of runs) for (const [row, col] of run.cells) set.add(key(row, col));
  return set;
}

export function swap(board, a, b) {
  const next = board.map((row) => row.slice());
  const first = next[a.row]?.[a.col];
  next[a.row][a.col] = next[b.row]?.[b.col] ?? EMPTY;
  next[b.row][b.col] = first ?? EMPTY;
  return next;
}

function adjacentPairs(board) {
  const pairs = [];
  const height = board.length;
  const width = board[0]?.length ?? 0;
  for (let row = 0; row < height; row += 1) {
    for (let col = 0; col < width; col += 1) {
      if (board[row][col] === BLOCKER) continue;
      if (col + 1 < width && board[row][col + 1] !== BLOCKER) {
        pairs.push([{ row, col }, { row, col: col + 1 }]);
      }
      if (row + 1 < height && board[row + 1][col] !== BLOCKER) {
        pairs.push([{ row, col }, { row: row + 1, col }]);
      }
    }
  }
  return pairs;
}

function directionOf(a, b) {
  if (a.row === b.row) return b.col > a.col ? 'right' : 'left';
  return b.row > a.row ? 'down' : 'up';
}

export function evaluateMove(board, a, b, objective) {
  const after = swap(board, a, b);
  const runs = findRuns(after);
  if (!runs.length) return null;
  const touched = runs.some((run) => run.cells.some(([row, col]) => (row === a.row && col === a.col) || (row === b.row && col === b.col)));
  if (!touched) return null;
  const cells = matchedKeys(runs);
  const objectiveChar = objective?.char ?? null;
  let objectiveCleared = 0;
  for (const run of runs) if (run.char === objectiveChar) objectiveCleared += run.length;
  const longest = Math.max(...runs.map((run) => run.length));
  const special = longest >= 5 ? 'colour bomb' : longest >= 4 ? 'striped tile' : null;
  const score = cells.size * 10 + objectiveCleared * 25 + (special ? 30 : 0);
  const colors = [...new Set(runs.map((run) => colorLabel(run.char)))];
  return {
    a,
    b,
    direction: directionOf(a, b),
    swapped: [board[a.row][a.col], board[b.row][b.col]],
    after,
    runs,
    cleared: cells.size,
    objectiveCleared,
    longest,
    special,
    score,
    reason: buildReason({ cells: cells.size, colors, objectiveCleared, objective, special, longest }),
  };
}

function buildReason({ cells, colors, objectiveCleared, objective, special, longest }) {
  const parts = [`Clears ${cells} ${cells === 1 ? 'tile' : 'tiles'} of ${colors.join(' and ')}.`];
  if (objectiveCleared > 0 && objective?.char) {
    const label = colorLabel(objective.char).toLowerCase();
    parts.push(`${objectiveCleared} of them count toward the objective: ${label} ×${objectiveCleared}.`);
  } else if (objective?.char) {
    parts.push(`None of it is ${colorLabel(objective.char).toLowerCase()}, so this is a board-shaping move.`);
  }
  if (special) {
    parts.push(`A ${longest}-in-a-row would create a ${special}; special tiles are not simulated here, so the value is scored as points.`);
  }
  return parts.join(' ');
}

// Every legal move, ranked against the objective.
export function findMoves(board, objective) {
  const moves = [];
  for (const [a, b] of adjacentPairs(board)) {
    if (board[a.row][a.col] === board[b.row][b.col]) continue;
    const move = evaluateMove(board, a, b, objective);
    if (move) moves.push(move);
  }
  moves.sort((x, y) => y.score - x.score || y.cleared - x.cleared);
  return moves;
}

export function countColor(board, char) {
  let total = 0;
  for (const row of board) for (const cell of row) if (cell === char) total += 1;
  return total;
}

export function applyMove(board, move, { seed = 1, objectiveChar = null } = {}) {
  let current = move.after ?? swap(board, move.a, move.b);
  const random = mulberry32(seed + move.cleared);
  let totalCleared = 0;
  let objectiveCleared = 0;
  let cascades = 0;

  for (let round = 0; round < 40; round += 1) {
    const runs = findRuns(current);
    if (!runs.length) break;
    cascades = round;
    const cells = matchedKeys(runs);
    totalCleared += cells.size;
    if (objectiveChar) {
      for (const run of runs) if (run.char === objectiveChar) objectiveCleared += run.length;
    }
    const next = current.map((row) => row.slice());
    for (const cell of cells) {
      const [row, col] = cell.split(',').map(Number);
      if (next[row][col] !== BLOCKER) next[row][col] = EMPTY;
    }
    const width = next[0]?.length ?? 0;
    for (let col = 0; col < width; col += 1) {
      const stack = [];
      for (let row = next.length - 1; row >= 0; row -= 1) {
        if (next[row][col] === BLOCKER) continue;
        if (next[row][col] !== EMPTY) stack.push(next[row][col]);
      }
      let index = 0;
      for (let row = next.length - 1; row >= 0; row -= 1) {
        if (next[row][col] === BLOCKER) continue;
        next[row][col] = index < stack.length
          ? stack[index]
          : COLOR_CHARS[Math.floor(random() * COLOR_CHARS.length)];
        index += 1;
      }
    }
    current = next;
  }

  return { board: current, cleared: totalCleared, objectiveCleared, cascades: cascades + 1 };
}

export function parseBoard(text) {
  const rows = String(text ?? '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split(/[\s,]+/).filter(Boolean));
  if (rows.length < 3) throw new Error('A board needs at least three rows.');
  const width = rows[0].length;
  for (const row of rows) {
    if (row.length !== width) throw new Error('Every row must have the same number of cells.');
    for (const char of row) {
      if (char !== BLOCKER && !COLOR_CHARS.includes(char)) {
        throw new Error(`Unknown tile "${char}". Use ${COLOR_CHARS.join(' ')} or ${BLOCKER} for a blocker.`);
      }
    }
  }
  return rows;
}

export function formatBoard(board) {
  return board.map((row) => row.join(' ')).join('\n');
}

export function objectiveLabel(level) {
  const label = colorLabel(level.objective.char).toLowerCase();
  return `Collect ${level.objective.target} ${label}`;
}