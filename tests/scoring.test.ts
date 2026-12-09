import { describe, it, expect } from 'vitest';
import { plainScore, scorePath, normalizeLetter, type Board, type Bonus } from '../src/game/scoring';
import { adBonusForClanLevel } from '../src/game/adBonus';

// Board with "слово" on the top row (indexes 0..4), rest filled with 'а'.
function board(word: string, bonuses: Record<number, Bonus> = {}): Board {
  const letters = Array.from({ length: 25 }, (_, i) => word[i] ?? 'а');
  const b: Bonus[] = Array.from({ length: 25 }, (_, i) => bonuses[i] ?? null);
  return { letters, bonuses: b };
}

describe('plainScore', () => {
  it('scores 1+2+..+n', () => {
    expect(plainScore(2)).toBe(3);
    expect(plainScore(3)).toBe(6);
    expect(plainScore(4)).toBe(10);
    expect(plainScore(5)).toBe(15);
  });
});

describe('scorePath', () => {
  const path = [0, 1, 2, 3, 4];
  it('plain "слово" is 15', () => {
    expect(scorePath(board('слово'), path)).toBe(15);
  });
  it('L2 on 4th letter gives 19', () => {
    expect(scorePath(board('слово', { 3: 'L2' }), path)).toBe(19);
  });
  it('W2 anywhere gives 30', () => {
    expect(scorePath(board('слово', { 0: 'W2' }), path)).toBe(30);
  });
  it('L2 on 4th + W3 gives 57', () => {
    expect(scorePath(board('слово', { 3: 'L2', 4: 'W3' }), path)).toBe(57);
  });
  it('"три" with L3 on т gives 8', () => {
    expect(scorePath(board('три', { 0: 'L3' }), [0, 1, 2])).toBe(8);
  });
  it('W2 and W3 multiply to x6', () => {
    expect(scorePath(board('три', { 0: 'W2', 2: 'W3' }), [0, 1, 2])).toBe(36);
  });
});

describe('adBonusForClanLevel', () => {
  it('follows the help center table', () => {
    expect(adBonusForClanLevel(1375)).toBe(13);
    expect(adBonusForClanLevel(10)).toBe(2);
    expect(adBonusForClanLevel(11)).toBe(3);
    expect(adBonusForClanLevel(300)).toBe(9);
    expect(adBonusForClanLevel(301)).toBe(11);
    expect(adBonusForClanLevel(10000)).toBe(13);
    expect(adBonusForClanLevel(10001)).toBe(15);
  });
});

describe('normalizeLetter', () => {
  it('folds ё and drops non-Cyrillic', () => {
    expect(normalizeLetter('Ё')).toBe('е');
    expect(normalizeLetter('Ж')).toBe('ж');
    expect(normalizeLetter('x')).toBe('');
    expect(normalizeLetter('')).toBe('');
  });
});
