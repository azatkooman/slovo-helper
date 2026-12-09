import { CELLS, SIZE, normalizeLetter, pathUsesBonus, scorePath, type Board } from '../game/scoring';
import type { TrieNode } from './trie';

export type ScoreOption = { score: number; path: number[]; usesBonus: boolean };
export type FoundWord = { word: string; rank: number; options: ScoreOption[] };

const NEIGHBORS: number[][] = Array.from({ length: CELLS }, (_, i) => {
  const r = Math.floor(i / SIZE);
  const c = i % SIZE;
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const rr = r + dr;
      const cc = c + dc;
      if (rr >= 0 && rr < SIZE && cc >= 0 && cc < SIZE) out.push(rr * SIZE + cc);
    }
  return out;
});

/** Every dictionary word that can be traced on the board, with its distinct scores. */
export function findWords(board: Board, trie: TrieNode): FoundWord[] {
  const letters = board.letters.map(normalizeLetter);
  const byWord = new Map<string, { rank: number; options: Map<number, ScoreOption> }>();
  const used = new Array<boolean>(CELLS).fill(false);
  const path: number[] = [];

  const visit = (tile: number, node: TrieNode, word: string) => {
    const ch = letters[tile];
    if (!ch) return;
    const next = node.kids.get(ch);
    if (!next) return;
    used[tile] = true;
    path.push(tile);
    const w = word + ch;
    if (next.rank !== -1 && w.length >= 2) {
      const score = scorePath(board, path);
      let entry = byWord.get(w);
      if (!entry) {
        entry = { rank: next.rank, options: new Map() };
        byWord.set(w, entry);
      }
      const usesBonus = pathUsesBonus(board, path);
      const prev = entry.options.get(score);
      // Same score: prefer a path without bonus tiles.
      if (!prev || (prev.usesBonus && !usesBonus)) {
        entry.options.set(score, { score, path: [...path], usesBonus });
      }
    }
    if (next.kids.size) {
      for (const n of NEIGHBORS[tile]) if (!used[n]) visit(n, next, w);
    }
    path.pop();
    used[tile] = false;
  };

  for (let t = 0; t < CELLS; t++) visit(t, trie, '');

  const out: FoundWord[] = [];
  for (const [word, { rank, options }] of byWord) {
    const opts = [...options.values()].sort(
      (a, b) => Number(a.usesBonus) - Number(b.usesBonus) || a.score - b.score,
    );
    out.push({ word, rank, options: opts });
  }
  return out.sort((a, b) => a.rank - b.rank);
}
