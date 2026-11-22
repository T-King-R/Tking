import { useEffect, useState } from 'react';
import {
  getAllWords, getAllProgress, getAllQuizLogs, getAllStudyDays, getSettings, saveSettings,
} from '../db';
import { computeStats, type Stats as StatsType } from '../lib/stats';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

export default function Stats() {
  const [stats, setStats] = useState<StatsType | null>(null);
  const [settings, setSettings] = useState({ dailyNew: 20, dailyReview: 50, ttsRate: 0.85, level: 0 as 0 | 4 | 6 });
  const [showSettings, setShowSettings] = useState(false);
  const [about, setAbout] = useState(false);

  useEffect(() => {
    Promise.all([getAllWords(), getAllProgress(), getAllQuizLogs(), getAllStudyDays(), getSettings()])
      .then(([ws, ps, logs, days, s]) => {
        setStats(computeStats(ws.length, ps, logs, days));
        setSettings(s);
      });
  }, []);

  const updateSetting = async (key: 'dailyNew' | 'dailyReview', val: number) => {
    const next = { ...settings, [key]: val };
    setSettings(next);
    await saveSettings(next);
  };

  if (!stats) return <div className="page"><div className="muted">加载中…</div></div>;

  const learnedPct = stats.totalWords ? Math.round((stats.learned / stats.totalWords) * 100) : 0;

  return (
    <div>
      <h1 className="h1">学习统计 📊</h1>
      <p className="sub">坚持的每一天都算数</p>

      <div className="grid2">
        <div className="card" style={{ textAlign: 'center' }}>
          <div className="stat-num">{stats.streak}</div>
          <div className="stat-label">连续打卡（天）</div>
        </div>
        <div className="card" style={{ textAlign: 'center' }}>
          <div className="stat-num">{stats.todayAccuracy}%</div>
          <div className="stat-label">今日正确率</div>
        </div>
        <div className="card" style={{ textAlign: 'center' }}>
          <div className="stat-num" style={{ color: 'var(--success)' }}>{stats.mastered}</div>
          <div className="stat-label">已掌握词</div>
        </div>
        <div className="card" style={{ textAlign: 'center' }}>
          <div className="stat-num" style={{ color: 'var(--warn)' }}>{stats.due}</div>
          <div className="stat-label">待复习词</div>
        </div>
      </div>

      <div className="card">
        <div className="row-between">
          <h3 style={{ margin: 0 }}>学习进度</h3>
          <span className="muted">{stats.learned} / {stats.totalWords}（{learnedPct}%）</span>
        </div>
        <div className="progress-bar mt8"><div style={{ width: `${learnedPct}%` }} /></div>
        <div className="muted mt8">今日新词 {stats.todayNew} · 复习 {stats.todayReview} · 答题 {stats.todayQuiz}</div>
      </div>

      <div className="card">
        <h3 style={{ margin: '0 0 12px' }}>近 14 天正确率</h3>
        <div style={{ height: 200 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={stats.accuracySeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} unit="%" width={38} />
              <Tooltip formatter={(v) => [`${v}%`, '正确率']} />
              <Line type="monotone" dataKey="accuracy" stroke="#4f46e5" strokeWidth={2} dot={{ r: 2 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card">
        <button className="btn btn-ghost btn-block" onClick={() => setShowSettings(!showSettings)}>
          ⚙️ 学习设置 {showSettings ? '▲' : '▼'}
        </button>
        {showSettings && (
          <div className="mt16">
            <div className="row-between">
              <span>每日新词目标</span>
              <div>
                <button className="icon-btn" style={{ width: 30, height: 30 }} onClick={() => updateSetting('dailyNew', Math.max(5, settings.dailyNew - 5))}>−</button>
                <strong style={{ margin: '0 12px' }}>{settings.dailyNew}</strong>
                <button className="icon-btn" style={{ width: 30, height: 30 }} onClick={() => updateSetting('dailyNew', Math.min(200, settings.dailyNew + 5))}>+</button>
              </div>
            </div>
            <div className="row-between mt16">
              <span>每日复习上限</span>
              <div>
                <button className="icon-btn" style={{ width: 30, height: 30 }} onClick={() => updateSetting('dailyReview', Math.max(10, settings.dailyReview - 10))}>−</button>
                <strong style={{ margin: '0 12px' }}>{settings.dailyReview}</strong>
                <button className="icon-btn" style={{ width: 30, height: 30 }} onClick={() => updateSetting('dailyReview', Math.min(300, settings.dailyReview + 10))}>+</button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="card">
        <button className="btn btn-ghost btn-block" onClick={() => setAbout(!about)}>ℹ️ 关于 / 词库来源 {about ? '▲' : '▼'}</button>
        {about && (
          <div className="mt8 muted">
            <p><strong>CET词侠</strong> — 四六级离线单词学习 APP</p>
            <p>词库来源：<a href="https://github.com/exam-data/CETVocabulary" target="_blank">exam-data/CETVocabulary</a></p>
            <p>许可：CC BY-NC-SA 4.0（署名-非商业性使用-相同方式共享）</p>
            <p>词库共约 5278 词，含音标、词性、释义与例句。仅用于个人学习。</p>
            <p>发音：高频词内置音频 + 系统 TTS 兜底。</p>
          </div>
        )}
      </div>
    </div>
  );
}
