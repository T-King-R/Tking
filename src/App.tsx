import { useEffect, useState } from 'react';
import { initVocab } from './db';
import Today from './pages/Today';
import Practice from './pages/Practice';
import Stats from './pages/Stats';
import Vocabulary from './pages/Vocabulary';

type Tab = 'today' | 'practice' | 'stats' | 'vocab';

const TABS: { key: Tab; icon: string; label: string }[] = [
  { key: 'today', icon: '📚', label: '今日' },
  { key: 'practice', icon: '✏️', label: '刷题' },
  { key: 'stats', icon: '📊', label: '统计' },
  { key: 'vocab', icon: '⭐', label: '生词本' },
];

export default function App() {
  const [tab, setTab] = useState<Tab>('today');
  const [ready, setReady] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    initVocab()
      .then(() => setReady(true))
      .catch((e) => setError(String(e)));
  }, []);

  if (error) {
    return <div className="page"><div className="card"><h1 className="h1">启动失败</h1><p className="muted">{error}</p></div></div>;
  }
  if (!ready) {
    return (
      <div className="page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }}>
        <div style={{ fontSize: 46 }}>📚</div>
        <div className="h1" style={{ marginTop: 12 }}>CET词侠</div>
        <div className="muted">正在加载词库…</div>
      </div>
    );
  }

  const go = (t: Tab) => {
    setTab(t);
    setRefreshKey((k) => k + 1); // 切页触发刷新统计
  };

  return (
    <div className="app">
      <div className="page">
        {tab === 'today' && <Today key={refreshKey} onGoPractice={() => go('practice')} />}
        {tab === 'practice' && <Practice key={refreshKey} />}
        {tab === 'stats' && <Stats key={refreshKey} />}
        {tab === 'vocab' && <Vocabulary key={refreshKey} />}
      </div>
      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.key} className={tab === t.key ? 'active' : ''} onClick={() => go(t.key)}>
            <span className="ico">{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
