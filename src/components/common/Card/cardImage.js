// src/components/common/Card/cardImage.js
import { createElement } from '@utils/dom';
import { getImageUrl } from '@services/imageService';
import { iconUrl, isIconName } from '@utils/icon';

/**
 * Рендерит визуал карточки в целевой элемент (bg):
 * картинка по imageId (кэш IndexedDB), картинка по imagePath (статика public),
 * иконка по имени, эмодзи или первая буква текста (фолбэк).
 *
 * Общий для сетки карточек (Card.js) и полоски фраз (SentenceBar.view.js).
 *
 * @param {HTMLElement} bg - элемент, внутрь которого рисуем визуал
 * @param {Object} opts
 * @param {boolean} [opts.isAdd] - карточка «Добавить» (иконка плюсика)
 * @param {string|null} [opts.imageId] - ID картинки в кэше
 * @param {string|null} [opts.imagePath] - путь к статической картинке
 * @param {string} [opts.emoji] - эмодзи или имя иконки
 * @param {string} [opts.text] - текст карточки (для буквального фолбэка)
 * @param {string} [opts.iconClassName] - класс для <img> иконки
 */
export function renderCardImage(
  bg,
  {
    isAdd = false,
    imageId = null,
    imagePath = null,
    emoji = '',
    text = '',
    iconClassName = 'card__icon',
  } = {}
) {
  function showLetterFallback() {
    bg.style.backgroundImage = 'none';
    bg.textContent = '';
    if (text) {
      bg.textContent = text.trim().charAt(0).toUpperCase();
      bg.classList.add('card-img-letter');
    } else {
      bg.textContent = '📄';
    }
  }

  function showIcon(name, fallbackEmoji) {
    bg.textContent = '';
    bg.style.backgroundImage = 'none';
    const img = createElement('img', {
      src: iconUrl(name),
      alt: '',
      className: iconClassName,
      draggable: 'false',
    });
    img.addEventListener('error', () => {
      img.remove();
      if (fallbackEmoji) {
        bg.textContent = fallbackEmoji;
      } else {
        showLetterFallback();
      }
    });
    bg.appendChild(img);
  }

  function showEmojiFallback() {
    bg.style.backgroundImage = 'none';
    bg.textContent = emoji || (text ? text.trim().charAt(0).toUpperCase() : '📄');
  }

  function setBackground(url) {
    bg.style.backgroundSize = 'contain';
    bg.style.backgroundPosition = 'center';
    bg.style.backgroundRepeat = 'no-repeat';
    bg.style.backgroundImage = `url(${url})`;
  }

  if (isAdd) {
    showIcon('add', '➕');
  } else if (imageId) {
    bg.textContent = '';
    getImageUrl(imageId).then((url) => {
      if (url) {
        setBackground(url);
      } else {
        showEmojiFallback();
      }
    });
  } else if (imagePath) {
    const base = import.meta.env.BASE_URL || '/';
    const url = base.endsWith('/') ? `${base}${imagePath}` : `${base}/${imagePath}`;
    const probe = new Image();
    probe.onload = () => {
      bg.textContent = '';
      setBackground(url);
    };
    probe.onerror = () => showEmojiFallback();
    probe.src = url;
  } else if (emoji && isIconName(emoji)) {
    showIcon(emoji, null);
  } else {
    showEmojiFallback();
  }
}