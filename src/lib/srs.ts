import type { Progress, Word } from '../types';

/** 艾宾浩斯间隔表：stage 0..7，单位毫秒；7=已掌握（60天抽查） */
export const INTERVALS = [
  10 * 60 * 1000,        // 0: 10分钟
  1 * 24 * 3600 * 1000,  // 1: 1天
  2 * 24 * 3600 * 1000,  // 2: 2天
  4 * 24 * 3600 * 1000,  // 3: 4天
  7 * 24 * 3600 * 1000,  // 4: 7天
  15 * 24 * 3600 * 1000, // 5: 15天
  30 * 24 * 3600 * 1000, // 6: 30天
  60 * 24 * 3600 * 1000, // 7: 60天（已掌握抽查）
];

export const MASTERED_STAGE = 7;

export function newProgress(wordId: number, now = Date.now()): Progress {
  return {
    wordId,
    stage: 0,
    nextReviewAt: now, // 新词立刻可学
    lastReviewAt: 0,
    correct: 0,
    wrong: 0,
    mastered: false,
  };
}

/**
 * 复习一次后的状态推进。
 * @param known 是否认识（答对）
 */
export function review(p: Progress, known: boolean, now = Date.now()): Progress {
  let stage = p.stage;
  if (known) {
    stage = Math.min(MASTERED_STAGE, stage + 1);
  } else {
    stage = p.stage <= 0 ? 0 : 1; // 答错回退到 stage1（不直接归零，避免打击信心）
  }
  return {
    ...p,
    stage,
    nextReviewAt: now + INTERVALS[stage],
    lastReviewAt: now,
    correct: p.correct + (known ? 1 : 0),
    wrong: p.wrong + (known ? 0 : 1),
    mastered: stage >= MASTERED_STAGE,
  };
}

export function isDue(p: Progress, now = Date.now()): boolean {
  return p.nextReviewAt <= now;
}

/** 从「待复习」中挑出到期词，按到期时间从早到晚排序 */
export function pickDueWords(
  words: Word[],
  progressMap: Map<number, Progress>,
  limit: number,
  now = Date.now(),
): Word[] {
  return words
    .filter((w) => {
      const p = progressMap.get(w.id);
      return p && isDue(p, now);
    })
    .sort((a, b) => (progressMap.get(a.id)!.nextReviewAt - progressMap.get(b.id)!.nextReviewAt))
    .slice(0, limit);
}

/** 挑新词：从未学过（无 progress）的词里按词频从小到大取 */
export function pickNewWords(
  words: Word[],
  progressMap: Map<number, Progress>,
  limit: number,
): Word[] {
  return words
    .filter((w) => !progressMap.has(w.id))
    .sort((a, b) => a.freq - b.freq)
    .slice(0, limit);
}
