import { describe, it, expect } from 'vitest';
import { buildTrie, trieChild, trieWordRank } from '../src/solver/trie';

describe('trie', () => {
  const t = buildTrie(['кот', 'кота', 'ёж']);
  const walk = (w: string) => {
    let n = t as ReturnType<typeof trieChild>;
    for (const ch of w) n = n && trieChild(n, ch);
    return n;
  };

  it('stores each word with its list index as rank', () => {
    expect(trieWordRank(walk('кот')!)).toBe(0);
    expect(trieWordRank(walk('кота')!)).toBe(1);
  });
  it('prefix nodes exist but are not words', () => {
    expect(walk('ко')).not.toBeNull();
    expect(trieWordRank(walk('ко')!)).toBe(-1);
  });
  it('missing paths are null', () => {
    expect(walk('кит')).toBeNull();
  });
  it('folds ё to е', () => {
    expect(trieWordRank(walk('еж')!)).toBe(2);
  });
});
