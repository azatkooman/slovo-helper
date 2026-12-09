import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { emptyBoard, type Board } from '../game/scoring';
import { parseQuickEntry, quickEntryText } from '../game/boardEntry';
import type { ExactResult, WordSet } from '../solver/exactSets';
import type { SolveRequest, SolveResponse } from '../solver/worker';
import { useStored } from '../lib/storage';
import { t } from '../i18n/ru';
import { BoardInput } from './BoardInput';
import { NumberTiles } from './NumberTiles';

const DICT_URL = new URL(`${import.meta.env.BASE_URL}dict/ru.txt`, document.baseURI).href;

type State =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'done'; found: number; result: ExactResult }
  | { kind: 'error' };

export function BoardTab({ target, setTarget }: { target: number | ''; setTarget: (n: number | '') => void }) {
  const [board, setBoard] = useStored<Board>('board', emptyBoard());
  const [rejected, setRejected] = useStored<string[]>('rejected', []);
  const [bonusMode, setBonusMode] = useState(false);
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [open, setOpen] = useState(0);
  const [shownWord, setShownWord] = useState(0);

  const worker = useRef<Worker | null>(null);
  const reqId = useRef(0);

  useEffect(() => {
    const w = new Worker(new URL('../solver/worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<SolveResponse>) => {
      if (e.data.id !== reqId.current) return; // an older request
      if (e.data.type === 'error') setState({ kind: 'error' });
      else setState({ kind: 'done', found: e.data.found, result: e.data.result });
    };
    worker.current = w;
    return () => w.terminate();
  }, []);

  const missing = board.letters.filter((l) => !l).length;

  useEffect(() => {
    if (missing > 0 || target === '' || target < 1) {
      setState({ kind: 'idle' });
      return;
    }
    const id = ++reqId.current;
    setState({ kind: 'busy' });
    const timer = setTimeout(() => {
      const req: SolveRequest = { type: 'solve', id, dictUrl: DICT_URL, board, target, rejected };
      worker.current?.postMessage(req);
    }, 150);
    setOpen(0);
    setShownWord(0);
    return () => clearTimeout(timer);
  }, [JSON.stringify(board), target, rejected.length]);

  const sets = state.kind === 'done' ? state.result.sets : [];
  const highlight = useMemo(() => {
    // One word at a time, so a tile shared by two words never hides a path.
    const pick = sets[open]?.picks[shownWord];
    if (!pick) return undefined;
    const m = new Map<number, { order: number; color: number }>();
    pick.path.forEach((tile, k) => m.set(tile, { order: k + 1, color: shownWord % 5 }));
    return m;
  }, [sets, open, shownWord]);

  return (
    <section>
      <h1>{t.boardTitle}</h1>
      <p class="lead">{bonusMode ? t.bonusModeHint : t.boardHint}</p>

      <div class="board-tools">
        <div class="seg" role="group">
          <button class={!bonusMode ? 'on' : ''} onClick={() => setBonusMode(false)}>
            {t.lettersMode}
          </button>
          <button class={bonusMode ? 'on' : ''} onClick={() => setBonusMode(true)}>
            {t.bonusMode}
          </button>
        </div>
        <label class="field inline">
          <span>{t.target}</span>
          <input
            inputMode="numeric"
            value={target === '' ? '' : String(target)}
            onInput={(e) => {
              const d = e.currentTarget.value.replace(/\D/g, '');
              setTarget(d === '' ? '' : Number(d));
            }}
          />
        </label>
      </div>

      {!bonusMode && (
        <label class="field quick">
          <span>{t.quickEntry}</span>
          <input
            autoComplete="off"
            autoCorrect="off"
            spellcheck={false}
            placeholder={t.quickEntryHint}
            value={quickEntryText(board.letters)}
            onInput={(e) => setBoard({ ...board, letters: parseQuickEntry(e.currentTarget.value) })}
          />
        </label>
      )}

      <BoardInput board={board} setBoard={setBoard} bonusMode={bonusMode} highlight={highlight} />

      <div class="board-foot">
        <button class="ghost" onClick={() => setBoard(emptyBoard())}>
          {t.clear}
        </button>
        {rejected.length > 0 && (
          <span class="muted">
            {t.rejectedCount(rejected.length)}{' '}
            <button class="link" onClick={() => setRejected([])}>
              {t.restoreRejected}
            </button>
          </span>
        )}
      </div>

      <p class="note warn-line">{t.boosterWarning}</p>

      <Results
        state={state}
        missing={missing}
        target={target}
        open={open}
        setOpen={(i) => {
          setOpen(i);
          setShownWord(0);
        }}
        shownWord={shownWord}
        setShownWord={setShownWord}
        onReject={(w) => setRejected([...rejected, w])}
      />
    </section>
  );
}

function Results({
  state,
  missing,
  target,
  open,
  setOpen,
  shownWord,
  setShownWord,
  onReject,
}: {
  state: State;
  missing: number;
  target: number | '';
  open: number;
  setOpen: (i: number) => void;
  shownWord: number;
  setShownWord: (i: number) => void;
  onReject: (w: string) => void;
}) {
  if (missing > 0) return <p class="note">{t.fillBoard(missing)}</p>;
  if (target === '' || target < 1) return <p class="note">{t.enterTarget}</p>;
  if (state.kind === 'error') return <p class="note bad">{t.dictError}</p>;
  if (state.kind !== 'done') return <p class="note">{t.loadingDict}</p>;

  const { found, result } = state;
  return (
    <div class="results">
      <p class="muted">{t.foundWords(found)}</p>
      {result.sets.length === 0 && (
        <p class="note bad">
          {t.noSet} {t.nearest(result.below, result.above)}
        </p>
      )}
      {result.sets.map((s, i) => (
        <SetCard
          key={i}
          set={s}
          open={i === open}
          onOpen={() => setOpen(i)}
          shownWord={shownWord}
          onShowWord={setShownWord}
          onReject={onReject}
        />
      ))}
    </div>
  );
}

function SetCard({
  set,
  open,
  onOpen,
  shownWord,
  onShowWord,
  onReject,
}: {
  set: WordSet;
  open: boolean;
  onOpen: () => void;
  shownWord: number;
  onShowWord: (i: number) => void;
  onReject: (w: string) => void;
}) {
  return (
    <article class={`wordset ${open ? 'open' : ''}`}>
      <button class="wordset-head" onClick={onOpen} aria-expanded={open}>
        <span class="words">
          {set.picks.map((p, i) => (
            <span class={`w c${i % 5}`} key={p.word}>
              {p.word}
              <sub>{p.score}</sub>
            </span>
          ))}
        </span>
        <NumberTiles value={set.total} size="small" />
      </button>
      {open && (
        <ul class="picks" aria-label={t.showPathHint}>
          {set.picks.map((p, i) => (
            <li key={p.word} class={i === shownWord ? 'shown' : ''}>
              <button class="show-path" aria-pressed={i === shownWord} onClick={() => onShowWord(i)}>
                <span class={`dot c${i % 5}`} aria-hidden="true" />
                <b>{p.word}</b> {p.score}
              </button>
              {p.usesBonus && <span class="tag bonus">{t.usesBonus}</span>}
              <button class="link" onClick={() => onReject(p.word)}>
                {t.notAccepted}
              </button>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
