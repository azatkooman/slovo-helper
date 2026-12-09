import { useStored } from '../lib/storage';
import { t } from '../i18n/ru';
import { SafeTab } from './SafeTab';
import { BoardTab } from './BoardTab';

type Tab = 'safe' | 'board';

export function App() {
  const [tab, setTab] = useStored<Tab>('tab', 'safe');
  const [target, setTarget] = useStored<number | ''>('boardTarget', '');

  return (
    <div class="app">
      <main class="screen">
        {tab === 'safe' ? (
          <SafeTab
            onSolve={(points) => {
              setTarget(points);
              setTab('board');
              window.scrollTo(0, 0);
            }}
          />
        ) : (
          <BoardTab target={target} setTarget={setTarget} />
        )}
      </main>
      <nav class="tabbar" aria-label="Разделы">
        <button class={tab === 'safe' ? 'on' : ''} aria-current={tab === 'safe'} onClick={() => setTab('safe')}>
          <SafeIcon />
          {t.tabSafe}
        </button>
        <button class={tab === 'board' ? 'on' : ''} aria-current={tab === 'board'} onClick={() => setTab('board')}>
          <GridIcon />
          {t.tabBoard}
        </button>
      </nav>
    </div>
  );
}

function SafeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2" />
      <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2" />
      <path d="M12 8v1.5M12 14.5V16M8 12h1.5M14.5 12H16" stroke="currentColor" stroke-width="2" />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      {[3, 10, 17].flatMap((y) =>
        [3, 10, 17].map((x) => <rect key={`${x}-${y}`} x={x} y={y} width="5" height="5" rx="1.2" fill="currentColor" />),
      )}
    </svg>
  );
}
