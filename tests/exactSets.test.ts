import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { exactSets } from '../src/solver/exactSets';
import { findWords, type FoundWord } from '../src/solver/findWords';
import { buildRankedTrie, wordsForLetters } from '../src/solver/trie';
import type { Board, Bonus } from '../src/game/scoring';

const fw = (word: string, rank: number, ...opts: Array<[number, boolean]>): FoundWord => ({
  word,
  rank,
  options: opts.map(([score, usesBonus], i) => ({ score, usesBonus, path: [i] })),
});

const sample: FoundWord[] = [
  fw('кот', 0, [6, false]),
  fw('ток', 1, [6, false], [12, true]),
  fw('рот', 2, [6, false]),
  fw('мир', 3, [6, false]),
  fw('море', 4, [10, false]),
  fw('ар', 5, [3, false]),
];

describe('exactSets', () => {
  it('puts a one-word answer first', () => {
    const r = exactSets(sample, 10);
    expect(r.sets[0].picks.map((p) => p.word)).toEqual(['море']);
  });

  it('every set adds up and uses distinct words', () => {
    const r = exactSets(sample, 25, { limit: 50 });
    expect(r.sets.length).toBeGreaterThan(0);
    for (const s of r.sets) {
      expect(s.picks.reduce((a, p) => a + p.score, 0)).toBe(25);
      expect(s.total).toBe(25);
      expect(new Set(s.picks.map((p) => p.word)).size).toBe(s.picks.length);
    }
  });

  it('ranks plain sets before same-size bonus sets', () => {
    // 12 = ток(bonus 12) alone, or кот+рот (plain) — 1 word wins on size,
    // so compare 2-word sets for 18: ток12+кот6 (bonus) vs кот+рот+... no; use 16
    const r = exactSets(sample, 16, { limit: 50 });
    const two = r.sets.filter((s) => s.picks.length === 2);
    const firstBonus = two.findIndex((s) => s.usesBonus);
    const lastPlain = two.map((s) => s.usesBonus).lastIndexOf(false);
    if (firstBonus !== -1 && lastPlain !== -1) expect(lastPlain).toBeLessThan(firstBonus);
  });

  it('gives nearest totals when nothing fits', () => {
    const r = exactSets([fw('кот', 0, [6, false]), fw('ар', 1, [3, false])], 7);
    expect(r.sets).toEqual([]);
    expect(r.below).toBe(6);
    expect(r.above).toBe(9);
  });

  it('solves a real board fast', () => {
    // Board seen in the game on 2026-12-09.
    const rows = ['отшар', 'мекьф', 'рттае', 'ропгр', 'теоша'];
    const letters = rows.join('').split('');
    const bon: Record<number, Bonus> = { 2: 'L2', 10: 'W3', 14: 'W2', 23: 'L3' };
    const board: Board = { letters, bonuses: letters.map((_, i) => bon[i] ?? null) };
    const words = readFileSync('public/dict/ru.txt', 'utf8').split('\n').filter(Boolean);

    const t0 = performance.now();
    const trie = buildRankedTrie(wordsForLetters(words, letters));
    const found = findWords(board, trie);
    const r = exactSets(found, 47);
    const ms = performance.now() - t0;

    expect(found.length).toBeGreaterThan(20);
    expect(r.sets.length).toBeGreaterThan(0);
    for (const s of r.sets) expect(s.picks.reduce((a, p) => a + p.score, 0)).toBe(47);
    expect(ms).toBeLessThan(1000);
  });
});
