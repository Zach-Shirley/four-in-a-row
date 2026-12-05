import { describe, it, expect } from 'vitest';
import { Board, bestMove, COLS, ROWS, type Level } from '../src/engine';

const play = (cols: number[]) => { const b = new Board(); for (const c of cols) b.drop(c); return b; };
function seeded(seed: number) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function game(a: Level, b: Level, seed: number) {
  const r = seeded(seed), bd = new Board();
  bd.drop(Math.floor(r() * COLS));   // a random first move so games differ
  while (!bd.over()) bd.drop(bestMove(bd, bd.turn === 1 ? a : b, r));
  return bd.winner;
}

describe('four in a row', () => {
  it('discs stack from the bottom; a full column refuses more', () => {
    const b = play([3, 3, 3, 3, 3, 3]);
    expect(b.at(3, ROWS - 1)).toBe(1); expect(b.at(3, 0)).toBe(2);
    expect(b.drop(3)).toBe(-1);
  });
  it('detects wins across, up, and both diagonals', () => {
    expect(play([0, 0, 1, 1, 2, 2, 3]).winner).toBe(1);
    expect(play([0, 1, 0, 1, 0, 1, 0]).winner).toBe(1);
    expect(play([0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3]).winner).toBe(1);
    expect(play([6, 5, 5, 4, 4, 3, 4, 3, 3, 0, 3]).winner).toBe(1);
  });
  it('undo puts things back', () => {
    const b = play([0, 0, 1, 1, 2, 2, 3]); b.undo();
    expect(b.winner).toBe(0); expect(b.turn).toBe(1); expect(b.at(3, ROWS - 1)).toBe(0);
  });
  it('a full board with no line is a draw', () => {
    const b = new Board();
    // fill column pairs in a pattern that never makes four
    const order = [0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 2, 3, 2, 3, 2, 3, 3, 2, 3, 2, 3, 2, 4, 5, 4, 5, 4, 5, 5, 4, 5, 4, 5, 4, 6, 6, 6, 6, 6, 6];
    for (const c of order) b.drop(c);
    expect(b.full()).toBe(true); expect(b.winner).toBe(0);
  });
  it('the computer takes a win and blocks a loss', () => {
    expect(bestMove(play([0, 6, 1, 6, 2]), 'medium')).toBe(3);      // blocks 0-1-2
    expect(bestMove(play([0, 6, 1, 6, 2, 6]), 'medium')).toBe(3);   // wins with 3
  });
  it('harder levels beat easier ones', () => {
    let hardWins = 0, medWins = 0;
    for (let s = 1; s <= 6; s++) { if (game('hard', 'easy', s) === 1) hardWins++; if (game('easy', 'hard', s + 50) === 2) hardWins++; }
    for (let s = 1; s <= 6; s++) { if (game('medium', 'easy', s + 100) === 1) medWins++; }
    expect(hardWins).toBeGreaterThanOrEqual(11); expect(medWins).toBeGreaterThanOrEqual(5);
  }, 120000);
  it('hard thinks fast enough', () => {
    const t = performance.now(); bestMove(new Board(), 'hard'); expect(performance.now() - t).toBeLessThan(1500);
  });
});
