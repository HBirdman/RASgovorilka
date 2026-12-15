// src/modes/say/Say.favoritesPicker.js
// Выбор карточек для категории «Избранное»: кнопка «+» в режиме редактирования
// открывает этот пикер и показывает существующие карточки из библиотеки —
// карточки всех остальных категорий профиля + весь банк карточек (CARD_BANK).
// Выбранная карточка копируется в «Избранное» с новым uid (оригинал не меняется).
import { Modal } from '@components/common/Modal/Modal';
import { createElement, on } from '@utils/dom';
import { CARD_BANK } from '@config/cardBank';
import { normalizeText } from '@utils/cardBank';
import { renderCardImage } from '@components/common/Card/cardImage';
import { uid } from '@utils/id';
import { toast } from '@utils/toast';
import { saveProfile } from '@storage/appStorage';
import { FAVORITES_CATEGORY_ID } from '@config/defaultData/categories';
import { autoDetectCard } from '@utils/inflect';

const MAX_ITEMS = 300; // ограничение для скорости рендера большого списка

function bankImagePath(item) {
  const folder = item.imageFolder || item.category || '';
  return `cards/${folder}/${item.filename || item.word + '.webp'}`;
}

/**
 * Копирует карточку банка в «Избранное» (те же поля, что и карточки,
 * собранные buildCardsForCategory из банка).
 */
function copyBankCard(item) {
  const card = {
    id: uid(),
    text: item.word.charAt(0).toUpperCase() + item.word.slice(1),
    emoji: item.emoji || '🖼️',
    wordType: item.wordType || 'noun',
    gender: item.gender || null,
    animate: false,
    imageId: null,
    imagePath: bankImagePath(item),
    forms: null,
    variants: item.variants || [],
  };
  if (['noun', 'pronoun', 'adjective'].includes(card.wordType)) {
    autoDetectCard(card);
  }
  return card;
}

/**
 * Открывает пикер выбора карточек для «Избранного».
 *
 * @param {Object} profile активный профиль (мутируется при добавлении)
 * @param {Object} opts
 * @param {Function} [opts.onAdded] колбэк после закрытия пикера (обновить сетку)
 */
export function openFavoritesPicker(profile, { onAdded } = {}) {
  let addedSomething = false;

  // Список источников: сначала карточки пользователя (все категории кроме
  // «Избранного»), потом весь банк карточек.
  const myCards = [];
  for (const cat of profile.categories || []) {
    if (cat.id === FAVORITES_CATEGORY_ID) continue;
    for (const card of profile.cards[cat.id] || []) {
      myCards.push({ kind: 'my', card, label: String(card.text || '') });
    }
  }
  const bankItems = CARD_BANK.map((item) => ({
    kind: 'bank',
    item,
    label: String(item.word || ''),
  }));

  const modal = new Modal({
    title: 'Добавить в «Избранное»',
    body: () => {
      const wrap = createElement('div', { className: 'bank-picker fav-picker' });

      const input = createElement('input', {
        type: 'text',
        placeholder: 'Поиск карточки...',
        className: 'bank-picker__input',
      });

      const grid = createElement('div', { className: 'bank-picker__grid' });

      const renderItems = (query) => {
        const norm = normalizeText(query);
        const match = (label) => !norm || normalizeText(label).includes(norm);

        grid.innerHTML = '';
        const filtered = [
          ...myCards.filter((x) => match(x.label)).map((x) => ({ ...x, source: 'Мои карточки' })),
          ...bankItems.filter((x) => match(x.label)),
        ].slice(0, MAX_ITEMS);

        filtered.forEach((entry) => {
          const el = createElement('div', { className: 'bank-picker__item' });

          const imgBox = createElement('div', {
            className: 'bank-picker__img fav-picker__img',
          });
          if (entry.kind === 'my') {
            renderCardImage(imgBox, {
              imageId: entry.card.imageId || null,
              imagePath: entry.card.imagePath || null,
              emoji: entry.card.emoji || '',
              text: entry.card.text || '',
              iconClassName: 'fav-picker__icon',
            });
          } else {
            renderCardImage(imgBox, {
              imagePath: bankImagePath(entry.item),
              emoji: entry.item.emoji || '',
              text: entry.item.word || '',
              iconClassName: 'fav-picker__icon',
            });
          }

          const label = createElement('span', { className: 'bank-picker__label' }, entry.label);

          el.appendChild(imgBox);
          el.appendChild(label);

          on(el, 'click', () => {
            const list = profile.cards[FAVORITES_CATEGORY_ID];
            if (!Array.isArray(list)) profile.cards[FAVORITES_CATEGORY_ID] = [];

            const text = entry.kind === 'my' ? entry.card.text : entry.item.word;
            const dup = list.some((c) => normalizeText(c.text) === normalizeText(text));
            if (dup) {
              toast('Эта карточка уже есть в «Избранном»');
              return;
            }

            const newCard =
              entry.kind === 'my'
                ? {
                    ...entry.card,
                    id: uid(),
                    // forms — копия, чтобы правки копии не задевали оригинал
                    forms: entry.card.forms ? JSON.parse(JSON.stringify(entry.card.forms)) : entry.card.forms,
                  }
                : copyBankCard(entry.item);
            list.push(newCard);
            saveProfile(profile);
            addedSomething = true;
            toast('Карточка добавлена в «Избранное»');
          });

          grid.appendChild(el);
        });
      };

      on(input, 'input', (e) => renderItems(e.target.value));
      renderItems('');

      wrap.appendChild(input);
      wrap.appendChild(grid);
      return wrap;
    },
    buttons: [{ label: 'Готово', primary: true, action: () => modal.close() }],
    onClose: () => {
      if (addedSomething && onAdded) onAdded();
    },
  });
  modal.open();
}
