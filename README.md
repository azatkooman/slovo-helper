# Слово за слово: помощник

A free helper site for the word game «Слово за слово». Two tools:

- **Сейф (safe):** enter the safe code, the points already scored, and your clan multiplier.
  It shows how many board points to score in one or two games (with or without the ad
  bonus) so the safe total lands exactly on the code. Every plan is checked before it is
  shown.
- **Доска (board):** type the 25 letters and mark the bonus tiles. It finds real words on
  the board whose scores add up to exactly the number you need, and draws each word's path.

Everything runs on your phone. Nothing is sent anywhere. Settings are saved on the device,
and the app works offline once opened (add it to the home screen).

## Develop

```bash
npm install
npm run dev
npm test
npm run build
```

## Word list

`public/dict/ru.txt` is built by `scripts/build_dict.py` from the OpenCorpora dictionary
(CC BY-SA 3.0) and ordered by the FrequencyWords list (CC BY-SA 4.0). See
`public/dict/LICENSE.txt`. To rebuild it:

```bash
pip install pymorphy3 pymorphy3-dicts-ru
curl -LO https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/ru/ru_50k.txt
python scripts/build_dict.py ru_50k.txt public/dict/ru.txt
```

## Deploy (free)

Live at https://azatkooman.github.io/slovo-helper/

`npm run deploy` tests, builds and pushes `dist/` to the `gh-pages` branch, which GitHub Pages
serves. To deploy automatically on every push instead, copy `docs/github-actions-deploy.yml`
to `.github/workflows/deploy.yml` and set **Pages → Source** to **GitHub Actions** (this needs a
GitHub login with the `workflow` permission).

## Scoring assumptions

The game's help center doesn't cover these, so they're kept in `src/game/scoring.ts`:
bonus tiles last the whole round, several letter bonuses all apply, and several word bonuses
multiply together. Each word counts once per game.
