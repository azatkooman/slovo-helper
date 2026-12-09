import { CELLS, normalizeLetter } from './scoring';

// Latin letters that look like Cyrillic ones, typed by mistake on a Latin keyboard.
const LOOKALIKE: Record<string, string> = {
  a: 'а', o: 'о', e: 'е', c: 'с', p: 'р', x: 'х', y: 'у', k: 'к', m: 'м', t: 'т', h: 'н', b: 'в',
};

export const EMPTY_MARK = '·';

function toLetter(ch: string): string {
  const lower = ch.toLowerCase();
  return normalizeLetter(LOOKALIKE[lower] ?? lower);
}

/**
 * New tile contents after typing `raw` into tile `i`.
 * The old letter may still be in `raw` (cursor before or after it): it is dropped.
 * More than one new letter (paste) fills the following tiles.
 */
export function applyTileInput(
  letters: readonly string[],
  i: number,
  raw: string,
): { letters: string[]; next: number | null } {
  const old = letters[i];
  let typed = [...raw].map(toLetter).filter(Boolean);
  if (typed.length > 1 && old) {
    const at = typed.indexOf(old);
    if (at !== -1) typed = typed.filter((_, k) => k !== at);
  }
  const out = [...letters];
  if (typed.length === 0) {
    out[i] = '';
    return { letters: out, next: null };
  }
  typed.slice(0, CELLS - i).forEach((ch, k) => (out[i + k] = ch));
  return { letters: out, next: Math.min(CELLS - 1, i + typed.length) };
}

/** Board letters as one line; empty tiles show as a dot so nothing shifts. */
export function quickEntryText(letters: readonly string[]): string {
  let end = letters.length;
  while (end > 0 && !letters[end - 1]) end--;
  return letters
    .slice(0, end)
    .map((l) => (l ? l.toUpperCase() : EMPTY_MARK))
    .join('');
}

/** Parse the one-line field back into 25 tiles. Dots, spaces, _ and . mean an empty tile. */
export function parseQuickEntry(text: string): string[] {
  const out: string[] = [];
  for (const ch of text) {
    if (out.length >= CELLS) break;
    if (ch === EMPTY_MARK || ch === '.' || ch === '_' || ch === ' ') {
      out.push('');
      continue;
    }
    const l = toLetter(ch);
    if (l) out.push(l);
  }
  while (out.length < CELLS) out.push('');
  return out;
}
