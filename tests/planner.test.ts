import { describe, it, expect } from 'vitest';
import { planSafe, PLAIN_IMPOSSIBLE, MAX_GAMES } from '../src/safe/planner';

const me = [{ value: 3211, label: '' }];

describe('planSafe', () => {
  it('finds a single game first', () => {
    const r = planSafe({ target: 3211 * 47, gained: 0, multipliers: me, adBonus: 13 });
    expect(r.status).toBe('ok');
    expect(r.plans[0].games).toEqual([{ boardPoints: 47, multiplier: 3211, label: '', withAd: false }]);
  });

  it('finds a two-game plan with and without ad', () => {
    const remaining = 3224 * 10 + 3211 * 6;
    const r = planSafe({ target: remaining + 500, gained: 500, multipliers: me, adBonus: 13 });
    const found = r.plans.some(
      (p) =>
        p.games.length === 2 &&
        p.games.some((g) => g.multiplier === 3224 && g.withAd && g.boardPoints === 10) &&
        p.games.some((g) => g.multiplier === 3211 && !g.withAd && g.boardPoints === 6),
    );
    expect(found).toBe(true);
  });

  it('reports done and over', () => {
    expect(planSafe({ target: 100, gained: 100, multipliers: me, adBonus: 13 }).status).toBe('done');
    expect(planSafe({ target: 100, gained: 101, multipliers: me, adBonus: 13 }).status).toBe('over');
  });

  it('reports none when nothing fits', () => {
    const r = planSafe({ target: 5, gained: 0, multipliers: me, adBonus: 13 });
    expect(r.status).toBe('none');
    expect(r.plans).toEqual([]);
  });

  it('every plan adds up exactly', () => {
    const multipliers = [
      { value: 3211, label: 'обычный' },
      { value: 4817, label: 'с Граалем' },
    ];
    const target = 3211 * 20 + 4830 * 15 + 1234;
    const r = planSafe({ target, gained: 1234, multipliers, adBonus: 13, limit: 200 });
    expect(r.plans.length).toBeGreaterThan(0);
    for (const p of r.plans) {
      const sum = p.games.reduce((s, g) => s + g.boardPoints * g.multiplier, 0);
      expect(sum).toBe(target - 1234);
      expect(p.total).toBe(sum);
      for (const g of p.games) expect(g.boardPoints).toBeGreaterThanOrEqual(3);
    }
  });

  it('marks bonus-needing plans and ranks them after plain ones', () => {
    expect(PLAIN_IMPOSSIBLE.has(7)).toBe(true);
    // 7 board points at ×100 vs 7 at ×100 is impossible plain; use two multipliers where
    // remaining = 7*100 = 700 = also 10*70.
    const r = planSafe({
      target: 700,
      gained: 0,
      multipliers: [
        { value: 100, label: 'a' },
        { value: 70, label: 'b' },
      ],
      adBonus: 0,
    });
    const single = r.plans.filter((p) => p.games.length === 1);
    expect(single[0].games[0].boardPoints).toBe(10);
    expect(single[0].needsBonus).toBe(false);
    const seven = single.find((p) => p.games[0].boardPoints === 7)!;
    expect(seven.needsBonus).toBe(true);
  });
});

describe('planSafe speed', () => {
  it('stays fast with a huge code and a tiny multiplier', () => {
    const t0 = performance.now();
    const r = planSafe({ target: 12_345_678, gained: 0, multipliers: [{ value: 1, label: '' }, { value: 3, label: '' }], adBonus: 13 });
    expect(performance.now() - t0).toBeLessThan(500);
    expect(r.plans.length).toBeLessThanOrEqual(30);
    for (const p of r.plans) expect(p.total).toBe(12_345_678);
  });
});

describe('planSafe with 3+ games', () => {
  const easy = (p: { games: { boardPoints: number }[] }) => p.games.every((g) => g.boardPoints <= 150);

  it('splits a big code into 3 easy games', () => {
    const remaining = 3211 * 140 * 2 + 3224 * 130;
    const r = planSafe({ target: remaining, gained: 0, multipliers: me, adBonus: 13 });
    expect(r.status).toBe('ok');
    expect(r.plans[0].games.length).toBe(3);
    expect(easy(r.plans[0])).toBe(true);
    expect(r.plans[0].total).toBe(remaining);
  });

  it('uses more games for bigger codes, up to the cap', () => {
    const remaining = 3211 * 120 * 6 + 3224 * 77;
    const r = planSafe({ target: remaining, gained: 0, multipliers: me, adBonus: 13 });
    expect(r.status).toBe('ok');
    expect(r.plans[0].games.length).toBeGreaterThanOrEqual(6);
    expect(r.plans[0].games.length).toBeLessThanOrEqual(MAX_GAMES);
    for (const p of r.plans) {
      expect(p.total).toBe(remaining);
      for (const g of p.games) expect(g.boardPoints).toBeGreaterThanOrEqual(3);
    }
  });

  it('ranks easy plans before hard ones', () => {
    const remaining = 3211 * 140 * 2 + 3224 * 130;
    const r = planSafe({ target: remaining, gained: 0, multipliers: me, adBonus: 13, limit: 200 });
    const firstHard = r.plans.findIndex((p) => p.hard);
    const lastEasy = r.plans.map((p) => !p.hard).lastIndexOf(true);
    if (firstHard !== -1) expect(lastEasy).toBeLessThan(firstHard);
  });

  it('stays fast when no number of games fits', () => {
    const t0 = performance.now();
    planSafe({ target: 999_999_999, gained: 0, multipliers: me, adBonus: 13 });
    expect(performance.now() - t0).toBeLessThan(500);
  });
});
