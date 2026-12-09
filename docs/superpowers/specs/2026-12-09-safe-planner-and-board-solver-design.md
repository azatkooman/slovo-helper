# Слово за слово helper: safe planner and board solver

Date: 2026-12-09
Status: approved to build (the user said to build once the plan was ready)

## Why

The player is in clan ФобосДеймос (level 1375) in the mobile word game
«Слово за слово» (iOS/Android, also on VK). Fan tools already exist for
cracking the clan safe (Karas: majex.github.io/karas-calculator, Yazzz:
yazzz.ru), but they are clunky: everything is typed by hand, nothing is
saved, results are number soup, Yazzz runs on a server with a 250-point cap,
and neither one looks at the actual board. The goal is one helper site that
is much more convenient, works well on a phone, and is hosted for free.

The user wants every idea from the brainstorm built over time, starting with
two tools:

1. **Safe planner:** how many board points to score in each game so the safe
   total lands exactly on the code.
2. **Board solver:** given today's board, which real words add up to exactly
   that many board points.

Later phases (not in this design, see Roadmap): clan multiplier planner,
upgrade cost planner, timers, clan page.

## How the game works (verified)

Sources: the official help center (wordbyword.usedocs.com), the Karas
calculator source code (github.com/majeX/karas-calculator), and the user's
own game, inspected on their phone on 2026-12-09.

**Board.** 5x5 grid of Cyrillic letters. A round lasts 2 minutes. A word is
a path through touching tiles, in 8 directions (diagonals allowed, confirmed
by the user). A tile can't be used twice in one word.

**Word score.** The letter in position i is worth i points, so a plain
word of length n scores n(n+1)/2: 2 letters = 3, 3 = 6, 4 = 10, 5 = 15,
6 = 21, and so on.

**Bonus tiles.** Seen on the board as a colored corner mark.
- Letter bonus ×2 / ×3 (top-left corner): multiplies that letter's position
  value. Example: "три" with ×3 on т = 1×3 + 2 + 3 = 8.
- Word bonus с2 / с3 (bottom-left corner): multiplies the whole word, after
  letter bonuses. Example: 19 × 3 = 57.
- The board in the inspected round had 4 bonus tiles (×2, ×3, с2, с3).
  Assume 0 to 4 of each kind can appear.

**Safe.**
- The clan gets a code (a big number). Each player's attempts add up toward
  it. The safe opens only if the total hits the code exactly. Over by 1
  fails.
- Each attempt adds *board points in that game × the player's clan
  multiplier*.
- The multiplier is a whole number shown in the game (Profile → clan tile).
  The user's is ×3 211.
- Watching an ad before an attempt adds a flat bonus to the multiplier for
  that one attempt. The bonus depends only on clan level: 1-10: +2,
  11-30: +3, 31-50: +4, 51-100: +5, 101-150: +6, 151-200: +7, 201-300: +9,
  301-600: +11, 601-10000: +13, 10000+: +15. The user's clan gets +13.
- The multiplier changes if the clan has a Grail or the Hearth levels up, so
  a player may have more than one multiplier during a safe.
- Karas treats a game as valid only if it scores at least 3 board points (one
  2-letter word). It also solves "remaining = m1·n1 + m2·n2" for two games.
  We keep both rules.

**Boosters.** "Double" doubles points for 20 seconds, so it breaks exact
planning. The solver warns against it but does not model it.

## Goals

- Phone-first, fast, installable (works offline, opens from the home screen).
- Russian UI (the game and its players are Russian-speaking), with English
  as a second language for later.
- Remembers everything on the device: multipliers, clan level, the last
  board. No accounts.
- Exact integer math only, so there are no rounding traps.
- Free hosting, no server, no caps.

## Non-goals (for this phase)

- Reading the board from a screenshot (planned next, see Roadmap).
- Playing or tapping in the game for the user. The site only advises.
- Accounts, a backend, or syncing between devices.
- Modeling boosters other than a warning.

## Anti-goals (a failure even if it works)

- An answer that is off by even 1 point. A wrong plan fails the safe for the
  whole clan. Every result must be checked by recomputing it.
- Suggesting words the game doesn't accept. Fewer, safer words beat many
  odd ones.
- Making the user type more than Karas/Yazzz do.

## Approaches

| | Approach | Trade-off |
|---|---|---|
| **A (picked)** | Static web app (Vite + TypeScript + Preact), PWA, GitHub Pages | Free, offline, no limits, room for all later tools. Needs a small build step. |
| B | Next.js on Vercel | Server features we don't need, more setup, no gain. |
| C | One HTML file | Fastest start, but gets messy once all 7 tools are in. |

The user picked A.

## Design

### Tool 1: safe planner

