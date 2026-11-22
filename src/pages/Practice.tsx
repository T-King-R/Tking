import { useEffect, useState } from 'react';
import type { Word, QuizType } from '../types';
import {
  getAllWords, getAllProgress, saveProgress,
  addQuizLog, saveFavorite, getFavorites,
} from '../db';
import { buildQuestion, judgeChoice, judgeSpell, pickQuizWords, meaningText, type Question } from '../lib/quiz';
import { newProgress, review } from '../lib/srs';
import { shanghaiDate } from '../lib/stats';
import { getStudyDay, saveStudyDay } from '../db';
import { speak } from '../lib/tts';

const TYPE_LABEL: Record<QuizType, string> = {
  'choice-en': '选单词',
  'choice-zh': '选释义',
  spell: '拼写填空',
  listen: '听音辨词',
};

export default function Practice() {
  const [words, setWords] = useState<Word[]>([]);
  const [level, setLevel] = useState<4 | 6 | 0>(0);
  const [types, setTypes] = useState<QuizType[]>(['choice-zh']);
  const [count, setCount] = useState(10);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [idx, setIdx] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [spellInput, setSpellInput] = useState('');
  const [answered, setAnswered] = useState(false);
  const [correct, setCorrect] = useState(0);
  const [finished, setFinished] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => { getAllWords().then(setWords); }, []);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 1800); };

  const toggleType = (t: QuizType) => {
    setTypes((prev) => prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]);
  };

  const start = () => {
    if (!types.length) { showToast('至少选一种题型'); return; }
    const pool = pickQuizWords(words, count, level);
    if (!pool.length) { showToast('词库还没加载好'); return; }
    const qs = pool.map((w, i) => buildQuestion(w, words, types[i % types.length]));
    setQuestions(qs);
    setIdx(0); setCorrect(0); setAnswered(false);
    setChoice(null); setSpellInput(''); setFinished(false);
  };

  const submitChoice = async (i: number) => {
    if (answered) return;
    setChoice(i);
    await finalize(judgeChoice(questions[idx], i));
  };

  const submitSpell = async () => {
    if (answered || !spellInput.trim()) return;
    await finalize(judgeSpell(questions[idx], spellInput));
  };

  const finalize = async (ok: boolean) => {
    setAnswered(true);
    const q = questions[idx];
    if (ok) setCorrect((c) => c + 1);

    await addQuizLog({ ts: Date.now(), wordId: q.word.id, type: q.type, correct: ok });
    const ps = await getAllProgress();
    const pmap = new Map(ps.map((p) => [p.wordId, p]));
    const cur = pmap.get(q.word.id) || newProgress(q.word.id);
    await saveProgress(review(cur, ok));

    if (!ok) {
      const favs = await getFavorites();
      const f = favs.find((x) => x.wordId === q.word.id);
      await saveFavorite({
        wordId: q.word.id,
        groupId: f?.groupId ?? 'default',
        createdAt: f?.createdAt ?? Date.now(),
        note: f?.note ?? '',
        wrong: true,
        manual: f?.manual ?? false,
      });
    }

    const date = shanghaiDate();
    const d = (await getStudyDay(date)) || { date, newCount: 0, reviewCount: 0, quizCount: 0, quizCorrect: 0 };
    d.quizCount++;
    if (ok) d.quizCorrect++;
    await saveStudyDay(d);
  };

  const next = () => {
    if (idx + 1 < questions.length) {
      setIdx(idx + 1);
      setChoice(null); setSpellInput(''); setAnswered(false);
    } else {
      setFinished(true);
    }
  };

  // 配置页
  if (!questions.length || finished) {
    return (
      <div>
        <h1 className="h1">刷题测试 ✏️</h1>
        <p className="sub">多种题型巩固记忆，错题自动进生词本</p>

        {finished && (
          <div className="card center">
            <div style={{ fontSize: 50 }}>🎯</div>
            <div className="stat-num" style={{ fontSize: 40 }}>{correct} / {questions.length}</div>
            <div className="muted">正确率 {Math.round((correct / questions.length) * 100)}%</div>
            <button className="btn btn-primary btn-block mt16" onClick={() => setFinished(false)}>再来一组</button>
          </div>
        )}

        <div className="card">
          <h3 style={{ margin: '0 0 10px' }}>词库范围</h3>
          <div className="segmented">
            {([0, 4, 6] as const).map((lv) => (
              <button key={lv} className={level === lv ? 'active' : ''} onClick={() => setLevel(lv)}>
                {lv === 0 ? '全部' : `四级${lv === 4 ? '' : ''}`}{lv === 6 ? '六级' : ''}
              </button>
            ))}
          </div>

          <h3 style={{ margin: '16px 0 10px' }}>题型（可多选）</h3>
          <div>
            {(Object.keys(TYPE_LABEL) as QuizType[]).map((t) => (
              <button
                key={t}
                className={`chip ${types.includes(t) ? '' : ''}`}
                style={{
                  border: types.includes(t) ? '2px solid var(--primary)' : '2px solid var(--border)',
                  background: types.includes(t) ? 'var(--primary-light)' : '#fff',
                  color: types.includes(t) ? 'var(--primary)' : 'var(--muted)',
                  fontSize: 14, padding: '8px 14px', cursor: 'pointer',
                }}
                onClick={() => toggleType(t)}
              >{types.includes(t) ? '✓ ' : ''}{TYPE_LABEL[t]}</button>
            ))}
          </div>

          <h3 style={{ margin: '16px 0 10px' }}>题目数量：{count}</h3>
          <input
            type="range" min="5" max="50" step="5" value={count}
            onChange={(e) => setCount(Number(e.target.value))}
            style={{ width: '100%' }}
          />
          <div className="row-between muted"><span>5</span><span>50</span></div>

          <button className="btn btn-primary btn-block mt16" onClick={start}>开始刷题 →</button>
        </div>
        {toast && <div className="toast">{toast}</div>}
      </div>
    );
  }

  // 答题页
  const q = questions[idx];
  const isChoice = q.type !== 'spell';

  return (
    <div>
      <div className="row-between mb8">
        <button className="btn btn-ghost" onClick={() => { setQuestions([]); setFinished(false); }}>← 退出</button>
        <span className="muted">{idx + 1} / {questions.length} · ✅ {correct}</span>
      </div>
      <div className="progress-bar mb8"><div style={{ width: `${((idx + 1) / questions.length) * 100}%` }} /></div>

      <div className="card">
        <span className="chip">{TYPE_LABEL[q.type]}</span>
        <span className="chip g6">{q.word.level === 6 ? '六级' : '四级'}</span>

        {q.type === 'listen' ? (
          <div className="center mt16">
            <button className="icon-btn" style={{ width: 72, height: 72, fontSize: 32 }} onClick={() => speak(q.word.word)}>🔊</button>
            <div className="muted mt8">点击播放发音</div>
          </div>
        ) : (
          <div className="word-main mt16" style={{ fontSize: q.type === 'choice-zh' ? 30 : 18, lineHeight: 1.4 }}>
            {q.prompt}
          </div>
        )}

        {isChoice && (
          <div className="mt16">
            {q.options.map((opt, i) => {
              let cls = 'q-option';
              if (answered) {
                if (i === q.answerIndex) cls += ' correct';
                else if (i === choice) cls += ' wrong';
                cls += ' disabled';
              }
              return <button key={i} className={cls} onClick={() => submitChoice(i)}>{String.fromCharCode(65 + i)}. {opt}</button>;
            })}
          </div>
        )}

        {q.type === 'spell' && (
          <div className="mt16">
            <div className="chip">提示：{q.hint}</div>
            <input
              className="input mt8"
              value={spellInput}
              onChange={(e) => setSpellInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') submitSpell(); }}
              placeholder="输入单词拼写"
              disabled={answered}
              autoCapitalize="none"
              autoCorrect="off"
            />
            <button className="btn btn-primary btn-block mt16" onClick={submitSpell} disabled={answered || !spellInput.trim()}>提交答案</button>
          </div>
        )}

        {answered && (
          <>
            <div className={`explain ${choice === q.answerIndex || (q.type === 'spell' && judgeSpell(q, spellInput)) ? 'ok' : 'no'}`}>
              <strong>{choice === q.answerIndex || (q.type === 'spell' && judgeSpell(q, spellInput)) ? '✅ 正确！' : `❌ 正确答案：${q.answer}`}</strong>
              <div className="mt8">{meaningText(q.word)}</div>
              {q.word.examples[0] && <div className="muted mt8">{q.word.examples[0].en}<br />{q.word.examples[0].zh}</div>}
            </div>
            <button className="btn btn-primary btn-block" onClick={next}>
              {idx + 1 < questions.length ? '下一题 →' : '查看结果 →'}
            </button>
          </>
        )}
      </div>
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
