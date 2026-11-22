import { describe, it, expect } from 'vitest';
import { INTERVALS, newProgress, review, isDue, MASTERED_STAGE, pickNewWords } from '../srs';
import { buildQuestion, judgeChoice, judgeSpell, normalizeSpell, meaningText } from '../quiz';
import { shanghaiDate, computeStats } from '../stats';
import type { Word, Progress, QuizLog, StudyDay } from '../../types';

const w = (id: number, word: string, freq = id, level: 4 | 6 = 4): Word => ({
  id, word, phonetic: '/tɛst/', level, freq, cefr: 'B1', tags: [],
  senses: [{ pos: 'n.', meaning: `测试${id}` }],
  examples: [{ en: `This is ${word}.`, zh: `这是${word}。` }],
});

describe('SRS 艾宾浩斯调度', () => {
  it('间隔表长度与阶段一致', () => {
    expect(INTERVALS).toHaveLength(MASTERED_STAGE + 1);
  });

  it('新词 nextReviewAt 为当前，立即可学', () => {
    const p = newProgress(1, 1000);
    expect(isDue(p, 1000)).toBe(true);
    expect(p.stage).toBe(0);
  });

  it('答对推进阶段，答错回退到 stage1', () => {
    const p = newProgress(1, 0);
    const p1 = review(p, true, 1000);
    expect(p1.stage).toBe(1);
    expect(p1.correct).toBe(1);
    expect(p1.nextReviewAt).toBe(1000 + INTERVALS[1]);

    const p2 = review(p1, false, 2000);
    expect(p2.stage).toBe(1);
    expect(p2.wrong).toBe(1);
    expect(p2.stage).toBeLessThan(p1.stage + 1);
  });

  it('达到最高阶段标记已掌握', () => {
    let p = newProgress(1, 0);
    for (let i = 0; i < 8; i++) p = review(p, true, 1000 * i);
    expect(p.stage).toBe(MASTERED_STAGE);
    expect(p.mastered).toBe(true);
  });

  it('挑新词按词频从小到大', () => {
    const words = [w(1, 'a', 100), w(2, 'b', 10), w(3, 'c', 50)];
    const picked = pickNewWords(words, new Map(), 2);
    expect(picked.map((x) => x.id)).toEqual([2, 3]);
  });
});

describe('出题与判分', () => {
  const pool = [w(1, 'abandon'), w(2, 'ability'), w(3, 'able'), w(4, 'about'), w(5, 'above')];

  it('选择题包含答案且答案索引正确', () => {
    const q = buildQuestion(pool[0], pool, 'choice-en');
    expect(q.options).toHaveLength(4);
    expect(q.options[q.answerIndex]).toBe('abandon');
    expect(judgeChoice(q, q.answerIndex)).toBe(true);
    expect(judgeChoice(q, (q.answerIndex + 1) % 4)).toBe(false);
  });

  it('拼写归一化忽略大小写/连字符/空格', () => {
    expect(normalizeSpell('  Well-Being ')).toBe('wellbeing');
    const q = buildQuestion(pool[0], pool, 'spell');
    expect(judgeSpell(q, 'ABANDON')).toBe(true);
    expect(judgeSpell(q, 'abandn')).toBe(false);
  });

  it('释义文本含词性与中文', () => {
    expect(meaningText(pool[0])).toContain('n.');
    expect(meaningText(pool[0])).toContain('测试1');
  });
});

describe('统计', () => {
  it('上海时区日期格式正确', () => {
    expect(shanghaiDate(Date.parse('2026-11-22T10:00:00Z'))).toBe('2026-11-22');
  });

  it('正确率与掌握数计算正确', () => {
    const now = Date.parse('2026-11-22T12:00:00Z');
    const p: Progress[] = [
      { ...newProgress(1, now), stage: 7, mastered: true },
      { ...newProgress(2, now), nextReviewAt: now - 1 },
    ];
    const logs: QuizLog[] = [
      { ts: now, wordId: 1, type: 'choice-en', correct: true },
      { ts: now, wordId: 2, type: 'spell', correct: false },
    ];
    const days: StudyDay[] = [{ date: shanghaiDate(now), newCount: 5, reviewCount: 3, quizCount: 2, quizCorrect: 1 }];
    const s = computeStats(5000, p, logs, days, now);
    expect(s.totalWords).toBe(5000);
    expect(s.mastered).toBe(1);
    expect(s.due).toBe(1);
    expect(s.streak).toBe(1);
    expect(s.todayAccuracy).toBe(50);
  });
});
