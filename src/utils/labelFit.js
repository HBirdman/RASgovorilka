// src/utils/labelFit.js
// Подбор размера подписи, чтобы длинное слово («Оранжевый», «Фиолетовый»,
// «Коричневый» и т.п.) целиком помещалось в карточку и не обрезалось краями.
// Классы label--sm / label--xs описаны в card.css и sentence-bar.css:
// у сетки карточек и у мини-карточек полоски фраз разный базовый шрифт,
// поэтому уменьшенный размер задаётся отдельно для каждого контекста.

/**
 * @param {string} text текст подписи
 * @returns {string} класс-модификатор ('', ' label--sm' или ' label--xs')
 */
export function labelFitClass(text) {
  const len = String(text || '').length;
  if (len >= 12) return ' label--xs';
  if (len >= 9) return ' label--sm';
  return '';
}