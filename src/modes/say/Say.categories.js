// src/modes/say/Say.categories.js
import { createElement, clear, on } from '@utils/dom';
import { makeSortable } from '@utils/dragdrop';
import { openCategoryCreateModal } from './Say.categoryCreate';
import { getState } from '@state/store';
import { getImageUrl } from '@services/image';
import { attachHoldFeedback } from '@utils/pressFeedback';
import { toast } from '@utils/toast';
import { logger } from '@utils/logger';
import { createIcon } from '@utils/icon';

export function renderCategories(
  container,
  profile,
  activeId,
  onSelect,
  onEdit,
  onReorder,
  onCreated,
  onPin
) {
  logger.debug('🔄 Rendering Categories');

  if (typeof container._categoriesCleanup === 'function') {
    container._categoriesCleanup();
    container._categoriesCleanup = null;
  }

  clear(container);
  const state = getState();
  const editing = state.editingMode || false;
  const showImages = getState().globalSettings?.categoriesShowImages !== false;

  const categories = editing ? profile.categories : profile.categories.filter((c) => !c.hidden);

  categories.forEach((cat) => {
    const isActive = cat.id === activeId;
    const classes = ['category'];
    if (isActive) classes.push('active');
    if (cat.hidden && editing) classes.push('category-hidden');
    if (editing) classes.push('edit-mode');
    if (cat.pinned) classes.push('category--pinned');

    const el = createElement('div', {
      className: classes.join(' '),
      'data-id': cat.id,
      'data-category-id': cat.id,
    });

    if (cat.styleColor) {
      el.style.backgroundColor = isActive ? `${cat.styleColor}80` : `${cat.styleColor}40`;
    } else if (isActive) {
      el.style.backgroundColor = 'var(--surface)';
    }

    if (isActive) {
      el.style.border = '1px solid #000000';
    } else if (cat.styleColor) {
      el.style.borderColor = 'transparent';
    }

    if (showImages) {
      el.classList.add('category--has-avatar');
      el.appendChild(createCategoryAvatar(cat, isActive));
    }

    const nameEl = createElement('span', { className: 'cat-name' }, cat.name);
    if (cat.styleColor || isActive) {
      nameEl.style.color = '#000000';
    }
    el.appendChild(nameEl);

    if (editing && onEdit) {
      const actionsEl = createElement('span', { className: 'cat-actions' });
      const editBtn = createElement('button', {
        type: 'button',
        className: 'cat-action-btn',
        'aria-label': 'Редактировать категорию',
        title: 'Редактировать',
      });
      editBtn.appendChild(
        createIcon('edit', { fallback: '✏️', className: 'cat-action-btn__icon' })
      );
      editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        onEdit(cat);
      });
      actionsEl.appendChild(editBtn);
      el.appendChild(actionsEl);
    }

    // Кнопка-булавка (📌): показывается только на АКТИВНОЙ категории —
    // закрепить можно именно ту категорию, которая сейчас открыта
    // (иначе легко закрепить «чужую» категорию и не найти булавку).
    // Удержание 1.5 с закрепляет/открепляет. Визуал и эффекты — как у булавок
    // карточек в полоске фраз (.sentence-word__pin + attachHoldFeedback).
    // Закреплённая категория блокирует переключение категорий и режимов
    // (см. Say.handlers.js, modeGuard.js).
    if (onPin && isActive) {
      const pinBtn = createElement('button', {
        type: 'button',
        className: 'sentence-word__pin' + (cat.pinned ? ' sentence-word__pin--active' : ''),
        'aria-label': cat.pinned
          ? 'Открепить категорию (удерживать булавку)'
          : 'Закрепить категорию (удерживать булавку)',
        'data-log': `category-pin:${cat.id}`,
      });
      pinBtn.textContent = '📌';

      // Пока булавку держат, она увеличивается до 300%:
      // - ряд категорий получает запас места сверху (padding-top), чтобы
      //   булавка не срезалась прокручиваемой обёрткой;
      // - чип с булавкой поднимается z-index'ом поверх соседних чипов.
      // Так увеличенная булавка ничем не перекрывается.
      const setPinPressing = (onHolding) => {
        container.classList.toggle('categories--pin-holding', onHolding);
        el.classList.toggle('category--pin-pressing', onHolding);
      };

      let lastPinHoldAt = 0;
      attachHoldFeedback(pinBtn, {
        delay: 1500,
        scaleTo: 3,
        ring: false,
        onDone: () => {
          lastPinHoldAt = Date.now();
          setPinPressing(false);
          onPin(cat);
        },
      });
      pinBtn.addEventListener('pointerdown', () => setPinPressing(true));
      ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) =>
        pinBtn.addEventListener(ev, () => setPinPressing(false))
      );
      on(pinBtn, 'click', (e) => {
        e.stopPropagation();
        // Клик сразу после завершённого удержания игнорируем
        if (Date.now() - lastPinHoldAt < 500) return;
        toast(
          cat.pinned
            ? 'Чтобы открепить категорию, удерживайте булавку'
            : 'Чтобы закрепить категорию, удерживайте булавку'
        );
      });

      el.appendChild(pinBtn);
    }

    // Долгое нажатие по категории отключено (в 1.1.5): раньше оно открывало
    // редактор карточки вне режима редактирования, что путало пользователя.

    el.addEventListener('click', (e) => {
      e.stopPropagation();
      onSelect(cat.id);
    });

    container.appendChild(el);
  });

  if (editing) {
    const addBtn = createElement('div', { className: 'category category-add' });
    addBtn.appendChild(createIcon('add', { fallback: '+', className: 'cat-action-btn__icon' }));
    addBtn.addEventListener('click', () => {
      openCategoryCreateModal(profile, (newCategoryId) => {
        if (onCreated) {
          onCreated(newCategoryId);
        } else {
          renderCategories(
            container,
            profile,
            newCategoryId,
            onSelect,
            onEdit,
            onReorder,
            onCreated,
            onPin
          );
        }
      });
    });
    container.appendChild(addBtn);
  }

  let dragCleanup = null;
  if (editing && onReorder) {
    dragCleanup = makeSortable(container, {
      itemSelector: '.category:not(.category-add)',
      longPressDelay: 200,
      placeholderClass: 'category-sort-placeholder',
      onReorder: (ids) => onReorder(ids),
    });
  }

  container._categoriesCleanup = () => {
    if (dragCleanup) dragCleanup();
  };
}

