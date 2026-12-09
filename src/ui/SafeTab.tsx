import { useMemo, useState } from 'preact/hooks';
import { planSafe, type Multiplier, type Plan } from '../safe/planner';
import { useStored } from '../lib/storage';
import { t } from '../i18n/ru';
import { NumberTiles } from './NumberTiles';

const fmt = (n: number) => n.toLocaleString('ru-RU');
const toInt = (s: string): number | '' => {
  const digits = s.replace(/\D/g, '');
  return digits === '' ? '' : Number(digits);
};

export function SafeTab({ onSolve }: { onSolve: (points: number) => void }) {
  const [code, setCode] = useStored<number | ''>('code', '');
  const [gained, setGained] = useStored<number | ''>('gained', 0);
  const [adInput, setAdInput] = useStored<number | ''>('adBonus', 13);
  type MultRow = { value: number | ''; label: string };
  const [normalMults, setNormalMults] = useStored<MultRow[]>('multipliers', [{ value: '', label: '' }]);
  const [grailMults, setGrailMults] = useStored<MultRow[]>('grailMultipliers', [{ value: '', label: '' }]);
  const [grail, setGrail] = useStored<boolean>('grail', false);
  // The Grail set is kept apart: the game rounds those numbers, so they can't be worked out from the normal ones.
  const mults = grail ? grailMults : normalMults;
  const setMults = grail ? setGrailMults : setNormalMults;
  const grailEmpty = grail && !grailMults.some((m) => m.value !== '' && m.value > 0);
  // Names only matter when there is more than one multiplier to tell apart.
  const showLabels = mults.length > 1;

  const adBonus = adInput === '' ? 0 : adInput;
  const valid: Multiplier[] = mults
    .filter((m) => m.value !== '' && m.value > 0)
    .map((m) => ({ value: m.value as number, label: showLabels ? m.label.trim() : '' }));

  const result = useMemo(() => {
    if (code === '' || valid.length === 0) return null;
    return planSafe({ target: code, gained: gained === '' ? 0 : gained, multipliers: valid, adBonus });
  }, [code, gained, JSON.stringify(valid), adBonus]);

  // Last "played" amount, so a mistaken tap can be undone.
  const [lastPlayed, setLastPlayed] = useState<{ amount: number; before: number | '' } | null>(null);
  const markPlayed = (amount: number) => {
    setLastPlayed({ amount, before: gained });
    setGained((gained === '' ? 0 : gained) + amount);
  };
  const undoPlayed = () => {
    if (!lastPlayed) return;
    setGained(lastPlayed.before);
    setLastPlayed(null);
  };

  const setMult = (i: number, patch: Partial<{ value: number | ''; label: string }>) =>
    setMults(mults.map((m, j) => (j === i ? { ...m, ...patch } : m)));

  return (
    <section>
      <h1>{t.safeTitle}</h1>

      <div class="fields">
        <label class="field">
          <span>{t.code}</span>
          <input inputMode="numeric" value={code === '' ? '' : fmt(code)} onInput={(e) => setCode(toInt(e.currentTarget.value))} />
        </label>
        <label class="field">
          <span>{t.gained}</span>
          <input
            inputMode="numeric"
            value={gained === '' ? '' : fmt(gained)}
            onInput={(e) => {
              setGained(toInt(e.currentTarget.value));
              setLastPlayed(null);
            }}
          />
          <small>{t.gainedHint}</small>
        </label>
        <label class="field">
          <span>{t.adField}</span>
          <div class="plus-input">
            <span aria-hidden="true">+</span>
            <input
              inputMode="numeric"
              value={adInput === '' ? '' : String(adInput)}
              onInput={(e) => setAdInput(toInt(e.currentTarget.value))}
            />
          </div>
          <small>{t.adHint}</small>
        </label>
      </div>

      <fieldset class="mults">
        <legend>
          {showLabels ? t.multipliersMany : t.multipliers}
          {grail ? ` ${t.withGrail}` : ''}
        </legend>
        <label class="check-row">
          <input type="checkbox" checked={grail} onChange={(e) => setGrail(e.currentTarget.checked)} />
          <span>{t.grail}</span>
        </label>
        <small class={grailEmpty ? 'grail-hint' : ''}>{grailEmpty ? t.grailHint : t.multipliersHint}</small>
        {mults.map((m, i) => (
          <div class={`mult-row ${showLabels ? '' : 'single'}`} key={i}>
            <span class="times" aria-hidden="true">×</span>
            <input
              aria-label={`${t.multipliers} ${i + 1}`}
              inputMode="numeric"
              class="mult-value"
              value={m.value === '' ? '' : String(m.value)}
              onInput={(e) => setMult(i, { value: toInt(e.currentTarget.value) })}
            />
            {showLabels && (
              <input
                aria-label={t.multiplierLabel}
                class="mult-label"
                placeholder={t.multiplierLabelHint}
                value={m.label}
                onInput={(e) => setMult(i, { label: e.currentTarget.value })}
              />
            )}
            {showLabels && (
              <button class="ghost" onClick={() => setMults(mults.filter((_, j) => j !== i))}>
                {t.remove}
              </button>
            )}
          </div>
        ))}
        <button class="ghost add" onClick={() => setMults([...mults, { value: '', label: '' }])}>
          + {t.addMultiplier}
        </button>
      </fieldset>

      {lastPlayed && (
        <p class="note ok played">
          {t.playedAdded(fmt(lastPlayed.amount))}{' '}
          <button class="link" onClick={undoPlayed}>
            {t.undo}
          </button>
        </p>
      )}
      <Plans result={result} onSolve={onSolve} onPlayed={markPlayed} />
    </section>
  );
}

