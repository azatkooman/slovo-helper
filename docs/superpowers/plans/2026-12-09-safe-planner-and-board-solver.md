# Safe planner and board solver: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A phone-first, offline, free static web app for «Слово за слово» with two tools: a safe planner and a board solver.

**Architecture:** Vite + Preact + TypeScript single-page app with two tabs. Pure game logic lives in `src/game`, `src/safe`, `src/solver` and is unit-tested with Vitest. The dictionary is built offline by a Python script from OpenCorpora (pymorphy3) plus a frequency list, shipped as one text file, and searched in a Web Worker. Deployed to GitHub Pages as a PWA.

**Tech Stack:** Node 22+, Vite 6, Preact 10, TypeScript 5, Vitest, vite-plugin-pwa; Python 3.12 + pymorphy3 for the dictionary build.

**Spec:** `docs/superpowers/specs/2026-12-09-safe-planner-and-board-solver-design.md`

## Global Constraints

- UI copy in Russian, all strings in `src/i18n/ru.ts`.
- No backend and no network calls besides loading the app's own files. Settings saved in `localStorage` under keys prefixed `sws:`.
- Integer math only for safe totals. Every plan and word set is recomputed and checked before display.
- Board: 5x5, 8-direction adjacency, no tile reuse. Ё is folded to Е in both board input and dictionary.
- Word score: position i is worth i. Letter bonus ×2/×3 multiplies that position's value. Word bonuses с2/с3 multiply the word after letter bonuses, and several of them multiply together.
- Ad bonus by clan level: 1-10 +2, 11-30 +3, 31-50 +4, 51-100 +5, 101-150 +6, 151-200 +7, 201-300 +9, 301-600 +11, 601-10000 +13, >10000 +15.
- A game counts only if it scores at least 3 board points. At most two games per plan.
- Solver results under about 1 second on a mid-range phone.

## Review Focus

- Remaining points ≤ 0 (already at or past the code): the planner shows "уже набрано" or "перебор" instead of plans. Tested in Task 2.
- Remaining not reachable with any multiplier: an empty-state message, not a blank screen. Tested in Task 2.
- A board with an empty tile or a non-Cyrillic character: the solver skips that tile and doesn't crash. Tested in Task 3.
- Target the board can't reach: "no exact set" message plus the closest totals below and above. Tested in Task 5.
- Ё typed on the board or present in the dictionary: matches Е. Tested in Tasks 3 and 4.

---

## File structure

```
package.json, vite.config.ts, tsconfig.json, index.html
scripts/build_dict.py          # builds public/dict/ru.txt
public/dict/ru.txt             # one word per line, most common first
public/icons/*                 # PWA icons
src/game/scoring.ts            # Bonus, Board, scorePath, plainScore
src/game/adBonus.ts            # adBonusForClanLevel
src/safe/planner.ts            # planSafe
src/solver/trie.ts             # buildTrie
src/solver/findWords.ts        # findWords
src/solver/exactSets.ts        # exactSets
src/solver/worker.ts           # worker wrapper
src/lib/storage.ts             # useStored hook
src/i18n/ru.ts
src/ui/App.tsx, SafeTab.tsx, BoardTab.tsx, BoardInput.tsx, WordSetList.tsx
src/main.tsx, src/styles.css
tests/*.test.ts
.github/workflows/deploy.yml
```

### Task 1: Scaffold, scoring and ad bonus

**Files:** Create the project skeleton, `src/game/scoring.ts`, `src/game/adBonus.ts`, `tests/scoring.test.ts`.

**Interfaces (Produces):**
- `type Bonus = 'L2' | 'L3' | 'W2' | 'W3' | null`
- `type Board = { letters: string[]; bonuses: Bonus[] }` (length 25, index = row*5+col, letters lowercase, '' for empty)
- `plainScore(len: number): number`
- `scorePath(board: Board, path: number[]): number`
- `adBonusForClanLevel(level: number): number`
- `normalizeLetter(ch: string): string` (lowercase, ё→е, '' if not Cyrillic а-я)

