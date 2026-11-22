export interface Sense {
  pos: string;      // 词性，如 vt. / n. / adj.
  meaning: string;  // 中文释义
}

export interface Example {
  en: string;
  zh: string;
  source?: string;
}

export interface Word {
  id: number;
  word: string;
  phonetic: string;
  senses: Sense[];
  examples: Example[];
  level: 4 | 6;   // 4=四级 6=六级
  freq: number;   // 词频排名（越小越常用）
  cefr: string;
  tags: string[];
}

export interface Progress {
  wordId: number;
  stage: number;        // 0..7，7=已掌握
  nextReviewAt: number; // 毫秒时间戳
  lastReviewAt: number;
  correct: number;
  wrong: number;
  mastered: boolean;
}

export interface Favorite {
  wordId: number;
  groupId: string;
  createdAt: number;
  note: string;
}

export interface Group {
  id: string;
  name: string;
  createdAt: number;
}

export type QuizType = 'choice-zh' | 'choice-en' | 'spell' | 'listen';

export interface QuizLog {
  id?: number;
  ts: number;
  wordId: number;
  type: QuizType;
  correct: boolean;
}

export interface Settings {
  dailyNew: number;
  dailyReview: number;
  ttsRate: number;
  level: 4 | 6 | 0; // 0=全部
}

export interface StudyDay {
  date: string; // YYYY-MM-DD (Asia/Shanghai)
  newCount: number;
  reviewCount: number;
  quizCount: number;
  quizCorrect: number;
}
