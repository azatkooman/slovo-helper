// Scoring rules for «Слово за слово».
// Assumptions not covered by the help center live here (see the design doc):
// bonus tiles last the whole round, several letter bonuses all apply,
// several word bonuses multiply together.

export type Bonus = 'L2' | 'L3' | 'W2' | 'W3' | null;

/** 5x5 board. Index = row * 5 + col. Letters are lowercase, '' means empty. */
export type Board = { letters: string[]; bonuses: Bonus[] };

export const SIZE = 5;
export const CELLS = SIZE * SIZE;

export function emptyBoard(): Board {
  return { letters: Array(CELLS).fill(''), bonuses: Array(CELLS).fill(null) };
}

/** Score of a word with no bonuses: 1 + 2 + ... + len. */
export function plainScore(len: number): number {
  return (len * (len + 1)) / 2;
}

/** Score of a word traced along `path` (tile indexes, in order). */
export function scorePath(board: Board, path: number[]): number {
  let sum = 0;
  let wordMult = 1;
  path.forEach((tile, i) => {
    const pos = i + 1;
    const b = board.bonuses[tile];
    if (b === 'L2') sum += pos * 2;
    else if (b === 'L3') sum += pos * 3;
    else sum += pos;
    if (b === 'W2') wordMult *= 2;
    else if (b === 'W3') wordMult *= 3;
  });
  return sum * wordMult;
}

export function pathUsesBonus(board: Board, path: number[]): boolean {
  return path.some((t) => board.bonuses[t] !== null);
}

/** Lowercase, fold ё to е, and return '' for anything that is not а-я. */
export function normalizeLetter(ch: string): string {
  const c = ch.trim().toLowerCase().replace('ё', 'е');
  return /^[а-я]$/.test(c) ? c : '';
}

export function normalizeWord(w: string): string {
  return w.toLowerCase().replaceAll('ё', 'е');
}
