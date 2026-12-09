// Safe planner: how many board points to score per game so the safe total
// lands exactly on the code. Each game adds boardPoints × multiplier.

export type Multiplier = { value: number; label: string };
export type Game = { boardPoints: number; multiplier: number; label: string; withAd: boolean };
export type Plan = { games: Game[]; total: number; needsBonus: boolean; hard: boolean };
export type PlanResult = {
  status: 'ok' | 'done' | 'over' | 'none';
  remaining: number;
  plans: Plan[];
};

/** Totals that plain words (3, 6, 10, 15 points) can't make on their own. */
export const PLAIN_IMPOSSIBLE = new Set([1, 2, 4, 5, 7, 8, 11, 14, 17]);
/** Above this many board points a 2-minute game gets hard. */
export const HARD_CEILING = 150;
const MIN_GAME = 3;
/** Most games a plan may use. */
export const MAX_GAMES = 15;
/** Cap on plans collected per game count before sorting. */
const MAX_COLLECT = 3000;
/** Upper bound on n1 steps per multiplier pair (keeps typing responsive). */
const MAX_STEPS = 200_000;

type Candidate = { multiplier: number; label: string; withAd: boolean };

function candidates(multipliers: Multiplier[], adBonus: number): Candidate[] {
  const byValue = new Map<number, Candidate>();
  for (const m of multipliers) {
    if (!Number.isInteger(m.value) || m.value <= 0) continue;
    if (!byValue.has(m.value)) byValue.set(m.value, { multiplier: m.value, label: m.label, withAd: false });
  }
  if (adBonus > 0) {
    for (const m of multipliers) {
      if (!Number.isInteger(m.value) || m.value <= 0) continue;
      const v = m.value + adBonus;
      if (!byValue.has(v)) byValue.set(v, { multiplier: v, label: m.label, withAd: true });
    }
  }
  return [...byValue.values()].sort((a, b) => a.multiplier - b.multiplier);
}

function makePlan(games: Game[]): Plan {
  return {
    games,
    total: games.reduce((s, g) => s + g.boardPoints * g.multiplier, 0),
    needsBonus: games.some((g) => PLAIN_IMPOSSIBLE.has(g.boardPoints)),
    hard: games.some((g) => g.boardPoints > HARD_CEILING),
  };
}

const boardSum = (p: Plan) => p.games.reduce((s, g) => s + g.boardPoints, 0);
const maxPoints = (p: Plan) => Math.max(...p.games.map((g) => g.boardPoints));

function manyGames(
  remaining: number,
  cands: Candidate[],
  game: (c: Candidate, n: number) => Game,
): Plan[] {
  if (cands.length === 0) return [];
  const minM = cands[0].multiplier;
  const maxM = cands[cands.length - 1].multiplier;
  for (let k = 3; k <= MAX_GAMES; k++) {
    if (k * HARD_CEILING * maxM < remaining) continue;
    if (k * MIN_GAME * minM > remaining) break;
    const found: Plan[] = [];
    const seen = new Set<string>();
    outer: for (const lead of cands) {
      for (let n = MIN_GAME; n <= HARD_CEILING; n++) {
        const rest = remaining - (k - 2) * n * lead.multiplier;
        if (rest < 2 * MIN_GAME * minM) break;
        if (rest > 2 * HARD_CEILING * maxM) continue;
        for (let i = 0; i < cands.length; i++) {
          for (let j = i; j < cands.length; j++) {
            const a = cands[i];
            const b = cands[j];
            for (let n1 = MIN_GAME; n1 <= HARD_CEILING; n1++) {
              const rest2 = rest - n1 * a.multiplier;
              if (rest2 < MIN_GAME * b.multiplier) break;
              if (rest2 % b.multiplier !== 0) continue;
              const n2 = rest2 / b.multiplier;
              if (n2 > HARD_CEILING || (i === j && n1 > n2)) continue;
              const games = [...Array.from({ length: k - 2 }, () => game(lead, n)), game(a, n1), game(b, n2)];
              const key = games
                .map((g) => `${g.boardPoints}x${g.multiplier}`)
                .sort()
                .join('+');
              if (seen.has(key)) continue;
              seen.add(key);
              found.push(makePlan(games));
              if (found.length >= MAX_COLLECT) break outer;
            }
          }
        }
      }
    }
    if (found.length) return found;
  }
  return [];
}

export function planSafe(input: {
  target: number;
  gained: number;
  multipliers: Multiplier[];
  adBonus: number;
  limit?: number;
}): PlanResult {
  const remaining = input.target - input.gained;
  if (remaining === 0) return { status: 'done', remaining, plans: [] };
  if (remaining < 0) return { status: 'over', remaining, plans: [] };

  const cands = candidates(input.multipliers, input.adBonus);
  const plans: Plan[] = [];
  const game = (c: Candidate, n: number): Game => ({
    boardPoints: n,
    multiplier: c.multiplier,
    label: c.label,
    withAd: c.withAd,
  });

  for (const c of cands) {
    if (remaining % c.multiplier === 0 && remaining / c.multiplier >= MIN_GAME) {
      plans.push(makePlan([game(c, remaining / c.multiplier)]));
    }
  }

  // With a ≤ b, total board points n1 + n2 grows with n1, so the best plans
  // for a pair come first. Stop each pair early so huge codes stay fast.
  const perPair = Math.max(input.limit ?? 30, 30);
  for (let i = 0; i < cands.length; i++) {
    for (let j = i; j < cands.length; j++) {
      const a = cands[i];
      const b = cands[j];
      let matches = 0;
      const maxN1 = Math.min(
        Math.floor((remaining - MIN_GAME * b.multiplier) / a.multiplier),
        MIN_GAME + MAX_STEPS,
      );
      for (let n1 = MIN_GAME; n1 <= maxN1 && matches < perPair; n1++) {
        const rest = remaining - n1 * a.multiplier;
        if (rest % b.multiplier !== 0) continue;
        const n2 = rest / b.multiplier;
        if (n2 < MIN_GAME) continue;
        // Same multiplier twice: keep only n1 <= n2 to skip mirror plans.
        if (i === j && n1 > n2) continue;
        plans.push(makePlan([game(a, n1), game(b, n2)]));
        matches++;
      }
    }
  }

  // Only when 1-2 games can't do it comfortably, try more games, each kept under
  // HARD_CEILING. The first k-2 games use the same multiplier and points, so the plan
  // stays simple to follow; the last two games are solved exactly.
  if (!plans.some((p) => !p.hard)) plans.push(...manyGames(remaining, cands, game));

  plans.sort(
    (p, q) =>
      Number(p.hard) - Number(q.hard) ||
      p.games.length - q.games.length ||
      Number(p.needsBonus) - Number(q.needsBonus) ||
      maxPoints(p) - maxPoints(q) ||
      boardSum(p) - boardSum(q),
  );

  // Safety net: never show a plan that doesn't add up.
  const checked = plans.filter((p) => p.total === remaining);
  const limited = checked.slice(0, input.limit ?? 30);
  return { status: limited.length ? 'ok' : 'none', remaining, plans: limited };
}
