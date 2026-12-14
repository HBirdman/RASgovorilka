// src/components/common/Card/Card.js
import { createElement } from '@utils/dom';
import { renderCardImage } from './cardImage';

export function createCard({
  id,
  text = '',
  emoji = '',
  imageId = null,
  imagePath = null,
  isActive = false,
  isAdd = false,
  className = '',
  children = null,
  styleColor = null,
}) {
  const card = createElement('div', {
    className: ['card', isActive && 'card--active', isAdd && 'card--add', className]
      .filter(Boolean)
      .join(' '),
    'data-id': id,
    'data-log': `card:${id || 'unknown'}`,
    draggable: 'false',
  });

  if (styleColor) {
    card.style.borderColor = styleColor;
    card.style.borderWidth = '2px';
    card.style.borderStyle = 'solid';
  }

  const bg = createElement('div', { className: 'card__bg' });
  renderCardImage(bg, { isAdd, imageId, imagePath, emoji, text });

  card.appendChild(bg);

  if (!isAdd && text) {
    const label = createElement('div', { className: 'card__label' }, text);
    if (styleColor) {
      label.style.backgroundColor = `${styleColor}33`; // ~20% opacity
      label.style.borderTopColor = styleColor;
      label.style.color = '#000000'; // Всегда черный текст
    }
    card.appendChild(label);
  }

  if (children) {
    if (Array.isArray(children)) {
      children.forEach((child) => card.appendChild(child));
    } else {
      card.appendChild(children);
    }
  }

  return card;
}