type Played = Plan['games'][number];
/** Merge back-to-back identical games so "Игры 1–6, каждая" shows once. */
function groupGames(games: Played[]): Array<{ g: Played; from: number; count: number }> {
  const out: Array<{ g: Played; from: number; count: number }> = [];
  games.forEach((g, i) => {
    const last = out[out.length - 1];
    if (last && last.g.boardPoints === g.boardPoints && last.g.multiplier === g.multiplier && last.g.label === g.label) last.count++;
    else out.push({ g, from: i + 1, count: 1 });
  });
  return out;
}

function Plans({
  result,
  onSolve,
  onPlayed,
}: {
  result: ReturnType<typeof planSafe> | null;
  onSolve: (n: number) => void;
  onPlayed: (amount: number) => void;
}) {
  if (!result) return <p class="note">{t.statusEmpty}</p>;
  if (result.status === 'done') return <p class="note ok">{t.statusDone}</p>;
  if (result.status === 'over') return <p class="note bad">{t.statusOver(fmt(-result.remaining))}</p>;

  return (
    <div class="plans">
      <p class="remaining">{t.remaining(fmt(result.remaining))}</p>
      {result.status === 'none' && <p class="note bad">{t.statusNone}</p>}
      {result.plans.map((p, i) => (
        <article class={`plan ${i === 0 ? 'best' : ''}`} key={i}>
          {groupGames(p.games).map(({ g, from, count }) => (
            <div class="game" key={from}>
              <div class="game-meta">
                <span>
                  {count > 1
                    ? t.games(from, from + count - 1)
                    : p.games.length > 1
                      ? t.game(from)
                      : g.label || t.game(1)}
                </span>
                <span>
                  <span class={`ad-pill ${g.withAd ? 'on' : 'off'}`}>{g.withAd ? t.withAd : t.noAd}</span> ×{fmt(g.multiplier)}
                  {p.games.length > 1 && g.label ? `, ${g.label}` : ''}
                </span>
              </div>
              <div class="game-target">
                <span class="verb">{t.score}</span>
                <NumberTiles value={g.boardPoints} size={i === 0 ? 'big' : 'mid'} />
                <span class="verb">{t.points}</span>
              </div>
              <div class="game-actions">
                <button class="solve" onClick={() => onSolve(g.boardPoints)}>
                  {t.solveOnBoard}
                </button>
                <button class="played" onClick={() => onPlayed(g.boardPoints * g.multiplier)}>
                  ✓ {t.played}
                </button>
              </div>
            </div>
          ))}
          <div class="plan-foot">
            {p.needsBonus && <span class="tag bonus">{t.needsBonus}</span>}
            {p.hard && <span class="tag warn">{t.hard}</span>}
            <span class="check">
              {t.checked(
                groupGames(p.games)
                  .map(({ g, count }) => `${count > 1 ? `${count}×(` : ''}${g.boardPoints}×${fmt(g.multiplier)}${count > 1 ? ')' : ''}`)
                  .join(' + ') + ` = ${fmt(p.total)}`,
              )}
            </span>
          </div>
        </article>
      ))}
    </div>
  );
}