Inputs (all saved on the device):
- Code (target total) and points already scored (optional, default 0).
- My multipliers: a short list, each with an optional label ("обычный",
  "с Граалем"). Pre-filled with the last values used.
- Clan level, which sets the ad bonus from the table above. The user can
  override it.

Output: a short list of plans, best first. Each plan is one or two games,
like "Game 1, with ad (×3 224): score exactly **47** board points." Order:
1. One game.
2. Two games, smallest total board points.
3. Prefer targets made of plain words (any total ≥ 3 except 4, 5, 7, 8, 11,
   14, 17, the totals Karas marks as impossible with plain words alone),
   then bonus-dependent ones, marked as "needs a bonus tile".
4. Flag targets above a sensible 2-minute ceiling (builder's call, about 150
   board points) as hard.

Each plan has a "solve on board" button that opens Tool 2 with that target.
Results show live as the user types. A "✓ checked" line shows the
recomputed sum for every plan.

### Tool 2: board solver

Inputs:
- A 5x5 grid. The user types 25 letters fast: typing moves focus to the next
  tile, and the system Russian keyboard is used. Ё and Е are treated as the
  same letter.
- Tap-and-hold (or a mode switch) on a tile marks a bonus: ×2, ×3, с2, с3.
- The target number of board points, typed or passed in from Tool 1.

Work:
- Find every dictionary word that can be traced on the board (8 directions,
  no tile reuse) and score it with the bonuses it passes through. The same
  word on different paths can score differently. Keep the best path, and
  also the plain path if one exists.
- Find sets of different words whose scores add up exactly to the target.
  Prefer: fewest words, then common and short words, then words that don't
  need bonus tiles. Cap the search at about 5 words and show the top ~20 sets.
- Show each set as a list of words with their score, with the path drawn
  on the mini board when tapped.

The dictionary follows the game's rules (help center article 59867):
- Allowed: nouns, infinitive verbs, adjectives and participles in their base
  form (masculine singular), adverbs, and numerals.
- Not allowed: plurals (except nouns that only exist as plurals), proper
  names, abbreviations, slang and colloquial words, archaic words,
  diminutives, pronouns, prepositions, conjunctions, interjections, gerunds,
  and words made from place names.

Build it from the OpenCorpora dictionary (CC BY-SA, via pymorphy3), using its
tags to apply those rules. Rank words as "common" with an open frequency
list. Ship it
compressed and load it in a Web Worker, so the page stays fast. Users can
mark a word "game didn't accept it". That list is stored on the device and
those words are skipped from then on.

### Shared

- Preact app with a bottom tab bar: Сейф, Доска (and later tabs for other
  tools). Russian strings kept in one file for later English support.
- Everything saved with localStorage. No data leaves the device.
- PWA manifest and service worker for offline use and "add to home screen".
- Deployed to GitHub Pages from a public GitHub repo with a GitHub Actions
  workflow. The repo name and account are the user's call at publish time.
- Unit tests for scoring, path finding, the safe math (port Karas's test
  cases), and the exact-sum search, including the "recompute every result"
  check.

## Roadmap (later phases, each its own design pass)

1. Read the board from a screenshot (in-browser OCR or a vision model).
2. Clan multiplier planner: "which upgrade raises my multiplier most per
   coin," using the help center formula.
3. Upgrade cost planner: copies and coins to max an item.
4. Timers: lives refill, sprints, events, with phone alerts.
5. Clan page: a shared link for sprint goals.
6. English UI.

## Left to the builder

- Exact dictionary source and how it's trimmed, within the rules above.
- Search limits and ranking weights, as long as results are exact and fast
  (under about 1 second on a mid-range phone).
- Visual design, within "phone-first, quick to use, clear".
- File layout and tooling details.

## Scoring edge cases (Claude's calls, to confirm in the game)

The help center doesn't cover these. The user said to go ahead while away,
so these are assumptions, kept in one scoring module so they're easy to change:

- A bonus tile stays for the whole round and applies to every word that
  passes through it.
- Each tile has at most one bonus.
- Several letter bonuses in one word all apply. Several word bonuses
  multiply (с2 and с3 make ×6).
- A game's board points are exactly the sum of its word scores. Finding a
  word you already found scores 0, so each word counts once.

To limit the risk, sets made only of plain-path words (no bonus tiles) rank
first. Sets that depend on bonus tiles carry a small "bonus" mark.

## Safe planner search space

The planner tries every saved multiplier, with and without the ad bonus, for
each game. Ads have no modeled limit, the same as Karas.

## Calls made by Claude (please check)

- Russian UI first, English later.
- Preact + Vite + TypeScript, GitHub Pages.
- Words in a set must be different from each other. Each word counts once
  per game.
- Minimum 3 board points per game, and two games max per plan, following
  Karas.
