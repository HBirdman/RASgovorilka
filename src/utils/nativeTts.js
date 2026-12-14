// src/utils/nativeTts.js
// Мост к системному движку озвучки Android (TextToSpeech).
// В Android WebView Web Speech API не работает, поэтому озвучка идёт
// через нативный мост window.AndroidTts, который пробрасывает MainActivity.
import { logger } from './logger';

let voiceCache = [];
let currentEndCallback = null;
let wordTimers = [];

// Приблизительная скорость речи для подсветки слов (Android TTS
// не даёт событий границ слов — подсветка эмулируется по таймингу)
const MS_PER_CHAR = 80;

export function hasNativeSpeech() {
  return typeof window !== 'undefined' && !!window.AndroidTts;
}

function bridge() {
  const b = window.AndroidTts;
  if (!b) return null;
  try {
    if (!b.isReady()) return null;
  } catch {
    return null;
  }
  return b;
}

/** Голоса системного движка в формате, совместимом с speechSynthesis. */
export function getNativeVoices() {
  const b = bridge();
  if (!b) return [];
  if (voiceCache.length === 0) {
    try {
      const list = JSON.parse(b.getVoicesJson() || '[]');
      voiceCache = list.map((v) => ({
        voiceURI: v.name,
        name: v.name,
        lang: v.lang || 'ru-RU',
      }));
    } catch (e) {
      logger.warn('nativeTts: ошибка разбора голосов', e);
    }
  }
  return voiceCache;
}

function ensureDoneHandler() {
  if (window.__rasTtsDone) return;
  window.__rasTtsDone = () => {
    const cb = currentEndCallback;
    currentEndCallback = null;
    stopWordSimulation();
    if (cb) {
      try {
        cb();
      } catch (e) {
        logger.error('nativeTts: ошибка onEnd', e);
      }
    }
  };
}

function stopWordSimulation() {
  wordTimers.forEach((t) => clearTimeout(t));
  wordTimers = [];
}

function startWordSimulation(text, rate, onWord) {
  stopWordSimulation();
  if (!onWord || !text) return;
  const msPerChar = MS_PER_CHAR / Math.max(0.5, rate || 1);
  const re = /\S+/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const delay = m.index * msPerChar;
    wordTimers.push(setTimeout(() => onWord(m.index, m[0].length), delay));
  }
}

/**
 * Озвучка через нативный мост (аналог speakSequence из speechSynthesis).
 * @param {string} text
 * @param {{voiceSettings?: object, onWord?: Function, onEnd?: Function, onError?: Function}} opts
 * @returns {object|null} контроллер { stop } или null, если мост недоступен
 */
export function nativeSpeakSequence(text, { voiceSettings = {}, onWord, onEnd, onError } = {}) {
  const b = bridge();
  if (!b) {
    if (onError) onError(new Error('Native TTS not ready'));
    return null;
  }
  ensureDoneHandler();
  nativeStopSequence();

  if (!text || !text.trim()) {
    if (onEnd) onEnd();
    return { stop: () => {} };
  }

  currentEndCallback = onEnd || null;

  const rate = voiceSettings.rate ?? 1;
  const pitch = voiceSettings.pitch ?? 1;
  const voiceName = voiceSettings.voiceURI || '';

  b.speak('ras', text, rate, pitch, voiceName);
  startWordSimulation(text, rate, onWord);
  logger.debug('nativeTts: озвучка', text.slice(0, 40));
  return { stop: () => b.stop() };
}

/** Остановить озвучку (без вызова onEnd — как cancel() в speechSynthesis). */
export function nativeStopSequence() {
  const b = window.AndroidTts;
  stopWordSimulation();
  currentEndCallback = null; // отменённая фраза не должна вызывать onEnd
  if (!b) return;
  try {
    b.stop();
  } catch (e) {
    /* тишина */
  }
}