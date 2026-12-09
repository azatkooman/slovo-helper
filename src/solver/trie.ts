import { normalizeWord } from '../game/scoring';

export type TrieNode = { kids: Map<string, TrieNode>; rank: number };
export type Trie = TrieNode;

/** Build a trie. A word's rank is its index in `words` (lower = more common). */
export function buildTrie(words: readonly string[]): Trie {
  const root: TrieNode = { kids: new Map(), rank: -1 };
  words.forEach((raw, i) => {
    const w = normalizeWord(raw);
    let n = root;
    for (const ch of w) {
      let next = n.kids.get(ch);
      if (!next) {
        next = { kids: new Map(), rank: -1 };
        n.kids.set(ch, next);
      }
      n = next;
    }
    if (n.rank === -1) n.rank = i;
  });
  return root;
}

export function trieChild(node: TrieNode, ch: string): TrieNode | null {
  return node.kids.get(ch) ?? null;
}

export function trieWordRank(node: TrieNode): number {
  return node.rank;
}

/**
 * Keep only words that could fit on a board with these letters
 * (each letter used no more often than it appears). Keeps original ranks.
 */
export function wordsForLetters(
  words: readonly string[],
  boardLetters: readonly string[],
): Array<{ word: string; rank: number }> {
  const count = new Map<string, number>();
  for (const l of boardLetters) if (l) count.set(l, (count.get(l) ?? 0) + 1);
  const out: Array<{ word: string; rank: number }> = [];
  const used = new Map<string, number>();
  outer: for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (w.length > 25) continue;
    used.clear();
    for (const ch of w) {
      const u = (used.get(ch) ?? 0) + 1;
      if (u > (count.get(ch) ?? 0)) continue outer;
      used.set(ch, u);
    }
    out.push({ word: w, rank: i });
  }
  return out;
}

/** Trie from pre-ranked words (keeps their given rank). */
export function buildRankedTrie(items: ReadonlyArray<{ word: string; rank: number }>): Trie {
  const root: TrieNode = { kids: new Map(), rank: -1 };
  for (const { word, rank } of items) {
    let n = root;
    for (const ch of normalizeWord(word)) {
      let next = n.kids.get(ch);
      if (!next) {
        next = { kids: new Map(), rank: -1 };
        n.kids.set(ch, next);
      }
      n = next;
    }
    if (n.rank === -1 || rank < n.rank) n.rank = rank;
  }
  return root;
}
