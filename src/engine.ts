// Four in a Row rules: two players take turns dropping discs into a 7×6 upright grid.
// A disc falls to the lowest free spot in its column. Four of your discs in a line
// (across, up and down, or diagonal) wins. A full grid with no line is a draw.

export const COLS = 7, ROWS = 6;
export type Cell = 0 | 1 | 2;               // 0 empty, 1 first player, 2 second player

export class Board {
  cells: Cell[] = Array(COLS * ROWS).fill(0);   // row 0 is the top
  turn: 1 | 2 = 1;
  moves: number[] = [];
  winner: Cell = 0;
  line: number[] = [];
  at(c: number, r: number) { return this.cells[r * COLS + c]; }
  canDrop(c: number) { return c >= 0 && c < COLS && !this.winner && this.at(c, 0) === 0; }
  full() { return this.moves.length === COLS * ROWS; }
  over() { return this.winner !== 0 || this.full(); }
  /** Drop a disc for the player to move. Returns the row it landed in, or -1. */
  drop(c: number) {
    if (!this.canDrop(c)) return -1;
    let r = ROWS - 1;
    while (this.at(c, r) !== 0) r--;
    this.cells[r * COLS + c] = this.turn;
    this.moves.push(c);
    const line = lineThrough(this.cells, c, r);
    if (line) { this.winner = this.turn; this.line = line; }
    this.turn = this.turn === 1 ? 2 : 1;
    return r;
  }
  undo() {
    const c = this.moves.pop(); if (c === undefined) return false;
    let r = 0; while (this.at(c, r) === 0) r++;
    this.cells[r * COLS + c] = 0;
    this.turn = this.turn === 1 ? 2 : 1;
    this.winner = 0; this.line = [];
    return true;
  }
  clone() { const b = new Board(); b.cells = this.cells.slice(); b.turn = this.turn; b.moves = this.moves.slice(); b.winner = this.winner; b.line = this.line.slice(); return b; }
}

const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
/** If the disc at (c, r) makes four or more in a line, return the cells of that line. */
export function lineThrough(cells: Cell[], c: number, r: number): number[] | null {
  const p = cells[r * COLS + c]; if (!p) return null;
  for (const [dx, dy] of DIRS) {
    const line = [r * COLS + c];
    for (const s of [1, -1]) {
      let x = c + dx * s, y = r + dy * s;
      while (x >= 0 && x < COLS && y >= 0 && y < ROWS && cells[y * COLS + x] === p) { line.push(y * COLS + x); x += dx * s; y += dy * s; }
    }
    if (line.length >= 4) return line;
  }
  return null;
}

// ---------- computer player: minimax with alpha-beta ----------
const ORDER = [3, 2, 4, 1, 5, 0, 6];   // try the middle first: better moves are found sooner

/** Score a position for player `me`: open lines of 2 and 3, plus the centre column. */
export function evaluate(cells: Cell[], me: 1 | 2) {
  const you = me === 1 ? 2 : 1;
  let score = 0;
  for (let r = 0; r < ROWS; r++) if (cells[r * COLS + 3] === me) score += 3; else if (cells[r * COLS + 3] === you) score -= 3;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) for (const [dx, dy] of DIRS) {
    const ec = c + dx * 3, er = r + dy * 3;
    if (ec < 0 || ec >= COLS || er < 0 || er >= ROWS) continue;
    let m = 0, y = 0;
    for (let k = 0; k < 4; k++) { const v = cells[(r + dy * k) * COLS + c + dx * k]; if (v === me) m++; else if (v === you) y++; }
    if (m && y) continue;
    if (m === 3) score += 12; else if (m === 2) score += 4;
    if (y === 3) score -= 14; else if (y === 2) score -= 4;
  }
  return score;
}

function search(b: Board, depth: number, alpha: number, beta: number, me: 1 | 2): number {
  if (b.winner) return b.winner === me ? 100000 + depth : -100000 - depth;   // win sooner, lose later
  if (b.full()) return 0;
  if (depth === 0) return evaluate(b.cells, me);
  const maxing = b.turn === me;
  let best = maxing ? -Infinity : Infinity;
  for (const c of ORDER) {
    if (!b.canDrop(c)) continue;
    b.drop(c);
    const v = search(b, depth - 1, alpha, beta, me);
    b.undo();
    if (maxing) { if (v > best) best = v; if (best > alpha) alpha = best; }
    else { if (v < best) best = v; if (best < beta) beta = best; }
    if (alpha >= beta) break;
  }
  return best;
}

export type Level = 'easy' | 'medium' | 'hard';
export const DEPTH: Record<Level, number> = { easy: 2, medium: 4, hard: 7 };

/** Pick a column for the player to move. `rand` is used for easy-mode slips and to break ties. */
export function bestMove(board: Board, level: Level, rand: () => number = Math.random) {
  const b = board.clone(), me = b.turn;
  const legal = ORDER.filter(c => b.canDrop(c));
  if (!legal.length) return -1;
  // easy: sometimes just plays somewhere sensible-looking without thinking
  if (level === 'easy' && rand() < 0.35) {
    // ...but still takes a win that's right there
    for (const c of legal) { b.drop(c); const w = b.winner; b.undo(); if (w) return c; }
    return legal[Math.floor(rand() * legal.length)];
  }
  let best = -Infinity, picks: number[] = [];
  for (const c of legal) {
    b.drop(c);
    const v = search(b, DEPTH[level] - 1, -Infinity, Infinity, me);
    b.undo();
    if (v > best) { best = v; picks = [c]; } else if (v === best) picks.push(c);
  }
  return picks[Math.floor(rand() * picks.length)];
}