- [ ] Step 1: `git init`, scaffold Vite Preact TS, add vitest. `npm test` runs.
- [ ] Step 2: Failing tests:
  - `plainScore(2)==3, (3)==6, (4)==10, (5)==15`
  - "слово" plain path scores 15. L2 on 4th letter gives 19. W2 on any tile gives 30. L2 4th + W3 gives 57.
  - "три" with L3 on т = 8. W2 + W3 in one word = ×6.
  - `adBonusForClanLevel(1375)==13`, `(10)==2`, `(11)==3`, `(10001)==15`
  - `normalizeLetter('Ё')=='е'`, `normalizeLetter('x')==''`
- [ ] Step 3: Implement. Run `npm test`. PASS. Commit.

### Task 2: Safe planner

**Files:** `src/safe/planner.ts`, `tests/planner.test.ts`.

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `type Multiplier = { value: number; label: string }`
  - `type Game = { boardPoints: number; multiplier: number; label: string; withAd: boolean }`
  - `type Plan = { games: Game[]; total: number; needsBonus: boolean; hard: boolean }`
  - `type PlanResult = { status: 'ok' | 'done' | 'over' | 'none'; remaining: number; plans: Plan[] }`
  - `planSafe(input: { target: number; gained: number; multipliers: Multiplier[]; adBonus: number; limit?: number }): PlanResult`
  - `PLAIN_IMPOSSIBLE = new Set([4,5,7,8,11,14,17])`
  - `HARD_CEILING = 150`

Candidates per game: each multiplier value, and value + adBonus (`withAd`). Deduplicate by value. One game: remaining % m == 0 and remaining/m ≥ 3. Two games: for each ordered pair (m1 ≤ m2 by value, the same value allowed), n1 ≥ 3, n2 ≥ 3, m1·n1 + m2·n2 == remaining. Sort: fewer games, then `needsBonus` false first, then smaller total board points. `needsBonus` = any game's boardPoints in `PLAIN_IMPOSSIBLE`. `hard` = any boardPoints > `HARD_CEILING`. Default limit 30.

- [ ] Step 1: Failing tests:
  - target 3211*47, gained 0, multipliers [{3211}], adBonus 13: first plan is one game of 47 at 3211, not withAd.
  - remaining 3224*10 + 3211*6 gives a two-game plan with those counts.
  - gained == target gives status 'done'. gained > target gives 'over'.
  - remaining 5 gives status 'none'.
  - every returned plan: sum of boardPoints*multiplier == remaining (loop assert).
  - a plan with boardPoints 7 has needsBonus true and ranks after an equal-size plain plan.
- [ ] Step 2: Implement, `npm test` PASS, commit.

### Task 3: Dictionary build and trie

**Files:** `scripts/build_dict.py`, `public/dict/ru.txt`, `src/solver/trie.ts`, `tests/trie.test.ts`, `public/dict/LICENSE.txt`.

**build_dict.py:** read pymorphy3 `MorphAnalyzer().dictionary.iter_known_words()`. Keep idx==0 (lemma) entries whose tag POS is NOUN (sing nomn, or Pltm plur nomn), INFN, ADJF (masc sing nomn), PRTF (masc sing nomn), ADVB, NUMR. Drop tags Name, Surn, Patr, Geox, Orgn, Trad, Abbr, Init, Slng, Arch, Infr, Erro, Dist, Litr. Drop words with non-Cyrillic chars or a hyphen, length < 2 or > 25. Fold ё→е, lowercase, dedupe. Order by rank in the hermitdave FrequencyWords `ru_50k.txt` (CC BY-SA 4.0); unranked words follow, sorted alphabetically. Write one word per line. LICENSE.txt credits OpenCorpora (CC BY-SA 3.0) and FrequencyWords.