function createCategoryAvatar(cat, isActive) {
  const avatar = createElement('div', { className: 'cat-avatar' });
  const letter = (cat.name || '?').trim().charAt(0).toUpperCase();

  if (isActive) {
    avatar.style.borderColor = '#000000';
    avatar.style.borderWidth = '2px';
    avatar.style.borderStyle = 'solid';
  } else if (cat.styleColor) {
    avatar.style.borderColor = cat.styleColor;
    avatar.style.borderWidth = '2px';
    avatar.style.borderStyle = 'solid';
  }

  if (cat.imageId) {
    avatar.classList.add('cat-avatar--fallback');
    avatar.textContent = letter;

    getImageUrl(cat.imageId)
      .then((url) => {
        if (!url) return;
        const img = createElement('img', {
          src: url,
          alt: '',
          className: 'cat-avatar__img',
          draggable: 'false',
        });
        avatar.textContent = '';
        avatar.classList.remove('cat-avatar--fallback');
        avatar.appendChild(img);
      })
      .catch(() => {});
  } else if (cat.imagePath) {
    const base = import.meta.env.BASE_URL || '/';
    const url = base.endsWith('/') ? `${base}${cat.imagePath}` : `${base}/${cat.imagePath}`;
    const img = createElement('img', {
      src: url,
      alt: '',
      className: 'cat-avatar__img',
      draggable: 'false',
    });
    avatar.appendChild(img);
  } else {
    avatar.classList.add('cat-avatar--fallback');
    avatar.textContent = letter;
  }

  return avatar;
}
