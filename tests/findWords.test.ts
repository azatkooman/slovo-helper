import { describe, it, expect } from 'vitest';
import { findWords } from '../src/solver/findWords';
import { buildTrie } from '../src/solver/trie';
import type { Board, Bonus } from '../src/game/scoring';

// rows written as 5-char strings, '.' = empty
function mk(rows: string[], bonuses: Record<number, Bonus> = {}): Board {
  const letters = rows.join('').split('').map((c) => (c === '.' ? '' : c));
  return { letters, bonuses: letters.map((_, i) => bonuses[i] ?? null) };
}

describe('findWords', () => {
  it('finds a word on a diagonal', () => {
    const b = mk(['к....', '.о...', '..т..', '.....', '.....']);
    const f = findWords(b, buildTrie(['кот']));
    expect(f.map((x) => x.word)).toEqual(['кот']);
    expect(f[0].options[0]).toEqual({ score: 6, path: [0, 6, 12], usesBonus: false });
  });

  it('does not reuse a tile', () => {
    const b = mk(['аба..', '.....', '.....', '.....', '.....']);
    // "абаб" would need tile 1 twice
    expect(findWords(b, buildTrie(['абаб'])).length).toBe(0);
  });

  it('keeps a plain and a bonus option, plain first', () => {
    // two "т" tiles next to "о": one plain, one with W2
    const b = mk(['кот..', '.т...', '.....', '.....', '.....'], { 2: 'W2' });
    const [w] = findWords(b, buildTrie(['кот']));
    expect(w.options.map((o) => o.score)).toEqual([6, 12]);
    expect(w.options[0].usesBonus).toBe(false);
    expect(w.options[1].usesBonus).toBe(true);
  });

  it('skips empty tiles without error', () => {
    const b = mk(['к.т..', '.....', '.....', '.....', '.....']);
    expect(findWords(b, buildTrie(['кот']))).toEqual([]);
  });

  it('matches Ё on the board to е in the dictionary', () => {
    const b = mk(['ёж...', '.....', '.....', '.....', '.....']);
    expect(findWords(b, buildTrie(['ёж'])).map((x) => x.word)).toEqual(['еж']);
  });
});
