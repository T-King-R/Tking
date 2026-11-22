import { openDB, type IDBPDatabase } from 'idb';
import type { Word, Progress, Favorite, Group, QuizLog, Settings, StudyDay } from './types';

const DB_NAME = 'cet-vocab-db';
const DB_VERSION = 1;

export interface FavoriteEx extends Favorite {
  wrong: boolean;   // 错词自动归集
  manual: boolean;  // 手动收藏
}

type Schema = {
  words: { key: number; value: Word };
  progress: { key: number; value: Progress };
  favorites: { key: number; value: FavoriteEx };
  groups: { key: string; value: Group };
  quizLogs: { key: number; value: QuizLog; indexes: { ts: number; wordId: number } };
  settings: { key: string; value: Settings & { id: string } };
  studyDays: { key: string; value: StudyDay };
  meta: { key: string; value: { key: string; value: string } };
};

let dbPromise: Promise<IDBPDatabase<Schema>> | null = null;

export function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<Schema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('words')) db.createObjectStore('words', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('progress')) db.createObjectStore('progress', { keyPath: 'wordId' });
        if (!db.objectStoreNames.contains('favorites')) db.createObjectStore('favorites', { keyPath: 'wordId' });
        if (!db.objectStoreNames.contains('groups')) db.createObjectStore('groups', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('quizLogs')) {
          const s = db.createObjectStore('quizLogs', { keyPath: 'id', autoIncrement: true });
          s.createIndex('ts', 'ts');
          s.createIndex('wordId', 'wordId');
        }
        if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('studyDays')) db.createObjectStore('studyDays', { keyPath: 'date' });
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
      },
    });
  }
  return dbPromise;
}

export const DEFAULT_SETTINGS: Settings = {
  dailyNew: 20,
  dailyReview: 50,
  ttsRate: 0.85,
  level: 0,
};

/** 首次启动把词库从静态 JSON 注入 IndexedDB（只做一次） */
export async function initVocab(): Promise<{ total: number; injected: boolean }> {
  const db = await getDB();
  const meta = await db.get('meta', 'vocabVersion');
  const count = await db.count('words');
  if (meta?.value === '2026.11-v1' && count > 0) {
    return { total: count, injected: false };
  }
  const base = import.meta.env.BASE_URL || './';
  const [r4, r6] = await Promise.all([
    fetch(`${base}words/cet4.json`).then((r) => r.json() as Promise<Word[]>),
    fetch(`${base}words/cet6.json`).then((r) => r.json() as Promise<Word[]>),
  ]);
  const tx = db.transaction('words', 'readwrite');
  await tx.store.clear();
  for (const w of r4) await tx.store.put(w);
  for (const w of r6) await tx.store.put(w);
  await tx.done;
  await db.put('meta', { key: 'vocabVersion', value: '2026.11-v1' });
  return { total: r4.length + r6.length, injected: true };
}

export async function getAllWords(): Promise<Word[]> {
  return (await getDB()).getAll('words');
}

export async function getWord(id: number): Promise<Word | undefined> {
  return (await getDB()).get('words', id);
}

export async function getSettings(): Promise<Settings> {
  const s = await (await getDB()).get('settings', 'main');
  return { ...DEFAULT_SETTINGS, ...(s || {}) };
}

export async function saveSettings(s: Settings): Promise<void> {
  await (await getDB()).put('settings', { id: 'main', ...s });
}

export async function getProgress(wordId: number): Promise<Progress | undefined> {
  return (await getDB()).get('progress', wordId);
}

export async function getAllProgress(): Promise<Progress[]> {
  return (await getDB()).getAll('progress');
}

export async function saveProgress(p: Progress): Promise<void> {
  await (await getDB()).put('progress', p);
}

export async function addQuizLog(log: QuizLog): Promise<void> {
  await (await getDB()).add('quizLogs', log);
}

export async function getAllQuizLogs(): Promise<QuizLog[]> {
  return (await getDB()).getAll('quizLogs');
}

export async function getStudyDay(date: string): Promise<StudyDay | undefined> {
  return (await getDB()).get('studyDays', date);
}

export async function saveStudyDay(d: StudyDay): Promise<void> {
  await (await getDB()).put('studyDays', d);
}

export async function getAllStudyDays(): Promise<StudyDay[]> {
  return (await getDB()).getAll('studyDays');
}

export async function getFavorites(): Promise<FavoriteEx[]> {
  return (await getDB()).getAll('favorites');
}

export async function saveFavorite(f: FavoriteEx): Promise<void> {
  await (await getDB()).put('favorites', f);
}

export async function deleteFavorite(wordId: number): Promise<void> {
  await (await getDB()).delete('favorites', wordId);
}

export async function getGroups(): Promise<Group[]> {
  return (await getDB()).getAll('groups');
}

export async function saveGroup(g: Group): Promise<void> {
  await (await getDB()).put('groups', g);
}

export async function deleteGroup(id: string): Promise<void> {
  await (await getDB()).delete('groups', id);
  const db = await getDB();
  const all = await db.getAll('favorites');
  const tx = db.transaction('favorites', 'readwrite');
  for (const f of all) {
    if (f.groupId === id) await tx.store.put({ ...f, groupId: 'default' });
  }
  await tx.done;
}
