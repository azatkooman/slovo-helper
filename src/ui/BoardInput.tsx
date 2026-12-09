import { useRef } from 'preact/hooks';
import { CELLS, normalizeLetter, type Board, type Bonus } from '../game/scoring';

const CYCLE: Bonus[] = [null, 'L2', 'L3', 'W2', 'W3'];
export const BONUS_LABEL: Record<string, string> = { L2: '×2', L3: '×3', W2: 'с2', W3: 'с3' };

export function BoardInput({
  board,
  setBoard,
  bonusMode,
  highlight,
}: {
  board: Board;
  setBoard: (b: Board) => void;
  bonusMode: boolean;
  /** tile index -> order number inside the highlighted word set */
  highlight?: Map<number, { order: number; color: number }>;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const focus = (i: number) => {
    const el = refs.current[Math.max(0, Math.min(CELLS - 1, i))];
    el?.focus();
    el?.select();
  };

  const setLetter = (i: number, letter: string) => {
    const letters = [...board.letters];
    letters[i] = letter;
    setBoard({ ...board, letters });
  };

  const cycleBonus = (i: number) => {
    const bonuses = [...board.bonuses];
    bonuses[i] = CYCLE[(CYCLE.indexOf(bonuses[i]) + 1) % CYCLE.length];
    setBoard({ ...board, bonuses });
  };

  return (
    <div class={`board ${bonusMode ? 'bonus-mode' : ''}`} role="grid" aria-label="Доска 5 на 5">
      {board.letters.map((letter, i) => {
        const b = board.bonuses[i];
        const h = highlight?.get(i);
        return (
          <div class={`cell ${b ? `has-${b}` : ''} ${h ? `hl c${h.color}` : ''}`} key={i}>
            <input
              ref={(el) => { refs.current[i] = el; }}
              value={letter.toUpperCase()}
              readOnly={bonusMode}
              inputMode={bonusMode ? 'none' : 'text'}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="characters"
              spellcheck={false}
              aria-label={`Клетка ${Math.floor(i / 5) + 1}-${(i % 5) + 1}`}
              onClick={() => bonusMode && cycleBonus(i)}
              onFocus={(e) => !bonusMode && e.currentTarget.select()}
              onInput={(e) => {
                const raw = e.currentTarget.value;
                let typed = [...raw].map(normalizeLetter).filter(Boolean);
                // Old letter still there (not replaced): keep only the new ones.
                if (typed.length > 1 && typed[0] === letter) typed = typed.slice(1);
                if (typed.length <= 1) {
                  const ch = typed[0] ?? '';
                  setLetter(i, ch);
                  e.currentTarget.value = ch.toUpperCase();
                  if (ch) focus(i + 1);
                  return;
                }
                // Several letters at once (paste or fast typing): fill forward.
                const letters = [...board.letters];
                typed.slice(0, CELLS - i).forEach((ch, k) => (letters[i + k] = ch));
                setBoard({ ...board, letters });
                focus(Math.min(CELLS - 1, i + typed.length));
              }}
              onKeyDown={(e) => {
                if (bonusMode) return;
                if (e.key === 'Backspace' && !letter) {
                  e.preventDefault();
                  if (i > 0) {
                    setLetter(i - 1, '');
                    focus(i - 1);
                  }
                } else if (e.key === 'ArrowRight') focus(i + 1);
                else if (e.key === 'ArrowLeft') focus(i - 1);
                else if (e.key === 'ArrowDown') focus(i + 5);
                else if (e.key === 'ArrowUp') focus(i - 5);
              }}
            />
            {b && <span class="badge">{BONUS_LABEL[b]}</span>}
            {h && <span class="order">{h.order}</span>}
          </div>
        );
      })}
    </div>
  );
}
