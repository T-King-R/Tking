import { getSettings } from '../db';

let audioCache = new Map<string, string>(); // word -> objectURL
let loaded = false;

/** 预加载本地音频清单（manifest） */
async function ensureManifest() {
  if (loaded) return;
  loaded = true;
  try {
    const base = import.meta.env.BASE_URL || './';
    const res = await fetch(`${base}audio/manifest.json`);
    if (res.ok) audioCache = new Map(Object.entries(await res.json() as Record<string, string>));
  } catch {
    audioCache = new Map();
  }
}

let currentAudio: HTMLAudioElement | null = null;

export async function speak(word: string): Promise<'local' | 'tts' | 'none'> {
  await ensureManifest();
  const base = import.meta.env.BASE_URL || './';
  const rel = audioCache.get(word.toLowerCase());
  if (rel) {
    try {
      if (currentAudio) { currentAudio.pause(); currentAudio.currentTime = 0; }
      currentAudio = new Audio(`${base}audio/${rel}`);
      await currentAudio.play();
      return 'local';
    } catch { /* 本地音频失败则走 TTS */ }
  }
  if (typeof speechSynthesis !== 'undefined') {
    const s = await getSettings();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(word);
    u.lang = 'en-US';
    u.rate = s.ttsRate || 0.85;
    const voices = speechSynthesis.getVoices();
    const en = voices.find((v) => v.lang.startsWith('en') && /google|samantha|zira|david/i.test(v.name))
      || voices.find((v) => v.lang.startsWith('en'));
    if (en) u.voice = en;
    speechSynthesis.speak(u);
    return 'tts';
  }
  return 'none';
}

export function stopSpeak() {
  if (currentAudio) currentAudio.pause();
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
}
