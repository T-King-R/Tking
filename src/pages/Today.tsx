import { useEffect, useState } from 'react';
import type { Word } from '../types';
import {
  getAllWords, getAllProgress, getSettings, saveProgress, getStudyDay, saveStudyDay, saveFavorite, getFavorites,
} from '../db';
import { newProgress, review, pickDueWords, pickNewWords } from '../lib/srs';
import { shanghaiDate } from '../lib/stats';
import WordCard from '../components/WordCard';

interface Props { onGoPractice: () => void }

export default function Today({ onGoPractice }: Props) {
  const [words, setWords] = useState<Word[]>([]);
  const [queue, setQueue] = useState<Word[]>([]);
  const [idx, setIdx] = useState(0);
  const [settings, setSettings] = useState({ dailyNew: 20, dailyReview: 50 });
  const [stats, setStats] = useState({ due: 0, todayNew: 0, todayReview: 0 });
  const [mode, setMode] = useState<'due' | 'new' | null>(null);
  const [toast, setToast] = useState('');

  const load = async () => {
    const [ws, ps, s] = await Promise.all([getAllWords(), getAllProgress(), getSettings()]);
    setWords(ws);
    setSettings(s);
    const pmap = new Map(ps.map((p) => [p.wordId, p]));
    const due = pickDueWords(ws, pmap, 9999);
    const fresh = pickNewWords(ws, pmap, s.dailyNew);
    const day = await getStudyDay(shanghaiDate());
    setStats({ due: due.length, todayNew: day?.newCount ?? 0, todayReview: day?.reviewCount ?? 0 });
  };

  useEffect(() => { load(); }, []);

  const start = async (m: 'due' | 'new') => {
    const ws = await getAllWords();
    const ps = await getAllProgress();
    const pmap = new Map(ps.map((p) => [p.wordId, p]));
    let list: Word[];
    if (m === 'due') {
      list = pickDueWords(ws, pmap, settings.dailyReview);
    } else {
      list = pickNewWords(ws, pmap, settings.dailyNew);
      // 新词首次进入也建立进度记录
      for (const w of list) await saveProgress(newProgress(w.id));
    }
    setQueue(list);
    setIdx(0);
    setMode(list.length ? m : null);
    if (!list.length) showToast(m === 'due' ? '暂时没有到期的复习词 🎉' : '新词已全部学完 🎉');
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 1800);
  };

  const answer = async (known: boolean) => {
    const w = queue[idx];
    if (!w) return;
    const ps = await getAllProgress();
    const pmap = new Map(ps.map((p) => [p.wordId, p]));
    const cur = pmap.get(w.id) || newProgress(w.id);
    await saveProgress(review(cur, known));
    if (!known) {
      const favs = await getFavorites();
      const f = favs.find((x) => x.wordId === w.id);
      await saveFavorite({
        wordId: w.id,
        groupId: f?.groupId ?? 'default',
        createdAt: f?.createdAt ?? Date.now(),
        note: f?.note ?? '',
        wrong: true,
        manual: f?.manual ?? false,
      });
    }
    const day = await getStudyDay(shanghaiDate());
    const d = day || { date: shanghaiDate(), newCount: 0, reviewCount: 0, quizCount: 0, quizCorrect: 0 };
    if (mode === 'new') d.newCount++; else d.reviewCount++;
    await saveStudyDay(d);

    if (idx + 1 < queue.length) {
      setIdx(idx + 1);
    } else {
      setMode(null);
      setQueue([]);
      showToast('本轮完成！👍');
      load();
    }
  };

  const current = queue[idx];

  if (mode && current) {
    return (
      <div>
        <div className="row-between mb8">
          <button className="btn btn-ghost" onClick={() => { setMode(null); setQueue([]); load(); }}>← 返回</button>
          <span className="muted">{idx + 1} / {queue.length}</span>
        </div>
        <div className="progress-bar mb8"><div style={{ width: `${((idx + 1) / queue.length) * 100}%` }} /></div>
        <WordCard word={current} key={current.id} onKnown={answer} />
      </div>
    );
  }

  return (
    <div>
      <h1 className="h1">CET词侠 📚</h1>
      <p className="sub">四六级词汇 · 离线学习 · 艾宾浩斯记忆</p>

      <div className="card">
        <div className="row-between">
          <div>
            <div className="stat-num">{stats.due}</div>
            <div className="stat-label">待复习词</div>
          </div>
          <button className="btn btn-primary" onClick={() => start('due')} disabled={!stats.due}>开始复习 →</button>
        </div>
        <div className="progress-bar mt8">
          <div style={{ width: `${Math.min(100, (stats.todayReview / settings.dailyReview) * 100)}%` }} />
        </div>
        <div className="muted">今日复习 {stats.todayReview} / {settings.dailyReview}</div>
      </div>

      <div className="card">
        <div className="row-between">
          <div>
            <div className="stat-num" style={{ color: 'var(--success)' }}>{words.length > 0 ? '∞' : 0}</div>
            <div className="stat-label">可学新词</div>
          </div>
          <button className="btn btn-success" onClick={() => start('new')}>学习新词 →</button>
        </div>
        <div className="progress-bar mt8">
          <div style={{ width: `${Math.min(100, (stats.todayNew / settings.dailyNew) * 100)}%`, background: 'var(--success)' }} />
        </div>
        <div className="muted">今日新词 {stats.todayNew} / {settings.dailyNew}</div>
      </div>

      <div className="card">
        <h3 style={{ margin: '0 0 8px' }}>今日已学 {stats.todayNew + stats.todayReview} 词</h3>
        <p className="muted" style={{ margin: 0 }}>每天一点，积少成多。学完去刷题巩固一下吧。</p>
        <button className="btn btn-ghost btn-block mt16" onClick={onGoPractice}>✏️ 去刷题测试</button>
      </div>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
