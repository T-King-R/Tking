import type { Word, QuizType } from '../types';

export interface Question {
  word: Word;
  type: QuizType;
  prompt: string;
  options: string[];
  answerIndex: number;  // choice 题用
  answer: string;       // spell 题用
  hint?: string;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function meaningText(w: Word): string {
  return w.senses.map((s) => `${s.pos} ${s.meaning}`).join('；');
}

function distractors(w: Word, pool: Word[], n: number, key: (x: Word) => string): string[] {
  const sameLevel = pool.filter((x) => x.id !== w.id);
  const picked = shuffle(sameLevel).slice(0, n).map(key);
  return picked;
}

/** 生成一道题 */
export function buildQuestion(word: Word, pool: Word[], type: QuizType): Question {
  switch (type) {
    case 'choice-zh': {
      const answer = meaningText(word);
      const opts = shuffle([answer, ...distractors(word, pool, 3, meaningText)]);
      return {
        word, type,
        prompt: word.word,
        options: opts,
        answerIndex: opts.indexOf(answer),
        answer,
      };
    }
    case 'choice-en': {
      const answer = word.word;
      const opts = shuffle([answer, ...distractors(word, pool, 3, (x) => x.word)]);
      return {
        word, type,
        prompt: meaningText(word),
        options: opts,
        answerIndex: opts.indexOf(answer),
        answer,
      };
    }
    case 'listen': {
      // 听音辨词：播放单词发音，选中文释义
      const answer = meaningText(word);
      const opts = shuffle([answer, ...distractors(word, pool, 3, meaningText)]);
      return {
        word, type,
        prompt: '🔊 点击播放，选出你听到的单词释义',
        options: opts,
        answerIndex: opts.indexOf(answer),
        answer,
      };
    }
    case 'spell': {
      const w = word.word;
      const hint = w.length > 2 ? `${w[0]}${'_'.repeat(Math.max(0, w.length - 2))}${w[w.length - 1]}` : w[0];
      return {
        word, type,
        prompt: `${meaningText(word)}（${word.phonetic}）`,
        options: [],
        answerIndex: -1,
        answer: w,
        hint,
      };
    }
  }
}

/** 归一化拼写输入：小写、去首尾空格、去内部连字符/空格 */
export function normalizeSpell(s: string): string {
  return s.trim().toLowerCase().replace(/[-\s]/g, '');
}

export function judgeChoice(q: Question, choiceIndex: number): boolean {
  return q.type === 'spell' ? false : choiceIndex === q.answerIndex;
}

export function judgeSpell(q: Question, input: string): boolean {
  return normalizeSpell(input) === normalizeSpell(q.answer);
}

/** 从词池里按 level 过滤后随机抽 n 道题的词 */
export function pickQuizWords(pool: Word[], n: number, level: 4 | 6 | 0 = 0): Word[] {
  const filtered = level === 0 ? pool : pool.filter((w) => w.level === level);
  return shuffle(filtered).slice(0, n);
}