**Interfaces (Produces):**
- `type Trie` (opaque)
- `buildTrie(words: string[]): Trie` (keeps each word's index as its rank)
- `trieChild(node, ch)`, `trieWordRank(node): number | -1`

- [ ] Step 1: Run the script, then check that `кот`, `бежать`, `красный`, `быстро` are in, `москва`, `коты`, `котик` are out, and the file is under 4 MB. Commit the script, file and license.
- [ ] Step 2: Failing trie tests: words ['кот','кота'] give rank 0 for 'кот', a prefix node for 'ко', and -1 for 'ко'. Implement, PASS, commit.

### Task 4: Find words on a board

**Files:** `src/solver/findWords.ts`, `tests/findWords.test.ts`.

**Interfaces:**
- Consumes: `Board`, `scorePath`, `plainScore`, `Trie`.
- Produces:
  - `type ScoreOption = { score: number; path: number[]; usesBonus: boolean }`
  - `type FoundWord = { word: string; rank: number; options: ScoreOption[] }` (options: distinct scores, plain option first if one exists)
  - `findWords(board: Board, trie: Trie): FoundWord[]`

DFS from each tile with the trie, 8 neighbors, no reuse. Keep up to one path per distinct score per word.

- [ ] Step 1: Failing tests on a hand-made board:
  - "кот" laid out on a diagonal is found.
  - A word needing tile reuse is not found.
  - A word passable both through and around a W2 tile gets two options (plain and doubled), plain first.
  - An empty tile ('') is skipped without error.
  - The board letter 'Ё' finds the dictionary word with 'е'.
- [ ] Step 2: Implement, PASS, commit.

### Task 5: Exact sets

**Files:** `src/solver/exactSets.ts`, `tests/exactSets.test.ts`.

**Interfaces:**
- Consumes: `FoundWord`.
- Produces:
  - `type WordPick = { word: string; score: number; path: number[]; usesBonus: boolean }`
  - `type WordSet = { picks: WordPick[]; total: number; usesBonus: boolean }`
  - `exactSets(found: FoundWord[], target: number, opts?: { maxWords?: number; limit?: number }): { sets: WordSet[]; below: number | null; above: number | null }`

Defaults: maxWords 5, limit 20. Distinct words, one option each. Rank: fewer words, then no bonus first, then lower summed rank. Search by increasing word count: k=1 with a score map, k=2 with a hash of complements, k≥3 by DFS over a pool limited to the 200 best options (plain and common first), with the score-sorted pool pruning `remaining < smallest`. Stop at `limit`. `below`/`above` = the closest reachable totals with ≤ 2 words when no set exists.

- [ ] Step 1: Failing tests:
  - target equal to one word's score gives a 1-word set first.
  - every set's sum of scores == target, with distinct words (loop assert).
  - a plain-only set ranks before a same-size set using a bonus.
  - an unreachable target gives empty sets and non-null below/above.
  - a realistic 25-tile board with the real dictionary, target 47: finishes under 1000 ms in Node.
- [ ] Step 2: Implement, PASS, commit.

### Task 6: UI, storage, worker

**Files:** `src/lib/storage.ts`, `src/i18n/ru.ts`, `src/solver/worker.ts`, `src/ui/*.tsx`, `src/main.tsx`, `src/styles.css`, `index.html`.

**Interfaces:** `useStored<T>(key: string, initial: T): [T, (v: T) => void]`. The worker takes `{type:'solve', board, target}` and returns `{found: number, result}`. It fetches `dict/ru.txt` once and builds the trie.

Screens:
- **Сейф tab:** inputs for code, already scored, clan level (shows the ad bonus), and a multiplier list (value + label, add/remove). Live plans as cards: "Игра 1 · с рекламой ×3 224 → набрать **47** очков". Badges for "нужен бонус" and "сложно". A "✓ проверено: …" line. A "Решить на доске" button switches tabs with the target filled in.
- **Доска tab:** a 5x5 grid of inputs. Typing a letter moves to the next tile. Backspace moves back. A bonus mode toggle: tapping a tile cycles none → ×2 → ×3 → с2 → с3. A target field. Results list word sets with scores. Tapping a set highlights its paths on a mini board. Buttons "очистить" and "слово не принято" (adds the word to the `sws:rejected` list, which the solver skips). A booster warning line: «Не используйте бустер "Двойные очки"».
- Everything persisted with `useStored`.

- [ ] Step 1: Build it, then run `npm run dev` and check both tabs at 375px wide in the browser: type a board, solve, plan, hand off between tabs.
- [ ] Step 2: `npm run build` succeeds. Commit.

### Task 7: PWA and deploy

**Files:** `vite.config.ts` (vite-plugin-pwa, `base: './'`), `public/icons/*`, `.github/workflows/deploy.yml`, `README.md`.

- [ ] Step 1: Add the manifest (name «Слово за слово: помощник», Russian), icons, and a service worker that precaches the app and `dict/ru.txt`.
- [ ] Step 2: Add a GitHub Actions Pages workflow (`actions/deploy-pages`) on push to `main`.
- [ ] Step 3: `npm run build && npx vite preview`, load offline in the browser, and confirm it works. Commit. Pushing and creating the GitHub repo is the user's call.
