// src/services/parentAccess/parentAccess.js
// Родительский пароль: хранение хэша, попытки ввода и кулдаун.
import { logger } from '@utils/logger';

const LS_KEY_PASSWORD = 'rasgovorilka.parentPassword';
const LS_KEY_FAILS = 'rasgovorilka.parentAccessFails';
const LS_KEY_LOCKED_UNTIL = 'rasgovorilka.parentAccessLockedUntil';

export const MAX_ATTEMPTS = 3;
export const LOCK_DURATION_MS = 60 * 1000; // 1 минута

function safeGet(key) {
  try {
    return localStorage.getItem(key);
  } catch (err) {
    logger.warn('parentAccess: localStorage недоступен', err);
    return null;
  }
}

function safeSet(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (e) {
    logger.warn('parentAccess: не удалось сохранить', key, e);
  }
}

function safeRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* тишина */
  }
}

/** SHA-256 в hex. Если crypto.subtle недоступен (не secure context) — запасной хэш. */
async function hashPassword(text) {
  if (window.crypto?.subtle) {
    const data = new TextEncoder().encode(text);
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback (не криптографический, но лучше открытого текста)
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    h1 = Math.imul(h1 ^ text.charCodeAt(i), 16777619) >>> 0;
    h2 = Math.imul(h2 + text.charCodeAt(i), 2654435761) >>> 0;
  }
  return `fb${h1.toString(16)}${h2.toString(16)}`;
}

export function hasParentPassword() {
  return !!safeGet(LS_KEY_PASSWORD);
}

/** Осталось миллисекунд кулдауна (0 — не заблокирован). */
export function getLockRemainingMs() {
  const until = parseInt(safeGet(LS_KEY_LOCKED_UNTIL) || '0', 10);
  const remaining = until - Date.now();
  return remaining > 0 ? remaining : 0;
}

export function getFailedAttempts() {
  return parseInt(safeGet(LS_KEY_FAILS) || '0', 10);
}

function resetFailedAttempts() {
  safeRemove(LS_KEY_FAILS);
  safeRemove(LS_KEY_LOCKED_UNTIL);
}

/**
 * Фиксирует неверный ввод. После MAX_ATTEMPTS подряд — кулдаун.
 * @returns {{ locked: boolean, remainingMs: number, attemptsLeft: number }}
 */
export function recordFailedAttempt() {
  const fails = getFailedAttempts() + 1;
  if (fails >= MAX_ATTEMPTS) {
    safeSet(LS_KEY_LOCKED_UNTIL, String(Date.now() + LOCK_DURATION_MS));
    safeRemove(LS_KEY_FAILS);
    logger.info('parentAccess: блокировка после 3 неверных попыток');
    return { locked: true, remainingMs: LOCK_DURATION_MS, attemptsLeft: 0 };
  }
  safeSet(LS_KEY_FAILS, String(fails));
  return {
    locked: false,
    remainingMs: 0,
    attemptsLeft: MAX_ATTEMPTS - fails,
  };
}

export async function setParentPassword(password) {
  const hash = await hashPassword(password);
  safeSet(LS_KEY_PASSWORD, hash);
  resetFailedAttempts();
  logger.info('parentAccess: родительский пароль установлен');
}

/**
 * Проверка пароля с учётом блокировки.
 * @returns {Promise<{ ok: boolean, locked?: boolean, remainingMs?: number, attemptsLeft?: number }>}
 */
export async function verifyParentPassword(password) {
  const remaining = getLockRemainingMs();
  if (remaining > 0) {
    return { ok: false, locked: true, remainingMs: remaining };
  }

  const hash = await hashPassword(password);
  if (hash === safeGet(LS_KEY_PASSWORD)) {
    resetFailedAttempts();
    return { ok: true };
  }

  return recordFailedAttempt();
}

/** Сброс пароля и всех блокировок (например, при сбросе данных приложения). */
export function resetParentAccess() {
  safeRemove(LS_KEY_PASSWORD);
  resetFailedAttempts();
}