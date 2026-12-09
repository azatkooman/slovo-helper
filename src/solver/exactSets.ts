import type { FoundWord } from './findWords';

export type WordPick = { word: string; score: number; path: number[]; usesBonus: boolean };
export type WordSet = { picks: WordPick[]; total: number; usesBonus: boolean };
export type ExactResult = { sets: WordSet[]; below: number | null; above: number | null };

type Item = WordPick & { wordId: number; rank: number };

// Pool sizes per number of words, so bigger sets stay fast.
const POOL: Record<number, number> = { 1: Infinity, 2: Infinity, 3: 300, 4: 120, 5: 50 };
const MAX_CANDIDATES_PER_K = 3000;
const TIME_BUDGET_MS = 700;

function toSet(items: Item[]): WordSet {
  const picks = items.map(({ word, score, path, usesBonus }) => ({ word, score, path, usesBonus }));
  return {
    picks,
    total: picks.reduce((s, p) => s + p.score, 0),
    usesBonus: picks.some((p) => p.usesBonus),
  };
}

/**
 * Sets of different words whose scores add up exactly to `target`.
 * Ranked: fewer words, then sets without bonus tiles, then more common words.
 */
export function exactSets(
  found: FoundWord[],
  target: number,
  opts: { maxWords?: number; limit?: number } = {},
): ExactResult {
  const maxWords = opts.maxWords ?? 5;
  const limit = opts.limit ?? 20;
  const start = Date.now();

  // One item per (word, score option), best first: plain, then common.
  const items: Item[] = [];
  found.forEach((f, wordId) => {
    for (const o of f.options) {
      if (o.score <= 0 || o.score > target) continue;
      items.push({ word: f.word, score: o.score, path: o.path, usesBonus: o.usesBonus, wordId, rank: f.rank });
    }
  });
  items.sort((a, b) => Number(a.usesBonus) - Number(b.usesBonus) || a.rank - b.rank);

  const sets: WordSet[] = [];
  const seen = new Set<string>();

  for (let k = 1; k <= maxWords && sets.length < limit; k++) {
    if (Date.now() - start > TIME_BUDGET_MS) break;
    const pool = items.slice(0, Math.min(items.length, POOL[k] ?? 30));
    // score -> pool indexes, for the last pick
    const byScore = new Map<number, number[]>();
    pool.forEach((it, i) => {
      const list = byScore.get(it.score);
      if (list) list.push(i);
      else byScore.set(it.score, [i]);
    });

    const candidates: Item[][] = [];
    const chosen: Item[] = [];
    const usedWords = new Set<number>();

    const dfs = (from: number, remaining: number, left: number): void => {
      if (candidates.length >= MAX_CANDIDATES_PER_K) return;
      if (left === 1) {
        const list = byScore.get(remaining);
        if (!list) return;
        for (const i of list) {
          if (i < from) continue;
          const it = pool[i];
          if (usedWords.has(it.wordId)) continue;
          candidates.push([...chosen, it]);
          if (candidates.length >= MAX_CANDIDATES_PER_K) return;
        }
        return;
      }
      for (let i = from; i < pool.length; i++) {
        const it = pool[i];
        if (it.score >= remaining || usedWords.has(it.wordId)) continue;
        if ((i & 255) === 0 && Date.now() - start > TIME_BUDGET_MS) return;
        chosen.push(it);
        usedWords.add(it.wordId);
        dfs(i + 1, remaining - it.score, left - 1);
        usedWords.delete(it.wordId);
        chosen.pop();
        if (candidates.length >= MAX_CANDIDATES_PER_K) return;
      }
    };
    dfs(0, target, k);

    const ranked = candidates
      .map((c) => ({
        c,
        bonus: c.some((x) => x.usesBonus),
        rankSum: c.reduce((s, x) => s + x.rank, 0),
      }))
      .sort((a, b) => Number(a.bonus) - Number(b.bonus) || a.rankSum - b.rankSum);

    for (const { c } of ranked) {
      const key = c
        .map((x) => x.word)
        .sort()
        .join(' ');
      if (seen.has(key)) continue;
      seen.add(key);
      const set = toSet(c);
      if (set.total !== target) continue; // safety net
      sets.push(set);
      if (sets.length >= limit) break;
    }
  }

  if (sets.length) return { sets, below: null, above: null };

  // Nothing fits: nearest totals with one or two words.
  const sums = new Set<number>();
  const all: Array<{ score: number; wordId: number }> = [];
  found.forEach((f, wordId) => f.options.forEach((o) => all.push({ score: o.score, wordId })));
  const capped = all.slice(0, 2000);
  for (const a of capped) sums.add(a.score);
  for (let i = 0; i < capped.length; i++)
    for (let j = i + 1; j < capped.length; j++)
      if (capped[i].wordId !== capped[j].wordId) sums.add(capped[i].score + capped[j].score);
  let below: number | null = null;
  let above: number | null = null;
  for (const s of sums) {
    if (s < target && (below === null || s > below)) below = s;
    if (s > target && (above === null || s < above)) above = s;
  }
  return { sets: [], below, above };
}
