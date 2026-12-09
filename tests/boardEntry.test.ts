import { describe, it, expect } from 'vitest';
import { applyTileInput, parseQuickEntry, quickEntryText } from '../src/game/boardEntry';

const blank = () => Array(25).fill('');

describe('applyTileInput', () => {
  it('replaces the old letter when the cursor was before it', () => {
    const letters = blank();
    letters[5] = 'а';
    letters[6] = 'к';
    const r = applyTileInput(letters, 5, 'оа');
    expect(r.letters[5]).toBe('о');
    expect(r.letters[6]).toBe('к');
    expect(r.next).toBe(6);
  });
  it('replaces the old letter when the cursor was after it', () => {
    const letters = blank();
    letters[5] = 'а';
    expect(applyTileInput(letters, 5, 'ао').letters[5]).toBe('о');
  });
  it('fills forward on a real paste', () => {
    const r = applyTileInput(blank(), 0, 'кот');
    expect(r.letters.slice(0, 3)).toEqual(['к', 'о', 'т']);
    expect(r.next).toBe(3);
  });
  it('clears the tile on empty input', () => {
    const letters = blank();
    letters[2] = 'т';
    expect(applyTileInput(letters, 2, '').letters[2]).toBe('');
  });
});

describe('quick entry', () => {
  it('keeps empty tiles in place', () => {
    const letters = blank().map((_, i) => 'абвгдежзийклмнопрстуфхцчш'[i]);
    letters[2] = '';
    const text = quickEntryText(letters);
    expect(parseQuickEntry(text)).toEqual(letters);
    // typing one more letter at the end doesn't shift anything
    expect(parseQuickEntry(text + 'щ')).toEqual(letters);
  });
  it('maps Latin look-alikes to Cyrillic', () => {
    expect(parseQuickEntry('aoecpxykmth').slice(0, 11)).toEqual(['а', 'о', 'е', 'с', 'р', 'х', 'у', 'к', 'м', 'т', 'н']);
  });
});
