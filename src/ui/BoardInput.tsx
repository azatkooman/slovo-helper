import { useRef } from 'preact/hooks';
import { CELLS, type Board, type Bonus } from '../game/scoring';
import { applyTileInput } from '../game/boardEntry';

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
                const r = applyTileInput(board.letters, i, e.currentTarget.value);
                e.currentTarget.value = r.letters[i].toUpperCase();
                setBoard({ ...board, letters: r.letters });
                if (r.next !== null) focus(r.next);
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
