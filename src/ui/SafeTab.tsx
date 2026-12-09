import { useMemo } from 'preact/hooks';
import { adBonusForClanLevel } from '../game/adBonus';
import { planSafe, type Multiplier } from '../safe/planner';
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
  const [clanLevel, setClanLevel] = useStored<number | ''>('clanLevel', '');
  const [mults, setMults] = useStored<Array<{ value: number | ''; label: string }>>('multipliers', [
    { value: '', label: '' },
  ]);
  // Names only matter when there is more than one multiplier to tell apart.
  const showLabels = mults.length > 1;

  const adBonus = clanLevel === '' || clanLevel <= 0 ? 0 : adBonusForClanLevel(clanLevel);
  const valid: Multiplier[] = mults
    .filter((m) => m.value !== '' && m.value > 0)
    .map((m) => ({ value: m.value as number, label: showLabels ? m.label.trim() : '' }));

  const result = useMemo(() => {
    if (code === '' || valid.length === 0) return null;
    return planSafe({ target: code, gained: gained === '' ? 0 : gained, multipliers: valid, adBonus });
  }, [code, gained, JSON.stringify(valid), adBonus]);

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
            onInput={(e) => setGained(toInt(e.currentTarget.value))}
          />
          <small>{t.gainedHint}</small>
        </label>
        <label class="field">
          <span>{t.clanLevel}</span>
          <input
            inputMode="numeric"
            value={clanLevel === '' ? '' : String(clanLevel)}
            onInput={(e) => setClanLevel(toInt(e.currentTarget.value))}
          />
          {adBonus > 0 && <small>{t.adBonus(adBonus)}</small>}
        </label>
      </div>

      <fieldset class="mults">
        <legend>{showLabels ? t.multipliersMany : t.multipliers}</legend>
        <small>{t.multipliersHint}</small>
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

      <Plans result={result} onSolve={onSolve} />
    </section>
  );
}

function Plans({ result, onSolve }: { result: ReturnType<typeof planSafe> | null; onSolve: (n: number) => void }) {
  if (!result) return <p class="note">{t.statusEmpty}</p>;
  if (result.status === 'done') return <p class="note ok">{t.statusDone}</p>;
  if (result.status === 'over') return <p class="note bad">{t.statusOver(fmt(-result.remaining))}</p>;

  return (
    <div class="plans">
      <p class="remaining">{t.remaining(fmt(result.remaining))}</p>
      {result.status === 'none' && <p class="note bad">{t.statusNone}</p>}
      {result.plans.map((p, i) => (
        <article class={`plan ${i === 0 ? 'best' : ''}`} key={i}>
          {p.games.map((g, gi) => (
            <div class="game" key={gi}>
              <div class="game-meta">
                <span>{p.games.length > 1 ? t.game(gi + 1) : g.label || t.game(1)}</span>
                <span class={g.withAd ? 'ad' : ''}>
                  {g.withAd ? t.withAd : t.noAd} ×{fmt(g.multiplier)}
                  {p.games.length > 1 && g.label ? `, ${g.label}` : ''}
                </span>
              </div>
              <div class="game-target">
                <span class="verb">{t.score}</span>
                <NumberTiles value={g.boardPoints} size={i === 0 ? 'big' : 'mid'} />
                <span class="verb">{t.points}</span>
                <button class="solve" onClick={() => onSolve(g.boardPoints)}>
                  {t.solveOnBoard}
                </button>
              </div>
            </div>
          ))}
          <div class="plan-foot">
            {p.needsBonus && <span class="tag bonus">{t.needsBonus}</span>}
            {p.hard && <span class="tag warn">{t.hard}</span>}
            <span class="check">
              {t.checked(p.games.map((g) => `${g.boardPoints}×${fmt(g.multiplier)}`).join(' + ') + ` = ${fmt(p.total)}`)}
            </span>
          </div>
        </article>
      ))}
    </div>
  );
}
