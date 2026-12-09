// Ad bonus added to the clan multiplier for one attempt, by clan level
// (help center article 60047).
const TABLE: Array<[maxLevel: number, bonus: number]> = [
  [10, 2],
  [30, 3],
  [50, 4],
  [100, 5],
  [150, 6],
  [200, 7],
  [300, 9],
  [600, 11],
  [10000, 13],
];

export function adBonusForClanLevel(level: number): number {
  for (const [max, bonus] of TABLE) if (level <= max) return bonus;
  return 15;
}
