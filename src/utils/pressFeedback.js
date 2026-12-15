// src/utils/pressFeedback.js
// Явный отклик долгого нажатия: звук, вибрация и визуальная анимация «заполнения».
// Паттерн как в нативных Android-приложениях: при удержании кнопка «продавливается»,
// по Completion — подтверждающий звук и более сильная вибрация.

let audioCtx = null;

function getAudioContext() {
  if (audioCtx) return audioCtx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    audioCtx = new AC();
  } catch {
    return null;
  }
  return audioCtx;
}

function playTone(freq, duration, gainValue, delaySec = 0) {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  try {
    const t0 = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(gainValue, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.03);
  } catch {
    // звук не критичен — тишина
  }
}

/** Тихий «тик» при начале удержания. */
export function playHoldStart() {
  playTone(520, 0.06, 0.06);
}

/** Подтверждающий двойной тон по завершении долгого нажатия. */
export function playHoldDone() {
  playTone(660, 0.07, 0.12);
  playTone(990, 0.1, 0.12, 0.08);
}

function vibrate(pattern) {
  try {
    if (navigator.vibrate) navigator.vibrate(pattern);
  } catch {
    /* нет вибромотора — не страшно */
  }
}

/**
 * Долгое нажатие с явным откликом (звук + вибрация + CSS-анимация).
 *
 * Визуал настраивается:
 * - scaleTo — масштаб кнопки во время удержания (0.93 — «продавливание»,
 *   3 — булавка увеличивается до 300%);
 * - ring — показывать кольцо-прогресс и гало вокруг кнопки (по умолчанию да).
 *   Кольцо заполняется по кругу за время удержания и выходит за границы кнопки.
 *
 * @param {HTMLElement} element элемент для удержания
 * @param {Object} opts
 * @param {number}   opts.delay       длительность удержания в мс (по умолчанию 800)
 * @param {number}   opts.threshold   макс. смещение пальца в px, чтобы отменить (по умолчанию 10)
 * @param {number}   opts.scaleTo     масштаб кнопки при удержании (по умолчанию 0.93)
 * @param {boolean}  opts.ring        показывать кольцо-прогресс (по умолчанию true)
 * @param {number}   opts.visualDelay задержка перед появлением отклика (звук/вибрация/
 *                                    кольцо) в мс (по умолчанию 0 — сразу). Если палец
 *                                    отпущен раньше, отклик не появляется вовсе: быстрые
 *                                    тапы остаются совсем без анимации. Кольцо при этом
 *                                    заполняется за оставшееся время (delay - visualDelay)
 *                                    и завершается ровно к моменту срабатывания удержания.
 * @param {Function} opts.enabled     функция актуальной доступности удержания (по умолчанию —
 *                                    всегда доступно). Если на момент нажатия возвращает false,
 *                                    удержание не запускается вовсе: ни отклика, ни срабатывания —
 *                                    нажатие уходит обычному click. Нужно для кнопок «открыть/закрыть»:
 *                                    когда зона уже открыта, зажатие не анимируется, а закрытие
 *                                    срабатывает при отпускании кнопки.
 * @param {Function} opts.onDone      колбэк по завершении долгого нажатия
 * @returns {{ wasFired: () => boolean, cleanup: () => void }}
 *          wasFired() — было ли завершённое долгое нажатие (чтобы подавить click после него)
 */
export function attachHoldFeedback(element, { delay = 800, threshold = 10, scaleTo = 0.93, ring = true, visualDelay = 0, enabled = null, onDone } = {}) {
  let timer = null;
  let visualTimer = null;
  let startX = 0;
  let startY = 0;
  let fired = false;

  element.classList.add('lp-holdable');

  // ::after-подсветка позиционируется относительно хоста: если позиция static —
  // задаём relative точечно (inline), чтобы не перебить absolute у булавки и т.п.
  if (window.getComputedStyle(element).position === 'static') {
    element.style.position = 'relative';
  }

  const stopVisual = () => {
    element.classList.remove('is-holding');
    element.classList.remove('lp-ring-on');
  };

  // Появление отклика: звук + вибрация + кольцо. При visualDelay > 0 кольцо
  // анимируется за оставшееся до срабатывания время, чтобы заполниться ровно к onDone.
  const showVisual = () => {
    visualTimer = null;
    element.style.setProperty('--lp-duration', `${Math.max(delay - visualDelay, 60)}ms`);
    element.style.setProperty('--lp-scale', String(scaleTo));
    if (ring) {
      // Кольцо-прогресс больше кнопки на 60% — выходит за её границы
      const rect = element.getBoundingClientRect();
      const size = Math.round(Math.max(rect.width, rect.height) * 1.6);
      element.style.setProperty('--lp-size', `${size}px`);
      element.classList.add('lp-ring-on');
    }
    element.classList.add('is-holding');
    playHoldStart();
    vibrate(20);
  };

  const start = (e) => {
    // Каждый НОВОЕ нажатие сбрасывает флаг «завершённое удержание»: иначе
    // устаревший флаг подавил бы click-закрытие сразу после предыдущего
    // удержания-открытия (даже когда новое нажатие удержание не запускает).
    fired = false;
    // Зона уже открыта (enabled() === false): удержание не запускаем — ни кольца,
    // ни звука, ни срабатывания. Закрытие произойдёт по отпуску кнопки (click).
    if (enabled && !enabled()) return;
    startX = e.clientX;
    startY = e.clientY;
    if (visualDelay > 0) {
      visualTimer = setTimeout(showVisual, visualDelay);
    } else {
      showVisual();
    }
    timer = setTimeout(() => {
      timer = null;
      fired = true;
      stopVisual();
      playHoldDone();
      vibrate(60);
      if (onDone) onDone(e);
    }, delay);
  };

  const cancel = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (visualTimer) {
      clearTimeout(visualTimer);
      visualTimer = null;
    }
    stopVisual();
  };

  const move = (e) => {
    if (!timer) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.sqrt(dx * dx + dy * dy) > threshold) cancel();
  };

  element.addEventListener('pointerdown', start);
  element.addEventListener('pointermove', move);
  element.addEventListener('pointerup', cancel);
  element.addEventListener('pointercancel', cancel);
  element.addEventListener('pointerleave', cancel);

  return {
    wasFired: () => fired,
    cleanup: () => {
      cancel();
      element.classList.remove('lp-holdable');
      element.removeEventListener('pointerdown', start);
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerup', cancel);
      element.removeEventListener('pointercancel', cancel);
      element.removeEventListener('pointerleave', cancel);
    },
  };
}