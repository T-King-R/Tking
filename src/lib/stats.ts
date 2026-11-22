import type { QuizLog, Progress, StudyDay } from '../types';
import { MASTERED_STAGE } from './srs';

/** 取 Asia/Shanghai 自然日 YYYY-MM-DD */
export function shanghaiDate(ts = Date.now()): string {
  const d = new Date(ts + 8 * 3600 * 1000);
  return d.toISOString().slice(0, 10);
}

function dayOffset(date: string, delta: number): string {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export interface Stats {
  totalWords: number;
  learned: number;        // 有进度记录的词
  mastered: number;       // stage>=7
  due: number;            // 待复习
  todayNew: number;
  todayReview: number;
  todayQuiz: number;
  todayAccuracy: number;  // 0..100
  streak: number;         // 连续打卡天数
  accuracySeries: { date: string; accuracy: number; count: number }[];
}

export function computeStats(
  totalWords: number,
  progress: Progress[],
  quizLogs: QuizLog[],
  studyDays: StudyDay[],
  now = Date.now(),
): Stats {
  const today = shanghaiDate(now);
  const pmap = new Map(progress.map((p) => [p.wordId, p]));
  const due = progress.filter((p) => p.nextReviewAt <= now && !p.mastered).length;
  const mastered = progress.filter((p) => p.stage >= MASTERED_STAGE).length;

  const dayMap = new Map(studyDays.map((d) => [d.date, d]));
  const todayDay = dayMap.get(today);
  const todayNew = todayDay?.newCount ?? 0;
  const todayReview = todayDay?.reviewCount ?? 0;

  const todayLogs = quizLogs.filter((l) => shanghaiDate(l.ts) === today);
  const todayQuiz = todayDay?.quizCount ?? todayLogs.length;
  const todayCorrect = todayDay?.quizCorrect ?? todayLogs.filter((l) => l.correct).length;
  const todayAccuracy = todayQuiz > 0 ? Math.round((todayCorrect / todayQuiz) * 100) : 0;

  // 连续打卡：今天有记录则从今天起算，否则从昨天起算
  let streak = 0;
  let cursor = dayMap.has(today) ? today : dayOffset(today, -1);
  while (dayMap.has(cursor)) {
    streak++;
    cursor = dayOffset(cursor, -1);
  }

  // 最近 14 天正确率曲线（合并 studyDays 与 quizLogs）
  const accuracySeries: Stats['accuracySeries'] = [];
  for (let i = 13; i >= 0; i--) {
    const date = dayOffset(today, -i);
    const d = dayMap.get(date);
    const logs = quizLogs.filter((l) => shanghaiDate(l.ts) === date);
    const count = d?.quizCount ?? logs.length;
    const correct = d?.quizCorrect ?? logs.filter((l) => l.correct).length;
    accuracySeries.push({
      date: date.slice(5), // MM-DD
      accuracy: count > 0 ? Math.round((correct / count) * 100) : 0,
      count,
    });
  }

  return {
    totalWords,
    learned: progress.length,
    mastered,
    due,
    todayNew,
    todayReview,
    todayQuiz,
    todayAccuracy,
    streak,
    accuracySeries,
  };
}

export async function bumpStudyDay(
  get: (date: string) => Promise<StudyDay | undefined>,
  put: (d: StudyDay) => Promise<void>,
  field: 'newCount' | 'reviewCount' | 'quizCount',
  correct = false,
): Promise<void> {
  const date = shanghaiDate();
  const d = (await get(date)) || { date, newCount: 0, reviewCount: 0, quizCount: 0, quizCorrect: 0 };
  d[field]++;
  if (field === 'quizCount' && correct) d.quizCorrect++;
  await put(d);
}
