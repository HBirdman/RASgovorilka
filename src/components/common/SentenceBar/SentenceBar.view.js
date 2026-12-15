// src/components/common/SentenceBar/SentenceBar.view.js
import { createElement, clear, on } from '@utils/dom';
import { createIcon } from '@utils/icon';
import { renderCardImage } from '@components/common/Card/cardImage';
import { labelFitClass } from '@utils/labelFit';
import { attachHoldFeedback } from '@utils/pressFeedback';
import { toast } from '@utils/toast';
import { logger } from '@utils/logger';

export function renderSentenceBar(container, words, onRemove, onSpeak, onClear, onPin) {
  logger.debug('🔄 Rendering SentenceBar', { wordCount: words.length });
  clear(container);

  const bar = createElement('div', { className: 'sentence-bar' });

  // --- Кнопка очистки ---
  const clearBtn = createElement('button', {
    className: 'sentence-btn sentence-btn-clear',
    'aria-label': 'Очистить предложение',
    'data-log': 'sentence-clear',
  });
  clearBtn.appendChild(createIcon('delete', { fallback: '❌', className: 'sentence-btn__icon' }));
  on(clearBtn, 'click', onClear);
  bar.appendChild(clearBtn);

  // --- Контейнер для слов ---
  const wrapper = createElement('div', { className: 'sentence-words-wrapper' });

  words.forEach((wordObj, index) => {
    const displayText = wordObj.display || wordObj.text || '';
    const hasImage = Boolean(wordObj.imageId || wordObj.imagePath || wordObj.emoji);

    const wordEl = createElement('span', {
      className: hasImage ? 'sentence-word sentence-word--card' : 'sentence-word',
      'data-index': index,
      'data-log': `sentence-word:${index}`,
    });

    if (wordObj.pinned) {
      wordEl.classList.add('sentence-word--pinned');
    }

    if (hasImage) {
      // Полноценная мини-карточка: картинка (imageId/imagePath/эмодзи) + подпись
      const imgBox = createElement('div', { className: 'sentence-word__img' });
      renderCardImage(imgBox, {
        imageId: wordObj.imageId || null,
        imagePath: wordObj.imagePath || null,
        emoji: wordObj.emoji || '',
        text: wordObj.text || '',
      });
      wordEl.appendChild(imgBox);

      if (displayText) {
        // Длинное слово — меньшим шрифтом, чтобы подпись целиком влезала
        // в мини-карточку (все мини-карточки одинаковой ширины)
        const label = createElement(
          'div',
          { className: 'sentence-word__label' + labelFitClass(displayText) },
          displayText
        );
        wordEl.appendChild(label);
      }
    } else {
      // Без картинки — обычное текстовое слово (например, режим «Написать»)
      wordEl.textContent = displayText;
    }

    // Если у слова есть акцентный цвет, применяем его через CSS-переменную
    if (wordObj.styleColor) {
      wordEl.classList.add('sentence-word--accented');
      wordEl.style.setProperty('--word-color', wordObj.styleColor);
      // Для фона создаем полупрозрачный HEX (20% opacity)
      wordEl.style.setProperty('--word-bg', `${wordObj.styleColor}33`);
      // Для активного состояния (40% opacity)
      wordEl.style.setProperty('--word-bg-active', `${wordObj.styleColor}66`);
    }

    on(wordEl, 'click', (e) => {
      e.stopPropagation();
      // Закреплённую карточку тапом убрать нельзя — сначала снять булавку
      if (wordObj.pinned) {
        toast('Чтобы убрать карточку, сначала снимите булавку (долгое нажатие на 📌)');
        return;
      }
      if (onRemove) onRemove(index);
    });

    // Кнопка-булавка: удержание (500 мс) и закрепляет, и открепляет карточку.
    // Во время удержания булавка увеличивается до 300%, по завершении — звук.
    // Закреплённая карточка не удаляется при «Очистить» и не убирается тапом.
    if (onPin) {
      const pinBtn = createElement('button', {
        className: 'sentence-word__pin' + (wordObj.pinned ? ' sentence-word__pin--active' : ''),
        'aria-label': wordObj.pinned
          ? 'Открепить карточку (удерживать булавку)'
          : 'Закрепить карточку (удерживать булавку)',
        'data-log': `sentence-pin:${index}`,
      });
      pinBtn.textContent = '📌';

      let lastPinHoldAt = 0;
      attachHoldFeedback(pinBtn, {
        delay: 500,
        scaleTo: 3,
        ring: false,
        onDone: () => {
          lastPinHoldAt = Date.now();
          onPin(index);
        },
      });
      // Пока булавка держат, разрешаем ей выйти за границы полоски фраз
      const setBarOverflow = (on) => bar.classList.toggle('sentence-bar--pin-holding', on);
      pinBtn.addEventListener('pointerdown', () => setBarOverflow(true));
      ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) =>
        pinBtn.addEventListener(ev, () => setBarOverflow(false))
      );
      on(pinBtn, 'click', (e) => {
        e.stopPropagation();
        // Клик сразу после завершённого удержания игнорируем
        if (Date.now() - lastPinHoldAt < 500) return;
        toast(
          wordObj.pinned
            ? 'Чтобы открепить, удерживайте булавку'
            : 'Чтобы закрепить, удерживайте булавку'
        );
      });

      wordEl.appendChild(pinBtn);
    }

    wrapper.appendChild(wordEl);
  });

  bar.appendChild(wrapper);

  // --- Кнопка озвучивания ---
  const speakBtn = createElement('button', {
    className: 'sentence-btn sentence-btn-speak',
    'aria-label': 'Озвучить предложение',
    'data-log': 'sentence-speak',
  });
  speakBtn.appendChild(
    createIcon('say-small', { fallback: '🗣️', className: 'sentence-btn__icon' })
  );
  on(speakBtn, 'click', onSpeak);
  bar.appendChild(speakBtn);

  container.appendChild(bar);
  logger.debug('✅ SentenceBar rendered');
}
