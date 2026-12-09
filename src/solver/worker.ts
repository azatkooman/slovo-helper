/// <reference lib="webworker" />
import type { Board } from '../game/scoring';
import { normalizeLetter } from '../game/scoring';
import { exactSets, type ExactResult } from './exactSets';
import { findWords } from './findWords';
import { buildRankedTrie, wordsForLetters } from './trie';

export type SolveRequest = {
  type: 'solve';
  id: number;
  dictUrl: string;
  board: Board;
  target: number;
  rejected: string[];
};
export type SolveResponse =
  | { type: 'result'; id: number; found: number; result: ExactResult; ms: number }
  | { type: 'error'; id: number; message: string };

let words: Promise<string[]> | null = null;

function loadWords(url: string): Promise<string[]> {
  if (!words) {
    words = fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.text();
      })
      .then((txt) => txt.split('\n').filter(Boolean));
    words.catch(() => {
      words = null;
    });
  }
  return words;
}

self.onmessage = async (e: MessageEvent<SolveRequest>) => {
  const req = e.data;
  if (req.type !== 'solve') return;
  try {
    const t0 = performance.now();
    const all = await loadWords(req.dictUrl);
    const rejected = new Set(req.rejected);
    const letters = req.board.letters.map(normalizeLetter);
    const candidates = wordsForLetters(all, letters).filter((w) => !rejected.has(w.word));
    const found = findWords({ ...req.board, letters }, buildRankedTrie(candidates));
    const result = exactSets(found, req.target);
    const msg: SolveResponse = {
      type: 'result',
      id: req.id,
      found: found.length,
      result,
      ms: Math.round(performance.now() - t0),
    };
    self.postMessage(msg);
  } catch (err) {
    const msg: SolveResponse = { type: 'error', id: req.id, message: String(err) };
    self.postMessage(msg);
  }
};
